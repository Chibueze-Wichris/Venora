import type { Config } from 'tailwindcss';

/**
 * Venora design tokens — derived from docs/design/stripe.design.md
 * (the "Stripe Inspired" DESIGN.md spec). Single source of truth for the
 * UI language. Rules of use live in AGENTS.md ("Design language").
 *
 * The dashboard semantic palette (good / warn / bad / mute) is a documented
 * extension: the Stripe spec's "Known Gaps" states error/success states live
 * in the dashboard product and were not captured, so we define them here in
 * the same visual register.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand (stripe.design.md)
        primary: '#533afd',
        'primary-deep': '#4434d4',
        'primary-press': '#2e2b8c',
        'primary-soft': '#665efd',
        'primary-subdued': '#b9b9f9',
        navy: '#1c1e54', // brand-dark-900
        ruby: '#ea2261',
        magenta: '#f96bee',
        sherbet: '#9b6829', // "lemon" token in the spec — warm sherbet stop
        // Surfaces
        canvas: '#ffffff',
        'canvas-soft': '#f6f9fc',
        'canvas-cream': '#f5e9d4',
        hairline: '#e3e8ee',
        'hairline-input': '#a8c3de',
        // Text
        ink: '#0d253d',
        'ink-secondary': '#273951',
        'ink-mute': '#64748d',
        'on-primary': '#ffffff',
        'shadow-blue': '#003770',
        // Dashboard semantic extension (documented gap in the spec)
        good: { ink: '#067647', bg: '#ecfdf3', line: '#abefc6' },
        warn: { ink: '#b54708', bg: '#fffaeb', line: '#fedf89' },
        bad: { ink: '#b42318', bg: '#fef3f2', line: '#fecdca' },
        mute: { ink: '#475467', bg: '#f2f4f7', line: '#e4e7ec' },
      },
      fontFamily: {
        sans: [
          'Inter',
          'sohne-var',
          "'SF Pro Display'",
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      borderRadius: {
        xs: '4px',
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        pill: '9999px',
      },
      letterSpacing: {
        'display-xxl': '-1.4px',
        'display-xl': '-0.96px',
        'display-lg': '-0.64px',
        'display-md': '-0.26px',
        'heading-lg': '-0.22px',
        'heading-md': '-0.2px',
        'body-tabular': '-0.42px',
        caption: '-0.39px',
        'micro-cap': '0.1px',
      },
      boxShadow: {
        lift1: 'rgba(0, 55, 112, 0.08) 0 1px 3px',
        lift2: 'rgba(0, 55, 112, 0.08) 0 8px 24px, rgba(0, 55, 112, 0.04) 0 2px 6px',
      },
      // Motion (PLAN §14). Everything is applied behind `motion-safe:` in
      // markup so prefers-reduced-motion visitors get an instant, static page.
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(18px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        // Gentle hover for floating product cards — 6s, ±7px.
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        // Slow parallax-ish drift for the mesh blobs (24s loop).
        'mesh-drift': {
          '0%, 100%': { transform: 'translateX(0) scale(1)' },
          '50%': { transform: 'translateX(-28px) scale(1.05)' },
        },
        // Barely-there breathing for the hero photograph.
        'ken-burns': {
          from: { transform: 'scale(1)' },
          to: { transform: 'scale(1.05)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fade-in 0.9s ease-out both',
        float: 'float 6s ease-in-out infinite',
        'mesh-drift': 'mesh-drift 24s ease-in-out infinite',
        'ken-burns': 'ken-burns 30s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
};

export default config;