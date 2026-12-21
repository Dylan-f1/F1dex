'use client'

import { useRef } from 'react'
import { formatDelta, formatLapTime } from '@/lib/car-drive'
import { deltaView, dialTicks, sectorBar, speedFraction } from '@/lib/dashboard'
import { dragStick } from '@/lib/touch-stick'
import Digits from './Digits'
import { Slant } from './gauges'
import { PitPanelColumn, RaceOverlay, TyreStatus } from './RaceHud'

// Tableau de bord de la conduite, dans le vocabulaire « retransmission » du reste du site : panneaux `panel`,
// chiffres Saira en cases fixes (voir `Digits`), meilleur temps en violet (`fastest`), drapeau jaune (`tyre-medium`) quand on sort de
// la piste ou que le tour est supprimé. Aucune couleur nouvelle : le sens ne repose jamais sur la couleur seule.
// Superposé à la visionneuse 3D ; les panneaux ne captent pas le pointeur, seules les commandes tactiles le font.
// Sous 480 px, les deux panneaux se resserrent pour laisser la place au bouton du cadre, entre eux.

// Pavés inclinés (choix 13 A de Dylan, 2026-12-18, « à revoir pour faire mieux ») : même geste qu'avant, seule la forme change.
const SLANT = '[clip-path:polygon(12px_0,100%_0,calc(100%_-_12px)_100%,0_100%)]'
const PAD_CLASS = `pointer-events-auto flex h-[62px] w-[74px] touch-none items-center justify-center font-display text-[18px] font-bold uppercase italic select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] ${SLANT}`
const BRAKE_PAD = `${PAD_CLASS} bg-panel/85 text-ink active:bg-ink active:text-bg`
const THROTTLE_PAD = `${PAD_CLASS} bg-white text-bg active:bg-mute`
const LIGHTS = [0, 1, 2, 3, 4]

// `lowPads` : le bandeau du bas est masqué (téléphone), les commandes tactiles descendent sous les pouces.
export default function DriveHud({ hud, onTouch, onQuit, onNextTyre, onToggleTyres, onRestart, lowPads = false }) {
  if (!hud) return null
  const lapMessage = hud.laps > 0 ? `Tour ${hud.laps} terminé en ${formatLapTime(hud.lastLap)}${hud.lastLapValid ? '' : ', supprimé'}.` : ''
  return (
    <>
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5">
        <SpeedDial speed={hud.speed} gear={hud.gear} />
        <TyreStatus hud={hud} onToggle={onToggleTyres} />
        {!hud.onTrack && hud.surface !== 'kerb' && <Flag>{hud.surface === 'gravel' ? 'Gravier' : 'Hors piste'}</Flag>}
        {hud.notice && <Flag>{hud.notice}</Flag>}
        {hud.running && !hud.lapValid && <Flag>Tour supprimé</Flag>}
        <button
          type="button"
          aria-label="Quitter la conduite"
          onClick={onQuit}
          className="pointer-events-auto hidden h-11 touch-manipulation items-center bg-panel/90 px-3 font-display text-[15px] font-bold uppercase select-none [-webkit-tap-highlight-color:transparent] pointer-coarse:flex active:bg-ink active:text-bg"
        >
          Quitter
        </button>
        {/* Écran étroit : le panneau des stands vient après les drapeaux et « Quitter », jamais par-dessus. */}
        <PitPanelColumn hud={hud} onNextTyre={onNextTyre} />
      </div>

      <TimingPanel hud={hud} />

      {hud.lights !== null && (
        <div
          role="img"
          aria-label={hud.phase === 'lights' ? `Feux de départ : ${hud.lights} sur 5 allumés` : 'Départ !'}
          // Sous 400 px, le panneau des pneus passe sur deux lignes : les feux restent sous la colonne de gauche.
          className="pointer-events-none absolute top-[38%] left-1/2 flex -translate-x-1/2 gap-2 bg-panel/90 px-3 py-2 max-[399px]:top-[max(38%,12.25rem)]"
        >
          {LIGHTS.map((light) => (
            <span
              key={light}
              className={`h-4 w-4 rounded-full border border-line ${light < hud.lights ? 'bg-tyre-soft' : 'bg-bg'}`}
            />
          ))}
        </div>
      )}

      {/* Seuls les tours terminés et le départ sont annoncés : la vitesse change dix fois par seconde. */}
      <p className="sr-only" aria-live="polite">
        {hud.phase === 'racing' && hud.lights !== null ? 'Départ.' : lapMessage}
      </p>

      <TouchControls onTouch={onTouch} low={lowPads} />
      {/* Après les commandes tactiles : ses boutons passent devant la zone du joystick. */}
      <RaceOverlay hud={hud} onNextTyre={onNextTyre} onRestart={onRestart} onQuit={onQuit} />
    </>
  )
}

// Cadran de vitesse en arc (choix 7 C) : l'arc se remplit de 0 à DIAL.max km/h. Le chiffre reste en cases fixes
// (`Digits`), posé en HTML par-dessus le dessin : un texte SVG bougerait d'un chiffre à l'autre. Le rapport est un texte
// secondaire sous la vitesse. Place réservée à trois chiffres.
const ARC = 'M15 75A60 60 0 0 1 135 75'
function SpeedDial({ speed, gear }) {
  return (
    <div aria-hidden="true" className="relative w-[150px] bg-panel/90 px-2.5 pt-1.5 pb-0.5 max-[479px]:w-[128px] max-[479px]:px-1.5">
      <svg viewBox="0 0 150 106" className="block w-full" fill="none">
        <path d={ARC} className="stroke-line" strokeWidth="8" />
        <path d={ARC} pathLength="100" className="stroke-ink" strokeWidth="8" strokeDasharray={`${speedFraction(speed) * 100} 101`} />
        <g className="stroke-mute" strokeWidth="2">
          {dialTicks().map((fraction) => {
            const angle = Math.PI + fraction * Math.PI
            return (
              <line
                key={fraction}
                x1={(75 + Math.cos(angle) * 51).toFixed(1)}
                y1={(75 + Math.sin(angle) * 51).toFixed(1)}
                x2={(75 + Math.cos(angle) * 45).toFixed(1)}
                y2={(75 + Math.sin(angle) * 45).toFixed(1)}
              />
            )
          })}
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-1 text-center">
        <div className="min-w-[1.47em] font-display text-[34px] leading-none font-extrabold max-[479px]:text-[26px]">
          <Digits value={speed} spoken={false} />
        </div>
        {/* Le rapport engagé est une valeur qu'on lit en roulant : 16 px, en blanc ; l'unité reste discrète. */}
        <div className="flex items-baseline justify-center gap-1 text-[11px] text-mute uppercase max-[479px]:gap-0.5 max-[479px]:text-[10px]">
          <span>km/h · rapport</span>
          <span className="font-display text-[16px] leading-none font-bold text-ink">{gear}</span>
        </div>
      </div>
    </div>
  )
}

const BAR_TONE = { best: 'bg-fastest', done: 'bg-ink', last: 'bg-ink/60', empty: 'bg-line' }

// Chrono en haut à droite (choix 8 A) : tour et temps en cours, trois secteurs en barres (violet = meilleur secteur,
// blanc = temps du tour, vide = à venir), écart en pastille, meilleur tour. « Dernier » n'est plus affiché mais reste
// dit par la liste cachée et l'annonce de fin de tour. Chiffres en cases fixes : rien ne bouge.
function TimingPanel({ hud }) {
  const delta = deltaView(hud.delta)
  const deltaTone = delta.tone === 'best' ? 'text-fastest' : delta.tone === 'plain' ? 'text-ink' : 'text-mute'
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute top-3 right-3 w-[240px] bg-panel/90 pb-1.5 max-[479px]:w-[132px] max-[359px]:w-[122px]">
        <div className="flex items-start max-[479px]:flex-col max-[479px]:items-end">
          <Slant small tone="white" className="max-[479px]:self-stretch">
            Tour {hud.race.lap}
            {hud.race.total ? `/${hud.race.total}` : ''}
          </Slant>
          {/* Largeur de « 8:88.888 » réservée : le panneau ne s'élargit pas à 10 secondes ni à la minute. */}
          <div className="ml-auto min-w-[3.4em] px-3 pt-0.5 text-right font-display text-[28px] leading-none font-bold max-[479px]:px-2 max-[479px]:text-[24px]">
            <Digits value={hud.running ? formatLapTime(hud.lapTime) : '–'} struck={hud.running && !hud.lapValid} spoken={false} />
          </div>
        </div>
        <div className="mt-1.5 flex gap-[3px] px-2.5 max-[479px]:px-2">
          {hud.sectors.map((sector, index) => {
            const state = sectorBar(sector)
            return (
              <div key={index} className="min-w-0 flex-1">
                <div className={`h-1.5 ${BAR_TONE[state]}`} />
                <div className={`mt-0.5 text-center font-display text-[13px] leading-none font-semibold ${state === 'empty' ? 'text-mute' : state === 'last' ? 'opacity-60' : ''} max-[479px]:text-[12px]`}>
                  <span className="max-[479px]:hidden">S{index + 1} </span>
                  <Digits value={sector.time === null ? '–' : sector.time.toFixed(1)} spoken={false} />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2 px-2.5 font-display text-[14px] font-semibold max-[479px]:flex-col max-[479px]:items-end max-[479px]:gap-0 max-[479px]:px-2">
          <span className={`whitespace-nowrap ${deltaTone}`}>
            {delta.arrow && `${delta.arrow} `}
            <Digits value={delta.text} spoken={false} />
            {delta.tone !== 'none' && delta.text.length <= 7 && <span className="max-[479px]:hidden"> au meilleur</span>}
          </span>
          {hud.bestLap !== null && (
            <span className="whitespace-nowrap">
              <span className="font-medium text-mute">Meilleur </span>
              <span className="text-fastest">
                <Digits value={formatLapTime(hud.bestLap)} spoken={false} />
              </span>
            </span>
          )}
        </div>
      </div>
      <dl className="sr-only">
        <dt>Tour</dt>
        <dd>
          {hud.race.lap}
          {hud.race.total ? ` sur ${hud.race.total}` : ''}, {hud.running ? formatLapTime(hud.lapTime) : 'pas démarré'}
          {hud.running && !hud.lapValid ? ', supprimé' : ''}
        </dd>
        <dt>Écart au meilleur tour</dt>
        <dd>{hud.delta === null ? 'aucun' : formatDelta(hud.delta)}</dd>
        {hud.sectors.map((sector, index) => (
          <div key={index}>
            <dt>Secteur {index + 1}</dt>
            <dd>{sector.time === null ? 'à venir' : `${sector.time.toFixed(1)}${sector.best ? ', meilleur' : ''}`}</dd>
          </div>
        ))}
        {hud.lastLap !== null && (
          <>
            <dt>Dernier tour</dt>
            <dd>
              {formatLapTime(hud.lastLap)}
              {hud.lastLapValid ? '' : ', supprimé'}
            </dd>
          </>
        )}
        {hud.bestLap !== null && (
          <>
            <dt>Meilleur tour</dt>
            <dd>{formatLapTime(hud.bestLap)}</dd>
          </>
        )}
      </dl>
    </>
  )
}

function Flag({ children }) {
  return (
    <div className="bg-tyre-medium px-3 py-1 font-display text-[16px] font-extrabold text-bg uppercase">{children}</div>
  )
}

// Commandes à l'écran, affichées seulement sur appareil tactile (`pointer: coarse`) : joystick de direction à gauche,
// frein et gaz à droite. Chaque commande suit son propre doigt (pointer capture) : on peut tourner et accélérer en
// même temps. Au clavier, ce sont les touches qui pilotent : le bloc est masqué aux lecteurs d'écran.
function TouchControls({ onTouch, low }) {
  const hold = (patch) => ({
    onPointerDown(event) {
      event.currentTarget.setPointerCapture(event.pointerId)
      onTouch(patch.on)
    },
    onPointerUp: () => onTouch(patch.off),
    onPointerCancel: () => onTouch(patch.off),
    // Le système peut reprendre le pointeur (geste, notification) sans envoyer `pointerup` : on lâche aussi dans ce cas.
    onLostPointerCapture: () => onTouch(patch.off),
    onContextMenu: (event) => event.preventDefault(),
  })
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden pointer-coarse:block">
      <SteeringStick onTouch={onTouch} low={low} />
      <div className={`absolute right-3 flex gap-1 ${low ? 'bottom-4' : 'bottom-[76px]'}`}>
        <button type="button" tabIndex={-1} className={BRAKE_PAD} {...hold({ on: { brake: 1 }, off: { brake: 0 } })}>
          Frein
        </button>
        <button type="button" tabIndex={-1} className={THROTTLE_PAD} {...hold({ on: { throttle: 1 }, off: { throttle: 0 } })}>
          Gaz
        </button>
      </div>
    </div>
  )
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Joystick gauche-droite. La zone sensible (le quart bas gauche de la scène) est plus grande que le dessin : le
// socle vient se placer sous le pouce, où qu'il se pose, et le glissement se mesure depuis ce point. Les positions
// sont écrites directement dans le DOM, sans rendu React à chaque mouvement du doigt.
function SteeringStick({ onTouch, low }) {
  const base = useRef(null)
  const knob = useRef(null)
  const drag = useRef(null) // { id, origin, zone, rest, shiftY } tant qu'un doigt tient le joystick

  function move(x) {
    const { zone, rest, shiftY } = drag.current
    const next = dragStick(drag.current.origin, x)
    drag.current.origin = next.origin
    const shiftX = clamp(next.origin - (rest.left + rest.width / 2), zone.left - rest.left, zone.right - rest.right)
    base.current.style.transform = `translate(${shiftX}px, ${shiftY}px)`
    knob.current.style.transform = `translateX(${next.offset}px)`
    onTouch({ steer: next.steer })
  }

  function press(event) {
    if (drag.current) return // un deuxième doigt dans la zone est ignoré
    event.currentTarget.setPointerCapture(event.pointerId)
    const zone = event.currentTarget.getBoundingClientRect()
    const rest = base.current.getBoundingClientRect()
    const shiftY = clamp(event.clientY - (rest.top + rest.height / 2), zone.top - rest.top, zone.bottom - rest.bottom)
    knob.current.style.transition = 'none'
    drag.current = { id: event.pointerId, origin: event.clientX, zone, rest, shiftY }
    move(event.clientX)
  }

  function release(event) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    base.current.style.transform = ''
    knob.current.style.transition = ''
    knob.current.style.transform = ''
    onTouch({ steer: 0 })
  }

  return (
    <div
      className={`pointer-events-auto absolute left-0 h-1/2 w-[max(55%,184px)] touch-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] ${low ? 'bottom-0' : 'bottom-[60px]'}`}
      onPointerDown={press}
      onPointerMove={(event) => drag.current?.id === event.pointerId && move(event.clientX)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        ref={base}
        data-stick
        className={`absolute bottom-4 left-3 h-[68px] w-40 border-y border-ink/30 bg-panel/70 [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)]`}
      >
        {/* Graduation : cinq traits, celui du milieu (tout droit) plus haut. */}
        <div className="absolute inset-x-6 top-1.5 flex justify-between">
          {[0, 1, 2, 3, 4].map((tick) => (
            <span key={tick} className={`w-[2px] bg-ink/60 ${tick === 2 ? 'h-3.5' : 'h-2'}`} />
          ))}
        </div>
        <span
          ref={knob}
          className="absolute top-1/2 left-1/2 -mt-[23px] -ml-[21px] h-[46px] w-[42px] bg-white transition-transform duration-100 ease-out [clip-path:polygon(8px_0,100%_0,calc(100%_-_8px)_100%,0_100%)] motion-reduce:transition-none"
        />
      </div>
    </div>
  )
}
