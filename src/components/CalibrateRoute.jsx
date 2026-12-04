import { useEffect, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { ALL_CALIBRATION_PAIRS, shufflePairs } from '../data/calibrationPairs';
import { hsbToCss } from '../utils/color';

const STORAGE_KEY = 'dialed_gg_calibration_ratings_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        Array.isArray(parsed.order) &&
        parsed.order.length === ALL_CALIBRATION_PAIRS.length &&
        parsed.ratings &&
        typeof parsed.ratings === 'object'
      ) {
        return {
          order: parsed.order,
          ratings: parsed.ratings,
          index: Number.isInteger(parsed.index) ? parsed.index : 0,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }

  return {
    order: shufflePairs(ALL_CALIBRATION_PAIRS).map((p) => p.id),
    ratings: {},
    index: 0,
  };
}

export default function CalibrateRoute({ onExit }) {
  const [state, setState] = useState(loadInitialState);
  const [copiedJson, setCopiedJson] = useState(false);

  const pairMap = new Map(ALL_CALIBRATION_PAIRS.map((p) => [p.id, p]));
  const orderedPairs = state.order.map((id) => pairMap.get(id)).filter(Boolean);
  const currentIndex = Math.max(0, Math.min(orderedPairs.length - 1, state.index));
  const currentPair = orderedPairs[currentIndex];
  const currentValue = state.ratings[currentPair.id] ?? 5;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const setRating = (val) => {
    const num = Math.round(Number(val) * 10) / 10;
    setState((prev) => ({
      ...prev,
      ratings: {
        ...prev.ratings,
        [currentPair.id]: num,
      },
    }));
  };

  const handleStep = (delta) => {
    setState((prev) => {
      const nextRating =
        prev.ratings[currentPair.id] !== undefined
          ? prev.ratings[currentPair.id]
          : currentValue;
      return {
        ...prev,
        ratings: {
          ...prev.ratings,
          [currentPair.id]: nextRating,
        },
        index: Math.max(0, Math.min(orderedPairs.length - 1, prev.index + delta)),
      };
    });
  };

  const handleExportJson = async () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalPairs: orderedPairs.length,
      ratedCount: Object.keys(state.ratings).length,
      items: orderedPairs.map((pair) => ({
        id: pair.id,
        category: pair.category,
        target: pair.target,
        guess: pair.guess,
        rating: state.ratings[pair.id] ?? null,
      })),
    };

    const json = JSON.stringify(payload, null, 2);

    // Download JSON file
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dialed-calibration-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Also copy to clipboard for quick pasting
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(json);
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const handleReset = () => {
    const fresh = {
      order: shufflePairs(ALL_CALIBRATION_PAIRS).map((p) => p.id),
      ratings: {},
      index: 0,
    };
    setState(fresh);
  };

  const ratedCount = Object.keys(state.ratings).length;

  return (
    <main className="relative z-20 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-6 text-center sm:px-6">
      <div className="flex w-full items-center justify-between text-xs text-[#8e8e93]">
        <span className="rounded-full border border-white/12 bg-[#111114] px-3 py-1 font-semibold text-white">
          Dev Calibration ({currentIndex + 1}/{orderedPairs.length})
        </span>
        <span className="tabular-nums">
          Rated: {ratedCount}/{orderedPairs.length}
        </span>
      </div>

      {/* Swatch pair (HSB values and Delta E intentionally hidden while rating) */}
      <div className="mt-6 grid w-full grid-cols-2 gap-3 sm:gap-5">
        <div className="flex flex-col items-center gap-2">
          <div
            style={{ backgroundColor: hsbToCss(currentPair.target) }}
            className="aspect-square w-full max-h-[220px] rounded-[28px] border border-white/12"
          />
          <span className="text-xs font-bold text-white">Target</span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div
            style={{ backgroundColor: hsbToCss(currentPair.guess) }}
            className="aspect-square w-full max-h-[220px] rounded-[28px] border border-white/12"
          />
          <span className="text-xs font-bold text-white">Guess</span>
        </div>
      </div>

      {/* Rating slider */}
      <div className="mt-7 w-full max-w-md rounded-[24px] border border-white/12 bg-[#111114] p-5">
        <label
          htmlFor="closeness-slider"
          className="block text-xs font-medium text-[#d4d4d8] sm:text-sm"
        >
          How close is the guess? (10 = same color)
        </label>

        <div className="mt-3 text-3xl font-extrabold text-white tabular-nums">
          {currentValue.toFixed(1)}
        </div>

        <input
          id="closeness-slider"
          type="range"
          min={0}
          max={10}
          step={0.1}
          value={currentValue}
          onChange={(e) => setRating(e.target.value)}
          className="mt-4 w-full accent-white cursor-pointer"
        />

        <div className="mt-1 flex justify-between text-[11px] text-[#7c7c85]">
          <span>0 (unrelated)</span>
          <span>5 (mid)</span>
          <span>10 (identical)</span>
        </div>
      </div>

      {/* Navigation & export controls */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => handleStep(-1)}
          className="rounded-full border border-white/20 bg-[#111114] px-5 py-2.5 text-xs font-bold text-white transition hover:border-white/40 disabled:opacity-40 cursor-pointer"
        >
          Back
        </button>

        <button
          type="button"
          onClick={() => handleStep(1)}
          disabled={currentIndex === orderedPairs.length - 1}
          className="rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black transition hover:bg-[#e4e4e7] disabled:opacity-40 cursor-pointer"
        >
          Next
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-5 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 cursor-pointer"
        >
          {copiedJson ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Exported + Copied!</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="rounded-full border border-white/12 bg-black px-4 py-2.5 text-xs text-[#8e8e93] transition hover:text-white cursor-pointer"
        >
          Reshuffle
        </button>

        <button
          type="button"
          onClick={onExit}
          className="rounded-full border border-white/12 bg-black px-4 py-2.5 text-xs text-[#8e8e93] transition hover:text-white cursor-pointer"
        >
          Exit
        </button>
      </div>
    </main>
  );
}
