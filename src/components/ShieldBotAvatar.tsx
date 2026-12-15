import { motion } from 'motion/react';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface ShieldBotAvatarProps {
  size?: 'sm' | 'md';
}

export function ShieldBotAvatar({ size = 'sm' }: ShieldBotAvatarProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const dimensions = size === 'md' ? 'h-20 w-24' : 'h-11 w-12';

  const svgGraphic = (
    <svg
      viewBox="0 0 120 110"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <line
        x1="60"
        y1="6"
        x2="60"
        y2="16"
        stroke="#38BDF8"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="60" cy="5" r="4" fill="#38BDF8" />

      <rect
        x="30"
        y="16"
        width="60"
        height="38"
        rx="12"
        fill="#0F172A"
        stroke="#38BDF8"
        strokeWidth="2.5"
      />
      <rect x="38" y="24" width="44" height="20" rx="7" fill="#070B13" />

      {prefersReducedMotion ? (
        <>
          <ellipse cx="50" cy="34" rx="3.8" ry="4.2" fill="#38BDF8" />
          <ellipse cx="70" cy="34" rx="3.8" ry="4.2" fill="#38BDF8" />
        </>
      ) : (
        <>
          <motion.ellipse
            cx="50"
            cy="34"
            rx="3.8"
            ry="4.2"
            fill="#38BDF8"
            style={{ transformOrigin: '50px 34px' }}
            animate={{ scaleY: [1, 1, 0.18, 1, 1] }}
            transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.45, 0.5, 0.55, 1] }}
          />
          <motion.ellipse
            cx="70"
            cy="34"
            rx="3.8"
            ry="4.2"
            fill="#38BDF8"
            style={{ transformOrigin: '70px 34px' }}
            animate={{ scaleY: [1, 1, 0.18, 1, 1] }}
            transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.45, 0.5, 0.55, 1] }}
          />
        </>
      )}

      <rect
        x="24"
        y="58"
        width="72"
        height="42"
        rx="16"
        fill="#0F172A"
        stroke="#1E3A5F"
        strokeWidth="2"
      />

      {/* Hugging arms */}
      <path
        d="M24 72 C6 76, 8 98, 36 98"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M96 72 C114 76, 112 98, 84 98"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="7"
        strokeLinecap="round"
      />

      {/* Mini cyber shield held by ShieldBot */}
      <path
        d="M60 64 L76 70 V83 C76 92 68 99 60 103 C52 99 44 92 44 83 V70 Z"
        fill="#0284C7"
        stroke="#7DD3FC"
        strokeWidth="2"
      />
      <path
        d="M55 83 L59 87 L66 78"
        fill="none"
        stroke="#F8FAFC"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (prefersReducedMotion) {
    return (
      <div className={`relative flex shrink-0 items-center justify-center ${dimensions}`}>
        {svgGraphic}
      </div>
    );
  }

  return (
    <motion.div
      className={`relative flex shrink-0 items-center justify-center ${dimensions}`}
      animate={{ y: [0, -2.5, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      {svgGraphic}
    </motion.div>
  );
}
