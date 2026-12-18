// Équipements d'un circuit déduits de sa seule ligne centrale : vibreurs, bacs à gravier, murs de pneus. Les vrais
// circuits n'ont pas ces données dans MultiViewer, on les place comme sur un circuit moderne : des vibreurs à
// l'intérieur des virages (et à la sortie, à l'extérieur), du gravier et un mur à l'extérieur. Module pur, testé.
//
// Les côtés sont `left` / `right` dans le sens de la marche (comme offsetPoint : positif = droite). Chaque tableau a
// une valeur par échantillon de la ligne centrale.

import { settingOf } from './circuit-setting.js'
import { indexAt, offsetPoint } from './drive-track.js'
import { getPitLane, legacyPitLane, nearLane, relOf } from './pit-lane.js'

const PIT_MARGIN = 6 // m avant l'entrée et après la sortie de la voie des stands, sans vibreur ni gravier de ce côté (la glissière d'une rue y reste : voir clearPitLane)
const PIT_WALL_GAP = 0.5 // m : une glissière gardée dans la marge reste au moins à cette distance du revêtement de la voie
export const KERB_WIDTH = 1.4 // m, au-delà du trait blanc
export const WALL_GAP = 1.5 // m entre le bord du gravier et le mur
export const WALL_HEIGHT = 1.1
export const STREET_WALL_MIN = 0.9 // m : le plus près du bord de piste qu'une glissière de rue puisse se tenir
const STREET_CLEARANCE = 0.8 // m entre une glissière de rue et le bord d'un autre tronçon
export const STREET_WALL = 1.9 // m entre le bord de piste et la glissière d'une rue (au-delà du vibreur)
export const GRAVEL_WIDTH = { min: 6, max: 14 } // m, selon la vitesse du virage
const CORNER_RADIUS = 280 // m : plus serré, c'est un virage qui reçoit des équipements
const MIN_CORNER_LENGTH = 15 // m
const MERGE_GAP = 12 // m : deux portions de virage de même sens plus proches que cela n'en font qu'une
const EXIT_SHARE = 0.45 // part finale du virage où l'extérieur reçoit aussi un vibreur
const GRAVEL_RUNOFF = 15 // m de gravier après la fin du virage
const TAPER = 4 // échantillons de raccord aux extrémités du gravier
const CLEAR_SPAN = 80 // m : les tronçons plus proches que cela (le long de la piste) ne comptent pas comme « autre »
const CLEARANCE = 4 // m minimum entre un équipement et un autre tronçon de piste

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const SIDES = ['left', 'right']
const sign = (side) => (side === 'right' ? 1 : -1)

// Tronçons de virage : { start, end, direction } en indices « déroulés » à partir d'un échantillon droit (pas de
// virage qui enjambe le début du tableau), direction +1 = à gauche.
function findCorners(track) {
  const count = track.points.length
  const limit = 1 / CORNER_RADIUS
  // Courbure lissée sur 5 échantillons : le bruit d'un tracé ne doit pas fabriquer de faux virages.
  const smooth = track.curvature.map((_, index) => {
    let total = 0
    for (let offset = -2; offset <= 2; offset += 1) total += track.curvature[(index + offset + count) % count]
    return total / 5
  })
  const direction = smooth.map((value) => (Math.abs(value) > limit ? Math.sign(value) : 0))
  const base = Math.max(0, direction.indexOf(0))
  const runs = []
  for (let step = 0; step < count; step += 1) {
    const index = (base + step) % count
    const here = direction[index]
    if (here === 0) continue
    const last = runs[runs.length - 1]
    if (last && last.direction === here && step - last.end - 1 <= MERGE_GAP / track.spacing) last.end = step
    else runs.push({ start: step, end: step, direction: here })
  }
  return { runs: runs.filter((run) => (run.end - run.start + 1) * track.spacing >= MIN_CORNER_LENGTH), base, smooth }
}

const emptyFeatures = (count) => ({
  kerb: { left: new Uint8Array(count), right: new Uint8Array(count) },
  gravel: { left: new Float32Array(count), right: new Float32Array(count) },
  wall: { left: new Float32Array(count), right: new Float32Array(count) },
  street: false, // vrai dans une ville : glissière continue au ras de la piste, pas de gravier
  corners: 0,
  cornerList: [], // { start, end, direction (+1 = gauche), radius, length } : indices d'échantillons, rayon minimal en m
})

// L'équipement le long de la normale en `index` passerait-il sur un autre tronçon de la piste ?
function blocked(track, index, side, offsets, clearance = CLEARANCE) {
  const count = track.points.length
  const clearSamples = Math.ceil(CLEAR_SPAN / track.spacing)
  const need = track.width / 2 + clearance
  for (const offset of offsets) {
    const spot = offsetPoint(track, index, sign(side) * offset)
    for (let other = 0; other < count; other += 1) {
      const gap = Math.abs(other - index)
      if (Math.min(gap, count - gap) <= clearSamples) continue
      const point = track.points[other]
      if (Math.hypot(point.x - spot.x, point.z - spot.z) < need) return true
    }
  }
  return false
}

// Efface les portions de moins de `MIN_RUN` échantillons (sur la boucle) : une portion isolée serait un mur ou un
// gravier qu'on pourrait toucher sans bien le voir.
const MIN_RUN = 3
function dropShortRuns(values) {
  const count = values.length
  const start = values.findIndex((value) => !(value > 0))
  if (start < 0) return
  let run = []
  for (let step = 1; step <= count; step += 1) {
    const index = (start + step) % count
    if (values[index] > 0) run.push(index)
    else {
      if (run.length < MIN_RUN) for (const at of run) values[at] = 0
      run = []
    }
  }
}

// La voie des stands passe avant tout : pas de vibreur ni de gravier de son côté sur sa longueur, et aucun gravier ni
// mur d'un autre tronçon qui viendrait mordre dessus.
function clearPitLane(track, features, lane, keepEnds = false) {
  if (!lane) return
  const edge = track.width / 2
  track.points.forEach((_, index) => {
    const rel = relOf(track, track.cumulative[index])
    const alongside = rel >= lane.entry - PIT_MARGIN && rel <= lane.exit + PIT_MARGIN
    for (const side of SIDES) {
      const offsets = [features.wall[side][index], edge + KERB_WIDTH + features.gravel[side][index] / 2]
      const bites =
        (alongside && side === lane.side) ||
        (!alongside &&
          (features.gravel[side][index] > 0 || features.wall[side][index] > 0) &&
          offsets.some((offset) => {
            if (offset <= 0) return false
            const spot = offsetPoint(track, index, sign(side) * offset)
            return nearLane(lane, spot.x, spot.z, 1)
          }))
      if (!bites) continue
      // Dans la marge de 6 m avant l'entrée et après la sortie, la glissière d'une rue reste (elle est continue en ville ;
      // demande de Dylan du 2026-12-18) : le long de la voie elle-même (de l'entrée à la sortie) elle est retirée, et là
      // où elle toucherait le revêtement de la voie aussi. Vibreur et gravier sont retirés comme avant.
      const margin = alongside && side === lane.side && (rel < lane.entry || rel > lane.exit)
      const offset = features.wall[side][index]
      const keepWall = keepEnds && features.street && margin && offset > 0 && !nearLane(lane, offsetPoint(track, index, sign(side) * offset).x, offsetPoint(track, index, sign(side) * offset).z, PIT_WALL_GAP)
      features.gravel[side][index] = 0
      if (!keepWall) features.wall[side][index] = 0
      features.kerb[side][index] = 0
    }
  })
}

const cache = new WeakMap()
const layoutCache = new WeakMap()

// Équipements de `track` (calculés une fois par piste).
export function getFeatures(track) {
  if (!cache.has(track)) cache.set(track, computeFeatures(track, getPitLane(track)))
  return cache.get(track)
}

// Équipements tels qu'avant la voie propre à Monaco (lib/pit-lane.js, legacyPitLane) : seulement pour tirer la ville
// de Monaco comme avant. Ailleurs, les mêmes que getFeatures.
export function layoutFeatures(track) {
  if (legacyPitLane(track) === getPitLane(track)) return getFeatures(track)
  if (!layoutCache.has(track)) layoutCache.set(track, computeFeatures(track, legacyPitLane(track)))
  return layoutCache.get(track)
}

function computeFeatures(track, lane) {
  const count = track.points.length
  const features = emptyFeatures(count)
  features.street = settingOf(track) === 'urban'
  const { runs, base, smooth } = findCorners(track)
  features.corners = runs.length
  const edge = track.width / 2
  for (const run of runs) {
    const inside = run.direction > 0 ? 'left' : 'right'
    const outside = run.direction > 0 ? 'right' : 'left'
    const length = run.end - run.start + 1
    let peak = 0
    for (let step = run.start; step <= run.end; step += 1) peak = Math.max(peak, Math.abs(smooth[(base + step) % count]))
    const width = clamp(1 / peak / 25, GRAVEL_WIDTH.min, GRAVEL_WIDTH.max)
    features.cornerList.push({
      start: (base + run.start) % count,
      end: (base + run.end) % count,
      direction: run.direction,
      radius: 1 / peak,
      length: length * track.spacing,
    })
    const exitStart = run.end - Math.floor(length * EXIT_SHARE)
    for (let step = run.start; step <= run.end + Math.ceil(GRAVEL_RUNOFF / track.spacing); step += 1) {
      const index = (base + step) % count
      if (step >= run.start + 1 && step <= run.end - 1) features.kerb[inside][index] = 1
      if (step >= exitStart && step <= run.end + 2) features.kerb[outside][index] = 1
      // Gravier à l'extérieur, raccordé en pente aux deux bouts.
      const fromStart = step - run.start
      const toEnd = run.end + Math.ceil(GRAVEL_RUNOFF / track.spacing) - step
      const taper = Math.min(1, (Math.min(fromStart, toEnd) + 1) / TAPER)
      if (!features.street) features.gravel[outside][index] = Math.max(features.gravel[outside][index], width * taper)
    }
  }
  // Murs derrière le gravier ; rien là où l'équipement passerait sur un autre tronçon de la piste (Monaco, Suzuka).
  for (const side of SIDES) {
    for (let index = 0; index < count; index += 1) {
      if (features.street) {
        // Rue : la glissière longe toute la piste. Là où un autre tronçon est tout près (épingle), elle se rapproche
        // de la piste, jusqu'à longer le bord de l'autre côté : sans cela, un trou laissait la voiture sortir.
        for (let offset = edge + STREET_WALL; offset >= edge + STREET_WALL_MIN; offset -= 0.5) {
          if (!blocked(track, index, side, [offset], STREET_CLEARANCE)) {
            features.wall[side][index] = offset
            break
          }
        }
        continue
      }
      const gravel = features.gravel[side][index]
      if (gravel <= 0) continue
      const wallOffset = edge + KERB_WIDTH + gravel + WALL_GAP
      if (blocked(track, index, side, [edge + KERB_WIDTH + 1, edge + KERB_WIDTH + gravel, wallOffset])) {
        features.gravel[side][index] = 0
      } else features.wall[side][index] = wallOffset
    }
  }
  // Une glissière rapprochée (épingle) passerait dans le vibreur : on le retire là, la glissière suffit.
  if (features.street) {
    for (const side of SIDES) {
      for (let index = 0; index < count; index += 1) {
        if (features.wall[side][index] > 0 && features.wall[side][index] < edge + KERB_WIDTH + 0.1) features.kerb[side][index] = 0
      }
    }
  }
  // `keepEnds` : la glissière revient aux bouts de la voie actuelle seulement ; la mise en page de la ville de Monaco
  // (`layoutFeatures`, voie d'avant) reste telle qu'avant, pour que les immeubles ne bougent pas.
  clearPitLane(track, features, lane, lane === getPitLane(track))
  for (const side of SIDES) {
    dropShortRuns(features.gravel[side])
    dropShortRuns(features.wall[side])
  }
  return features
}

// Écart latéral du mur sous l'abscisse `s`, côté `side`, ou 0. Un mur n'existe qu'entre deux échantillons qui en ont
// tous deux : c'est exactement ce que dessine l'affichage (pas de mur invisible au bout d'une portion).
export function wallOffsetAt(track, s, side) {
  const wall = getFeatures(track).wall[side]
  const index = indexAt(track, s)
  const next = (index + 1) % wall.length
  return wall[index] > 0 && wall[next] > 0 ? wall[index] : 0
}
