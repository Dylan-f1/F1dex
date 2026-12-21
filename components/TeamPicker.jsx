'use client'

import { useRef } from 'react'
import { ErrorLine } from './Notice'
import { FOCUS, TOUCH } from './ui-classes'

// Choix de l'écurie, sélecteur à flèches (choix 3 C de Dylan, 2026-12-18) : ◀ une carte ▶, puis un repère de couleur par
// écurie. Remplace la colonne des écuries : la visionneuse prend toute la largeur.
// Flèches ← → du clavier (quand le focus est dans le sélecteur), glisser au doigt, ou toucher un repère. Le choix boucle.
// `locked` : en conduite, les flèches du clavier pilotent la voiture, pas le sélecteur ; les boutons restent utilisables.

const SWIPE_PX = 40
const ARROW = `flex size-11 shrink-0 touch-manipulation items-center justify-center self-center border border-ink text-ink select-none [-webkit-tap-highlight-color:transparent] hover:bg-ink hover:text-bg active:bg-ink active:text-bg ${FOCUS}`

function Chevron({ direction }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
      <path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

export default function TeamPicker({ teams, selected, onSelect, locked = false }) {
  const swipe = useRef(null)
  if (teams.length === 0) {
    return <ErrorLine className="mt-2">Liste des écuries indisponible pour le moment : la voiture reste aux couleurs neutres.</ErrorLine>
  }
  const index = Math.max(0, teams.findIndex((candidate) => candidate.name === selected))
  const team = teams[index]
  const go = (delta) => onSelect(teams[(index + delta + teams.length) % teams.length].name)
  // Un bouton cliqué garde le focus : on le lâche, comme les listes de réglages, pour que les flèches pilotent la voiture.
  const release = (event) => event.currentTarget.blur()

  return (
    <div
      role="group"
      aria-roledescription="sélecteur"
      aria-label="Écuries"
      className="mx-auto mt-3 max-w-[640px]"
      onKeyDown={(event) => {
        if (locked || event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          go(-1)
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          go(1)
        }
      }}
    >
      <div className="flex items-stretch gap-2.5">
        <button
          type="button"
          aria-label="Écurie précédente"
          onClick={(event) => {
            go(-1)
            release(event)
          }}
          className={ARROW}
        >
          <Chevron direction="left" />
        </button>
        <div
          // Glisser horizontalement change d'écurie ; le défilement vertical de la page reste libre.
          className="min-w-0 flex-1 touch-pan-y bg-panel px-4 py-2.5 select-none"
          style={{ borderLeft: `10px solid ${team.colour}` }}
          onPointerDown={(event) => {
            swipe.current = event.clientX
          }}
          onPointerUp={(event) => {
            if (swipe.current === null) return
            const dx = event.clientX - swipe.current
            swipe.current = null
            if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1)
          }}
          onPointerCancel={() => {
            swipe.current = null
          }}
        >
          <p className="font-mono text-[11px] tracking-[0.12em] text-mute uppercase">
            {index + 1} / {teams.length}
          </p>
          <p aria-live="polite" className="font-display text-[clamp(30px,6vw,42px)] leading-none font-extrabold uppercase italic">
            {team.name}
          </p>
          {team.drivers.length > 0 && (
            <p className="mt-1.5 flex flex-wrap gap-x-[18px] gap-y-1">
              {team.drivers.map((driver) => (
                <span key={driver.code} className="flex items-center gap-2">
                  {driver.number != null && (
                    <span className="flex h-[30px] min-w-[34px] items-center justify-center bg-white pr-3 pl-2 font-display text-[17px] leading-none font-extrabold text-bg italic [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
                      {driver.number}
                    </span>
                  )}
                  <span className="font-display text-[20px] leading-none font-bold">{driver.lastName}</span>
                </span>
              ))}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="Écurie suivante"
          onClick={(event) => {
            go(1)
            release(event)
          }}
          className={ARROW}
        >
          <Chevron direction="right" />
        </button>
      </div>
      <div className="mt-1 flex justify-center">
        {teams.map((candidate, position) => (
          <button
            key={candidate.name}
            type="button"
            aria-label={`${candidate.name}, écurie ${position + 1} sur ${teams.length}`}
            aria-current={position === index}
            onClick={(event) => {
              onSelect(candidate.name)
              release(event)
            }}
            className={`flex h-11 w-8 shrink-0 items-center justify-center ${TOUCH} ${FOCUS}`}
          >
            <span
              className={`block ${position === index ? 'h-2 w-[30px] outline-2 outline-offset-2 outline-white' : 'h-[5px] w-5'}`}
              style={{ backgroundColor: candidate.colour }}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
