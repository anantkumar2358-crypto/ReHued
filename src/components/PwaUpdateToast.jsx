import { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

export default function PwaUpdateToast() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const updateSwRef = useRef(null);

  useEffect(() => {
    if (
      import.meta.env.MODE === 'test' ||
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return undefined;
    }

    let cancelled = false;
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (cancelled) return;
        updateSwRef.current = registerSW({
          immediate: true,
          onNeedRefresh() {
            if (!cancelled) setNeedRefresh(true);
          },
        });
      })
      .catch(() => {
        // Ignore SW registration failures in unsupported environments
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] py-1.5 pr-1.5 pl-3 text-[length:var(--text-xs)] text-[var(--ink)]"
    >
      <span className="font-medium">Update available</span>
      <button
        type="button"
        onClick={() => updateSwRef.current?.(true)}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-3 py-1.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Reload</span>
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update notice"
        className="flex h-11 w-11 items-center justify-center rounded-[4px] text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)] cursor-pointer"
      >
        <X className="h-4 w-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
