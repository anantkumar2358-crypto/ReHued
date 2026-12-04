import { useEffect, useState } from 'react';
import { Flame, Sparkles, WifiOff } from 'lucide-react';
import { isValidRoomCode, normalizeRoomCode } from '../utils/roomCode';
import Modal from './Modal';

export default function MultiplayerModal({
  isOpen,
  offline = false,
  busy = false,
  error = null,
  onClose,
  onCreateRoom,
  onJoinRoom,
}) {
  const [difficulty, setDifficulty] = useState('easy');
  const [joinCode, setJoinCode] = useState('');
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setLocalError(null);
  }, [isOpen]);

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleaned)) {
      setLocalError('Enter a valid 6-character code (no 0, O, 1, I).');
      return;
    }
    setLocalError(null);
    onJoinRoom?.(cleaned);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="multiplayer-modal-title"
      title="Multiplayer"
      subtitle="Shared 5-color seed via 6-character room code"
      closeLabel="Close multiplayer modal"
      maxWidthClass="max-w-sm"
    >
      {offline && (
        <div className="mb-4 flex items-center gap-2 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[length:var(--text-xs)] text-[var(--ink)]">
          <WifiOff className="h-4 w-4 shrink-0 text-[var(--muted)]" strokeWidth={1.5} />
          <span>Offline — Multiplayer requires an online Firebase connection.</span>
        </div>
      )}

      {/* Create Game */}
      <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] p-4">
        <p className="text-[length:var(--text-xs)] font-bold uppercase tracking-wider text-[var(--ink)]">
          Host a room
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDifficulty('easy')}
            aria-pressed={difficulty === 'easy'}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border px-3 py-2 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
              difficulty === 'easy'
                ? 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]'
                : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Easy (5s)</span>
          </button>

          <button
            type="button"
            onClick={() => setDifficulty('hard')}
            aria-pressed={difficulty === 'hard'}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border px-3 py-2 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
              difficulty === 'hard'
                ? 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)]'
                : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Hard (2s)</span>
          </button>
        </div>

        <button
          type="button"
          disabled={offline || busy}
          onClick={() => onCreateRoom?.(difficulty)}
          className="mt-3 min-h-[44px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-4 py-2 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 cursor-pointer"
        >
          {busy ? 'Creating...' : 'Create game'}
        </button>
      </div>

      {/* Join existing room */}
      <form onSubmit={handleJoinSubmit} className="mt-4">
        <label
          htmlFor="join-room-code"
          className="block text-[length:var(--text-xs)] font-bold uppercase tracking-wider text-[var(--ink)]"
        >
          Join by code
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="join-room-code"
            type="text"
            maxLength={6}
            value={joinCode}
            onChange={(e) => {
              setJoinCode(normalizeRoomCode(e.target.value));
              setLocalError(null);
            }}
            placeholder="AB23CD"
            className="min-h-[44px] flex-1 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[length:var(--text-sm)] font-bold tracking-widest text-[var(--ink)] uppercase placeholder:text-[var(--muted)]"
          />
          <button
            type="submit"
            disabled={offline || busy}
            className="min-h-[44px] rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-5 py-2 text-[length:var(--text-xs)] font-bold text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] disabled:opacity-45 cursor-pointer"
          >
            Join
          </button>
        </div>
        {(localError || error) && (
          <p role="alert" className="mt-2 text-[length:var(--text-xs)] text-[var(--danger)]">
            {localError || error}
          </p>
        )}
      </form>
    </Modal>
  );
}
