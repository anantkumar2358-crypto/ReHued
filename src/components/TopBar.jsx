import { BarChart2, Layers, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { BRAND_NAME } from '../config/brand';

export default function TopBar({
  roundCounter = null,
  runningTotal = null,
  theme = 'paper',
  motionEnabled = true,
  soundEnabled = false,
  showMotionToggle = true,
  onToggleTheme,
  onToggleMotion,
  onToggleSound,
  onHomeClick,
  onHighScoresClick,
  onPrefetchHighScores,
}) {
  const isInk = theme === 'ink';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--line)] bg-[var(--bg)]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        {/* Top-left: Printed swatch mark + wordmark aligned cleanly with page container */}
        <button
          type="button"
          onClick={onHomeClick}
          aria-label={`${BRAND_NAME} Home`}
          className="flex min-h-[44px] -ml-2 items-center gap-2.5 rounded-[4px] px-2 text-left text-[var(--ink)] transition-transform duration-100 hover:bg-[var(--surface)] active:translate-y-[1px] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="grid h-5 w-5 shrink-0 grid-cols-2 grid-rows-2 border border-[var(--ink)]"
          >
            <span className="bg-[#D94F3D]" />
            <span className="bg-[#E5B82E]" />
            <span className="bg-[#2B6CB0]" />
            <span className="bg-[#C6F432]" />
          </span>
          <span className="font-display text-[length:var(--text-lg)] font-bold tracking-tight">
            {BRAND_NAME}
          </span>
        </button>

        {/* Top-right: Round/Total readout during play, or utility toggles + High Scores */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {roundCounter ? (
            <div className="flex items-center gap-2 tabular-nums">
              {runningTotal !== null && (
                <span className="hidden rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[length:var(--text-xs)] font-medium text-[var(--ink)] sm:inline-block">
                  Total {runningTotal.toFixed(1)} / 50
                </span>
              )}
              <div className="rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[length:var(--text-xs)] font-semibold tracking-wide text-[var(--ink)]">
                {roundCounter}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onHighScoresClick}
              onPointerEnter={onPrefetchHighScores}
              onFocus={onPrefetchHighScores}
              aria-label="High Scores"
              className="flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 sm:px-3 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-all duration-150 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
            >
              <BarChart2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="hidden md:inline">High Scores</span>
            </button>
          )}

          {showMotionToggle && onToggleMotion && (
            <button
              type="button"
              onClick={onToggleMotion}
              aria-pressed={motionEnabled}
              aria-label={`Motion: ${motionEnabled ? 'on' : 'off'}`}
              title={`Motion: ${motionEnabled ? 'on' : 'off'}`}
              className="flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-all duration-150 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
            >
              <Layers
                className={`h-4 w-4 shrink-0 ${motionEnabled ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}
                strokeWidth={1.5}
              />
              <span className="hidden lg:inline tabular-nums">
                Motion: {motionEnabled ? 'on' : 'off'}
              </span>
            </button>
          )}

          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={`Sound: ${soundEnabled ? 'on' : 'off'}`}
              title={`Sound: ${soundEnabled ? 'on' : 'off'}`}
              className="flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-all duration-150 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 shrink-0 text-[var(--ink)]" strokeWidth={1.5} />
              ) : (
                <VolumeX className="h-4 w-4 shrink-0 text-[var(--muted)]" strokeWidth={1.5} />
              )}
              <span className="hidden xl:inline tabular-nums">
                Sound: {soundEnabled ? 'on' : 'off'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isInk ? 'Switch to Paper light theme' : 'Switch to Ink dark theme'}
            title={isInk ? 'Paper theme' : 'Ink theme'}
            className="flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 sm:px-3 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-all duration-150 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
          >
            {isInk ? (
              <>
                <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span className="hidden sm:inline">Paper</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span className="hidden sm:inline">Ink</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
