import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import CustomCursor from './components/CustomCursor';
import DifficultyModal from './components/DifficultyModal';
import FinalScreen from './components/FinalScreen';
import HomeScreen from './components/HomeScreen';
import LiveSwatchBackground from './components/LiveSwatchBackground';
import MemorizeScreen from './components/MemorizeScreen';
import MorphStage from './components/MorphStage';
import NameModal from './components/NameModal';
import PwaUpdateToast from './components/PwaUpdateToast';
import RecreateScreen from './components/RecreateScreen';
import ResultScreen from './components/ResultScreen';
import TopBar from './components/TopBar';
import { useGame } from './hooks/useGame';
import { getViewportRect } from './hooks/useMorphSlot';
import { useReducedMotion } from './hooks/useReducedMotion';
import {
  getFirebaseState,
  initFirebaseAuth,
  subscribeFirebaseState,
} from './services/firebase';
import {
  clearActiveDailySession,
  getActiveDailySession,
  syncPendingDailyResults,
} from './services/scores';
import { HASH_BY_INFO_LABEL, INFO_LABEL_BY_HASH } from './data/homeData';
import { NEUTRAL_GUESS, hsbToCss, normalizeHsb } from './utils/color';
import { getUtcDateString } from './utils/daily';
import { getInitialMotionEnabled, saveMotionPreference } from './utils/motionPreference';
import { getLetterGrade } from './utils/scoring';
import {
  getInitialSoundEnabled,
  playGradeSound,
  playResultSound,
  playSubmitSound,
  saveSoundPreference,
} from './utils/sound';
import { applyTheme, getInitialTheme } from './utils/theme';
import { startMorphFrameLog } from './utils/morphDebug';
import {
  MORPH_EASE,
  buildHomeToMemorizeFrames,
  buildMemorizeToRecreateState,
  buildRecreateToResultAnimate,
  buildRecreateToResultSetup,
  buildResultToNextRoundTarget,
  makeHiddenSwatch,
} from './utils/morphPresets';
import { getStoredPlayerName } from './utils/playerName';
import { extractRoomCodeFromHash } from './utils/roomCode';

const CalibrateRoute = import.meta.env.DEV
  ? lazy(() => import('./components/CalibrateRoute'))
  : null;
const loadHighScoresModal = () => import('./components/HighScoresModal');
const loadMultiplayerModal = () => import('./components/MultiplayerModal');
const loadRoomLobbyScreen = () => import('./components/RoomLobbyScreen');
const loadInfoModal = () => import('./components/InfoModal');

const HighScoresModal = lazy(loadHighScoresModal);
const MultiplayerModal = lazy(loadMultiplayerModal);
const RoomLobbyScreen = lazy(loadRoomLobbyScreen);
const InfoModal = lazy(loadInfoModal);

export default function App() {
  const [hash, setHash] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [showSoloPicker, setShowSoloPicker] = useState(false);
  const [showHighScores, setShowHighScores] = useState(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState(false);
  const [infoSection, setInfoSection] = useState(() =>
    typeof window !== 'undefined' ? INFO_LABEL_BY_HASH[window.location.hash] || null : null
  );
  const [namePromptAction, setNamePromptAction] = useState(null); // null | 'multiplayer' | 'daily' | 'room-route'
  const [firebaseState, setFirebaseState] = useState(() => getFirebaseState());

  // Multiplayer room state
  const [roomData, setRoomData] = useState(null);
  const [roomPlayers, setRoomPlayers] = useState([]);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState(null);
  const [multiplayerBusy, setMultiplayerBusy] = useState(false);
  const [multiplayerError, setMultiplayerError] = useState(null);

  const [isExiting, setIsExiting] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [disableMorphTransitions, setDisableMorphTransitions] = useState(false);
  const [memorizeDelayMs, setMemorizeDelayMs] = useState(350);

  const reducedMotion = useReducedMotion();
  const [motionEnabled, setMotionEnabled] = useState(() =>
    getInitialMotionEnabled(reducedMotion)
  );
  const [soundEnabled, setSoundEnabled] = useState(() =>
    getInitialSoundEnabled()
  );
  const [roundBanner, setRoundBanner] = useState(null);
  const [warmedModals, setWarmedModals] = useState(() => ({
    multiplayer: false,
    highScores: false,
    info: Boolean(
      typeof window !== 'undefined' ? INFO_LABEL_BY_HASH[window.location.hash] : false
    ),
  }));
  const bannerTimerRef = useRef(0);
  const lastSoundPhaseKeyRef = useRef('');
  const game = useGame();

  const targetSwatchRef = useRef(null);
  const guessSwatchRef = useRef(null);
  const guessColorRef = useRef(game.guessColor);
  guessColorRef.current = game.guessColor;
  const slotsRef = useRef({
    recreateGuess: null,
    resultTarget: null,
    resultGuess: null,
  });

  const morphOwnerRef = useRef('home');
  const userTouchedGuessRef = useRef(false);
  const timersRef = useRef([]);
  const stopLoggerRef = useRef(null);

  const [targetSwatch, setTargetSwatch] = useState(() =>
    makeHiddenSwatch(getViewportRect())
  );
  const [guessSwatch, setGuessSwatch] = useState(() =>
    makeHiddenSwatch(getViewportRect())
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'ink' ? 'paper' : 'ink'));
  }, []);

  const toggleMotion = useCallback(() => {
    setMotionEnabled((prev) => {
      const next = !prev;
      saveMotionPreference(next);
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundPreference(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (showMultiplayerModal) {
      setWarmedModals((prev) => (prev.multiplayer ? prev : { ...prev, multiplayer: true }));
    }
  }, [showMultiplayerModal]);

  useEffect(() => {
    if (showHighScores) {
      setWarmedModals((prev) => (prev.highScores ? prev : { ...prev, highScores: true }));
    }
  }, [showHighScores]);

  useEffect(() => {
    if (infoSection) {
      setWarmedModals((prev) => (prev.info ? prev : { ...prev, info: true }));
    }
  }, [infoSection]);

  // Initialize anonymous Firebase Auth on app start
  useEffect(() => {
    const unsub = subscribeFirebaseState((next) => {
      setFirebaseState(next);
      if (!next.offline && next.uid) {
        void syncPendingDailyResults();
      }
    });
    void initFirebaseAuth();
    return unsub;
  }, []);

  // Prefetch lazy modal chunks during browser idle so opening any modal does not stutter
  useEffect(() => {
    if (import.meta.env.MODE === 'test' || typeof window === 'undefined') {
      return undefined;
    }
    const warmChunks = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void loadHighScoresModal();
      void loadMultiplayerModal();
      void loadInfoModal();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warmChunks, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timerId = window.setTimeout(warmChunks, 900);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const nextHash = window.location.hash;
      setHash(nextHash);
      setInfoSection(INFO_LABEL_BY_HASH[nextHash] || null);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn, delayMs) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
    return id;
  }, []);

  const beginDebugLog = useCallback((label) => {
    if (stopLoggerRef.current) {
      stopLoggerRef.current();
    }
    stopLoggerRef.current = startMorphFrameLog(
      label,
      () => targetSwatchRef.current,
      () => guessSwatchRef.current
    );
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      window.clearTimeout(bannerTimerRef.current);
      if (stopLoggerRef.current) stopLoggerRef.current();
    };
  }, [clearTimers]);

  // Trigger optional dry WebAudio cues on result / final screens
  useEffect(() => {
    if (!soundEnabled || !game.isPlaying) return;
    if (game.phase === 'result' && game.currentResult) {
      const key = `res-${game.round}-${game.currentResult.score}`;
      if (lastSoundPhaseKeyRef.current !== key) {
        lastSoundPhaseKeyRef.current = key;
        playResultSound(true, game.currentResult.score);
      }
    } else if (game.phase === 'final') {
      const key = `final-${game.totalScore}`;
      if (lastSoundPhaseKeyRef.current !== key) {
        lastSoundPhaseKeyRef.current = key;
        playGradeSound(true, getLetterGrade(game.totalScore));
      }
    }
  }, [soundEnabled, game.isPlaying, game.phase, game.round, game.currentResult, game.totalScore]);

  // Auto-resume an active Daily session across page reloads
  const didAutoResumeRef = useRef(false);
  useEffect(() => {
    if (didAutoResumeRef.current) return;
    didAutoResumeRef.current = true;
    if (import.meta.env.DEV && window.location.hash === '#/calibrate') return;
    if (extractRoomCodeFromHash(window.location.hash)) return;

    const activeDate = getActiveDailySession();
    if (!activeDate) return;

    // Clear stale past-day active sessions instead of auto-resuming yesterday's game
    if (activeDate !== getUtcDateString()) {
      clearActiveDailySession();
      return;
    }

    try {
      const outcome = game.startDaily(activeDate);
      const vp = getViewportRect();
      setGuessSwatch(makeHiddenSwatch(vp));

      if (outcome.status === 'completed' || !outcome.target) {
        morphOwnerRef.current = 'res-to-final';
        setTargetSwatch(makeHiddenSwatch(vp));
        return;
      }

      const delayMs = reducedMotion ? 150 : 350;
      setMemorizeDelayMs(delayMs);
      morphOwnerRef.current = 'mem';
      const frames = buildHomeToMemorizeFrames({
        viewportRect: vp,
        targetCss: hsbToCss(outcome.target),
        reducedMotion,
      });
      setTargetSwatch(frames.setup);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetSwatch(frames.animate);
        });
      });
    } catch {
      clearActiveDailySession();
      setIsExiting(false);
      setIsTransitioning(false);
    }
  }, [game, reducedMotion]);

  // Handle #/room/<code> route: prompt for name if missing, join room, subscribe players
  const routeRoomCode = extractRoomCodeFromHash(hash);

  useEffect(() => {
    if (!routeRoomCode || game.isPlaying) return undefined;

    const playerName = getStoredPlayerName();
    if (!playerName) {
      setNamePromptAction('room-route');
      return undefined;
    }

    if (!firebaseState.ready) {
      setRoomLoading(true);
      return undefined;
    }

    let active = true;
    setRoomLoading(true);
    setRoomError(null);

    void import('./services/rooms')
      .then(({ joinRoom }) => joinRoom({ code: routeRoomCode, playerName }))
      .then((res) => {
        if (!active) return;
        setRoomLoading(false);
        if (!res.ok) {
          setRoomData(null);
          setRoomError(res.error || 'Room unavailable.');
          return;
        }
        setRoomData(res.room);
        setRoomError(null);
      })
      .catch(() => {
        if (!active) return;
        setRoomLoading(false);
        setRoomError('Room unavailable.');
      });

    return () => {
      active = false;
    };
  }, [routeRoomCode, game.isPlaying, firebaseState.ready, firebaseState.uid, namePromptAction]);

  // Subscribe to live room players while in a room lobby or active room game
  const activeRoomCode = game.isPlaying && game.mode === 'room' ? game.roomCode : routeRoomCode;
  useEffect(() => {
    if (!activeRoomCode || !firebaseState.uid || firebaseState.offline) {
      return undefined;
    }
    if (!game.isPlaying && !roomData) return undefined;

    let cancelled = false;
    let unsub = () => {};

    void import('./services/rooms').then(({ subscribeRoomPlayers }) => {
      if (cancelled) return;
      unsub = subscribeRoomPlayers(
        activeRoomCode,
        (list) => setRoomPlayers(list),
        () => {}
      );
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeRoomCode, firebaseState.uid, firebaseState.offline, game.isPlaying, roomData]);

  // Keep viewport-sized swatches synced on window resize / orientation change
  useEffect(() => {
    const onResize = () => {
      const vp = getViewportRect();
      if (morphOwnerRef.current === 'mem' || morphOwnerRef.current === 'res-to-mem') {
        setDisableMorphTransitions(true);
        setTargetSwatch((prev) => ({ ...prev, rect: vp }));
        requestAnimationFrame(() => setDisableMorphTransitions(false));
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const handleSlotMeasure = useCallback(
    (slotKey, rect, isResize) => {
      slotsRef.current[slotKey] = rect;

      if (isResize) {
        setDisableMorphTransitions(true);
        if (
          slotKey === 'recreateGuess' &&
          (morphOwnerRef.current === 'mem-to-rec' || morphOwnerRef.current === 'rec')
        ) {
          setGuessSwatch((prev) => ({ ...prev, rect }));
          if (morphOwnerRef.current === 'mem-to-rec') {
            setTargetSwatch((prev) => ({ ...prev, rect }));
          }
        } else if (slotKey === 'resultTarget' && morphOwnerRef.current === 'res') {
          setTargetSwatch((prev) => ({ ...prev, rect }));
        } else if (slotKey === 'resultGuess' && morphOwnerRef.current === 'res') {
          setGuessSwatch((prev) => ({ ...prev, rect }));
        }
        requestAnimationFrame(() => setDisableMorphTransitions(false));
        return;
      }

      if (slotKey === 'recreateGuess' && morphOwnerRef.current === 'mem-to-rec') {
        const neutralCss = hsbToCss(NEUTRAL_GUESS);
        if (reducedMotion) {
          setTargetSwatch((prev) => ({
            ...prev,
            opacity: 0,
            transition: 'opacity 150ms ease',
          }));
          setGuessSwatch({
            rect,
            borderRadius: 0,
            backgroundColor: neutralCss,
            opacity: 0,
            scale: 1,
            zIndex: 2,
            showBorder: true,
            transition: 'none',
          });
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              setGuessSwatch((prev) => ({
                ...prev,
                opacity: 1,
                transition: 'opacity 150ms ease',
              }));
            });
          });
          morphOwnerRef.current = 'rec';
          return;
        }

        requestAnimationFrame(() => {
          setTargetSwatch(
            buildMemorizeToRecreateState({
              recreateRect: rect,
              neutralCss,
              reducedMotion: false,
            })
          );
        });

        scheduleTimer(() => {
          if (morphOwnerRef.current === 'mem-to-rec') {
            morphOwnerRef.current = 'rec';
            setGuessSwatch((prev) => ({
              ...prev,
              rect,
              borderRadius: 0,
              backgroundColor: hsbToCss(guessColorRef.current),
              opacity: 1,
              scale: 1,
              zIndex: 2,
              showBorder: true,
              transition: 'none',
            }));
            setTargetSwatch((prev) => ({
              ...prev,
              opacity: 0,
              zIndex: 1,
              transition: 'none',
            }));
          }
        }, 620);
      }

      if (
        (slotKey === 'resultTarget' || slotKey === 'resultGuess') &&
        morphOwnerRef.current === 'rec-to-res' &&
        slotsRef.current.resultTarget &&
        slotsRef.current.resultGuess &&
        game.currentResult
      ) {
        const resTarget = slotsRef.current.resultTarget;
        const resGuess = slotsRef.current.resultGuess;
        const targetCss = hsbToCss(game.currentResult.target);
        const guessCss = hsbToCss(game.currentResult.guess);

        const animated = buildRecreateToResultAnimate({
          resultTargetRect: resTarget,
          resultGuessRect: resGuess,
          targetCss,
          guessCss,
          reducedMotion,
        });

        if (reducedMotion) {
          setTargetSwatch({ ...animated.target, opacity: 0, transition: 'none' });
          setGuessSwatch({ ...animated.guess, opacity: 0, transition: 'none' });
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              setTargetSwatch(animated.target);
              setGuessSwatch(animated.guess);
            });
          });
          morphOwnerRef.current = 'res';
          setIsTransitioning(false);
          return;
        }

        requestAnimationFrame(() => {
          setTargetSwatch(animated.target);
          setGuessSwatch(animated.guess);
        });

        scheduleTimer(() => {
          morphOwnerRef.current = 'res';
          setIsTransitioning(false);
        }, 700);
      }
    },
    [game.currentResult, game.guessColor, reducedMotion, scheduleTimer]
  );

  const handleGuessChange = useCallback(
    (updater) => {
      userTouchedGuessRef.current = true;
      const next =
        typeof updater === 'function' ? updater(guessColorRef.current) : updater;
      guessColorRef.current = next;
      game.setGuessColor(next);
      const css = hsbToCss(next);
      if (morphOwnerRef.current === 'mem-to-rec') {
        setTargetSwatch((sw) => ({
          ...sw,
          backgroundColor: css,
          transition: sw.transition.replace(
            'background-color 250ms ease',
            'background-color 0ms'
          ),
        }));
      } else if (morphOwnerRef.current === 'rec') {
        setGuessSwatch((sw) => ({
          ...sw,
          backgroundColor: css,
          transition: 'none',
        }));
      }
    },
    [game]
  );

  const startDailyFlow = useCallback(() => {
    if (isTransitioning || isExiting) return;
    clearTimers();
    setIsExiting(true);
    setIsTransitioning(true);

    scheduleTimer(() => {
      setIsExiting(false);
      userTouchedGuessRef.current = false;

      let outcome;
      try {
        outcome = game.startDaily();
      } catch {
        clearActiveDailySession();
        setIsTransitioning(false);
        return;
      }

      const vp = getViewportRect();
      setGuessSwatch(makeHiddenSwatch(vp));

      if (outcome.status === 'completed' || !outcome.target) {
        morphOwnerRef.current = 'res-to-final';
        setTargetSwatch(makeHiddenSwatch(vp));
        setIsTransitioning(false);
        return;
      }

      const delayMs = reducedMotion ? 150 : 350;
      setMemorizeDelayMs(delayMs);
      morphOwnerRef.current = 'mem';
      const frames = buildHomeToMemorizeFrames({
        viewportRect: vp,
        targetCss: hsbToCss(outcome.target),
        reducedMotion,
      });

      setTargetSwatch(frames.setup);
      beginDebugLog('home->daily-memorize');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetSwatch(frames.animate);
        });
      });

      scheduleTimer(() => {
        setIsTransitioning(false);
      }, delayMs);
    }, 150);
  }, [beginDebugLog, clearTimers, game, isExiting, isTransitioning, reducedMotion, scheduleTimer]);

  const handleSelectMode = (mode) => {
    if (mode === 'solo') {
      setShowSoloPicker(true);
    } else if (mode === 'multiplayer') {
      setMultiplayerError(null);
      if (!getStoredPlayerName()) {
        setNamePromptAction('multiplayer');
      } else {
        setShowMultiplayerModal(true);
      }
    } else if (mode === 'daily') {
      if (!firebaseState.offline && !getStoredPlayerName()) {
        setNamePromptAction('daily');
      } else {
        startDailyFlow();
      }
    }
  };

  const handleNameConfirmed = (cleanName) => {
    const action = namePromptAction;
    setNamePromptAction(null);
    void syncPendingDailyResults();
    if (action === 'multiplayer') {
      setShowMultiplayerModal(true);
    } else if (action === 'daily') {
      startDailyFlow();
    } else if (action === 'room-route' && routeRoomCode) {
      setRoomLoading(true);
      void import('./services/rooms')
        .then(({ joinRoom }) => joinRoom({ code: routeRoomCode, playerName: cleanName }))
        .then((res) => {
          setRoomLoading(false);
          if (!res.ok) {
            setRoomData(null);
            setRoomError(res.error || 'Room unavailable.');
            return;
          }
          setRoomData(res.room);
          setRoomError(null);
        })
        .catch(() => {
          setRoomLoading(false);
          setRoomError('Room unavailable.');
        });
    }
  };

  const handleNameCancelled = () => {
    const action = namePromptAction;
    setNamePromptAction(null);
    if (action === 'daily') {
      // Allow playing Daily locally even if player skips picking a name
      startDailyFlow();
    } else if (action === 'room-route') {
      window.location.hash = '';
    }
  };

  const handleCreateRoom = async (difficulty) => {
    const hostName = getStoredPlayerName();
    if (!hostName) {
      setShowMultiplayerModal(false);
      setNamePromptAction('multiplayer');
      return;
    }
    setMultiplayerBusy(true);
    setMultiplayerError(null);
    let res;
    try {
      const { createRoom } = await import('./services/rooms');
      res = await createRoom({ difficulty, hostName });
    } catch {
      res = { ok: false, error: 'Could not create room.' };
    }
    setMultiplayerBusy(false);

    if (!res.ok) {
      setMultiplayerError(res.error || 'Could not create room.');
      return;
    }
    setShowMultiplayerModal(false);
    setRoomData(res.room);
    window.location.hash = `#/room/${res.room.code}`;
  };

  const handleJoinRoomCode = (code) => {
    setShowMultiplayerModal(false);
    setRoomError(null);
    window.location.hash = `#/room/${code}`;
  };

  const handleStartRoomGame = () => {
    if (!roomData || isTransitioning || isExiting) return;
    clearTimers();
    setIsExiting(true);
    setIsTransitioning(true);

    scheduleTimer(() => {
      setIsExiting(false);
      userTouchedGuessRef.current = false;
      const firstTarget = game.startRoomGame(roomData);
      const vp = getViewportRect();
      const delayMs = reducedMotion ? 150 : 350;

      setMemorizeDelayMs(delayMs);
      morphOwnerRef.current = 'mem';
      const frames = buildHomeToMemorizeFrames({
        viewportRect: vp,
        targetCss: hsbToCss(firstTarget),
        reducedMotion,
      });

      setGuessSwatch(makeHiddenSwatch(vp));
      setTargetSwatch(frames.setup);
      beginDebugLog('room-lobby->memorize');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetSwatch(frames.animate);
        });
      });

      scheduleTimer(() => setIsTransitioning(false), delayMs);
    }, 150);
  };

  const handleSelectDifficulty = (difficulty) => {
    if (isTransitioning || isExiting) return;
    clearTimers();
    setShowSoloPicker(false);
    setIsExiting(true);
    setIsTransitioning(true);

    scheduleTimer(() => {
      setIsExiting(false);
      userTouchedGuessRef.current = false;
      const nextTarget = game.startGame(difficulty);
      const vp = getViewportRect();
      const targetCss = hsbToCss(nextTarget);
      const delayMs = reducedMotion ? 150 : 350;

      setMemorizeDelayMs(delayMs);
      morphOwnerRef.current = 'mem';
      const frames = buildHomeToMemorizeFrames({
        viewportRect: vp,
        targetCss,
        reducedMotion,
      });

      setGuessSwatch(makeHiddenSwatch(vp));
      setTargetSwatch(frames.setup);
      beginDebugLog('home->memorize');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetSwatch(frames.animate);
        });
      });

      scheduleTimer(() => {
        setIsTransitioning(false);
      }, delayMs);
    }, 150);
  };

  const handleMemorizeComplete = useCallback(() => {
    clearTimers();
    userTouchedGuessRef.current = false;
    morphOwnerRef.current = 'mem-to-rec';
    beginDebugLog('memorize->recreate');
    game.finishMemorize();
  }, [beginDebugLog, clearTimers, game]);

  const handleSubmitGuess = () => {
    if (isTransitioning || isExiting) return;
    clearTimers();
    playSubmitSound(soundEnabled);
    setIsTransitioning(true);
    setIsExiting(true);

    const recreateRect = slotsRef.current.recreateGuess || getViewportRect();
    const normalizedGuess = normalizeHsb(guessColorRef.current);
    const targetCss = hsbToCss(game.targetColor);
    const guessCss = hsbToCss(normalizedGuess);

    if (!reducedMotion) {
      const setup = buildRecreateToResultSetup({
        recreateRect,
        targetCss,
        guessCss,
      });
      setTargetSwatch(setup.target);
      setGuessSwatch(setup.guess);
    }

    beginDebugLog('recreate->result');

    scheduleTimer(() => {
      setIsExiting(false);
      slotsRef.current.resultTarget = null;
      slotsRef.current.resultGuess = null;
      morphOwnerRef.current = 'rec-to-res';
      game.submitGuess();
    }, 200);
  };

  const handleNextRound = () => {
    if (isTransitioning || isExiting) return;
    clearTimers();
    setIsTransitioning(true);
    setIsExiting(true);

    const isFinal = game.round >= game.totalRounds;

    if (isFinal) {
      morphOwnerRef.current = 'res-to-final';
      beginDebugLog('result->final');

      if (reducedMotion) {
        setTargetSwatch((prev) => ({
          ...prev,
          opacity: 0,
          transition: 'opacity 150ms ease',
        }));
        setGuessSwatch((prev) => ({
          ...prev,
          opacity: 0,
          transition: 'opacity 150ms ease',
        }));
      } else {
        const shrinkFade = `transform 350ms ${MORPH_EASE}, opacity 350ms ease`;
        setTargetSwatch((prev) => ({
          ...prev,
          scale: 0.75,
          opacity: 0,
          transition: shrinkFade,
        }));
        setGuessSwatch((prev) => ({
          ...prev,
          scale: 0.75,
          opacity: 0,
          transition: shrinkFade,
        }));
      }

      scheduleTimer(() => {
        setIsExiting(false);
        game.nextRound();
        scheduleTimer(() => setIsTransitioning(false), 250);
      }, 150);
      return;
    }

    morphOwnerRef.current = 'res-to-mem';
    beginDebugLog('result->next-round');

    if (reducedMotion) {
      setGuessSwatch((prev) => ({
        ...prev,
        opacity: 0,
        transition: 'opacity 150ms ease',
      }));
      setTargetSwatch((prev) => ({
        ...prev,
        opacity: 0,
        transition: 'opacity 150ms ease',
      }));

      scheduleTimer(() => {
        setIsExiting(false);
        const newTarget = game.nextRound();
        const vp = getViewportRect();
        setMemorizeDelayMs(150);
        morphOwnerRef.current = 'mem';
        setTargetSwatch({
          rect: vp,
          borderRadius: 0,
          backgroundColor: hsbToCss(newTarget),
          opacity: 0,
          scale: 1,
          zIndex: 3,
          showBorder: false,
          transition: 'none',
        });
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTargetSwatch((prev) => ({
              ...prev,
              opacity: 1,
              transition: 'opacity 150ms ease',
            }));
          });
        });
        scheduleTimer(() => setIsTransitioning(false), 150);
      }, 150);
      return;
    }

    setGuessSwatch((prev) => ({
      ...prev,
      scale: 0.6,
      opacity: 0,
      transition: `transform 350ms ${MORPH_EASE}, opacity 300ms ease`,
    }));

    scheduleTimer(() => {
      setIsExiting(false);
      userTouchedGuessRef.current = false;
      const newTarget = game.nextRound();
      const vp = getViewportRect();
      setMemorizeDelayMs(700);
      morphOwnerRef.current = 'res-to-mem';

      window.clearTimeout(bannerTimerRef.current);
      setRoundBanner(game.round + 1);
      bannerTimerRef.current = window.setTimeout(() => {
        setRoundBanner(null);
      }, 300);

      requestAnimationFrame(() => {
        setTargetSwatch(
          buildResultToNextRoundTarget({
            viewportRect: vp,
            newTargetCss: hsbToCss(newTarget),
            reducedMotion: false,
          })
        );
      });

      scheduleTimer(() => {
        morphOwnerRef.current = 'mem';
        setIsTransitioning(false);
      }, 700);
    }, 150);
  };

  const handlePlayAgain = () => {
    if (isTransitioning || isExiting) return;
    clearTimers();
    setIsExiting(true);
    setIsTransitioning(true);

    scheduleTimer(() => {
      setIsExiting(false);
      userTouchedGuessRef.current = false;
      const nextTarget = game.playAgain();
      const vp = getViewportRect();
      const targetCss = hsbToCss(nextTarget);
      const delayMs = reducedMotion ? 150 : 350;

      setMemorizeDelayMs(delayMs);
      morphOwnerRef.current = 'mem';
      const frames = buildHomeToMemorizeFrames({
        viewportRect: vp,
        targetCss,
        reducedMotion,
      });
      setGuessSwatch(makeHiddenSwatch(vp));
      setTargetSwatch(frames.setup);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetSwatch(frames.animate);
        });
      });

      scheduleTimer(() => setIsTransitioning(false), delayMs);
    }, 150);
  };

  const handleHome = () => {
    setShowSoloPicker(false);
    setShowMultiplayerModal(false);
    if (import.meta.env.DEV && hash === '#/calibrate') {
      window.location.hash = '';
      return;
    }
    if (routeRoomCode && !game.isPlaying) {
      setRoomData(null);
      setRoomPlayers([]);
      setRoomError(null);
      window.location.hash = '';
      return;
    }
    if (!game.isPlaying || isExiting) return;
    clearTimers();
    setIsExiting(true);
    setIsTransitioning(true);

    setTargetSwatch((prev) => ({
      ...prev,
      opacity: 0,
      transition: 'opacity 150ms ease',
    }));
    setGuessSwatch((prev) => ({
      ...prev,
      opacity: 0,
      transition: 'opacity 150ms ease',
    }));

    scheduleTimer(() => {
      setIsExiting(false);
      setIsTransitioning(false);
      morphOwnerRef.current = 'home';
      setRoomData(null);
      setRoomPlayers([]);
      if (extractRoomCodeFromHash(window.location.hash)) {
        window.location.hash = '';
      }
      game.goHome();
    }, 150);
  };

  const handleOpenInfo = (label) => {
    if (!HASH_BY_INFO_LABEL[label]) return;
    setInfoSection(label);
    const targetHash = HASH_BY_INFO_LABEL[label];
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  };

  const handleCloseInfo = () => {
    setInfoSection(null);
    if (INFO_LABEL_BY_HASH[window.location.hash]) {
      window.location.hash = '';
    }
  };

  const isDevCalibrate = Boolean(CalibrateRoute) && import.meta.env.DEV && hash === '#/calibrate';
  const isRoomLobby = !isDevCalibrate && !game.isPlaying && Boolean(routeRoomCode);
  const isMemorizing = !isDevCalibrate && game.isPlaying && game.phase === 'memorize';
  const anyModalOpen = Boolean(
    showSoloPicker ||
      showHighScores ||
      showMultiplayerModal ||
      namePromptAction ||
      infoSection
  );
  const showLiveBackground =
    !isDevCalibrate &&
    !isRoomLobby &&
    (!game.isPlaying || game.phase === 'final');

  const roundCounter = isDevCalibrate
    ? 'Calibrate'
    : isRoomLobby
      ? `Room ${routeRoomCode}`
      : !game.isPlaying
        ? null
        : game.mode === 'daily'
          ? game.phase === 'final'
            ? `Daily #${game.dailyNumber}`
            : isMemorizing
              ? `Daily #${game.dailyNumber} • ${game.round} / ${game.totalRounds}`
              : `Daily #${game.dailyNumber} • Round ${game.round}/${game.totalRounds}`
          : game.mode === 'room'
            ? game.phase === 'final'
              ? `Room ${game.roomCode}`
              : isMemorizing
                ? `Room ${game.roomCode} • ${game.round} / ${game.totalRounds}`
                : `Room ${game.roomCode} • Round ${game.round}/${game.totalRounds}`
            : game.phase === 'final'
              ? 'Final'
              : isMemorizing
                ? `${game.round} / ${game.totalRounds}`
                : `Round ${game.round}/${game.totalRounds}`;

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--bg)] text-[var(--ink)]">
      {showLiveBackground && (
        <LiveSwatchBackground
          theme={theme}
          motionEnabled={motionEnabled}
          reducedMotion={reducedMotion}
          paused={anyModalOpen}
        />
      )}

      {!isDevCalibrate && (
        <MorphStage
          targetSwatch={targetSwatch}
          guessSwatch={guessSwatch}
          targetRef={targetSwatchRef}
          guessRef={guessSwatchRef}
          disableTransitions={disableMorphTransitions}
        />
      )}

      <TopBar
        roundCounter={roundCounter}
        runningTotal={game.isPlaying && game.phase === 'result' ? game.totalScore : null}
        theme={theme}
        motionEnabled={motionEnabled}
        soundEnabled={soundEnabled}
        showMotionToggle={showLiveBackground}
        onToggleTheme={toggleTheme}
        onToggleMotion={toggleMotion}
        onToggleSound={toggleSound}
        onHomeClick={handleHome}
        onHighScoresClick={() => setShowHighScores(true)}
        onPrefetchHighScores={() => void loadHighScoresModal()}
      />

      {isDevCalibrate && CalibrateRoute ? (
        <Suspense fallback={null}>
          <CalibrateRoute onExit={handleHome} />
        </Suspense>
      ) : isRoomLobby ? (
        <Suspense fallback={null}>
          <RoomLobbyScreen
            room={roomData}
            players={roomPlayers}
            currentUid={firebaseState.uid}
            loading={roomLoading}
            error={roomError}
            offline={firebaseState.offline}
            onStartGame={handleStartRoomGame}
            onGoHome={handleHome}
          />
        </Suspense>
      ) : (
        <>
          {!game.isPlaying && (
            <HomeScreen
              isExiting={isExiting}
              reducedMotion={reducedMotion}
              offline={firebaseState.offline}
              onSelectMode={handleSelectMode}
              onPrefetchMode={(mode) => {
                if (mode === 'multiplayer') void loadMultiplayerModal();
              }}
              onFooterLinkClick={handleOpenInfo}
              onPrefetchFooter={(label) => {
                if (HASH_BY_INFO_LABEL[label]) void loadInfoModal();
              }}
            />
          )}

          {game.isPlaying && game.phase === 'memorize' && (
            <MemorizeScreen
              key={`mem-${game.round}`}
              targetColor={game.targetColor}
              seconds={game.memorizeSeconds}
              round={game.round}
              colorFadeInMs={memorizeDelayMs}
              reducedMotion={reducedMotion}
              onComplete={handleMemorizeComplete}
            />
          )}

          {game.isPlaying && game.phase === 'recreate' && (
            <RecreateScreen
              key={`rec-${game.round}`}
              guessColor={game.guessColor}
              onChangeGuess={handleGuessChange}
              onSubmit={handleSubmitGuess}
              onSlotMeasure={handleSlotMeasure}
              isExiting={isExiting}
              isSubmitting={isTransitioning}
              reducedMotion={reducedMotion}
            />
          )}

          {game.isPlaying && game.phase === 'result' && game.currentResult && (
            <ResultScreen
              key={`res-${game.round}`}
              round={game.round}
              totalRounds={game.totalRounds}
              targetColor={game.currentResult.target}
              guessColor={game.currentResult.guess}
              deltaE={game.currentResult.deltaE}
              score={game.currentResult.score}
              totalScore={game.totalScore}
              onSlotMeasure={handleSlotMeasure}
              isExiting={isExiting}
              isAdvancing={isTransitioning}
              reducedMotion={reducedMotion}
              onNextRound={handleNextRound}
            />
          )}

          {game.isPlaying && game.phase === 'final' && (
            <FinalScreen
              mode={game.mode}
              dailyNumber={game.dailyNumber}
              roomCode={game.roomCode}
              roomPlayers={roomPlayers}
              currentUid={firebaseState.uid}
              results={game.results}
              totalScore={game.totalScore}
              isExiting={isExiting}
              reducedMotion={reducedMotion}
              onPlayAgain={handlePlayAgain}
              onGoHome={handleHome}
            />
          )}
        </>
      )}

      <DifficultyModal
        isOpen={showSoloPicker}
        onClose={() => setShowSoloPicker(false)}
        onSelect={handleSelectDifficulty}
      />
      {(showMultiplayerModal || warmedModals.multiplayer) && (
        <Suspense fallback={null}>
          <MultiplayerModal
            isOpen={showMultiplayerModal}
            offline={firebaseState.offline}
            busy={multiplayerBusy}
            error={multiplayerError}
            onClose={() => setShowMultiplayerModal(false)}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoomCode}
          />
        </Suspense>
      )}
      <NameModal
        isOpen={Boolean(namePromptAction)}
        initialName={getStoredPlayerName()}
        onClose={handleNameCancelled}
        onConfirm={handleNameConfirmed}
      />
      {(showHighScores || warmedModals.highScores) && (
        <Suspense fallback={null}>
          <HighScoresModal
            isOpen={showHighScores}
            offline={firebaseState.offline}
            onClose={() => setShowHighScores(false)}
          />
        </Suspense>
      )}
      {(infoSection || warmedModals.info) && (
        <Suspense fallback={null}>
          <InfoModal
            activeSection={infoSection}
            onSelectSection={handleOpenInfo}
            onClose={handleCloseInfo}
          />
        </Suspense>
      )}
      <PwaUpdateToast />
      {roundBanner !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          <div className="rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-5 py-2.5 font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Round {roundBanner}
          </div>
        </div>
      )}
      <CustomCursor modalOpen={anyModalOpen} />
    </div>
  );
}
