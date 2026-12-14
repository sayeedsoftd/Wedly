export function InvitationMotif({ motif = 'arch-crest', primaryColor = '#6D1A36', secondaryColor = '#D4AF37', className = 'w-20 h-20' }) {
  switch (motif) {
    case 'alpana-lotus':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="60" cy="60" r="50" stroke={secondaryColor} strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx="60" cy="60" r="38" stroke={primaryColor} strokeWidth="1.2" />
          <path d="M60 22 C72 40, 72 58, 60 72 C48 58, 48 40, 60 22 Z" fill={primaryColor} fillOpacity="0.14" stroke={primaryColor} strokeWidth="1.5" />
          <path d="M60 72 C44 64, 30 50, 28 36 C42 38, 54 50, 60 72 Z" fill={secondaryColor} fillOpacity="0.22" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M60 72 C76 64, 90 50, 92 36 C78 38, 66 50, 60 72 Z" fill={secondaryColor} fillOpacity="0.22" stroke={secondaryColor} strokeWidth="1.4" />
          <circle cx="60" cy="84" r="4" fill={primaryColor} />
        </svg>
      )
    case 'mughal-jharokha':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M22 102 V56 C22 36, 40 24, 60 16 C80 24, 98 36, 98 56 V102" stroke={secondaryColor} strokeWidth="2" />
          <path d="M30 98 V58 C30 42, 44 32, 60 25 C76 32, 90 42, 90 58 V98" stroke={primaryColor} strokeWidth="1.3" fill={secondaryColor} fillOpacity="0.08" />
          <circle cx="60" cy="54" r="10" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M60 40 V68 M46 54 H74" stroke={primaryColor} strokeWidth="1.2" />
          <path d="M20 102 H100" stroke={secondaryColor} strokeWidth="2" />
        </svg>
      )
    case 'islamic-geometric':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <rect x="28" y="28" width="64" height="64" stroke={secondaryColor} strokeWidth="1.5" />
          <rect x="28" y="28" width="64" height="64" transform="rotate(45 60 60)" stroke={primaryColor} strokeWidth="1.5" fill={secondaryColor} fillOpacity="0.08" />
          <circle cx="60" cy="60" r="20" stroke={secondaryColor} strokeWidth="1.2" />
          <path d="M66 47 A13 13 0 1 0 66 73 A10 10 0 1 1 66 47 Z" fill={primaryColor} fillOpacity="0.75" />
        </svg>
      )
    case 'sacred-lotus':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M60 18 L66 30 L78 24 L74 37 L88 38 L78 48 L60 44 L42 48 L32 38 L46 37 L42 24 L54 30 Z" fill={secondaryColor} fillOpacity="0.25" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M60 46 C74 62, 74 82, 60 96 C46 82, 46 62, 60 46 Z" fill={primaryColor} fillOpacity="0.16" stroke={primaryColor} strokeWidth="1.6" />
          <path d="M60 94 C42 88, 28 74, 26 56 C42 58, 52 72, 60 94 Z" stroke={secondaryColor} strokeWidth="1.5" />
          <path d="M60 94 C78 88, 92 74, 94 56 C78 58, 68 72, 60 94 Z" stroke={secondaryColor} strokeWidth="1.5" />
        </svg>
      )
    case 'editorial-monogram':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <rect x="20" y="20" width="80" height="80" stroke={primaryColor} strokeWidth="1.2" />
          <line x1="60" y1="10" x2="60" y2="110" stroke={secondaryColor} strokeWidth="1" />
          <circle cx="60" cy="60" r="26" fill={primaryColor} fillOpacity="0.06" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M46 60 H74" stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )
    case 'minimal-olive':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M24 88 C44 74, 62 54, 92 26" stroke={primaryColor} strokeWidth="1.4" strokeLinecap="round" />
          <ellipse cx="46" cy="64" rx="10" ry="4.5" transform="rotate(-35 46 64)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.1" />
          <ellipse cx="64" cy="62" rx="10" ry="4.5" transform="rotate(20 64 62)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.1" />
          <ellipse cx="62" cy="44" rx="9" ry="4" transform="rotate(-40 62 44)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.1" />
          <ellipse cx="80" cy="44" rx="9" ry="4" transform="rotate(15 80 44)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.1" />
        </svg>
      )
    case 'royal-crown':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M24 82 L18 42 L42 58 L60 28 L78 58 L102 42 L96 82 Z" fill={secondaryColor} fillOpacity="0.18" stroke={secondaryColor} strokeWidth="1.8" />
          <rect x="24" y="84" width="72" height="10" rx="3" stroke={primaryColor} strokeWidth="1.5" fill={primaryColor} fillOpacity="0.1" />
          <circle cx="60" cy="24" r="4" fill={secondaryColor} />
          <circle cx="18" cy="38" r="3" fill={secondaryColor} />
          <circle cx="102" cy="38" r="3" fill={secondaryColor} />
        </svg>
      )
    case 'botanical-roses':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="60" cy="60" r="38" stroke={secondaryColor} strokeWidth="1.2" strokeDasharray="4 4" />
          <circle cx="48" cy="50" r="14" fill={primaryColor} fillOpacity="0.16" stroke={primaryColor} strokeWidth="1.4" />
          <circle cx="48" cy="50" r="7" stroke={primaryColor} strokeWidth="1.2" />
          <circle cx="72" cy="66" r="12" fill={primaryColor} fillOpacity="0.14" stroke={primaryColor} strokeWidth="1.4" />
          <path d="M30 72 C36 62, 42 62, 48 66" stroke={secondaryColor} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M74 44 C84 40, 90 46, 88 56" stroke={secondaryColor} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'pearl-chandelier':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M60 16 V32" stroke={secondaryColor} strokeWidth="1.6" />
          <path d="M28 46 C44 58, 76 58, 92 46" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M34 62 C48 76, 72 76, 86 62" stroke={primaryColor} strokeWidth="1.4" />
          <circle cx="60" cy="36" r="6" fill={secondaryColor} fillOpacity="0.35" stroke={secondaryColor} strokeWidth="1.4" />
          <circle cx="40" cy="68" r="3.5" fill={secondaryColor} />
          <circle cx="60" cy="78" r="4.5" fill={primaryColor} fillOpacity="0.8" />
          <circle cx="80" cy="68" r="3.5" fill={secondaryColor} />
        </svg>
      )
    case 'intertwined-rings':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="48" cy="62" r="22" stroke={secondaryColor} strokeWidth="2.4" />
          <circle cx="72" cy="62" r="22" stroke={primaryColor} strokeWidth="2.4" />
          <path d="M60 22 L63 30 L71 33 L63 36 L60 44 L57 36 L49 33 L57 30 Z" fill={secondaryColor} />
        </svg>
      )
    case 'laurel-wreath':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M52 94 C26 84, 22 44, 46 24" stroke={secondaryColor} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M68 94 C94 84, 98 44, 74 24" stroke={secondaryColor} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="60" cy="58" r="18" stroke={primaryColor} strokeWidth="1.3" strokeDasharray="2 3" />
          <path d="M54 58 L60 50 L66 58 L60 66 Z" fill={secondaryColor} fillOpacity="0.35" stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )
    case 'arch-crest':
    default:
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M26 98 V56 C26 32, 42 20, 60 20 C78 20, 94 32, 94 56 V98 Z" stroke={secondaryColor} strokeWidth="1.8" fill={secondaryColor} fillOpacity="0.06" />
          <path d="M34 92 V58 C34 39, 46 28, 60 28 C74 28, 86 39, 86 58 V92" stroke={primaryColor} strokeWidth="1.2" />
          <path d="M60 44 L65 54 L76 56 L67 63 L69 74 L60 68 L51 74 L53 63 L44 56 L55 54 Z" fill={secondaryColor} fillOpacity="0.28" stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )
  }
}

export function BorderOverlay({ borderStyle = 'double-ornate', primaryColor = '#6D1A36', secondaryColor = '#D4AF37' }) {
  if (borderStyle === 'none') return null

  if (borderStyle === 'palace-arch' || borderStyle === 'temple-pillar') {
    return (
      <div
        className="pointer-events-none absolute inset-3 rounded-t-[140px] rounded-b-2xl border-2"
        style={{ borderColor: `${secondaryColor}90` }}
      >
        <div
          className="absolute inset-2 rounded-t-[130px] rounded-b-xl border"
          style={{ borderColor: `${primaryColor}45` }}
        />
      </div>
    )
  }

  if (borderStyle === 'architectural-line' || borderStyle === 'thin-hairline') {
    return (
      <div
        className="pointer-events-none absolute inset-4 border"
        style={{ borderColor: `${primaryColor}35` }}
      />
    )
  }

  if (borderStyle === 'floral-vine' || borderStyle === 'delicate-ribbon') {
    return (
      <div
        className="pointer-events-none absolute inset-3.5 rounded-3xl border"
        style={{ borderColor: `${secondaryColor}85` }}
      >
        <div
          className="absolute inset-1.5 rounded-[20px] border border-dashed"
          style={{ borderColor: `${primaryColor}35` }}
        />
      </div>
    )
  }

  return (
    <div
      className="pointer-events-none absolute inset-3 rounded-2xl border-2"
      style={{ borderColor: `${secondaryColor}75` }}
    >
      <div
        className="absolute inset-1.5 rounded-xl border"
        style={{ borderColor: `${primaryColor}40` }}
      />
      <span className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 rounded-tl" style={{ borderColor: secondaryColor }} />
      <span className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 rounded-tr" style={{ borderColor: secondaryColor }} />
      <span className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 rounded-bl" style={{ borderColor: secondaryColor }} />
      <span className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 rounded-br" style={{ borderColor: secondaryColor }} />
    </div>
  )
}
