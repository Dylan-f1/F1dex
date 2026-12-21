// Écrans d'attente et d'erreur (choix 14 B de Dylan, 2026-12-17) : signalétique de circuit. L'attente est un feu rouge
// de sortie des stands (rouge = on attend) ; une erreur est un panneau de danger au triangle jaune. Barlow Condensed,
// majuscules espacées. Le feu rouge est hors du code « rouge = gomme tendre » : exception acceptée par ce choix.
// Suite du 2026-12-18 : quand le chargement finit, le feu passe au vert un court instant puis le panneau s'efface.
'use client'

import { useEffect, useState } from 'react'
import { loadingPhase } from '@/lib/dashboard'

const BOARD = 'border-2 border-white bg-black font-board text-white'

// Triangle de danger : jaune d'attention, contour noir.
function Triangle({ size = 20 }) {
  return (
    <svg viewBox="0 0 24 22" width={size} height={Math.round(size * 0.91)} aria-hidden="true" className="shrink-0">
      <path d="M12 2 22 20H2z" className="fill-tyre-medium stroke-black" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 8v6M12 16.5v1" className="stroke-black" strokeWidth="2" />
    </svg>
  )
}

// Trois points qui s'allument l'un après l'autre (fixes si le système demande « mouvement réduit »).
function Dots() {
  return (
    <span aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="animate-dot motion-reduce:animate-none" style={{ animationDelay: `${i * 0.4}s` }}>
          .
        </span>
      ))}
    </span>
  )
}

const LAMP_OFF = 'border border-[#444] bg-[#1a1a1a]'

// Feu de sortie des stands : deux ronds. Le rouge est allumé pendant l'attente, le vert quand c'est prêt.
function Lamps({ small = false, go = false }) {
  const size = small ? 'size-3' : 'size-[22px]'
  return (
    <span aria-hidden="true" className={`flex shrink-0 flex-col items-center gap-[5px] ${small ? '' : `${BOARD} p-1.5`}`}>
      <span className={`${size} rounded-full ${go ? LAMP_OFF : 'bg-tyre-soft'}`} />
      {!small && <span className={`size-[22px] rounded-full ${go ? 'bg-tyre-intermediate' : LAMP_OFF}`} />}
    </span>
  )
}

// Le vert reste affiché ce temps-là, puis le panneau s'efface (transition d'opacité, courbe « ease-out » forte).
const HOLD_MS = 600
const FADE_MS = 200

// Attente au centre de la visionneuse (« Chargement de la voiture »). `status` : 'loading' | 'ready' | 'unavailable'.
// Passage de « loading » à « ready » : feu vert + « prête » 600 ms, puis fondu de 200 ms. Jamais pour une erreur.
// Le panneau ne capte aucun geste : la voiture reste manipulable pendant le fondu. En « mouvement réduit » le fondu
// disparaît, le feu vert reste lisible puis le panneau s'enlève.
export function LoadingBoard({ status, loadingLabel, readyLabel }) {
  const [seen, setSeen] = useState(status)
  const [phase, setPhase] = useState(status === 'loading' ? 'wait' : 'none') // wait | go | out | none
  if (status !== seen) {
    setSeen(status)
    setPhase(loadingPhase(phase, status))
  }
  useEffect(() => {
    if (phase !== 'go' && phase !== 'out') return undefined
    const timer = setTimeout(() => setPhase(phase === 'go' ? 'out' : 'none'), phase === 'go' ? HOLD_MS : FADE_MS)
    return () => clearTimeout(timer)
  }, [phase])
  if (phase === 'none') return null
  const go = phase !== 'wait'
  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${phase === 'out' ? 'opacity-0' : ''}`}
    >
      {/* Ombre portée sombre : le texte blanc passe parfois sur la livrée de la voiture. */}
      <p role="status" className="flex items-center gap-3 font-board text-[18px] font-semibold tracking-[0.08em] uppercase [text-shadow:0_1px_4px_rgb(0_0_0/0.85)]">
        <Lamps go={go} />
        <span>
          {go ? readyLabel : loadingLabel}
          {!go && <Dots />}
        </span>
      </p>
    </div>
  )
}

// Erreur au centre de la visionneuse : panneau noir à bord blanc, titre et explication.
export function ErrorBoard({ title, children }) {
  return (
    <div role="status" className={`${BOARD} flex max-w-[52ch] items-center gap-3 px-3.5 py-2.5 text-left`}>
      <Triangle size={34} />
      <div>
        <p className="text-[20px] leading-none font-extrabold tracking-[0.06em] uppercase">{title}</p>
        <p className="mt-1 text-[14px] leading-[1.3] font-medium text-ink/80">{children}</p>
      </div>
    </div>
  )
}

// Ligne d'erreur sous « Conduire » et dans la colonne des écuries.
export function ErrorLine({ children, className = '' }) {
  return (
    <p className={`flex items-center gap-1.5 font-board text-[15px] leading-[1.2] font-semibold ${className}`}>
      <Triangle />
      <span>{children}</span>
    </p>
  )
}

// Attente d'une donnée (tracé) : petit feu rouge, texte, points.
export function WaitLine({ children, className = '' }) {
  return (
    <p className={`flex items-center gap-1.5 font-board text-[15px] leading-[1.2] font-semibold tracking-[0.04em] uppercase ${className}`}>
      <Lamps small />
      <span>
        {children}
        <Dots />
      </span>
    </p>
  )
}
