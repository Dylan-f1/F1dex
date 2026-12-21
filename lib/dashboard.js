// Ce que le tableau de bord de conduite dessine, en logique pure (testée avec `node --test`) : fraction du cadran,
// segments d'usure, état des barres de secteur, écart au meilleur tour, saisons proposées.

import { formatDelta } from './car-drive.js'
import { SEASON_YEAR } from './constants.js'
import { TYRE_WEAR } from './tyres.js'

// Échelle du cadran de vitesse, en km/h. Une F1 dépasse 330 km/h sur les plus longues lignes droites ; au-delà de
// l'échelle l'arc reste plein. Réglage de jeu, à valider par Dylan.
export const DIAL = { max: 350, tickEvery: 50 }

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Part de l'arc remplie (0 à 1) pour une vitesse en km/h.
export const speedFraction = (kmh) => (Number.isFinite(kmh) ? clamp(kmh / DIAL.max, 0, 1) : 0)

// Graduations du cadran : de 0 à `max`, une tous les `tickEvery` km/h (8 traits pour 0-350).
export const dialTicks = () => Array.from({ length: Math.floor(DIAL.max / DIAL.tickEvery) + 1 }, (_, i) => (i * DIAL.tickEvery) / DIAL.max)

// Segments d'usure : `on` allumés sur `total`, ceux à partir du seuil d'usure des pneus (`TYRE_WEAR.cliffFrom`) en jaune.
export function wearSegments(wear, total = 10) {
  const used = clamp(Number.isFinite(wear) ? wear : 0, 0, 1)
  return { total, on: Math.round(used * total), hotFrom: Math.ceil(TYRE_WEAR.cliffFrom * total - 1e-9) }
}

// Avancement d'une barre (arrêt aux stands) : `on` segments allumés sur `total`.
export const progressSegments = (done, total = 20) => ({ total, on: Math.round(clamp(Number.isFinite(done) ? done : 0, 0, 1) * total), hotFrom: total })

// État d'une barre de secteur : 'best' (violet, meilleur secteur), 'done' (blanc, temps du tour en cours), 'last'
// (blanc atténué, temps du tour précédent), 'empty' (à venir).
export function sectorBar(sector) {
  if (sector.time === null) return 'empty'
  if (sector.best) return 'best'
  return sector.fresh ? 'done' : 'last'
}

// Écart au meilleur tour : violet seulement quand on va plus vite que lui (écart négatif).
export function deltaView(delta) {
  if (delta === null || !Number.isFinite(delta)) return { tone: 'none', arrow: '', text: '–' }
  if (delta < 0) return { tone: 'best', arrow: '▼', text: formatDelta(delta).slice(1) }
  return { tone: 'plain', arrow: '▲', text: formatDelta(delta) }
}

// Saisons proposées dans l'en-tête. Une seule pour l'instant : la copie de secours et les appels OpenF1 sont
// figés sur `SEASON_YEAR`. Ajouter une saison = ajouter ici son année, une fois les données branchées (voir le rapport).
export const SEASONS = [SEASON_YEAR]
export const hasSeasonChoice = (seasons = SEASONS) => seasons.length > 1

// Panneau d'attente de la visionneuse (feu rouge puis vert). Phase : 'wait' (feu rouge), 'go' (feu vert, quelques
// instants), 'out' (fondu), 'none' (rien). Le vert n'apparaît que si l'on passait par l'attente : un rendu qui devient
// indisponible, ou une page déjà prête, n'affiche jamais de feu vert.
export function loadingPhase(phase, status) {
  if (status === 'loading') return 'wait'
  if (status === 'ready' && phase === 'wait') return 'go'
  return 'none'
}
