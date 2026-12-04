import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const EXIT_MS = 140;

export default function Modal({
  isOpen,
  onClose,
  titleId,
  title,
  subtitle = null,
  headerBadge = null,
  closeLabel = 'Close dialog',
  maxWidthClass = 'max-w-md',
  children,
}) {
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(isOpen);
  const [shown, setShown] = useState(false);

  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      if (reducedMotion) {
        setShown(true);
        return undefined;
      }
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setShown(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setShown(false);
    if (!rendered) return undefined;
    if (reducedMotion) {
      setRendered(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, rendered, reducedMotion]);

  useEffect(() => {
    if (!isOpen || !rendered || typeof document === 'undefined') return undefined;

    const previouslyFocused = document.activeElement;
    const panel = panelRef.current;

    const focusInitial = () => {
      if (!panel) return;
      const autoFocusTarget = panel.querySelector('[data-autofocus="true"]');
      if (autoFocusTarget instanceof HTMLElement) {
        autoFocusTarget.focus({ preventScroll: true });
        return;
      }
      // Focus the dialog container so keyboard Tab stays trapped without flashing a ring on [X] on mouse clicks
      panel.focus({ preventScroll: true });
    };

    const rafId = window.requestAnimationFrame(focusInitial);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab' && panel) {
        const focusables = Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
          (el) => el instanceof HTMLElement && el.offsetParent !== null
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === panel)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, rendered]);

  if (!rendered) return null;

  const isVisible = isOpen && shown;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => onClose?.()}
      style={{
        backgroundColor: 'var(--overlay)',
        opacity: isVisible ? 1 : 0,
        transition: reducedMotion ? 'none' : 'opacity 140ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          opacity: isVisible ? 1 : 0,
          transform: reducedMotion
            ? 'none'
            : isVisible
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, 8px, 0) scale(0.985)',
          transition: reducedMotion
            ? 'none'
            : 'opacity 150ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`flex max-h-[88dvh] w-full ${maxWidthClass} flex-col rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)] outline-none focus:outline-none focus-visible:outline-none focus-visible:shadow-none sm:p-6`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={titleId}
                className="font-display text-[length:var(--text-lg)] font-bold tracking-tight text-[var(--ink)]"
              >
                {title}
              </h2>
              {headerBadge}
            </div>
            {subtitle && (
              <p className="mt-1 text-[length:var(--text-xs)] text-[var(--muted)]">
                {subtitle}
              </p>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
