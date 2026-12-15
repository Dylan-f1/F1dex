// Repères d'un circuit, posés à la main le long de la piste (le Casino de Monaco, la Sphere de Las Vegas…). Les repères
// eux-mêmes sont dans le fichier de chaque circuit (`landmarks` de lib/circuits/<slug>.js) ; ce module les place. Chacun
// est accroché à une abscisse `s` et à un côté de la piste (comme les pontons du port), pas à des coordonnées de carte :
// le recalage d'une carte sur le tracé MultiViewer a 20 à 25 m d'écart, trop pour y poser un bâtiment.
// Module pur, testé avec `node --test`. Hors LIVE (et hors essai `?decor=`), `getLandmarks` renvoie [].
//
// Une emprise : { id, kind, x, z, rotation, length, depth, floors, side, s, overhead }. `overhead` : posée sur le tunnel, la
// voiture passe dessous et ne la heurte pas.
// Repère comme lib/city-layout.js
// (`rotation` : cap du repère local, x le long de la piste, z vers l'extérieur).
// Façons de poser un repère (docs/CIRCUITS.md, « Ajouter un repère ») : `side` + `s` (le long de la rue, `near`, `close`),
// `plot` (terrain libre le plus proche d'un point), `facing` (tourné vers un virage, `behind` un autre repère), `over`
// (sur la voûte du tunnel de Monaco, ou au-dessus de la piste à `over.s`). L'ordre de la liste compte : chacun tient compte des précédents.

import { CIRCUITS, circuitByKey } from './circuits/index.js'
import { GRAVEL_WIDTH, KERB_WIDTH, STREET_WALL, WALL_GAP } from './circuit-features.js'
import { settingOf } from './circuit-setting.js'
import { indexAt, offsetPoint, pointAt } from './drive-track.js'
import { nearPitLane } from './pit-lane.js'
import { TUNNEL } from './tunnel.js'

// Repères par numéro de circuit (ceux qui en ont), tirés du registre.
export const LANDMARKS_BY_CIRCUIT = Object.fromEntries(CIRCUITS.filter((circuit) => circuit.landmarks.length > 0).map((circuit) => [circuit.key, circuit.landmarks]))

const CLEAR = STREET_WALL + 5.5 // m entre l'axe-bord de la piste et un repère : la glissière puis de quoi respirer
// Hors ville, pas de glissière au ras de la piste mais du gravier (jusqu'à 14 m) puis un mur : un repère reste au-delà du
// plus large dégagement possible, partout (prudent : le gravier réel est souvent plus étroit). Mesuré sur Suzuka le
// 2026-12-14 : avec l'écart de la ville, 4 repères d'essai sur 14 tombaient dans le gravier.
const RUNOFF = KERB_WIDTH + GRAVEL_WIDTH.max + WALL_GAP + 2
const SHIFTS = [0, 6, -6, 12, -12, 18, -18, 24, -24, 32, -32, 40, -40, 50, -50] // m le long de la rue
const LENGTHS = [1, 0.88, 0.76, 0.64, 0.5]
const PIT_MARGIN = 6 // m autour de la voie des stands (la piscine est entre elle et la Piscine)
const CLOSE = 16 // m : de combien une façade peut reculer avant qu'on préfère raccourcir le bâtiment
const sign = (side) => (side === 'right' ? 1 : -1)
const cache = new WeakMap()

// Points de l'emprise (repère monde) : grille 7 × 4, plus serrée pour une grande emprise (la Sphere fait 157 m : à
// 26 m d'écart, une rue passait entre deux points sans être vue). Au plus 20 m entre deux points.
function samples(rect) {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const points = []
  const across = Math.max(6, Math.ceil(rect.length / 20))
  const deep = Math.max(3, Math.ceil(rect.depth / 20))
  for (let i = 0; i <= across; i += 1) {
    for (let j = 0; j <= deep; j += 1) {
      const lx = (i / across - 0.5) * rect.length
      const lz = (j / deep - 0.5) * rect.depth
      points.push({ x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c })
    }
  }
  return points
}

const overlap = (a, b, margin) => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  for (const rect of [a, b]) {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    for (const [ax, az] of [[c, -s], [s, c]]) {
      const ext = (r) => (r.length / 2) * Math.abs(ax * Math.cos(r.rotation) - az * Math.sin(r.rotation)) + (r.depth / 2) * Math.abs(ax * Math.sin(r.rotation) + az * Math.cos(r.rotation))
      if (Math.abs(dx * ax + dz * az) > ext(a) + ext(b) + margin) return false
    }
  }
  return true
}

// `nearest(x, z, limit)` : distance à la piste (voir makeNearest) ; `forbidden(x, z)` : eau, tunnel.
export function getLandmarks(track, { nearest, forbidden = () => false }) {
  const list = circuitByKey(track?.key)?.landmarks
  // Hors LIVE (et hors essai), le décor générique n'a pas de repères.
  if (!list?.length || !track.points || settingOf(track) === 'open') return []
  if (cache.has(track)) return cache.get(track)
  const edge = track.width / 2
  const urban = settingOf(track) === 'urban'
  // `runoff` du circuit (capacité commune du 2026-12-15) : hors ville, m entre le bord de piste et un repère, à la place
  // du plus large dégagement possible (RUNOFF, 25,4 m), pour suivre la vraie largeur du gravier. Sans lui, comme avant.
  // Cadre `semiville` (circuit permanent dans une ville, 2026-12-15) : tribunes et stands tout près de la piste, placés
  // comme dans une rue (écart `near` compté depuis la glissière, CLEAR), sauf si le circuit donne son `runoff`.
  const own = circuitByKey(track.key)?.runoff
  const tight = urban || (settingOf(track) === 'semiville' && own == null)
  const runoff = tight ? CLEAR : (own ?? RUNOFF)
  const need = edge + runoff
  // `group` (capacité commune du 2026-12-15) : deux repères d'un même groupe peuvent se toucher (pièces d'un même
  // ensemble, emprise non rectangulaire faite de plusieurs rectangles). Sans `group`, l'écart de 3 m reste.
  let group = null
  const free = (rect, others, pitMargin = PIT_MARGIN) =>
    samples(rect).every((point) => nearest(point.x, point.z, need) >= need && !forbidden(point.x, point.z) && !nearPitLane(track, point.x, point.z, pitMargin)) && others.every((other) => (group && other.group === group) || !overlap(rect, other, 3))
  const placed = []

  for (const landmark of list) {
    group = landmark.group ?? null
    const before = placed.length
    place(landmark)
    if (group && placed.length > before) placed[placed.length - 1].group = group
  }
  function place(landmark) {
    if (landmark.facing) {
      const found = facingPlot(track, landmark, placed, free, need)
      if (found) placed.push(landmark.clear ? { ...found, clear: landmark.clear } : found)
      return
    }
    if (landmark.over) {
      // Au-dessus du tunnel : centré sur son axe, loin de la route (celle-ci passe dessous), sans tenir compte du tunnel.
      // `over.s` (capacité commune du 2026-12-15) : au-dessus de la piste à cette abscisse, ailleurs qu'à Monaco
      // (passerelle, pont, podium) ; `length` le long de la piste, `depth` en travers. La voiture passe dessous ; le
      // dessin pose ses appuis hors de la piste (rien de solide n'est ajouté). Sans `over.s`, le milieu du tunnel.
      const s = landmark.over.s ?? (TUNNEL.from + TUNNEL.to) / 2
      const centre = track.points[indexAt(track, s)]
      const rect = { x: centre.x, z: centre.z, rotation: pointAt(track, s).heading, length: landmark.over.length, depth: landmark.over.depth }
      placed.push({ ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side: 'over', s, overhead: true })
      return
    }
    if (landmark.plot) {
      const { s, side, length, depth, reach = 90 } = landmark.plot
      const index = indexAt(track, s)
      const apex = track.points[index]
      const heading = pointAt(track, s).heading
      let found = null
      // Le terrain libre le plus proche de l'apex, du côté `side` de la piste, sans toucher à un autre tronçon.
      for (let radius = 0; radius <= reach && !found; radius += 2) {
        for (let angle = 0; angle < 360 && !found; angle += 6) {
          const x = apex.x + Math.cos((angle * Math.PI) / 180) * radius
          const z = apex.z + Math.sin((angle * Math.PI) / 180) * radius
          const left = offsetPoint(track, index, -1)
          const across = (x - apex.x) * (left.x - apex.x) + (z - apex.z) * (left.z - apex.z)
          if ((across > 0) !== (side === 'left')) continue
          const rect = { x, z, rotation: heading, length, depth }
          if (free(rect, placed)) found = rect
        }
      }
      if (!found) return
      placed.push({ ...found, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side, s, ...(landmark.clear ? { clear: landmark.clear } : {}) })
      return
    }
    const wall = edge + (tight ? STREET_WALL : runoff)
    let found = null
    // Le plus long d'abord, à moins de `CLOSE` m de la glissière ; à longueur égale, au plus près de la piste, puis le
    // moins décalé le long de la rue. Sans place, on raccourcit.
    for (const share of LENGTHS) {
      for (let near = landmark.near; near <= landmark.near + (landmark.close ?? CLOSE) && !found; near += 1) {
        for (const shift of SHIFTS) {
          const index = indexAt(track, landmark.s + shift)
          const heading = pointAt(track, landmark.s + shift).heading
          const length = Math.round(landmark.length * share)
          const centre = offsetPoint(track, index, sign(landmark.side) * (wall + near + landmark.depth / 2))
          const rect = { x: centre.x, z: centre.z, rotation: heading + (landmark.side === 'right' ? 0 : Math.PI), length, depth: landmark.depth }
          if (free(rect, placed, landmark.pitMargin)) {
            // `clear` (place libre autour, 2026-12-15) : comme pour `plot`, gardé par lib/circuit-scenery.js.
            found = { ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side: landmark.side, s: landmark.s + shift, ...(landmark.late ? { late: true } : {}), ...(landmark.clear ? { clear: landmark.clear } : {}) }
            break
          }
        }
      }
      if (found) break
    }
    if (found) placed.push(found)
  }
  for (const landmark of placed) {
    const forecourt = list.find((spec) => spec.id === landmark.id)?.forecourt
    if (forecourt) landmark.cars = forecourtCars(track, landmark, nearest, forecourt)
  }
  cache.set(track, placed)
  return placed
}

// Repère tourné vers un point de la piste (le sommet d'un virage) : on cherche, du côté `side`, la plus petite
// distance où l'emprise tient, en faisant pivoter un peu la direction (jusqu'à 30°) puis en raccourcissant.
function facingPlot(track, landmark, placed, free, need) {
  const { s, side, behind, gap = 0 } = landmark.facing
  const index = indexAt(track, s)
  const apex = track.points[index]
  const out = offsetPoint(track, index, sign(side))
  const normal = Math.atan2(out.x - apex.x, out.z - apex.z)
  const anchor = behind ? placed.find((other) => other.id === behind) : null
  const start = anchor ? anchor.reach + gap : need
  for (const share of LENGTHS) {
    for (let front = start; front <= start + 30; front += 1) {
      for (const turn of [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30]) {
        const angle = normal + (turn * Math.PI) / 180
        const along = front + landmark.depth / 2
        const x = apex.x + Math.sin(angle) * along
        const z = apex.z + Math.cos(angle) * along
        // Façade (côté -z local) tournée vers le sommet : la direction locale +z pointe à l'opposé.
        const rect = { x, z, rotation: angle, length: Math.round(landmark.length * share), depth: landmark.depth }
        if (free(rect, placed)) {
          return { ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side, s, reach: front + landmark.depth }
        }
      }
    }
  }
  return null
}

// Voitures garées devant un repère qui a un `forecourt` (le Casino de Monaco : réglages FORECOURT de
// lib/circuits/monaco.js) : parallèles à la façade, entre elle et la glissière, hors de l'avant-corps et des deux tours.
export function forecourtCars(track, casino, nearest, forecourt) {
  const { car, fromFacade, gap, porch, tower, behind } = forecourt
  const wall = track.width / 2 + STREET_WALL + behind
  const front = -casino.depth / 2 - fromFacade
  const cos = Math.cos(casino.rotation)
  const sin = Math.sin(casino.rotation)
  const world = (lx, lz) => ({ x: casino.x + lx * cos + lz * sin, z: casino.z - lx * sin + lz * cos })
  const cars = []
  const limit = casino.length / 2 - 1
  const porchHalf = (casino.length * porch) / 2 + tower + 3
  for (let along = -limit + car.length / 2; along <= limit - car.length / 2; along += car.length + gap) {
    if (Math.abs(along) < porchHalf + car.length / 2) continue
    const clear = [-1, 1].every((a) => [-1, 1].every((b) => {
      const point = world(along + (a * car.length) / 2, front + (b * car.width) / 2)
      return nearest(point.x, point.z, wall + 1) >= wall
    }))
    if (!clear) continue
    const centre = world(along, front)
    cars.push({ ...centre, rotation: casino.rotation, along, length: car.length, width: car.width, seed: cars.length })
  }
  return cars
}
