import type { Config } from "tailwindcss";

/**
 * The token set from design/DESIGN-BRIEF.md, expressed once for the app.
 *
 * Colours are referenced through CSS variables (globals.css) so light and dark
 * are one class away and no component hard-codes a hex value. `champagne` is
 * reserved for verification and best-fit marks — using it elsewhere dilutes the
 * one signal it carries.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-raised": "rgb(var(--surface-raised) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        "ink-muted": "rgb(var(--ink-muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        cobalt: "rgb(var(--cobalt) / <alpha-value>)",
        "cobalt-hover": "rgb(var(--cobalt-hover) / <alpha-value>)",
        champagne: "rgb(var(--champagne) / <alpha-value>)",
        "champagne-tint": "rgb(var(--champagne-tint) / <alpha-value>)",
        "champagne-edge": "rgb(var(--champagne-edge) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        "success-tint": "rgb(var(--success-tint) / <alpha-value>)",
        warning: "rgb(var(--warning) / <alpha-value>)",
        "warning-tint": "rgb(var(--warning-tint) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        "danger-tint": "rgb(var(--danger-tint) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["clamp(2.5rem, 5vw, 4.25rem)", { lineHeight: "1.02", letterSpacing: "-0.02em" }],
        headline: ["clamp(1.875rem, 3vw, 2.75rem)", { lineHeight: "1.1", letterSpacing: "-0.015em" }],
        title: ["1.5rem", { lineHeight: "1.25", letterSpacing: "-0.01em" }],
        subtitle: ["1.125rem", { lineHeight: "1.4" }],
        body: ["1rem", { lineHeight: "1.6" }],
        small: ["0.875rem", { lineHeight: "1.5" }],
        caption: ["0.75rem", { lineHeight: "1.4", letterSpacing: "0.04em" }],
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "8px",
        md: "8px",
        lg: "12px",
        xl: "16px",
        "2xl": "24px",
        full: "999px",
      },
      spacing: { 18: "4.5rem", 22: "5.5rem", 26: "6.5rem", 30: "7.5rem" },
      maxWidth: { prose: "68ch", shell: "1200px" },
      boxShadow: {
        card: "0 1px 2px rgb(10 15 28 / 0.04), 0 8px 24px -12px rgb(10 15 28 / 0.12)",
        pop: "0 24px 64px -24px rgb(10 15 28 / 0.28)",
      },
      transitionTimingFunction: { standard: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    },
  },
  plugins: [],
};

export default config;
