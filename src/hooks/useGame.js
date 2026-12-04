import { useCallback, useMemo, useRef, useState } from 'react';
import {
  clearActiveDailySession,
  getDailyResult,
  saveDailyResult,
  saveSoloScore,
  setActiveDailySession,
} from '../services/scores';
import { NEUTRAL_GUESS, generateTargetColor, normalizeHsb } from '../utils/color';
import {
  getDailyNumber,
  getDailySeed,
  getUtcDateString,
  isValidUtcDateString,
  resolveDailyResumeState,
} from '../utils/daily';
import { generateColorSet } from '../utils/rng';
import { getLetterGrade, scoreRound } from '../utils/scoring';

export const TOTAL_ROUNDS = 5;

export const DIFFICULTY_SECONDS = {
  easy: 5,
  hard: 2,
};

export function useGame() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [mode, setMode] = useState('solo'); // 'solo' | 'daily' | 'room'
  const [difficulty, setDifficulty] = useState('easy');
  const [dailyDate, setDailyDate] = useState(null);
  const [roomCode, setRoomCode] = useState(null);
  const [isDailyReadOnly, setIsDailyReadOnly] = useState(false);
  const [phase, setPhase] = useState('memorize'); // "memorize" | "recreate" | "result" | "final"
  const [round, setRound] = useState(1);
  const [targetColor, setTargetColor] = useState(() => generateTargetColor());
  const [guessColor, setGuessColor] = useState(NEUTRAL_GUESS);
  const [results, setResults] = useState([]);

  const targetsRef = useRef([]);

  const totalScore = useMemo(() => {
    const sum = results.reduce((acc, item) => acc + item.score, 0);
    return Math.round(sum * 10) / 10;
  }, [results]);

  const currentResult = results[results.length - 1] ?? null;
  const dailyNumber = dailyDate ? getDailyNumber(dailyDate) : null;

  const startGame = useCallback((selectedDifficulty = 'easy') => {
    const nextTarget = generateTargetColor();
    clearActiveDailySession();
    targetsRef.current = [];
    setMode('solo');
    setDailyDate(null);
    setRoomCode(null);
    setIsDailyReadOnly(false);
    setDifficulty(selectedDifficulty);
    setRound(1);
    setTargetColor(nextTarget);
    setGuessColor({ ...NEUTRAL_GUESS });
    setResults([]);
    setPhase('memorize');
    setIsPlaying(true);
    return nextTarget;
  }, []);

  const startDaily = useCallback((overrideDate = null) => {
    const lockedDate = isValidUtcDateString(overrideDate)
      ? overrideDate
      : getUtcDateString();
    const colorSet = generateColorSet(getDailySeed(lockedDate), TOTAL_ROUNDS);

    try {
      const saved = getDailyResult(lockedDate);
      const resolved = resolveDailyResumeState(saved, colorSet, TOTAL_ROUNDS);

      targetsRef.current = colorSet;
      setMode('daily');
      setDifficulty('easy');
      setDailyDate(lockedDate);
      setRoomCode(null);
      setResults(resolved.results);
      setRound(resolved.round);
      setGuessColor({ ...NEUTRAL_GUESS });

      saveDailyResult(lockedDate, {
        results: resolved.results,
        totalScore: resolved.totalScore,
        completedAt: resolved.completedAt,
        activeRound: resolved.activeRound,
      });

      if (resolved.status === 'completed') {
        clearActiveDailySession();
        setIsDailyReadOnly(true);
        setTargetColor(colorSet[TOTAL_ROUNDS - 1]);
        setPhase('final');
        setIsPlaying(true);
        return { status: 'completed', target: null, date: lockedDate };
      }

      setActiveDailySession(lockedDate);
      const activeTarget = colorSet[resolved.round - 1] || colorSet[0];
      setIsDailyReadOnly(false);
      setTargetColor(activeTarget);
      setPhase('memorize');
      setIsPlaying(true);
      return { status: resolved.status, target: activeTarget, date: lockedDate };
    } catch {
      clearActiveDailySession();
      targetsRef.current = colorSet;
      setMode('daily');
      setDifficulty('easy');
      setDailyDate(lockedDate);
      setRoomCode(null);
      setResults([]);
      setRound(1);
      setGuessColor({ ...NEUTRAL_GUESS });
      setIsDailyReadOnly(false);
      setTargetColor(colorSet[0]);
      setPhase('memorize');
      setIsPlaying(true);
      return { status: 'started', target: colorSet[0], date: lockedDate };
    }
  }, []);

  const startRoomGame = useCallback(({ code, seed, difficulty: roomDiff }) => {
    const colorSet = generateColorSet(seed, TOTAL_ROUNDS);
    clearActiveDailySession();
    targetsRef.current = colorSet;
    setMode('room');
    setDifficulty(roomDiff === 'hard' ? 'hard' : 'easy');
    setDailyDate(null);
    setRoomCode(code);
    setIsDailyReadOnly(false);
    setRound(1);
    setTargetColor(colorSet[0]);
    setGuessColor({ ...NEUTRAL_GUESS });
    setResults([]);
    setPhase('memorize');
    setIsPlaying(true);
    return colorSet[0];
  }, []);

  const finishMemorize = useCallback(() => {
    setGuessColor({ ...NEUTRAL_GUESS });
    setPhase('recreate');
  }, []);

  const submitGuess = useCallback(() => {
    const normalizedGuess = normalizeHsb(guessColor);
    const { deltaE, score } = scoreRound(targetColor, normalizedGuess);
    const roundEntry = {
      round,
      target: targetColor,
      guess: normalizedGuess,
      deltaE,
      score,
    };
    const nextResults = [...results, roundEntry];
    const nextTotal =
      Math.round(nextResults.reduce((acc, item) => acc + item.score, 0) * 10) / 10;

    if (mode === 'daily' && dailyDate) {
      const isComplete = round >= TOTAL_ROUNDS;
      saveDailyResult(dailyDate, {
        results: nextResults,
        totalScore: nextTotal,
        completedAt: isComplete ? new Date().toISOString() : null,
        activeRound: null,
      });
      if (isComplete) {
        clearActiveDailySession();
      }
    } else if (mode === 'room' && roomCode) {
      const roundScores = nextResults.map((r) => r.score);
      const isRoomFinished = round >= TOTAL_ROUNDS;
      void import('../services/rooms').then(({ submitRoomProgress }) =>
        submitRoomProgress({
          code: roomCode,
          roundScores,
          totalScore: nextTotal,
          finished: isRoomFinished,
        })
      );
    } else if (mode === 'solo' && round >= TOTAL_ROUNDS) {
      saveSoloScore({
        date: new Date().toISOString(),
        difficulty,
        totalScore: nextTotal,
        grade: getLetterGrade(nextTotal),
      });
    }

    setGuessColor(normalizedGuess);
    setResults(nextResults);
    setPhase('result');
  }, [round, targetColor, guessColor, results, mode, dailyDate, roomCode, difficulty]);

  const nextRound = useCallback(() => {
    if (round >= TOTAL_ROUNDS) {
      if (mode === 'daily') {
        clearActiveDailySession();
        setIsDailyReadOnly(true);
      }
      setPhase('final');
      return null;
    }

    const nextRoundNum = round + 1;
    const nextTarget =
      mode === 'daily' || mode === 'room'
        ? targetsRef.current[nextRoundNum - 1]
        : generateTargetColor();

    if (mode === 'daily' && dailyDate) {
      const currentTotal =
        Math.round(results.reduce((acc, item) => acc + item.score, 0) * 10) / 10;
      saveDailyResult(dailyDate, {
        results,
        totalScore: currentTotal,
        completedAt: null,
        activeRound: nextRoundNum,
      });
      setActiveDailySession(dailyDate);
    }

    setRound(nextRoundNum);
    setTargetColor(nextTarget);
    setGuessColor({ ...NEUTRAL_GUESS });
    setPhase('memorize');
    return nextTarget;
  }, [round, mode, dailyDate, results]);

  const playAgain = useCallback(() => {
    return startGame(difficulty);
  }, [difficulty, startGame]);

  const goHome = useCallback(() => {
    clearActiveDailySession();
    setIsPlaying(false);
    setMode('solo');
    setDailyDate(null);
    setRoomCode(null);
    setIsDailyReadOnly(false);
    setPhase('memorize');
    setRound(1);
    setResults([]);
  }, []);

  return {
    isPlaying,
    mode,
    difficulty,
    dailyDate,
    dailyNumber,
    roomCode,
    isDailyReadOnly,
    memorizeSeconds: DIFFICULTY_SECONDS[mode === 'daily' ? 'easy' : difficulty],
    phase,
    round,
    totalRounds: TOTAL_ROUNDS,
    targetColor,
    guessColor,
    results,
    currentResult,
    totalScore,
    startGame,
    startDaily,
    startRoomGame,
    finishMemorize,
    setGuessColor,
    submitGuess,
    nextRound,
    playAgain,
    goHome,
  };
}
