import React from 'react'

export const ILLUSTRATION_OPTIONS = [
  { value: 'auto', label: 'Auto (Match Template Theme)' },
  { value: 'bengali-wedding', label: 'Bengali Subho Drishti Couple' },
  { value: 'bride-groom-standing', label: 'Bride & Groom Standing' },
  { value: 'bride-groom-sitting', label: 'Bride & Groom Sitting' },
  { value: 'couple-bicycle', label: 'Couple on Floral Bicycle' },
  { value: 'wedding-ceremony', label: 'Sacred Wedding Mandap' },
  { value: 'couple-portrait', label: 'Floral Cameo Portrait' },
  { value: 'mehendi-ceremony', label: 'Mehendi Henna Art' },
  { value: 'haldi-ceremony', label: 'Haldi Marigold Urli' },
  { value: 'wedding-ornaments', label: 'Ceremonial Kalash & Rings' },
]

export function resolveCoverIllustration(motif, override) {
  if (override && override !== 'auto') return override
  switch (motif) {
    case 'alpana-lotus':
      return 'bengali-wedding'
    case 'mughal-jharokha':
    case 'royal-crown':
      return 'bride-groom-sitting'
    case 'sacred-lotus':
      return 'wedding-ceremony'
    case 'botanical-roses':
    case 'minimal-olive':
      return 'couple-bicycle'
    case 'intertwined-rings':
    case 'laurel-wreath':
      return 'couple-portrait'
    default:
      return 'bride-groom-standing'
  }
}

export function resolveEventIllustration(eventType = '') {
  const lower = eventType.toLowerCase()
  if (lower.includes('mehendi') || lower.includes('mehndi')) return 'mehendi-ceremony'
  if (lower.includes('haldi') || lower.includes('holud')) return 'haldi-ceremony'
  if (lower.includes('sangeet')) return 'couple-bicycle'
  if (lower.includes('engagement') || lower.includes('ring')) return 'wedding-ornaments'
  if (lower.includes('reception') || lower.includes('walima')) return 'bride-groom-sitting'
  return 'wedding-ceremony'
}

export function FloralCorner({
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  blushColor = '#F4DFDF',
  className = 'w-16 h-16',
}) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" aria-hidden="true">
      <path d="M8 86 C12 52, 28 24, 86 10" stroke={secondaryColor} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M16 62 C28 54, 34 46, 32 36" stroke={secondaryColor} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M40 30 C46 42, 54 46, 64 42" stroke={secondaryColor} strokeWidth="1.1" strokeLinecap="round" />
      <ellipse cx="26" cy="48" rx="7" ry="3.5" transform="rotate(-35 26 48)" fill={secondaryColor} fillOpacity="0.28" stroke={secondaryColor} strokeWidth="0.9" />
      <ellipse cx="52" cy="24" rx="7" ry="3.5" transform="rotate(-15 52 24)" fill={secondaryColor} fillOpacity="0.28" stroke={secondaryColor} strokeWidth="0.9" />
      <circle cx="24" cy="24" r="10" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
      <circle cx="24" cy="24" r="5" fill={primaryColor} fillOpacity="0.22" stroke={primaryColor} strokeWidth="1" />
      <circle cx="42" cy="17" r="5.5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
      <circle cx="15" cy="42" r="5.5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
      <circle cx="72" cy="14" r="3" fill={secondaryColor} />
      <circle cx="14" cy="74" r="3" fill={secondaryColor} />
    </svg>
  )
}

export function FloralDivider({
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  blushColor = '#F4DFDF',
  className = 'w-56 h-8',
}) {
  return (
    <svg viewBox="0 0 260 40" className={className} fill="none" aria-hidden="true">
      <line x1="10" y1="20" x2="96" y2="20" stroke={secondaryColor} strokeWidth="1" strokeOpacity="0.7" />
      <line x1="164" y1="20" x2="250" y2="20" stroke={secondaryColor} strokeWidth="1" strokeOpacity="0.7" />
      <path d="M98 20 C108 11, 118 11, 124 20 C118 29, 108 29, 98 20 Z" fill={blushColor} stroke={secondaryColor} strokeWidth="1" />
      <path d="M162 20 C152 11, 142 11, 136 20 C142 29, 152 29, 162 20 Z" fill={blushColor} stroke={secondaryColor} strokeWidth="1" />
      <path d="M130 9 C135 14, 135 20, 130 26 C125 20, 125 14, 130 9 Z" fill={primaryColor} fillOpacity="0.2" stroke={primaryColor} strokeWidth="1.2" />
      <circle cx="130" cy="20" r="3.5" fill={secondaryColor} />
      <circle cx="88" cy="20" r="2" fill={secondaryColor} />
      <circle cx="172" cy="20" r="2" fill={secondaryColor} />
    </svg>
  )
}

export function DelicateHeart({
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  className = 'w-7 h-7',
}) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <path
        d="M20 33 C12 27, 6 21.5, 6 14.8 C6 10.5, 9.4 7.5, 13.5 7.5 C16.3 7.5, 18.6 9, 20 11.2 C21.4 9, 23.7 7.5, 26.5 7.5 C30.6 7.5, 34 10.5, 34 14.8 C34 21.5, 28 27, 20 33 Z"
        fill={primaryColor}
        fillOpacity="0.14"
        stroke={primaryColor}
        strokeWidth="1.5"
      />
      <circle cx="20" cy="18" r="2" fill={secondaryColor} />
    </svg>
  )
}

export function WeddingIllustration({
  scene = 'bengali-wedding',
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  blushColor = '#F4DFDF',
  inkColor = '#352A29',
  ivoryColor = '#FFF9F1',
  className = 'w-56 h-56',
}) {
  const skin = '#F1C7A8'
  const hair = '#2E1F1D'

  switch (scene) {
    case 'bengali-wedding':
      return (
        <svg viewBox="0 0 280 260" className={className} fill="none" role="img" aria-label="Traditional Bengali Wedding Couple Illustration">
          {/* Decorative Arch & Alpana Ground */}
          <path d="M40 226 V112 C40 52, 85 22, 140 22 C195 22, 240 52, 240 112 V226" stroke={secondaryColor} strokeWidth="1.6" strokeDasharray="4 3" />
          <path d="M54 226 V114 C54 64, 92 36, 140 36 C188 36, 226 64, 226 114 V226" stroke={primaryColor} strokeWidth="1.2" fill={blushColor} fillOpacity="0.32" />
          {/* Hanging Marigold Garlands */}
          <path d="M62 84 Q100 104 140 80 Q180 104 218 84" stroke={secondaryColor} strokeWidth="2.2" />
          {[76, 98, 120, 160, 182, 204].map((x) => (
            <circle key={x} cx={x} cy={90} r="4.5" fill={secondaryColor} fillOpacity="0.85" />
          ))}
          <ellipse cx="140" cy="228" rx="92" ry="11" fill="#F3E5C9" stroke={secondaryColor} strokeWidth="1.2" />

          {/* GROOM (Left) with Bengali Topor & Cream Dhoti-Panjabi */}
          <path d="M84 224 L89 154 C89 144, 120 144, 120 154 L125 224 Z" fill={ivoryColor} stroke={inkColor} strokeWidth="1.4" />
          <path d="M88 156 L104 182 L121 156" stroke={secondaryColor} strokeWidth="2.2" />
          <path d="M86 150 Q105 162 122 150" stroke={primaryColor} strokeWidth="2" />
          {/* Groom Head & Bengali Topor */}
          <circle cx="104" cy="126" r="14" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M90 124 C90 112, 118 112, 118 124 C114 117, 94 117, 90 124 Z" fill={hair} />
          {/* Topor Crown */}
          <path d="M90 116 L104 82 L118 116 Z" fill={ivoryColor} stroke={secondaryColor} strokeWidth="1.5" />
          <circle cx="104" cy="80" r="3" fill={primaryColor} />
          <circle cx="99" cy="127" r="1.2" fill={inkColor} />
          <circle cx="109" cy="127" r="1.2" fill={inkColor} />
          <path d="M101 132 Q104 135 107 132" stroke={inkColor} strokeWidth="1.1" strokeLinecap="round" />

          {/* BRIDE (Right) in Crimson Benarasi Saree, Mukut & Betel Leaves */}
          <path d="M148 224 L156 152 C158 142, 188 142, 190 152 L202 224 Z" fill={primaryColor} stroke={inkColor} strokeWidth="1.4" />
          <path d="M156 156 L195 208" stroke={secondaryColor} strokeWidth="2.4" />
          <path d="M148 218 H202" stroke={secondaryColor} strokeWidth="2.5" />
          {/* Red Veil / Orna */}
          <path d="M155 120 C150 135, 146 165, 148 188 L196 188 C198 165, 194 135, 189 120 Z" fill={primaryColor} fillOpacity="0.88" stroke={secondaryColor} strokeWidth="1.2" />
          <circle cx="172" cy="128" r="13.5" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M159 125 C160 114, 184 114, 185 125" fill={hair} />
          {/* Sindoor & Mukut Tiara */}
          <circle cx="172" cy="120" r="1.8" fill="#C81E37" />
          <path d="M157 118 Q172 103 187 118" stroke={ivoryColor} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M157 118 Q172 103 187 118" stroke={secondaryColor} strokeWidth="1.2" strokeLinecap="round" />
          {/* Paan Pata (Betel Leaves) */}
          <path d="M154 146 C144 134, 152 122, 165 132 C164 144, 159 148, 154 146 Z" fill="#4A7C59" stroke={inkColor} strokeWidth="1.1" />
          <path d="M190 146 C200 134, 192 122, 179 132 C180 144, 185 148, 190 146 Z" fill="#4A7C59" stroke={inkColor} strokeWidth="1.1" />

          {/* Shared Heart & Floral Garland */}
          <path d="M138 112 C134 107, 128 109, 128 114 C128 119, 138 125, 138 125 C138 125, 148 119, 148 114 C148 109, 142 107, 138 112 Z" fill={primaryColor} fillOpacity="0.85" />
          <circle cx="62" cy="222" r="5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
          <circle cx="218" cy="222" r="5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
        </svg>
      )

    case 'bride-groom-standing':
      return (
        <svg viewBox="0 0 280 260" className={className} fill="none" role="img" aria-label="Bride and Groom Standing Together">
          <path d="M36 226 V108 C36 48, 86 20, 140 20 C194 20, 244 48, 244 108 V226" stroke={secondaryColor} strokeWidth="1.6" />
          <path d="M48 226 V112 C48 60, 90 32, 140 32 C190 32, 232 60, 232 112 V226" fill={blushColor} fillOpacity="0.28" stroke={primaryColor} strokeWidth="1" />
          <ellipse cx="140" cy="228" rx="90" ry="10" fill="#F3E5C9" stroke={secondaryColor} strokeWidth="1.1" />

          {/* Groom */}
          <path d="M88 224 L93 150 C93 141, 126 141, 126 150 L130 224 Z" fill="#F8EFE0" stroke={inkColor} strokeWidth="1.4" />
          <line x1="109" y1="146" x2="109" y2="205" stroke={secondaryColor} strokeWidth="1.5" />
          <path d="M93 152 Q109 166 125 152" stroke={primaryColor} strokeWidth="2.5" />
          <circle cx="109" cy="123" r="13.5" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M94 114 C94 98, 124 98, 124 114 Z" fill={primaryColor} stroke={secondaryColor} strokeWidth="1.2" />
          <path d="M116 104 L122 92" stroke={secondaryColor} strokeWidth="1.8" strokeLinecap="round" />

          {/* Holding Hands */}
          <path d="M126 168 Q138 175 150 168" stroke={skin} strokeWidth="4" strokeLinecap="round" />

          {/* Bride */}
          <path d="M148 224 L155 150 C157 141, 185 141, 188 150 L204 224 Z" fill={primaryColor} stroke={inkColor} strokeWidth="1.4" />
          <path d="M150 218 H202" stroke={secondaryColor} strokeWidth="2.4" />
          <path d="M156 152 Q171 168 186 152" stroke={secondaryColor} strokeWidth="2.5" />
          <path d="M154 118 C148 136, 146 168, 148 184 L196 184 C198 166, 193 136, 186 118 Z" fill={blushColor} fillOpacity="0.65" stroke={secondaryColor} strokeWidth="1.2" />
          <circle cx="171" cy="125" r="13" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M158 122 C160 112, 182 112, 184 122" fill={hair} />
          <circle cx="171" cy="115" r="2.2" fill={secondaryColor} />
          <path d="M140 82 C136 77, 130 79, 130 84 C130 89, 140 95, 140 95 C140 95, 150 89, 150 84 C150 79, 144 77, 140 82 Z" fill={primaryColor} fillOpacity="0.8" />
        </svg>
      )

    case 'bride-groom-sitting':
      return (
        <svg viewBox="0 0 280 250" className={className} fill="none" role="img" aria-label="Bride and Groom Sitting Together">
          <rect x="46" y="176" width="188" height="32" rx="12" fill="#F3E5C9" stroke={secondaryColor} strokeWidth="1.5" />
          <path d="M56 176 V158 C56 150, 74 150, 74 158 V176" fill={primaryColor} fillOpacity="0.18" stroke={primaryColor} strokeWidth="1.2" />
          <path d="M206 176 V158 C206 150, 224 150, 224 158 V176" fill={primaryColor} fillOpacity="0.18" stroke={primaryColor} strokeWidth="1.2" />
          <path d="M54 58 Q140 92 226 58" stroke={secondaryColor} strokeWidth="2" />
          {[80, 110, 140, 170, 200].map((x) => (
            <circle key={x} cx={x} cy={74} r="4.5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
          ))}

          {/* Groom seated */}
          <path d="M88 176 L94 126 C95 118, 124 118, 125 126 L132 176 Z" fill={ivoryColor} stroke={inkColor} strokeWidth="1.3" />
          <circle cx="109" cy="103" r="12.5" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M96 96 C98 83, 122 83, 122 96 Z" fill={primaryColor} stroke={secondaryColor} strokeWidth="1.1" />

          {/* Bride seated */}
          <path d="M144 176 L152 128 C154 120, 180 120, 182 128 L198 176 Z" fill={primaryColor} stroke={inkColor} strokeWidth="1.3" />
          <path d="M144 172 H198" stroke={secondaryColor} strokeWidth="2" />
          <circle cx="168" cy="105" r="12" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M156 102 C158 92, 178 92, 180 102" fill={hair} />
          <path d="M153 98 C148 118, 146 144, 150 158 L190 158 C192 142, 188 116, 182 98 Z" fill={blushColor} fillOpacity="0.48" stroke={secondaryColor} strokeWidth="1.1" />
          <path d="M138 144 Q148 150 156 144" stroke={skin} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )

    case 'couple-bicycle':
      return (
        <svg viewBox="0 0 280 240" className={className} fill="none" role="img" aria-label="Illustrated Couple on Floral Bicycle">
          <line x1="28" y1="202" x2="252" y2="202" stroke={secondaryColor} strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Bicycle Wheels */}
          <circle cx="80" cy="170" r="28" stroke={primaryColor} strokeWidth="2.4" />
          <circle cx="80" cy="170" r="22" stroke={secondaryColor} strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="198" cy="170" r="28" stroke={primaryColor} strokeWidth="2.4" />
          <circle cx="198" cy="170" r="22" stroke={secondaryColor} strokeWidth="1" strokeDasharray="3 3" />
          {/* Frame */}
          <path d="M80 170 L124 132 L176 132 L198 170 M124 132 L138 170 L80 170 M176 132 L166 112 L182 108" stroke={inkColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Floral Basket */}
          <rect x="180" y="114" width="24" height="16" rx="4" fill="#F3E5C9" stroke={secondaryColor} strokeWidth="1.4" />
          <circle cx="186" cy="112" r="5" fill={blushColor} stroke={primaryColor} strokeWidth="1" />
          <circle cx="194" cy="110" r="5.5" fill={primaryColor} fillOpacity="0.7" />
          <circle cx="201" cy="113" r="4.5" fill={secondaryColor} />

          {/* Groom pedaling */}
          <path d="M138 142 L148 112 L164 114 L158 146 Z" fill={ivoryColor} stroke={inkColor} strokeWidth="1.3" />
          <circle cx="156" cy="96" r="10.5" fill={skin} stroke={inkColor} strokeWidth="1.2" />
          <path d="M146 92 C148 83, 166 83, 166 92 Z" fill={hair} />

          {/* Bride seated behind */}
          <path d="M98 156 L110 112 L128 114 L134 156 Z" fill={primaryColor} stroke={inkColor} strokeWidth="1.3" />
          <circle cx="118" cy="98" r="10.5" fill={skin} stroke={inkColor} strokeWidth="1.2" />
          <path d="M108 95 C110 86, 128 86, 128 95" fill={hair} />
          <path d="M106 94 C90 102, 82 116, 78 130" stroke={blushColor} strokeWidth="4" strokeLinecap="round" />

          {/* Floating Hearts */}
          <path d="M136 58 C132 53, 126 55, 126 60 C126 65, 136 71, 136 71 C136 71, 146 65, 146 60 C146 55, 140 53, 136 58 Z" fill={primaryColor} fillOpacity="0.82" />
          <circle cx="114" cy="48" r="3" fill={secondaryColor} />
          <circle cx="158" cy="46" r="2.5" fill={secondaryColor} />
        </svg>
      )

    case 'mehendi-ceremony':
      return (
        <svg viewBox="0 0 240 220" className={className} fill="none" role="img" aria-label="Mehendi Ceremony Illustration">
          <circle cx="120" cy="110" r="84" fill={blushColor} fillOpacity="0.45" stroke={secondaryColor} strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Stylized Paisley Henna Hand */}
          <path d="M96 184 V126 C96 120, 104 120, 104 126 V92 C104 86, 112 86, 112 92 V82 C112 76, 120 76, 120 82 V88 C120 82, 128 82, 128 88 V100 C128 94, 136 94, 136 100 V132 L148 118 C153 114, 159 119, 154 125 L136 156 V184 Z" fill={ivoryColor} stroke={primaryColor} strokeWidth="1.8" />
          {/* Henna Mandala inside palm */}
          <circle cx="118" cy="136" r="13" stroke={primaryColor} strokeWidth="1.3" fill={primaryColor} fillOpacity="0.12" />
          <circle cx="118" cy="136" r="6" stroke={secondaryColor} strokeWidth="1.2" />
          <circle cx="118" cy="136" r="2" fill={primaryColor} />
          {/* Bangles */}
          <rect x="94" y="164" width="44" height="5" rx="2.5" fill={secondaryColor} />
          <rect x="94" y="172" width="44" height="5" rx="2.5" fill={primaryColor} />
          <circle cx="72" cy="78" r="8" fill="#4A7C59" fillOpacity="0.25" stroke="#4A7C59" strokeWidth="1.2" />
          <circle cx="168" cy="82" r="8" fill={secondaryColor} fillOpacity="0.3" stroke={secondaryColor} strokeWidth="1.2" />
        </svg>
      )

    case 'haldi-ceremony':
      return (
        <svg viewBox="0 0 240 220" className={className} fill="none" role="img" aria-label="Haldi Ceremony Marigold Illustration">
          <circle cx="120" cy="108" r="82" fill="#F3E5C9" fillOpacity="0.55" stroke={secondaryColor} strokeWidth="1.4" />
          {/* Hanging Marigold Toran */}
          <path d="M46 56 Q120 88 194 56" stroke="#4A7C59" strokeWidth="2.2" />
          {[68, 94, 120, 146, 172].map((x) => (
            <circle key={x} cx={x} cy={72} r="6.5" fill="#E59A1A" stroke={secondaryColor} strokeWidth="1" />
          ))}
          {/* Brass Urli Bowl with Turmeric */}
          <path d="M68 138 H172 C170 174, 148 188, 120 188 C92 188, 70 174, 68 138 Z" fill={secondaryColor} fillOpacity="0.35" stroke={inkColor} strokeWidth="1.6" />
          <ellipse cx="120" cy="138" rx="52" ry="12" fill="#F5B727" stroke={inkColor} strokeWidth="1.4" />
          {/* Floating Petals */}
          <circle cx="102" cy="136" r="5" fill={primaryColor} fillOpacity="0.7" />
          <circle cx="136" cy="139" r="5" fill="#FFF9F1" stroke={secondaryColor} strokeWidth="1" />
          <circle cx="120" cy="133" r="6" fill="#E59A1A" />
        </svg>
      )

    case 'wedding-ceremony':
      return (
        <svg viewBox="0 0 260 230" className={className} fill="none" role="img" aria-label="Wedding Ceremony Mandap Illustration">
          {/* Mandap Pillars & Roof */}
          <path d="M38 66 L130 28 L222 66 Z" fill={primaryColor} fillOpacity="0.16" stroke={primaryColor} strokeWidth="1.6" />
          <line x1="56" y1="66" x2="56" y2="202" stroke={secondaryColor} strokeWidth="4" />
          <line x1="204" y1="66" x2="204" y2="202" stroke={secondaryColor} strokeWidth="4" />
          <path d="M62 72 Q130 108 198 72" stroke={secondaryColor} strokeWidth="2" />
          <circle cx="130" cy="88" r="6" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
          {/* Sacred Vows / Fire Pedestal */}
          <rect x="92" y="178" width="76" height="22" rx="4" fill="#F3E5C9" stroke={secondaryColor} strokeWidth="1.5" />
          <path d="M130 144 C138 156, 138 168, 130 176 C122 168, 122 156, 130 144 Z" fill="#E59A1A" stroke={primaryColor} strokeWidth="1.2" />
          {/* Hanging Lanterns */}
          <line x1="82" y1="66" x2="82" y2="112" stroke={secondaryColor} strokeWidth="1.2" />
          <rect x="75" y="112" width="14" height="18" rx="4" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
          <line x1="178" y1="66" x2="178" y2="112" stroke={secondaryColor} strokeWidth="1.2" />
          <rect x="171" y="112" width="14" height="18" rx="4" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )

    case 'couple-portrait':
      return (
        <svg viewBox="0 0 240 240" className={className} fill="none" role="img" aria-label="Couple Floral Cameo Portrait">
          <circle cx="120" cy="120" r="82" fill={blushColor} fillOpacity="0.4" stroke={secondaryColor} strokeWidth="2" />
          <circle cx="120" cy="120" r="72" stroke={primaryColor} strokeWidth="1" strokeDasharray="3 3" />
          {/* Two Silhouettes */}
          <circle cx="100" cy="108" r="16" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M84 104 C85 88, 115 88, 116 104 Z" fill={hair} />
          <path d="M74 168 C78 138, 118 138, 122 168" fill={ivoryColor} stroke={inkColor} strokeWidth="1.3" />
          <circle cx="140" cy="112" r="15" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M125 108 C126 94, 154 94, 155 108" fill={hair} />
          <path d="M118 168 C122 140, 160 140, 164 168" fill={primaryColor} stroke={inkColor} strokeWidth="1.3" />
          <path d="M120 72 C116 67, 110 69, 110 74 C110 79, 120 85, 120 85 C120 85, 130 79, 130 74 C130 69, 124 67, 120 72 Z" fill={primaryColor} />
        </svg>
      )

    case 'bengali-bride':
      return (
        <svg viewBox="0 0 200 220" className={className} fill="none" role="img" aria-label="Bengali Bride Illustration">
          <circle cx="100" cy="110" r="78" fill={blushColor} fillOpacity="0.4" stroke={secondaryColor} strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M68 194 L78 122 C80 112, 120 112, 122 122 L134 194 Z" fill={primaryColor} stroke={inkColor} strokeWidth="1.4" />
          <path d="M76 126 L124 178" stroke={secondaryColor} strokeWidth="2.4" />
          <path d="M74 90 C68 110, 66 140, 68 164 L132 164 C134 140, 132 110, 126 90 Z" fill={primaryColor} fillOpacity="0.88" stroke={secondaryColor} strokeWidth="1.2" />
          <circle cx="100" cy="96" r="16" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M84 93 C86 80, 114 80, 116 93" fill={hair} />
          <circle cx="100" cy="87" r="2" fill="#C81E37" />
          <path d="M83 84 Q100 68 117 84" stroke={ivoryColor} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M83 84 Q100 68 117 84" stroke={secondaryColor} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      )

    case 'bengali-groom':
      return (
        <svg viewBox="0 0 200 220" className={className} fill="none" role="img" aria-label="Bengali Groom Illustration">
          <circle cx="100" cy="110" r="78" fill="#F3E5C9" fillOpacity="0.45" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M72 194 L78 124 C80 114, 120 114, 122 124 L128 194 Z" fill={ivoryColor} stroke={inkColor} strokeWidth="1.4" />
          <path d="M80 126 L100 154 L120 126" stroke={secondaryColor} strokeWidth="2.2" />
          <path d="M78 120 Q100 134 122 120" stroke={primaryColor} strokeWidth="2.2" />
          <circle cx="100" cy="96" r="16" fill={skin} stroke={inkColor} strokeWidth="1.3" />
          <path d="M84 92 C86 80, 114 80, 116 92" fill={hair} />
          <path d="M84 84 L100 44 L116 84 Z" fill={ivoryColor} stroke={secondaryColor} strokeWidth="1.6" />
          <circle cx="100" cy="42" r="3.5" fill={primaryColor} />
        </svg>
      )

    case 'wedding-ornaments':
    default:
      return (
        <svg viewBox="0 0 240 220" className={className} fill="none" role="img" aria-label="Wedding Ornaments and Rings">
          <circle cx="120" cy="110" r="76" fill="#F3E5C9" fillOpacity="0.45" stroke={secondaryColor} strokeWidth="1.3" />
          <circle cx="102" cy="116" r="28" stroke={secondaryColor} strokeWidth="3.2" />
          <circle cx="138" cy="116" r="28" stroke={primaryColor} strokeWidth="3.2" />
          <path d="M120 60 L124 72 L136 76 L124 80 L120 92 L116 80 L104 76 L116 72 Z" fill={secondaryColor} />
          <circle cx="80" cy="158" r="6" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
          <circle cx="160" cy="158" r="6" fill={blushColor} stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )
  }
}

export function DesignDecorationSvg({
  svgKey = 'floral-corner',
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  blushColor = '#F4DFDF',
  className = 'w-full h-full',
}) {
  switch (svgKey) {
    case 'floral-corner':
      return <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} blushColor={blushColor} className={className} />
    case 'floral-divider':
    case 'flower-border':
      return <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} blushColor={blushColor} className={className} />
    case 'heart-ornament':
      return <DelicateHeart primaryColor={primaryColor} secondaryColor={secondaryColor} className={className} />
    case 'rose-cluster':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="48" cy="54" r="20" fill={blushColor} stroke={primaryColor} strokeWidth="1.6" />
          <circle cx="48" cy="54" r="10" fill={primaryColor} fillOpacity="0.2" stroke={primaryColor} strokeWidth="1.3" />
          <circle cx="74" cy="68" r="16" fill={blushColor} stroke={primaryColor} strokeWidth="1.5" />
          <circle cx="74" cy="68" r="7" fill={primaryColor} fillOpacity="0.2" stroke={primaryColor} strokeWidth="1.2" />
          <ellipse cx="30" cy="76" rx="12" ry="5" transform="rotate(-30 30 76)" fill={secondaryColor} fillOpacity="0.35" stroke={secondaryColor} strokeWidth="1.2" />
          <ellipse cx="86" cy="44" rx="12" ry="5" transform="rotate(25 86 44)" fill={secondaryColor} fillOpacity="0.35" stroke={secondaryColor} strokeWidth="1.2" />
        </svg>
      )
    case 'lotus-flower':
    case 'alpana-pattern':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="60" cy="60" r="46" stroke={secondaryColor} strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M60 20 C74 42, 74 64, 60 80 C46 64, 46 42, 60 20 Z" fill={primaryColor} fillOpacity="0.16" stroke={primaryColor} strokeWidth="1.6" />
          <path d="M60 80 C40 70, 26 54, 24 38 C40 42, 52 56, 60 80 Z" fill={secondaryColor} fillOpacity="0.25" stroke={secondaryColor} strokeWidth="1.4" />
          <path d="M60 80 C80 70, 94 54, 96 38 C80 42, 68 56, 60 80 Z" fill={secondaryColor} fillOpacity="0.25" stroke={secondaryColor} strokeWidth="1.4" />
          <circle cx="60" cy="92" r="4" fill={primaryColor} />
        </svg>
      )
    case 'leaf-sprig':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M22 94 C48 76, 68 52, 98 22" stroke={primaryColor} strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="46" cy="66" rx="12" ry="5" transform="rotate(-35 46 66)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.2" />
          <ellipse cx="68" cy="64" rx="12" ry="5" transform="rotate(20 68 64)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.2" />
          <ellipse cx="68" cy="40" rx="10" ry="4.5" transform="rotate(-40 68 40)" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.2" />
        </svg>
      )
    case 'floral-frame':
    case 'ornate-border':
      return (
        <svg viewBox="0 0 160 200" className={className} fill="none" preserveAspectRatio="none">
          <rect x="4" y="4" width="152" height="192" rx="14" stroke={secondaryColor} strokeWidth="2" />
          <rect x="9" y="9" width="142" height="182" rx="10" stroke={primaryColor} strokeWidth="1" strokeDasharray="4 3" />
        </svg>
      )
    case 'mandala-pattern':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <circle cx="60" cy="60" r="46" stroke={secondaryColor} strokeWidth="1.4" />
          <rect x="28" y="28" width="64" height="64" stroke={primaryColor} strokeWidth="1.3" />
          <rect x="28" y="28" width="64" height="64" transform="rotate(45 60 60)" stroke={secondaryColor} strokeWidth="1.3" />
          <circle cx="60" cy="60" r="16" fill={blushColor} stroke={primaryColor} strokeWidth="1.3" />
        </svg>
      )
    case 'star-ornament':
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none">
          <path d="M50 12 L58 38 L86 44 L62 60 L68 88 L50 72 L32 88 L38 60 L14 44 L42 38 Z" fill={secondaryColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.6" />
        </svg>
      )
    case 'mughal-jharokha':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none">
          <path d="M22 102 V56 C22 36, 40 24, 60 16 C80 24, 98 36, 98 56 V102" stroke={secondaryColor} strokeWidth="2" />
          <path d="M30 98 V58 C30 42, 44 32, 60 25 C76 32, 90 42, 90 58 V98" stroke={primaryColor} strokeWidth="1.4" fill={blushColor} fillOpacity="0.25" />
        </svg>
      )
    case 'wedding-ornaments':
    default:
      return <WeddingIllustration scene="wedding-ornaments" primaryColor={primaryColor} secondaryColor={secondaryColor} blushColor={blushColor} className={className} />
  }
}

