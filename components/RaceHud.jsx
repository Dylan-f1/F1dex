'use client'

import { useId } from 'react'

import { formatLapTime } from '@/lib/car-drive'
import { MIN_STINT_WIDTH_FOR_LETTER_PERCENT, TYRES } from '@/lib/constants'
import { PIT_RULES } from '@/lib/pit-stop'
import { progressSegments, wearSegments } from '@/lib/dashboard'
import { COMPOUND_IDS, TYRE_WEAR, tyreChoiceOpen } from '@/lib/tyres'
import Digits from './Digits'
import { Segments, Slant, TyreRing } from './gauges'

// La course sur le tableau de bord : pneus et usure, voie des stands, arrivée. Même vocabulaire que DriveHud
// (panneaux `panel`, chiffres Saira, jaune pour ce qui demande attention ; icône de pneu et segments, choix de Dylan
// 10 A et 11 A du 2026-12-17) et que les barres de relais des résultats
// (couleur ET lettre de la gomme : le sens ne repose jamais sur la couleur seule).

const LIMIT = Math.round(PIT_RULES.limit * 3.6)
const BUTTON = `touch-manipulation select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-fastest`
const spec = (compound) => TYRES[compound] ?? TYRES.UNKNOWN
const laps = (count) => `${count} tour${count > 1 ? 's' : ''}`
const isWorn = (tyre) => tyre.wear >= TYRE_WEAR.cliffFrom

// Colonne de gauche, sous le compteur : le train monté, puis ce qu'il faut savoir des stands.
export function TyreStatus({ hud, onToggle }) {
  const { tyre, pit, race } = hud
  const { label } = spec(tyre.compound)
  const percent = Math.floor(tyre.wear * 100)
  const worn = isWorn(tyre)
  const limited = pit?.inLane && hud.phase === 'racing'
  const next = spec(tyre.next)
  const canChoose = tyreChoiceOpen(pit, race.finished) // dans la voie des stands, avant l'arrêt
  const summary = `Pneus ${label} : usure ${percent} %, ${laps(tyre.age)}`
  const segments = wearSegments(tyre.wear)
  return (
    <>
      {/* Le panneau est aussi le bouton du choix des pneus, actif seulement dans la voie des stands. */}
      <button
        type="button"
        disabled={!canChoose}
        aria-label={canChoose ? `${summary}. Prochain arrêt : ${next.label}. Choisir les pneus` : summary}
        aria-expanded={canChoose ? tyre.choosing : undefined}
        // `pointerdown` : un deuxième doigt posé pendant que l'autre accélère ne produit pas toujours de `click`.
        // Au clavier (Entrée, Espace), seul `click` arrive, avec `detail` à zéro.
        onPointerDown={onToggle}
        onClick={(event) => event.detail === 0 && onToggle()}
        className={`pointer-events-auto flex items-center gap-2.5 bg-panel/90 py-1.5 pr-3 pl-1.5 text-left enabled:active:bg-line max-[479px]:gap-1.5 max-[479px]:pr-1.5 ${BUTTON}`}
      >
        <TyreRing compound={tyre.compound} letter={spec(tyre.compound).letter} size="md" className="max-[479px]:size-8 max-[479px]:border-[5px] max-[479px]:text-[14px]" />
        <span aria-hidden="true" className="block">
          <span className="flex items-baseline gap-2">
            <span className="min-w-[2.4em] text-right font-display text-[22px] leading-none font-bold max-[479px]:min-w-[2.2em] max-[479px]:text-[19px]">
              <Digits value={`${percent} %`} spoken={false} />
            </span>
            <span className="text-[12px] text-mute uppercase max-[479px]:hidden">{laps(tyre.age)}</span>
          </span>
          <span className="mt-1 block">
            <Segments {...segments} segment="h-3 w-[5px] max-[479px]:h-2.5 max-[479px]:w-[3px]" className="max-[479px]:gap-px" />
          </span>
        </span>
        {pit !== null && !race.finished && (
          <span aria-hidden="true" className="ml-1 flex flex-col items-center gap-0.5 max-[479px]:ml-0">
            <span className="text-[10px] leading-none text-mute uppercase max-[479px]:hidden">arrêt{canChoose && ' ▾'}</span>
            <TyreRing compound={tyre.next} letter={next.letter} size="xs" />
          </span>
        )}
      </button>
      {limited && <Slant>Limiteur {LIMIT}</Slant>}
      {worn && !limited && !race.finished && <Slant tone="yellow">Pneus usés</Slant>}
      {pit && !pit.inLane && pit.toEntry !== null && !race.finished && (
        <div className="bg-panel/90 px-2 py-1 text-[13px]">
          Stands à {pit.side} : <span className="font-display font-bold">{pit.toEntry} m</span>
        </div>
      )}
    </>
  )
}

// Le panneau des stands s'affiche : dans la voie avant le box, pendant l'arrêt, ou quand le choix est ouvert.
const pitPanelShown = ({ tyre, pit, race, phase }) =>
  !race.finished && pit !== null && ((pit.inLane && !pit.served && phase === 'racing') || pit.service > 0 || tyre.choosing)

// Au centre de la scène : choix des pneus dans la voie des stands, arrêt en cours, arrivée.
export function RaceOverlay({ hud, onNextTyre, onRestart, onQuit }) {
  const { race, pit } = hud
  const stopping = pit !== null && pit.service > 0
  return (
    <>
      {race.finished ? <Finish race={race} onRestart={onRestart} onQuit={onQuit} /> : pitPanelShown(hud) && <PitPanel hud={hud} onNextTyre={onNextTyre} />}
      <p className="sr-only" aria-live="polite">
        {announce(hud, stopping)}
      </p>
    </>
  )
}

// Sous 640 px, le panneau des stands se pose dans la colonne de gauche (DriveHud), sous les drapeaux : il ne les
// recouvre jamais, quel que soit leur nombre. Au-dessus, il flotte à droite sous le chronomètre (`PitPanel`).
export function PitPanelColumn({ hud, onNextTyre }) {
  return pitPanelShown(hud) ? <PitPanel hud={hud} onNextTyre={onNextTyre} column /> : null
}

// Message pour les lecteurs d'écran : il ne change qu'aux moments qui comptent.
function announce({ tyre, pit, race }, stopping) {
  if (race.finished) return `Arrivée après ${laps(race.total)}. Temps total ${formatLapTime(race.time)}.`
  if (stopping) return 'Arrêt aux stands, changement de pneus.'
  if (tyre.picked) return `Prochain arrêt : pneus ${spec(tyre.next).label}.`
  if (tyre.choosing) return 'Choix des pneus : H pour dur, M pour medium, S pour tendre.'
  if (pit?.inLane) {
    return pit.served
      ? `Pneus ${spec(tyre.compound).label} montés.`
      : `Voie des stands, vitesse limitée à ${LIMIT} kilomètres par heure. Touches H, M ou S pour choisir les pneus ; dans les stands, on freine avec la flèche du bas ou Espace.`
  }
  return isWorn(tyre) ? 'Pneus usés.' : ''
}

function PitPanel({ hud, onNextTyre, column = false }) {
  const { pit, tyre } = hud
  const next = tyre.next
  const stopping = pit.service > 0
  const approaching = pit.inLane && !pit.served && hud.phase === 'racing' && !stopping
  const done = stopping ? 1 - pit.service / pit.serviceTotal : 0
  return (
    // À droite sous le chronomètre : au milieu, le panneau cacherait le bras de l’écurie et les mécaniciens.
    <div
      className={
        column
          ? 'pointer-events-auto w-[250px] max-w-[calc(100vw-24px)] bg-panel/95 px-3 pt-2 pb-2.5 text-center max-[479px]:w-[212px] max-[479px]:max-w-[calc(100vw-170px)] max-[479px]:px-2 min-[640px]:hidden'
          : 'pointer-events-auto absolute top-[7.5rem] right-3 z-10 w-[250px] bg-panel/95 px-3 pt-2 pb-2.5 text-center max-[639px]:hidden'
      }
    >
      <p className="flex items-center justify-center gap-2 whitespace-nowrap">
        <Slant small>{stopping ? 'À l’arrêt' : approaching ? 'Box' : 'Prochain arrêt'}</Slant>
        {(stopping || approaching) && (
          <span className="font-display text-[22px] leading-none font-bold">
            {stopping ? <Digits value={`${pit.service.toFixed(1)} s`} spoken={false} /> : `${pit.toBox} m`}
          </span>
        )}
      </p>
      {stopping && <Segments {...progressSegments(done)} segment="h-2 w-[7px]" className="mt-1.5" />}
      <div role="group" aria-label="Pneus à monter" className="mt-2 flex justify-center gap-2.5 max-[479px]:gap-2 max-[359px]:gap-1">
        {COMPOUND_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={next === id}
            aria-label={spec(id).label}
            // `pointerdown` : un deuxième doigt posé pendant que l'autre accélère ne produit pas toujours de `click`.
            onPointerDown={() => onNextTyre(id)}
            onClick={() => onNextTyre(id)}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 px-0.5 ${BUTTON}`}
          >
            <TyreRing compound={id} letter={spec(id).letter} size="lg" className={`max-[359px]:size-9 max-[359px]:border-[5px] max-[359px]:text-[16px] ${next === id ? 'outline-3 outline-offset-3 outline-white' : ''}`} />
            <span aria-hidden="true" className="font-mono text-[11px] leading-none pointer-coarse:hidden">
              {spec(id).letter}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

// Arrivée (choix 12 B de Dylan, 2026-12-18) : panneau inversé, blanc sur le fond sombre de la piste. Le carré blanc de
// la maquette devient un bout de piste vu de dessus, avec la ligne d'arrivée à damier et deux drapeaux à damier croisés.
// Interprétation à valider par Dylan. Le violet est celui du meilleur tour (jeton `fastest`), pas une teinte de plus.
function FinishTrack() {
  const id = useId()
  const check = `${id}-damier`
  return (
    <svg viewBox="0 0 320 84" role="presentation" aria-hidden="true" className="block h-auto w-full [@media(max-height:520px)]:hidden">
      <defs>
        {/* Damier de 8 px : deux cases par ligne et par colonne. */}
        <pattern id={check} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#fff" />
          <rect width="8" height="8" className="fill-bg" />
          <rect x="8" y="8" width="8" height="8" className="fill-bg" />
        </pattern>
      </defs>
      {/* Piste : bitume, bords blancs, axe pointillé. */}
      <rect x="0" y="36" width="320" height="48" className="fill-bg" />
      <rect x="0" y="36" width="320" height="3" fill="#fff" />
      <rect x="0" y="81" width="320" height="3" fill="#fff" />
      <line x1="0" y1="60" x2="320" y2="60" stroke="#fff" strokeWidth="2" strokeDasharray="14 12" />
      {/* Ligne d'arrivée : deux colonnes de cases. */}
      <rect x="212" y="39" width="16" height="42" fill={`url(#${check})`} />
      {/* Deux drapeaux croisés au-dessus de la ligne. */}
      <g stroke="#0c0f14" strokeWidth="3" strokeLinecap="round">
        <line x1="220" y1="38" x2="190" y2="4" />
        <line x1="220" y1="38" x2="250" y2="4" />
      </g>
      <g className="stroke-bg" strokeWidth="1.5">
        <polygon points="190,4 190,24 160,22 160,2" fill={`url(#${check})`} />
        <polygon points="250,4 250,24 280,22 280,2" fill={`url(#${check})`} />
      </g>
    </svg>
  )
}

function Finish({ race, onRestart, onQuit }) {
  const stops = race.stints.length - 1
  return (
    <div
      role="group"
      aria-label="Résultat de la course"
      className="pointer-events-auto absolute top-[max(7rem,calc(50%-10rem))] left-1/2 z-20 w-[min(340px,calc(100%-24px))] -translate-x-1/2 overflow-hidden bg-white text-bg [@media(max-height:520px)]:top-2"
    >
      <FinishTrack />
      <div className="px-4 pt-2.5 pb-3">
        <p className="font-display text-[22px] leading-none font-extrabold uppercase italic">
          Arrivée<span className="sr-only">, {laps(race.total)}</span>
        </p>
        <p className="mt-1 font-display text-[46px] leading-none font-extrabold">
          <span className="sr-only">Temps total </span>
          {formatLapTime(race.time)}
        </p>
        <p aria-hidden="true" className="font-mono text-[11px] tracking-[0.12em] text-bg/70 uppercase">
          {laps(race.total)}
        </p>
        <dl className="mt-2.5 grid grid-cols-2 gap-x-4 border-t-2 border-bg pt-1.5">
          <div>
            <dt className="text-[13px] text-bg/70">Meilleur tour</dt>
            <dd className="font-display text-[24px] leading-tight font-bold text-fastest">
              {race.bestLap === null ? 'aucun valide' : formatLapTime(race.bestLap)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-bg/70">Arrêts</dt>
            <dd className="font-display text-[24px] leading-tight font-bold">{stops}</dd>
          </div>
        </dl>
        <StintBar stints={race.stints} total={race.total} />
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onRestart}
            className={`min-h-11 flex-1 border-2 border-bg bg-bg font-display text-[18px] font-bold text-ink uppercase active:opacity-70 ${BUTTON}`}
          >
            Rejouer
          </button>
          <button
            type="button"
            onClick={onQuit}
            className={`min-h-11 flex-1 border-2 border-bg font-display text-[18px] font-bold uppercase hover:bg-bg hover:text-ink active:bg-bg active:text-ink ${BUTTON}`}
          >
            Quitter
          </button>
        </div>
      </div>
    </div>
  )
}

// La course en une barre, comme dans les résultats : un segment par train de pneus.
function StintBar({ stints, total }) {
  const description = stints.map((stint) => `${spec(stint.compound).label} à partir du tour ${stint.lap}`).join(', ')
  return (
    <div role="img" aria-label={description} className="relative mt-1 h-5 bg-track">
      {stints.map((stint, index) => {
        const width = ((stint.to - stint.from) / total) * 100
        const { letter, className } = spec(stint.compound)
        return (
          <span
            key={index}
            className={`absolute inset-y-0 flex items-center justify-center overflow-hidden text-[13px] font-extrabold shadow-[inset_-2px_0_0_var(--color-panel)] ${className}`}
            style={{ left: `${(stint.from / total) * 100}%`, width: `${width}%` }}
          >
            {width >= MIN_STINT_WIDTH_FOR_LETTER_PERCENT ? letter : ''}
          </span>
        )
      })}
    </div>
  )
}
