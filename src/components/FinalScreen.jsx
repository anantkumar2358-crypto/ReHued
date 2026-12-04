import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Clock, Share2, Users } from 'lucide-react';
import { useMountTransition } from '../hooks/useMountTransition';
import { NEUTRAL_GUESS, formatHsb, hsbToCss } from '../utils/color';
import { getContrastTextColor } from '../utils/contrast';
import {
  buildDailyShareText,
  formatUtcMidnightCountdown,
} from '../utils/daily';
import { buildShareText, getLetterGrade } from '../utils/scoring';
import { getShareUrl } from '../utils/siteUrl';
import GradeStamp from './GradeStamp';

export default function FinalScreen({
  mode = 'solo',
  dailyNumber = null,
  roomCode = null,
  roomPlayers = [],
  currentUid = null,
  results,
  totalScore,
  isExiting = false,
  reducedMotion = false,
  onPlayAgain,
  onGoHome,
}) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(() => formatUtcMidnightCountdown());
  const entered = useMountTransition(true);
  const visible = entered && !isExiting;
  const toastTimerRef = useRef(null);

  const safeResults = Array.isArray(results) ? results : [];
  const safeTotalScore = Number.isFinite(totalScore) ? totalScore : 0;
  const grade = getLetterGrade(safeTotalScore);
  const isDaily = mode === 'daily';
  const isRoom = mode === 'room';

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isDaily) return undefined;
    setCountdown(formatUtcMidnightCountdown());
    const id = window.setInterval(() => {
      setCountdown(formatUtcMidnightCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isDaily]);

  const showCopiedToast = () => {
    setCopied(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setCopied(false);
    }, 2200);
  };

  const copyFallback = async (text) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  };

  const handleShare = async () => {
    const shareUrl = getShareUrl();
    const shareText = isDaily
      ? buildDailyShareText(
          dailyNumber ?? 1,
          safeResults,
          safeTotalScore,
          shareUrl
        )
      : buildShareText(safeResults, safeTotalScore, shareUrl);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: shareText });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await copyFallback(shareText);
      showCopiedToast();
    } catch {
      // Clipboard blocked; ignore silently
    }
  };

  const waitingCount = isRoom
    ? roomPlayers.filter((p) => !p.finished).length
    : 0;

  return (
    <main
      style={{
        transition: `opacity ${isExiting || reducedMotion ? 150 : 220}ms cubic-bezier(0.65, 0, 0.35, 1)`,
      }}
      className={`relative z-20 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Editorial summary header card */}
      <section className="flex flex-col gap-6 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isDaily && dailyNumber !== null && (
                <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] font-semibold text-[var(--ink)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--muted)]" strokeWidth={1.5} />
                  <span>Daily #{dailyNumber}</span>
                </div>
              )}

              {isRoom && roomCode && (
                <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] font-semibold text-[var(--ink)]">
                  <Users className="h-3.5 w-3.5 text-[var(--muted)]" strokeWidth={1.5} />
                  <span>Room {roomCode}</span>
                </div>
              )}

              {!isDaily && !isRoom && (
                <div className="inline-flex items-center rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Solo run
                </div>
              )}

              {isDaily && (
                <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] text-[var(--ink)] tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[var(--muted)]" strokeWidth={1.5} />
                  <span>Next daily in {countdown}</span>
                </div>
              )}
            </div>

            <div className="font-display mt-1 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-[length:var(--text-2xl)] font-extrabold tracking-tight text-[var(--ink)] sm:text-6xl">
                {safeTotalScore.toFixed(1)}
              </span>
              <span className="text-xl font-bold text-[var(--muted)] sm:text-2xl">
                / 50
              </span>
            </div>
          </div>

          <GradeStamp
            grade={grade}
            animate={true}
            reducedMotion={reducedMotion}
            size="lg"
          />
        </div>

        {/* Five round specimen chips (original above guess, 0px swatch radius, HSB + score underneath) */}
        <section
          aria-label="Round breakdown"
          className="grid w-full grid-cols-5 border border-[var(--line)] bg-[var(--bg)]"
        >
          {safeResults.map((item, idx) => {
            const roundNum = item?.round ?? idx + 1;
            const target = item?.target || NEUTRAL_GUESS;
            const guess = item?.guess || NEUTRAL_GUESS;
            const roundScore = Number.isFinite(item?.score) ? item.score : 0;
            return (
              <div
                key={roundNum}
                className={`flex flex-col ${idx > 0 ? 'border-l border-[var(--line)]' : ''}`}
              >
                <div
                  title={`Round ${roundNum} original (${formatHsb(target)})`}
                  style={{
                    backgroundColor: hsbToCss(target),
                    color: getContrastTextColor(target),
                    borderRadius: 0,
                  }}
                  className="flex h-16 w-full items-start justify-start p-2 text-[10px] font-semibold uppercase tabular-nums sm:h-24"
                >
                  0{roundNum}
                </div>
                <div
                  title={`Round ${roundNum} guess (${formatHsb(guess)})`}
                  style={{
                    backgroundColor: hsbToCss(guess),
                    color: getContrastTextColor(guess),
                    borderRadius: 0,
                  }}
                  className="flex h-16 w-full items-end justify-start border-t border-[var(--line)] p-2 text-[10px] opacity-95 sm:h-24"
                >
                  <span className="hidden truncate tabular-nums sm:inline">
                    {formatHsb(guess)}
                  </span>
                </div>
                <div className="border-t border-[var(--line)] bg-[var(--surface)] px-2 py-2.5 text-center text-[length:var(--text-xs)] font-bold text-[var(--ink)] tabular-nums">
                  {roundScore.toFixed(1)}
                </div>
              </div>
            );
          })}
        </section>

        {/* Live Multiplayer scoreboard */}
        {isRoom && (
          <section
            aria-label="Room scoreboard"
            className="w-full rounded-[4px] border border-[var(--line)] bg-[var(--bg)] p-4 text-left"
          >
            <div className="flex items-center justify-between text-[length:var(--text-xs)]">
              <span className="font-bold uppercase tracking-wider text-[var(--ink)]">
                Scoreboard
              </span>
              <span className="text-[var(--muted)]">
                {waitingCount > 0
                  ? `Waiting for ${waitingCount} ${waitingCount === 1 ? 'player' : 'players'}...`
                  : 'All players finished'}
              </span>
            </div>

            <ul className="mt-3 space-y-1.5">
              {roomPlayers.map((p, idx) => {
                const isOwn = currentUid && p.uid === currentUid;
                return (
                  <li
                    key={p.uid}
                    className={`flex items-center justify-between rounded-[4px] border px-3 py-2 text-[length:var(--text-xs)] ${
                      isOwn
                        ? 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      <span className="text-[var(--muted)] tabular-nums">
                        #{idx + 1}
                      </span>
                      <span>
                        {p.name}
                        {isOwn && (
                          <span className="ml-1 font-normal text-[var(--muted)]">
                            (you)
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {p.finished ? (
                        <strong>{p.totalScore.toFixed(1)} / 50</strong>
                      ) : (
                        <span className="text-[var(--muted)]">
                          Playing ({p.roundScores.length}/5)
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-6 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-all duration-100 hover:opacity-90 active:translate-y-[1px] cursor-pointer"
          >
            <Share2 className="h-4 w-4" strokeWidth={1.5} />
            <span>Share result</span>
          </button>

          {!isDaily && !isRoom && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[44px] rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-5 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--ink)] transition-all duration-100 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
            >
              Play again
            </button>
          )}

          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-5 py-2.5 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-all duration-100 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
          >
            Home
          </button>
        </div>
      </section>

      {/* Copied toast */}
      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] px-4 py-2 text-[length:var(--text-xs)] font-bold text-[var(--ink)]"
        >
          <Check className="h-4 w-4" strokeWidth={1.5} />
          <span>Copied</span>
        </div>
      )}
    </main>
  );
}
