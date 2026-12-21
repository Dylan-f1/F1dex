'use client'

import { useEffect, useRef } from 'react'
import { CONFIRM_ITEMS, MENU, PAUSE_ITEMS } from '@/lib/pause'
import DriveHelp from './DriveHelp'
import { FOCUS } from './ui-classes'

// Menu de pause centré, comme un menu de jeu (choix 15 bis B de Dylan, 2026-12-18) : Reprendre, Options, Quitter.
// La ligne choisie est blanche et inclinée, avec ▸. Les options sont seulement celles qui existent déjà dans le jeu :
// son du moteur, aides à la conduite, trajectoire, plein écran, aide des touches. Rien d'autre.
//
// Le menu ne décide de rien : il affiche l'état de lib/pause.js et renvoie des actions (`onAct`). Il ne sait pas si
// le jeu est figé ni comment on quitte : « Quitter » renvoie l'action nommée, c'est l'appelant qui quitte la session.

const LABELS = { resume: 'Reprendre', options: 'Options', quit: 'Quitter', continue: 'Continuer la course' }
// Ligne choisie (focus ou survol) : blanc incliné. Le survol suit le même dessin que le focus.
const ROW =
  'group block w-full touch-manipulation font-display text-[40px] leading-none font-bold text-ink uppercase select-none [-webkit-tap-highlight-color:transparent] py-2.5 pointer-coarse:min-h-[60px] pointer-coarse:py-3 hover:bg-white hover:font-extrabold hover:text-bg hover:italic hover:[clip-path:polygon(0_0,100%_0,calc(100%_-_20px)_100%,20px_100%)] focus:bg-white focus:font-extrabold focus:text-bg focus:italic focus:outline-none focus:[clip-path:polygon(0_0,100%_0,calc(100%_-_20px)_100%,20px_100%)] max-[479px]:text-[34px]'
const SMALL_CAPS = 'font-mono text-[12px] tracking-[0.3em] text-mute uppercase'
const TOGGLE =
  'min-h-9 min-w-16 touch-manipulation border border-line px-3 font-display text-[16px] font-bold uppercase select-none hover:border-mute aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-bg pointer-coarse:min-h-11 ' + FOCUS

function Arrow() {
  return (
    <span aria-hidden="true" className="hidden group-hover:inline group-focus:inline">
      ▸{' '}
    </span>
  )
}

export default function PauseMenu({ pause, onAct, soundOn, onSound, lineOn, onLine, fullscreen, onFullscreen, assist, assistChoices, onAssist, raceText }) {
  const root = useRef(null)
  const refs = useRef([])
  const restore = useRef(null)

  // Le focus va sur la ligne choisie ; à la fermeture il revient où il était (le plus souvent nulle part : la conduite).
  useEffect(() => {
    restore.current = document.activeElement
    return () => {
      const previous = restore.current
      if (previous && previous !== document.body && document.contains(previous)) previous.focus?.()
      else document.activeElement?.blur?.()
    }
  }, [])
  useEffect(() => {
    if (pause.menu === MENU.options) root.current?.querySelector('[data-first]')?.focus()
    else refs.current[pause.index]?.focus()
  }, [pause.menu, pause.index])

  const items = pause.menu === MENU.confirmQuit ? CONFIRM_ITEMS : PAUSE_ITEMS

  // Tab reste dans le menu ; flèches haut et bas parcourent la liste.
  function onKeyDown(event) {
    if (event.key === 'Tab') {
      const focusable = [...root.current.querySelectorAll('button, summary, a[href]')].filter((element) => element.getClientRects().length > 0)
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && pause.menu !== MENU.options) {
      event.preventDefault()
      onAct({ type: 'move', delta: event.key === 'ArrowDown' ? 1 : -1 })
    }
  }

  let screen
  if (pause.menu === MENU.options) {
    screen = (
      <div className="w-[min(520px,100%)] max-h-full overflow-y-auto overscroll-contain bg-panel/95 px-6 py-4 max-[479px]:px-4">
        <h2 className={`text-center ${SMALL_CAPS}`}>— Options —</h2>
        <Block title="Son">
          <Row label="Son du moteur">
            <button type="button" data-first aria-pressed={soundOn} onClick={onSound} className={TOGGLE}>
              {soundOn ? 'Oui' : 'Non'}
            </button>
          </Row>
        </Block>
        <Block title="Aides">
          <Row label="Aides à la conduite">
            <div role="radiogroup" aria-label="Aides à la conduite" className="flex">
              {assistChoices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={assist === choice.id}
                  onClick={() => onAssist(choice.id)}
                  className={`min-h-9 touch-manipulation border border-line px-2.5 font-display text-[15px] font-bold uppercase select-none hover:border-mute aria-checked:border-white aria-checked:bg-white aria-checked:text-bg pointer-coarse:min-h-11 ${FOCUS}`}
                >
                  {choice.short}
                </button>
              ))}
            </div>
          </Row>
          <p className="pb-1 text-[13px] text-mute">Changer d’aides recommence la course.</p>
        </Block>
        <Block title="Affichage">
          <Row label="Trajectoire">
            <button type="button" aria-pressed={lineOn} onClick={onLine} className={TOGGLE}>
              {lineOn ? 'Oui' : 'Non'}
            </button>
          </Row>
          <Row label="Plein écran">
            <button type="button" aria-pressed={fullscreen} onClick={onFullscreen} className={TOGGLE}>
              {fullscreen ? 'Oui' : 'Non'}
            </button>
          </Row>
        </Block>
        <Block title="Commandes">
          <details className="text-[15px]">
            <summary className={`cursor-pointer touch-manipulation py-1.5 pointer-coarse:min-h-11 pointer-coarse:py-3 ${FOCUS}`}>Touches et aide</summary>
            <DriveHelp />
          </details>
        </Block>
        <button
          type="button"
          onClick={() => onAct({ type: 'back' })}
          className={`mt-3 min-h-11 w-full touch-manipulation border border-ink font-display text-[20px] font-bold text-ink uppercase select-none hover:bg-ink hover:text-bg active:bg-ink active:text-bg ${FOCUS}`}
        >
          Retour
        </button>
      </div>
    )
  } else {
    const confirm = pause.menu === MENU.confirmQuit
    screen = (
      <div className="w-[min(420px,100%)] text-center">
        <h2 className={`mb-3 ${SMALL_CAPS}`}>{confirm ? '— Quitter la course ? —' : '— Pause —'}</h2>
        {confirm && <p className="mx-auto mb-3 max-w-[32ch] text-[15px] text-ink">{raceText} La course en cours sera perdue.</p>}
        {items.map((item, index) => (
          <button
            key={item}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            onClick={() => onAct({ type: 'pick', item })}
            className={`${ROW} ${item === 'quit' && confirm ? 'mt-1' : ''}`}
          >
            <Arrow />
            {item === 'quit' && confirm ? 'Quitter la course' : LABELS[item]}
          </button>
        ))}
        <p className="mt-4 font-mono text-[11px] text-mute pointer-coarse:hidden">
          {confirm ? '↑ ↓ choisir · Entrée valider · Échap retour' : '↑ ↓ choisir · Entrée valider · Échap ou P reprendre'}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={pause.menu === MENU.options ? 'Options' : pause.menu === MENU.confirmQuit ? 'Quitter la course ?' : 'Pause'}
      onKeyDown={onKeyDown}
      className="absolute inset-0 z-30 flex items-center justify-center bg-track/65 p-3"
    >
      {screen}
    </div>
  )
}

function Block({ title, children }) {
  return (
    <section className="mt-3">
      <h3 className="font-display text-[18px] leading-none font-extrabold text-mute uppercase italic">{title}</h3>
      <div className="mt-1">{children}</div>
    </section>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line py-1">
      <span className="text-[15px]">{label}</span>
      {children}
    </div>
  )
}
