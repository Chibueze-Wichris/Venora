/**
 * Gradient mesh backdrop — the Stripe system's signature depth medium.
 * The spec is explicit: organic blurred blob shapes as SVG, never a flat
 * CSS gradient. Palette: cream / sherbet / lavender / indigo / ruby / magenta.
 */
export function MeshBackdrop({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 1440 300"
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="venora-mesh-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="52" />
        </filter>
        <linearGradient id="venora-mesh-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <mask id="venora-mesh-mask">
          <rect width="1440" height="300" fill="url(#venora-mesh-fade)" />
        </mask>
      </defs>
      <g
        filter="url(#venora-mesh-blur)"
        mask="url(#venora-mesh-mask)"
        opacity="0.6"
        className="motion-safe:animate-mesh-drift [transform-box:view-box] [transform-origin:50%_50%]"
      >
        <ellipse cx="90" cy="30" rx="280" ry="130" fill="#f5e9d4" />
        <ellipse cx="380" cy="0" rx="240" ry="120" fill="#9b6829" opacity="0.55" />
        <ellipse cx="640" cy="50" rx="260" ry="140" fill="#b9b9f9" />
        <ellipse cx="930" cy="10" rx="250" ry="130" fill="#533afd" opacity="0.8" />
        <ellipse cx="1210" cy="60" rx="240" ry="130" fill="#ea2261" opacity="0.55" />
        <ellipse cx="1420" cy="0" rx="200" ry="110" fill="#f96bee" opacity="0.45" />
      </g>
    </svg>
  );
}