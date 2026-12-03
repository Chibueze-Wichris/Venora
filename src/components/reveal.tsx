'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Scroll-reveal wrapper (PLAN §14). Progressive enhancement by design:
 * the server-rendered markup is fully visible, so no-JS visitors and the
 * HTML-only test harnesses see everything. After hydration, elements that
 * sit below the fold are hidden *before first paint* (useLayoutEffect) and
 * fade/slide in once — when they scroll into view.
 *
 * `prefers-reduced-motion: reduce` short-circuits everything: nothing is
 * ever hidden (belt-and-braces CSS override in globals.css targets the
 * `ven-reveal` class).
 */
export function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  /** Stagger in milliseconds once the element enters the viewport. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'hidden' | 'shown'>('idle');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    // Already on screen (hero, short viewports): never hide, never observe.
    if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) return;
    setState('hidden');
  }, []);

  useEffect(() => {
    if (state !== 'hidden') return;
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState('shown');
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [state]);

  const cls =
    state === 'hidden'
      ? 'ven-reveal opacity-0 translate-y-5'
      : state === 'shown'
        ? 'ven-reveal opacity-100 translate-y-0 transition-all duration-700 ease-out'
        : '';

  return (
    <div
      ref={ref}
      className={cls ? `${cls} ${className}` : className}
      style={state === 'shown' && delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}