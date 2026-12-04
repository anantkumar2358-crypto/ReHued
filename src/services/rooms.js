import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  generateRoomCode,
  isRoomExpired,
  isValidRoomCode,
  normalizeRoomCode,
} from '../utils/roomCode.js';
import { SCORING_VERSION } from '../utils/scoring.js';
import { getCurrentUid, getDb } from './firebase.js';

export async function createRoom({ difficulty = 'easy', hostName }) {
  const db = getDb();
  const uid = getCurrentUid();
  if (!db || !uid) {
    return {
      ok: false,
      offline: true,
      error: 'Offline — Multiplayer requires an active connection.',
    };
  }

  const safeDiff = difficulty === 'hard' ? 'hard' : 'easy';

  try {
    let code = generateRoomCode();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const existingSnap = await getDoc(doc(db, 'rooms', code));
      if (!existingSnap.exists()) break;
      code = generateRoomCode();
    }

    const seed = `room-${code}-${Date.now().toString(36)}`;
    const createdAtMs = Date.now();

    await setDoc(doc(db, 'rooms', code), {
      code,
      seed,
      difficulty: safeDiff,
      hostUid: uid,
      status: 'lobby',
      createdAt: serverTimestamp(),
      createdAtMs,
    });

    await setDoc(doc(db, 'rooms', code, 'players', uid), {
      name: hostName,
      roundScores: [],
      totalScore: 0,
      finished: false,
      scoringVersion: SCORING_VERSION,
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      room: {
        code,
        seed,
        difficulty: safeDiff,
        hostUid: uid,
        status: 'lobby',
        createdAtMs,
      },
    };
  } catch {
    return {
      ok: false,
      offline: true,
      error: 'Offline — failed to create room.',
    };
  }
}

export async function joinRoom({ code: rawCode, playerName }) {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) {
    return { ok: false, error: 'Invalid room code.' };
  }

  const db = getDb();
  const uid = getCurrentUid();
  if (!db || !uid) {
    return {
      ok: false,
      offline: true,
      error: 'Offline — cannot connect to room.',
    };
  }

  try {
    const roomRef = doc(db, 'rooms', code);
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) {
      return { ok: false, notFound: true, error: 'Room not found.' };
    }

    const data = roomSnap.data();
    const createdAtMs =
      typeof data.createdAtMs === 'number'
        ? data.createdAtMs
        : data.createdAt?.toMillis?.() ?? 0;

    if (isRoomExpired(createdAtMs)) {
      return {
        ok: false,
        expired: true,
        error: 'This room has expired (24h limit).',
      };
    }

    const playerRef = doc(db, 'rooms', code, 'players', uid);
    const playerSnap = await getDoc(playerRef);
    let existingPlayer = null;

    if (!playerSnap.exists()) {
      await setDoc(playerRef, {
        name: playerName,
        roundScores: [],
        totalScore: 0,
        finished: false,
        scoringVersion: SCORING_VERSION,
        updatedAt: serverTimestamp(),
      });
    } else {
      existingPlayer = playerSnap.data();
      if (!existingPlayer.finished && existingPlayer.name !== playerName) {
        await updateDoc(playerRef, {
          name: playerName,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return {
      ok: true,
      room: {
        code,
        seed: data.seed,
        difficulty: data.difficulty === 'hard' ? 'hard' : 'easy',
        hostUid: data.hostUid,
        status: data.status || 'lobby',
        createdAtMs,
      },
      existingPlayer,
    };
  } catch {
    return {
      ok: false,
      offline: true,
      error: 'Offline — failed to load room.',
    };
  }
}

export async function submitRoomProgress({
  code,
  roundScores,
  totalScore,
  finished,
}) {
  const db = getDb();
  const uid = getCurrentUid();
  if (!db || !uid || !code) return { ok: false, offline: true };

  try {
    const playerRef = doc(db, 'rooms', code, 'players', uid);
    await updateDoc(playerRef, {
      roundScores: roundScores.map((s) =>
        Math.max(0, Math.min(10, Math.round(Number(s) * 10) / 10))
      ),
      totalScore: Math.max(
        0,
        Math.min(50, Math.round(Number(totalScore) * 10) / 10)
      ),
      finished: Boolean(finished),
      scoringVersion: SCORING_VERSION,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch {
    return { ok: false, offline: true };
  }
}

export function subscribeRoomPlayers(code, onPlayers, onError) {
  const db = getDb();
  if (!db || !code) {
    onError?.();
    return () => {};
  }

  try {
    const playersRef = collection(db, 'rooms', code, 'players');
    return onSnapshot(
      playersRef,
      (snapshot) => {
        const list = [];
        snapshot.forEach((snap) => {
          const d = snap.data();
          if (d?.scoringVersion !== undefined && d.scoringVersion !== SCORING_VERSION) {
            return;
          }
          list.push({
            uid: snap.id,
            name: typeof d.name === 'string' ? d.name : 'Player',
            roundScores: Array.isArray(d.roundScores) ? d.roundScores : [],
            totalScore: typeof d.totalScore === 'number' ? d.totalScore : 0,
            finished: Boolean(d.finished),
          });
        });

        list.sort((a, b) => {
          if (a.finished !== b.finished) return a.finished ? -1 : 1;
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          return b.roundScores.length - a.roundScores.length;
        });

        onPlayers(list);
      },
      () => {
        onError?.();
      }
    );
  } catch {
    onError?.();
    return () => {};
  }
}
