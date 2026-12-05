import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(QUERY).matches
  );
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return undefined;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

// Smooth 0..1 easing used for the plane along the arc.
export const easeInOut = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

// Plane visibility over one loop: fades in, flies, fades out, then waits
// hidden. The loop restarts while the plane is invisible, so there is no jump.
export function planeFrame(elapsedMs, flightMs = 4200, restMs = 600) {
  const cycle = flightMs + restMs;
  const t = (elapsedMs % cycle) / flightMs;
  if (t >= 1) return { progress: 1, opacity: 0 };
  const fade = 0.12;
  const opacity = t < fade ? t / fade : t > 1 - fade ? (1 - t) / fade : 1;
  return { progress: easeInOut(t), opacity };
}
