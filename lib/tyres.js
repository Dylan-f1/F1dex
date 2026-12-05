// Pneus de la conduite : trois gommes, leur adhérence et leur usure. Module pur, testé avec `node --test`.
// Réglages de jeu (pas des données Pirelli) : tout se règle ici.

import { maxLateralAccel } from './car-physics.js'

// `grip` : adhérence à neuf (multiplicateur ; le medium neuf vaut exactement la voiture sans usure). `life` : part de
// la distance de course au bout de laquelle le train est usé à 100 %.
export const COMPOUNDS = {
  SOFT: { grip: 1.04, life: 0.45 },
  MEDIUM: { grip: 1, life: 0.7 },
  HARD: { grip: 0.97, life: 1.05 },
}
export const COMPOUND_IDS = Object.keys(COMPOUNDS)
export const DEFAULT_COMPOUND = 'MEDIUM'

export const TYRE_WEAR = {
  freeLaps: 5, // en roulage libre, l'usure est celle d'une course de cinq tours
  minDistance: 4000, // m : une course très courte ne détruit pas les pneus en un tour
  fade: 0.06, // adhérence perdue de façon régulière jusqu'à 100 % d'usure
  cliffFrom: 0.7, // usure à partir de laquelle le pneu « s'écroule »
  cliff: 0.14, // adhérence perdue en plus, entre ce seuil et 100 %
}
const SLIDE_FULL = 0.12 // rapport vitesse latérale / vitesse qui compte comme une franche glissade

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export const compoundOr = (id, fallback = DEFAULT_COMPOUND) => (id in COMPOUNDS ? id : fallback)

// Gomme proposée d'office pour l'arrêt : une autre que celle montée au départ.
export const suggestedNext = (compound) => (compound === 'MEDIUM' ? 'HARD' : 'MEDIUM')

// Choix au clavier du train à monter au prochain arrêt : H (dur), M (medium) ou S (tendre), seulement dans la voie des
// stands (voir `tyreChoiceOpen`) : sur la piste, S freine. `seconds` : durée du panneau de choix ouvert au doigt ;
// `confirm` : durée du panneau montré après une lettre, pour confirmer.
export const TYRE_MENU = { seconds: 5, confirm: 1.5, letters: { h: 'HARD', m: 'MEDIUM', s: 'SOFT' } }

// Le choix des pneus est ouvert quand la voiture est dans la voie des stands, avant l'arrêt : ni sur la piste, ni pendant
// l'arrêt, ni une fois les pneus montés, ni la course finie. `pit` : { inLane, served, service } (état de conduite ou tableau de bord).
export const tyreChoiceOpen = (pit, finished = false) => Boolean(pit) && !finished && pit.inLane && !pit.served && !(pit.service > 0)

// Effet d'une touche enfoncée : { pick } (une gomme), { close } (Échap sur le choix ouvert) ou null si la touche n'est
// pas pour le choix (la conduite la traite). `key` est le caractère (`event.key`) : sur un clavier AZERTY, M n'est pas
// à la place du M américain.
export function tyreKey(open, { key, repeat }) {
  if (repeat) return null
  const letter = key?.toLowerCase()
  const pick = TYRE_MENU.letters[letter]
  if (pick) return { pick }
  return open && letter === 'escape' ? { close: true } : null
}

// Distance (m) que fait un train avant 100 % d'usure. `laps` : tours de course, ou null en roulage libre.
export function tyreLife(compound, { laps, length }) {
  const distance = Math.max((laps ?? TYRE_WEAR.freeLaps) * length, TYRE_WEAR.minDistance)
  return distance * COMPOUNDS[compoundOr(compound)].life
}

// Adhérence d'un train (multiplicateur) selon son usure, de 0 (neuf) à 1.
export function tyreGrip(compound, wear) {
  const { fade, cliffFrom, cliff } = TYRE_WEAR
  const used = clamp(wear, 0, 1)
  const collapse = Math.max(0, (used - cliffFrom) / (1 - cliffFrom))
  return COMPOUNDS[compoundOr(compound)].grip * (1 - fade * used - cliff * collapse)
}

// Fatigue infligée au pneu à cet instant : autour de 1 en roulant normalement, plus en virage appuyé et en glissade.
export function wearStress({ u, v, r }) {
  const speed = Math.abs(u)
  const lateral = Math.min(1, Math.abs(u * r) / maxLateralAccel(speed))
  const slide = Math.min(1, Math.abs(v) / Math.max(speed, 8) / SLIDE_FULL)
  return 0.8 + 0.5 * lateral + 0.8 * slide
}

// Usure en plus par mètre roulé hors piste. Elle ne dépend pas de la longueur de la course : proportionnelle, une
// sortie ne se verrait pas sur un grand circuit. 100 m d'herbe coûtent 5 % du train, 100 m de gravier 10 %.
export const OFF_TRACK_WEAR = { grass: 0.0005, gravel: 0.001 }

// `surface` : nature du sol sous la voiture ('asphalt', 'kerb', 'grass', 'gravel') ; asphalte et vibreurs n'ajoutent rien.
export const addWear = (wear, distance, life, stress = 1, surface = 'asphalt') =>
  Math.min(1, wear + distance * (stress / life + (OFF_TRACK_WEAR[surface] ?? 0)))
