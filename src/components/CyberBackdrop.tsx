export function CyberBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#030816]"
    >
      {/* Subtle deep-blue radial ambient illumination */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_75%_15%,rgba(14,165,233,0.22),transparent_65%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_88%_92%,rgba(37,99,235,0.24),transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_12%,rgba(56,189,248,0.12),transparent_40%)]" />

      {/* Sweeping electric-blue silk light curves inspired by reference artwork */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-75"
      >
        <defs>
          <linearGradient id="ribbonPrimary" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.48" />
            <stop offset="75%" stopColor="#2563EB" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ribbonSoft" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#1D4ED8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#030816" stopOpacity="0" />
          </linearGradient>
          <filter id="ribbonBlur">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        <path
          d="M 880 -40 C 1020 180, 900 420, 1210 620 C 1340 705, 1410 810, 1480 940"
          fill="none"
          stroke="url(#ribbonPrimary)"
          strokeWidth="44"
          filter="url(#ribbonBlur)"
        />
        <path
          d="M 940 -20 C 1060 200, 935 430, 1235 615 C 1355 690, 1405 795, 1465 920"
          fill="none"
          stroke="url(#ribbonPrimary)"
          strokeWidth="3.5"
        />
        <path
          d="M 1180 -60 C 990 190, 740 310, 620 560 C 520 760, 790 880, 1340 940"
          fill="none"
          stroke="url(#ribbonSoft)"
          strokeWidth="34"
          filter="url(#ribbonBlur)"
        />
        <path
          d="M 380 920 C 660 800, 980 790, 1450 865"
          fill="none"
          stroke="url(#ribbonPrimary)"
          strokeWidth="3"
        />
      </svg>

      {/* Subtle architectural cyber-grid */}
      <div className="bg-cyber-grid absolute inset-0 opacity-45" />
    </div>
  );
}
