'use client'

import { FOCUS } from './ui-classes'

// Boutons posés sur la scène pendant la conduite : plein écran, son, trajectoire, pause (choix 6 B de Dylan, 2026-12-18).
// Disque sur socle : un disque de signalisation (noir à bord blanc ; plein blanc quand c'est actif ; barré quand le son
// est coupé), la touche écrite dessous, un filet blanc quand c'est actif. Au doigt, la touche écrite n'a pas de sens :
// elle disparaît, le disque et le filet restent. 44 px de cible.

const DISC =
  'relative flex size-11 touch-manipulation items-center justify-center rounded-full border-[3px] border-white bg-black text-white select-none [-webkit-tap-highlight-color:transparent] hover:bg-white hover:text-black active:bg-white active:text-black aria-pressed:bg-white aria-pressed:text-black'
// Barre oblique du son coupé : blanche sur le disque noir, noire sur le disque blanc.
const BAR =
  "after:absolute after:inset-x-1 after:top-1/2 after:h-[3px] after:-rotate-[40deg] after:bg-white after:content-[''] hover:after:bg-black active:after:bg-black aria-pressed:after:bg-black"

// `pressed` : undefined pour un bouton qui n'a pas d'état (pause) ; `bar` : disque barré (son coupé).
export function FrameDisc({ label, pressed, onClick, icon, keyLabel, bar = false, iconClassName = '' }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <button type="button" aria-label={label} aria-pressed={pressed} onClick={onClick} className={`${DISC} ${bar ? BAR : ''} ${FOCUS}`}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" className={iconClassName}>
          <path d={icon} />
        </svg>
      </button>
      <span aria-hidden="true" className="font-mono text-[11px] leading-none text-ink [text-shadow:0_0_3px_#000] pointer-coarse:hidden">
        {keyLabel}
      </span>
      <span aria-hidden="true" className={`h-[3px] w-[30px] ${pressed ? 'bg-white' : 'bg-transparent'}`} />
    </div>
  )
}

export const ICONS = {
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  fullscreenExit: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  sound: 'M4 9.5h3.5L13 5v14l-5.5-4.5H4z',
  soundOn: 'M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  soundOff: 'M16 9.5l5 5M21 9.5l-5 5',
  line: 'M6 12l6-6 6 6M6 19l6-6 6 6',
  pause: 'M8 5v14M16 5v14',
}
