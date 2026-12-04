import { Flame, Sparkles } from 'lucide-react';
import Modal from './Modal';

export default function DifficultyModal({ isOpen, onClose, onSelect }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="solo-difficulty-title"
      title="Solo difficulty"
      subtitle="Select memorize duration"
      closeLabel="Close difficulty picker"
      maxWidthClass="max-w-sm"
    >
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onSelect('easy')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-[4px] border border-[var(--line)] bg-[var(--bg)] p-4 text-left transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[var(--ink)]" strokeWidth={1.5} />
          <div>
            <span className="block font-display text-[length:var(--text-base)] font-bold text-[var(--ink)]">
              Easy
            </span>
            <span className="mt-0.5 block text-[length:var(--text-xs)] text-[var(--muted)] tabular-nums">
              5s memorize
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelect('hard')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-[4px] border border-[var(--line)] bg-[var(--bg)] p-4 text-left transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
        >
          <Flame className="h-4 w-4 text-[var(--ink)]" strokeWidth={1.5} />
          <div>
            <span className="block font-display text-[length:var(--text-base)] font-bold text-[var(--ink)]">
              Hard
            </span>
            <span className="mt-0.5 block text-[length:var(--text-xs)] text-[var(--muted)] tabular-nums">
              2s memorize
            </span>
          </div>
        </button>
      </div>
    </Modal>
  );
}
