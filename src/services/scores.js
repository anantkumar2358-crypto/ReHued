import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { getDailyNumber, getUtcDateString } from '../utils/daily.js';
import { getStoredPlayerName } from '../utils/playerName.js';
import { SCORING_VERSION, getLetterGrade } from '../utils/scoring.js';
import { getCurrentUid, getDb } from './firebase.js';

const DAILY_PREFIX = 'dialedgg:daily:';
const DAILY_ACTIVE_KEY = 'dialedgg:daily-active';
const DAILY_PENDING_KEY = 'dialedgg:daily-pending';
const SOLO_SCORES_KEY = 'dialedgg:solo-scores';
const SOLO_CAP = 100;
const DAILY_LIST_LIMIT = 14;
const SOLO_TOP_LIMIT = 10;
const GLOBAL_DAILY_LIMIT = 50;

function safeGetItem(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key, value) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDailyRecord(parsed) {
  return (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray(parsed.results) &&
    parsed.results.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.score === 'number' &&
        Number.isFinite(item.score)
    ) &&
    typeof parsed.totalScore === 'number' &&
    Number.isFinite(parsed.totalScore)
  );
}

function readPendingDailyDates() {
  const raw = safeGetItem(DAILY_PENDING_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((d) => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

function addPendingDailyDate(date) {
  const existing = readPendingDailyDates();
  if (!existing.includes(date)) {
    safeSetItem(DAILY_PENDING_KEY, JSON.stringify([...existing, date]));
  }
}

function removePendingDailyDate(date) {
  const existing = readPendingDailyDates();
  if (existing.includes(date)) {
    safeSetItem(
      DAILY_PENDING_KEY,
      JSON.stringify(existing.filter((d) => d !== date))
    );
  }
}

export function getDailyResult(date) {
  if (!date) return null;
  const raw = safeGetItem(`${DAILY_PREFIX}${date}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!isValidDailyRecord(parsed)) return null;
    return {
      results: parsed.results,
      totalScore: Math.round(parsed.totalScore * 10) / 10,
      completedAt: typeof parsed.completedAt === 'string' ? parsed.completedAt : null,
      activeRound:
        typeof parsed.activeRound === 'number' && Number.isInteger(parsed.activeRound)
          ? parsed.activeRound
          : null,
      scoringVersion:
        typeof parsed.scoringVersion === 'number' ? parsed.scoringVersion : 1,
      remoteSubmitted: Boolean(parsed.remoteSubmitted),
    };
  } catch {
    return null;
  }
}

async function submitDailyToFirestore(date, record) {
  if (!date || !record?.completedAt || record.results?.length !== 5) {
    return false;
  }
  // Security rules only accept entries for the current UTC date
  if (date !== getUtcDateString()) {
    return false;
  }

  const db = getDb();
  const uid = getCurrentUid();
  const name = getStoredPlayerName();
  if (!db || !uid || !name) {
    addPendingDailyDate(date);
    return false;
  }

  const roundScores = record.results.map((r) =>
    Math.max(0, Math.min(10, Math.round(Number(r.score) * 10) / 10))
  );
  const totalScore = Math.max(
    0,
    Math.min(50, Math.round(Number(record.totalScore) * 10) / 10)
  );

  try {
    const entryRef = doc(db, 'daily', date, 'entries', uid);
    await setDoc(entryRef, {
      name,
      totalScore,
      roundScores,
      scoringVersion: SCORING_VERSION,
      createdAt: serverTimestamp(),
    });
    markDailySubmitted(date);
    return true;
  } catch (err) {
    // If create-only rule rejects an already-submitted doc, treat as submitted
    if (err?.code === 'permission-denied' || err?.code === 'already-exists') {
      markDailySubmitted(date);
      return true;
    }
    addPendingDailyDate(date);
    return false;
  }
}

function markDailySubmitted(date) {
  removePendingDailyDate(date);
  const current = getDailyResult(date);
  if (!current) return;
  try {
    safeSetItem(
      `${DAILY_PREFIX}${date}`,
      JSON.stringify({
        ...current,
        remoteSubmitted: true,
      })
    );
  } catch {
    // Ignore
  }
}

export async function syncPendingDailyResults() {
  const db = getDb();
  const uid = getCurrentUid();
  const name = getStoredPlayerName();
  if (!db || !uid || !name) return;

  const today = getUtcDateString();
  const pending = readPendingDailyDates();
  for (const date of pending) {
    if (date !== today) {
      // Past UTC days cannot satisfy request.time == date in rules; prune from retry queue
      removePendingDailyDate(date);
      continue;
    }
    const record = getDailyResult(date);
    if (record && record.completedAt && !record.remoteSubmitted) {
      await submitDailyToFirestore(date, record);
    } else {
      removePendingDailyDate(date);
    }
  }
}

export function saveDailyResult(date, data) {
  if (!date || !isValidDailyRecord(data)) return false;
  const existing = getDailyResult(date);
  const remoteSubmitted = Boolean(data.remoteSubmitted ?? existing?.remoteSubmitted);

  const payload = {
    results: data.results,
    totalScore: Math.round(data.totalScore * 10) / 10,
    completedAt: data.completedAt ?? null,
    activeRound: data.activeRound ?? null,
    scoringVersion: SCORING_VERSION,
    remoteSubmitted,
  };

  let savedLocal = false;
  try {
    savedLocal = safeSetItem(`${DAILY_PREFIX}${date}`, JSON.stringify(payload));
  } catch {
    savedLocal = false;
  }

  if (payload.completedAt && !payload.remoteSubmitted) {
    addPendingDailyDate(date);
    // Fire-and-forget remote submit; retries later if offline or unnamed
    void submitDailyToFirestore(date, payload);
  }

  return savedLocal;
}

export async function fetchDailyLeaderboard(date = getUtcDateString()) {
  const db = getDb();
  if (!db) {
    return { entries: [], offline: true };
  }

  try {
    const entriesRef = collection(db, 'daily', date, 'entries');
    let snapshot;
    try {
      const q = query(
        entriesRef,
        where('scoringVersion', '==', SCORING_VERSION),
        orderBy('totalScore', 'desc'),
        limit(GLOBAL_DAILY_LIMIT)
      );
      snapshot = await getDocs(q);
    } catch {
      // Fallback if composite index is not created yet
      const qFallback = query(entriesRef, orderBy('totalScore', 'desc'), limit(100));
      snapshot = await getDocs(qFallback);
    }

    const entries = [];
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      if (d?.scoringVersion !== SCORING_VERSION) return;
      entries.push({
        uid: docSnap.id,
        name: typeof d.name === 'string' ? d.name : 'Player',
        totalScore: typeof d.totalScore === 'number' ? d.totalScore : 0,
        grade: getLetterGrade(typeof d.totalScore === 'number' ? d.totalScore : 0),
        scoringVersion: d.scoringVersion,
      });
    });

    entries.sort((a, b) => b.totalScore - a.totalScore);
    return {
      entries: entries.slice(0, GLOBAL_DAILY_LIMIT),
      offline: false,
    };
  } catch {
    return { entries: [], offline: true };
  }
}

export function setActiveDailySession(date) {
  if (!date) return false;
  return safeSetItem(DAILY_ACTIVE_KEY, JSON.stringify({ date }));
}

export function getActiveDailySession() {
  const raw = safeGetItem(DAILY_ACTIVE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.date === 'string' && DATE_RE.test(parsed.date)
      ? parsed.date
      : null;
  } catch {
    return null;
  }
}

export function clearActiveDailySession() {
  return safeRemoveItem(DAILY_ACTIVE_KEY);
}

function readSoloScores() {
  const raw = safeGetItem(SOLO_SCORES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.totalScore === 'number' &&
        Number.isFinite(item.totalScore) &&
        typeof item.date === 'string'
    );
  } catch {
    return [];
  }
}

export function saveSoloScore({ date, difficulty, totalScore, grade }) {
  const roundedScore = Math.round(Number(totalScore) * 10) / 10;
  if (!Number.isFinite(roundedScore)) return false;

  const existing = readSoloScores();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: date || new Date().toISOString(),
    difficulty: difficulty === 'hard' ? 'hard' : 'easy',
    totalScore: roundedScore,
    grade: grade || getLetterGrade(roundedScore),
    scoringVersion: SCORING_VERSION,
  };

  const next = [entry, ...existing].slice(0, SOLO_CAP);
  try {
    return safeSetItem(SOLO_SCORES_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
}

export function getTopScores() {
  const dailyEntries = [];

  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(DAILY_PREFIX)) continue;
        const date = key.slice(DAILY_PREFIX.length);
        const record = getDailyResult(date);
        if (!record || !record.completedAt) continue;
        if (record.scoringVersion !== SCORING_VERSION) continue;

        dailyEntries.push({
          date,
          dailyNumber: getDailyNumber(date),
          totalScore: record.totalScore,
          grade: getLetterGrade(record.totalScore),
          completedAt: record.completedAt,
          scoringVersion: record.scoringVersion,
        });
      }
    }
  } catch {
    // Ignore storage enumeration failure
  }

  dailyEntries.sort((a, b) => b.date.localeCompare(a.date));

  const soloEntries = [...readSoloScores()]
    .filter((entry) => entry.scoringVersion === SCORING_VERSION)
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.date.localeCompare(a.date);
    });

  return {
    daily: dailyEntries.slice(0, DAILY_LIST_LIMIT),
    solo: soloEntries.slice(0, SOLO_TOP_LIMIT),
  };
}

export function getAllLocalHistory() {
  const daily = [];

  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(DAILY_PREFIX)) continue;
        const date = key.slice(DAILY_PREFIX.length);
        if (!DATE_RE.test(date)) continue;
        const record = getDailyResult(date);
        if (!record || !record.completedAt || record.results.length < 5) continue;
        daily.push({
          date,
          totalScore: record.totalScore,
          scoringVersion: record.scoringVersion,
        });
      }
    }
  } catch {
    // Ignore storage enumeration failure
  }

  const solo = readSoloScores().map((entry) => ({
    date: entry.date,
    totalScore: entry.totalScore,
    scoringVersion: entry.scoringVersion ?? 1,
  }));

  return { daily, solo };
}
