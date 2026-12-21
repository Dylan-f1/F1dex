'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { SEASONS } from '@/lib/dashboard'
import { FOCUS, TOUCH } from './ui-classes'

// Menu de saison de l'en-tête de /garage (choix 1 B de Dylan, 2026-12-18) : l'emplacement et le menu, avec la seule
// saison 2025. Aucune autre saison n'est proposée tant que ses données n'existent pas. Choisir une saison ne change donc
// rien pour l'instant ; pour brancher la suite, lire un paramètre `?saison=` dans app/garage/page.jsx et le passer à
// `getCalendar` / `getTeams` (voir le rapport de garage-applique).
export default function SeasonMenu({ selected }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative flex shrink-0 flex-col items-end">
      <span id={`${listId}-label`} className="font-mono text-[11px] tracking-[0.12em] text-mute uppercase">
        Saison
      </span>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Saison : ${selected}`}
        onClick={() => setOpen(!open)}
        className={`mt-0.5 flex items-center gap-2 border-2 border-ink px-3 py-0.5 font-display text-[clamp(30px,4.5vw,46px)] leading-none font-extrabold hover:bg-ink hover:text-bg active:bg-ink active:text-bg aria-expanded:bg-ink aria-expanded:text-bg ${TOUCH} ${FOCUS}`}
      >
        {selected}
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3.2">
          <path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
        </svg>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={`${listId}-label`}
          className="absolute top-full right-0 z-20 mt-1 min-w-full border-2 border-ink bg-bg"
        >
          {SEASONS.map((year) => (
            <li key={year} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={year === selected}
                onClick={() => {
                  setOpen(false)
                  buttonRef.current?.focus()
                }}
                className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 font-display text-[24px] leading-none font-extrabold hover:bg-panel aria-selected:bg-white aria-selected:text-bg ${FOCUS}`}
              >
                {year}
                {year === selected && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
