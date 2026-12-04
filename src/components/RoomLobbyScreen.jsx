import { useState } from 'react';
import { Check, Copy, Play, Users, WifiOff } from 'lucide-react';

export default function RoomLobbyScreen({
  room,
  players = [],
  currentUid = null,
  loading = false,
  error = null,
  offline = false,
  onStartGame,
  onGoHome,
}) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined' && room
      ? `${window.location.origin}${window.location.pathname}#/room/${room.code}`
      : '';

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (loading) {
    return (
      <main className="relative z-20 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 text-center">
        <p className="text-[length:var(--text-xs)] text-[var(--muted)]">
          Joining room...
        </p>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="relative z-20 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-6">
          {offline && (
            <WifiOff
              className="mx-auto mb-3 h-5 w-5 text-[var(--muted)]"
              strokeWidth={1.5}
            />
          )}
          <h1 className="font-display text-[length:var(--text-lg)] font-bold text-[var(--ink)]">
            Room unavailable
          </h1>
          <p className="mt-2 text-[length:var(--text-xs)] text-[var(--muted)]">
            {error || 'Could not load room.'}
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-6 min-h-[44px] rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-6 py-2 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="relative z-20 mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-6 text-center sm:px-6">
      <div className="w-full rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
          <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>
            {players.length} {players.length === 1 ? 'player' : 'players'}
          </span>
        </span>

        <h1 className="font-display mt-3 text-[length:var(--text-xl)] font-extrabold tracking-widest text-[var(--ink)] sm:text-4xl">
          {room.code}
        </h1>
        <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)] capitalize">
          {room.difficulty} ({room.difficulty === 'hard' ? '2s' : '5s'}) · Self-paced
        </p>

        {/* Shareable link */}
        <div className="mt-5 flex items-center gap-2 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] p-1.5">
          <span className="flex-1 truncate px-2 text-left text-[length:var(--text-xs)] text-[var(--muted)]">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[length:var(--text-xs)] font-bold text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Copy link</span>
              </>
            )}
          </button>
        </div>

        {/* Player list */}
        <ul className="mt-5 space-y-1.5 text-left">
          {players.map((p) => (
            <li
              key={p.uid}
              className={`flex items-center justify-between rounded-[4px] border px-3 py-2.5 text-[length:var(--text-xs)] ${
                p.uid === currentUid
                  ? 'border-[var(--ink)] bg-[var(--bg)] text-[var(--ink)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]'
              }`}
            >
              <span className="font-bold">
                {p.name}
                {p.uid === currentUid && (
                  <span className="ml-1.5 font-normal text-[var(--muted)]">
                    (you)
                  </span>
                )}
              </span>
              <span className="text-[var(--muted)] tabular-nums">
                {p.finished ? `${p.totalScore.toFixed(1)} / 50` : 'Ready'}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStartGame}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-6 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer"
          >
            <Play className="h-4 w-4" strokeWidth={1.5} />
            <span>Start game</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-5 py-2.5 text-[length:var(--text-xs)] font-medium text-[var(--muted)] transition-colors duration-150 hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
          >
            Home
          </button>
        </div>
      </div>
    </main>
  );
}
