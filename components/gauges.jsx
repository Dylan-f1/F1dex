// Petites pièces de l'habillage du tableau de bord (choix de Dylan sur la page de choix du garage, 2026-12-17) :
// étiquette inclinée, segments, icône de pneu, touche en capsule. Aucune couleur nouvelle : violet = meilleur tour,
// jaune = attention ou gomme medium, rouge = gomme tendre.

const SLANT_CLIP = '[clip-path:polygon(0_0,100%_0,calc(100%_-_10px)_100%,0_100%)]'
const SLANT_TONE = {
  white: 'bg-white text-bg',
  yellow: 'bg-tyre-medium text-bg',
  dark: 'bg-panel text-ink',
}

// Étiquette blanche inclinée de la retransmission (même inclinaison que le bandeau d'écurie).
export function Slant({ children, tone = 'white', small = false, className = '' }) {
  return (
    <span
      className={`inline-block font-display font-extrabold whitespace-nowrap uppercase italic ${SLANT_CLIP} ${SLANT_TONE[tone]} ${small ? 'py-1 pr-4 pl-2 text-[14px] leading-none' : 'py-1.5 pr-5 pl-3 text-[20px] leading-none'} ${className}`}
    >
      {children}
    </span>
  )
}

// Rangée de segments : `on` allumés sur `total`, ceux à partir de `hotFrom` en jaune (voir lib/dashboard.js).
export function Segments({ total, on, hotFrom = total, className = '', segment = 'h-3 w-[5px]' }) {
  return (
    <span aria-hidden="true" className={`inline-flex gap-0.5 ${className}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={`block ${segment} ${i < on ? (i >= hotFrom ? 'bg-tyre-medium' : 'bg-ink') : 'bg-line'}`} />
      ))}
    </span>
  )
}

const RING_COLOUR = {
  SOFT: 'border-tyre-soft',
  MEDIUM: 'border-tyre-medium',
  HARD: 'border-tyre-hard',
  INTERMEDIATE: 'border-tyre-intermediate',
  WET: 'border-tyre-wet',
}
const RING_SIZE = {
  xs: 'size-[26px] border-4 text-[11px]',
  sm: 'size-8 border-[5px] text-[14px]',
  md: 'size-[42px] border-[6px] text-[18px]',
  lg: 'size-[52px] border-[7px] text-[20px]',
}

// Icône de pneu de retransmission : anneau à la couleur de la gomme, lettre au centre (la couleur ne porte jamais seule le sens).
export function TyreRing({ compound, letter, size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-track font-display leading-none font-extrabold text-white ${RING_COLOUR[compound] ?? 'border-tyre-unknown'} ${RING_SIZE[size]} ${className}`}
    >
      {letter}
    </span>
  )
}

// Touche de clavier en capsule (IBM Plex Mono), bord inférieur épais comme une vraie touche.
export function Kbd({ children }) {
  return (
    <kbd className="mx-0.5 inline-block min-w-[22px] border border-b-[3px] border-mute px-1.5 text-center font-mono text-[12px] leading-[1.4] text-ink">
      {children}
    </kbd>
  )
}
