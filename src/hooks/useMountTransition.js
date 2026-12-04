import { useEffect, useState } from 'react';

/**
 * Flips to true after first browser paint so CSS transitions run cleanly on mount.
 */
export function useMountTransition(active = true) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!active) {
      setEntered(false);
      return undefined;
    }

    let raf1 = 0;
    let raf2 = 0;
    setEntered(false);

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setEntered(true);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [active]);

  return entered;
}
