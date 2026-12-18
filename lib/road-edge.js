// Surfaces entre le bord de l'asphalte et la glissière (ou le sol) : quelles bandes existent sur chaque segment de la
// piste, pour que `components/drive-road.js` les dessine et que `tests/road-edge.test.js` vérifie qu'aucune bande ne
// reste sans surface (trou au niveau des vibreurs, retour de Dylan du 2026-12-17). Module pur, sans three.js.
//
// Un segment va de l'échantillon `i` à `i + 1`. Les bandes (vibreur, gravier) sont dessinées seulement si les deux
// échantillons en ont : sur les segments de transition (premier et dernier d'un vibreur ou d'un gravier), rien n'est
// dessiné alors que `pavedEdge` (lib/terrain.js, qui sert aussi à la conduite) compte déjà le vibreur dès qu'un des deux
// bouts en a un. La dalle (`deckOn`) part de `pavedEdge` : le triangle entre l'asphalte et la dalle restait ouvert, sur le
// sol parfois 30 m plus bas (Monaco). `fillSpan` donne ce triangle.

import { KERB_WIDTH, getFeatures } from './circuit-features.js'
import { offsetPoint } from './drive-track.js'
import { getPitLane, laneOuter, relOf } from './pit-lane.js'
import { getTerrain, pavedEdge } from './terrain.js'

export const DECK_DROP = 0.2 // m : hors ville, la dalle n'existe que si le sol est à plus que cela sous la piste
export const OPEN_DEPTH = 0.25 // m : un bord ouvert devant un sol plus bas que cela est un trou (plus bas que DECK_DROP : on n'ajoute rien pour moins)
const FILL_MIN = 0.01 // m : une bande plus étroite que cela n'est pas dessinée

const sign = (side) => (side === 'right' ? 1 : -1)
const next = (road, i) => (i + 1) % road.points.length
const level = (road, i) => road.relief?.heights[i % road.points.length] ?? 0

// Le vibreur est-il dessiné sur le segment `i` ? (les deux bouts en ont un)
export const kerbDrawn = (road, side, i) => getFeatures(road).kerb[side][i] > 0 && getFeatures(road).kerb[side][next(road, i)] > 0
// Le gravier est-il dessiné sur le segment `i` ?
export const gravelDrawn = (road, side, i) => getFeatures(road).gravel[side][i] > 0 && getFeatures(road).gravel[side][next(road, i)] > 0

// Le sol à `offset` m de l'axe (positif = droite) est-il sous la piste, et de combien (m, positif = plus bas) ?
function depthAt(road, i, offset) {
  const terrain = getTerrain(road)
  if (!terrain) return 0
  const spot = offsetPoint(road, i, offset)
  return level(road, i) - terrain.surface(spot.x, spot.z)
}

// Règle de la dalle d'avant le 2026-12-17 (components/drive-road.js, `both(...)`) : glissière aux deux bouts du segment, plus
// loin que le revêtement aux deux bouts, et, hors ville, sol à plus de DECK_DROP sous la piste aux deux bouts.
export function oldDeckOn(road, side, i) {
  const features = getFeatures(road)
  const ok = (k) => features.wall[side][k] > 0 && features.wall[side][k] - pavedEdge(road, k, side) > 0.05 && (features.street || depthAt(road, k, sign(side) * features.wall[side][k]) > DECK_DROP)
  return ok(i) && ok(next(road, i))
}

// Dalle entre `pavedEdge` et la glissière, sur le segment `i` : l'ancienne règle, plus les segments où elle laissait un
// bord ouvert (glissière aux deux bouts, dalle possible à l'un des bouts, sol à plus de OPEN_DEPTH sous la piste à l'un des
// bouts). Tout segment ajouté est donc un trou d'avant ; aucun segment d'avant n'est retiré.
export function deckOn(road, side, i) {
  if (oldDeckOn(road, side, i)) return true
  const features = getFeatures(road)
  const j = next(road, i)
  const wi = features.wall[side][i]
  const wj = features.wall[side][j]
  if (!(wi > 0 && wj > 0)) return false
  if (!(wi - pavedEdge(road, i, side) > 0.05 || wj - pavedEdge(road, j, side) > 0.05)) return false
  return depthAt(road, i, sign(side) * wi) > OPEN_DEPTH || depthAt(road, j, sign(side) * wj) > OPEN_DEPTH
}

// Bord revêtu à l'échantillon `k` qui appartient à la voie des stands (ses surfaces sont dans components/drive-pit.js).
function inLane(road, side, k) {
  const lane = getPitLane(road)
  if (lane?.side !== side) return false
  const rel = relOf(road, road.cumulative[k])
  return rel >= lane.entry && rel <= lane.exit
}

// Largeur couverte (m depuis l'axe) à l'échantillon `k` du segment `i` par l'asphalte, le vibreur et le gravier dessinés.
export function coveredEdge(road, side, i, k) {
  const half = road.width / 2
  if (inLane(road, side, k)) return laneOuter(road, getPitLane(road), relOf(road, road.cumulative[k]))
  if (gravelDrawn(road, side, i)) return half + KERB_WIDTH + getFeatures(road).gravel[side][k]
  return kerbDrawn(road, side, i) ? half + KERB_WIDTH : half
}

// Bande à ajouter sur le segment `i` entre ce qui est dessiné (`coveredEdge`) et `pavedEdge` : sur un segment de
// transition, c'est le triangle qui complète la diagonale de la dalle. Seulement si le sol est visiblement plus bas que
// la piste (plus de OPEN_DEPTH à l'un des bouts où la bande a une largeur), sinon rien n'est ajouté : les circuits plats ne changent pas.
// Renvoie null ou `{ from: [i, j], to: [i, j], gravel }` : écarts à l'axe (m) aux deux bouts du segment ; `gravel` vrai
// quand la bande prolonge un gravier (matière du gravier), faux pour un vibreur (matière de la dalle).
export function fillSpan(road, side, i) {
  const j = next(road, i)
  const from = [coveredEdge(road, side, i, i), coveredEdge(road, side, i, j)]
  const to = [pavedEdge(road, i, side), pavedEdge(road, j, side)]
  if (!(to[0] - from[0] > FILL_MIN || to[1] - from[1] > FILL_MIN)) return null
  // Seuls les bouts où la bande a une largeur comptent : au sommet d'un triangle (largeur nulle), le sol est sous l'asphalte.
  const deep = [i, j].some((k, at) => to[at] - from[at] > FILL_MIN && [from[at], to[at]].some((offset) => depthAt(road, k, sign(side) * offset) > OPEN_DEPTH))
  if (!deep) return null
  const { gravel } = getFeatures(road)
  return { from, to, gravel: gravel[side][i] > 0 || gravel[side][j] > 0 }
}
