import { useEffect, useState } from 'react';
import {
  MAX_NAME_LEN,
  sanitizePlayerName,
  validatePlayerName,
  saveStoredPlayerName,
} from '../utils/playerName';
import Modal from './Modal';

export default function NameModal({
  isOpen,
  initialName = '',
  title = 'Pick a name',
  subtitle = 'Shown on Daily leaderboard & Multiplayer rooms (2–16 chars).',
  onClose,
  onConfirm,
}) {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue(initialName);
    setError(null);
  }, [isOpen, initialName]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = validatePlayerName(value);
    if (!res.valid) {
      setError(res.error);
      return;
    }
    saveStoredPlayerName(res.clean);
    onConfirm?.(res.clean);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="pick-name-title"
      title={title}
      subtitle={subtitle}
      closeLabel="Close name prompt"
      maxWidthClass="max-w-sm"
    >
      <form onSubmit={handleSubmit}>
        <label htmlFor="player-name-input" className="block text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
          Nickname
        </label>
        <input
          id="player-name-input"
          data-autofocus="true"
          type="text"
          maxLength={MAX_NAME_LEN + 8}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder="Your nickname"
          className="mt-1.5 min-h-[44px] w-full rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--ink)] placeholder:text-[var(--muted)]"
        />
        {error && (
          <p role="alert" className="mt-2 text-[length:var(--text-xs)] text-[var(--danger)]">
            {error}
          </p>
        )}
        <p className="mt-2 text-[length:var(--text-xs)] text-[var(--muted)]">
          Preview: {sanitizePlayerName(value) || '—'}
        </p>

        <div className="mt-5 flex justify-end gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-4 py-2 text-[length:var(--text-xs)] font-medium text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="min-h-[44px] rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-5 py-2 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer"
          >
            Continue
          </button>
        </div>
      </form>
    </Modal>
  );
}
