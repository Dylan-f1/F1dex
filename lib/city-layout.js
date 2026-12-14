// Immeubles des circuits urbains : des rangées de bâtiments derrière les murs de piste, jamais sur la piste, sur un
// autre tronçon, sur la voie des stands ni sur une tribune. Placement déduit de la seule ligne centrale (MultiViewer
// ne donne pas les vrais bâtiments) : on rend l'ambiance d'une ville, pas la ville. Module pur, testé.
//
// Repère des emprises : comme lib/circuit-scenery.js (`rotation` = cap du repère local, x le long de la rue, z vers
// l'extérieur).

import { offsetPoint, pointAt } from './drive-track.js'
import { getPitLane, nearLane } from './pit-lane.js'

export const CITY = {
  bay: 3.2, // m : largeur d'une travée de fenêtres et hauteur d'un étage (la texture des façades en dépend)
  bays: [3, 8], // travées le long de la rue
  depthBays: [3, 6], // travées en profondeur
  floors: [4, 9],
  tallest: 14, // étages
  setback: [3.2, 6], // m entre le mur de piste et la façade
  alley: [0, 1.6], // m entre deux immeubles voisins (souvent 0 : façade continue)
  rows: 3,
  most: 1500,
}
const NEAR_MARGIN = 3 // m : une emprise reste à plus que cela du bord de tout tronçon de piste
const HARBOURSIDE = { setback: 20, depthBays: [3, 6], bays: [3, 7], rows: 2, alley: [0, 1.6] } // immeubles du fond du port
const CELL = 40 // m, grille de recherche des emprises voisines
const PIT_MARGIN = 8 // m autour de la voie des stands
const CAR_HALF_WIDTH = 1 // m : la voiture touche dès que son flanc entre dans le bâtiment

const SIDES = ['left', 'right']
const sign = (side) => (side === 'right' ? 1 : -1)
const range = (random, [low, high]) => low + random() * (high - low)
const whole = (random, [low, high]) => low + Math.floor(random() * (high - low + 1))

// Demi-étendue de l'emprise `rect` sur la direction (ax, az).
function extent(rect, ax, az) {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  return (rect.length / 2) * Math.abs(ax * c - az * s) + (rect.depth / 2) * Math.abs(ax * s + az * c)
}

// Deux emprises rectangulaires (de cap quelconque) se touchent-elles, à `margin` près ? (axes séparateurs)
export function rectsOverlap(a, b, margin = 0) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  for (const rect of [a, b]) {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    for (const [ax, az] of [[c, -s], [s, c]]) {
      if (Math.abs(dx * ax + dz * az) > extent(a, ax, az) + extent(b, ax, az) + margin) return false
    }
  }
  return true
}

// Points de l'emprise (repère monde) : une grille de 7 × 4 sur sa surface.
function samples(rect) {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const points = []
  // Les quatre coins d'abord : c'est là que ça échoue le plus souvent, le test s'arrête au premier point refusé.
  const order = [[0, 0], [6, 0], [0, 3], [6, 3]]
  for (let i = 0; i <= 6; i += 1) for (let j = 0; j <= 3; j += 1) if (!((i === 0 || i === 6) && (j === 0 || j === 3))) order.push([i, j])
  for (const [i, j] of order) {
    const lx = (i / 6 - 0.5) * rect.length
    const lz = (j / 3 - 0.5) * rect.depth
    points.push({ x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c })
  }
  return points
}

// Grille d'emprises : retrouve celles qui sont autour d'un point sans toutes les parcourir (appelé à chaque image).
export function createRectGrid(rects = []) {
  const grid = new Map()
  const cellsOf = (rect) => {
    const reach = Math.hypot(rect.length, rect.depth) / 2
    const cells = []
    for (let cx = Math.floor((rect.x - reach) / CELL); cx <= Math.floor((rect.x + reach) / CELL); cx += 1) {
      for (let cz = Math.floor((rect.z - reach) / CELL); cz <= Math.floor((rect.z + reach) / CELL); cz += 1) cells.push(cx * 100003 + cz)
    }
    return cells
  }
  const insert = (rect) => {
    for (const key of cellsOf(rect)) {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(rect)
    }
  }
  for (const rect of rects) insert(rect)
  return {
    insert,
    // Emprises susceptibles de toucher `rect` (même case).
    around: (rect) => cellsOf(rect).flatMap((key) => grid.get(key) ?? []),
    // Emprises dont la case contient (x, z).
    at: (x, z) => grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? [],
  }
}

// (x, z) est-il dans l'un de ces bâtiments (plus la demi-largeur de la voiture) ?
export function hitsRect(grid, x, z) {
  for (const rect of grid.at(x, z)) {
    const dx = x - rect.x
    const dz = z - rect.z
    const cos = Math.cos(rect.rotation)
    const sin = Math.sin(rect.rotation)
    const along = dx * cos - dz * sin
    const out = dx * sin + dz * cos
    if (Math.abs(along) <= rect.length / 2 + CAR_HALF_WIDTH && Math.abs(out) <= rect.depth / 2 + CAR_HALF_WIDTH) return true
  }
  return false
}

// `nearest(x, z, limit)` : distance à la piste (voir makeNearest). `placed` : emprises déjà occupées (tribunes, stands).
// `features` : équipements du circuit (murs). `blocked(x, z)` : endroits interdits (l'eau du port). `shape` : étages de la
// ville (`floors`, `tallest`, voir CITY_PALETTES), sinon ceux de CITY. Renvoie [{ x, z, rotation, length, depth, floors, row, side, seed }].
// `lane` : la voie des stands à éviter (par défaut celle du circuit).
export function cityBuildings(track, { nearest, placed, features, random, blocked = null, shape = {}, lane = getPitLane(track) }) {
  const floorRange = shape.floors ?? CITY.floors
  const tallest = shape.tallest ?? CITY.tallest
  const count = track.points.length
  const edge = track.width / 2
  const need = edge + NEAR_MARGIN
  const grid = createRectGrid(placed)

  // La voie des stands n'occupe qu'un coin du circuit : on ne la teste que dans son encadrement (la recherche est longue).
  const pad = PIT_MARGIN + 6
  const pitBox = lane && {
    minX: Math.min(...lane.samples.map((s) => s.x)) - pad,
    maxX: Math.max(...lane.samples.map((s) => s.x)) + pad,
    minZ: Math.min(...lane.samples.map((s) => s.z)) - pad,
    maxZ: Math.max(...lane.samples.map((s) => s.z)) + pad,
  }
  const onPit = (x, z) => pitBox && x >= pitBox.minX && x <= pitBox.maxX && z >= pitBox.minZ && z <= pitBox.maxZ && nearLane(lane, x, z, PIT_MARGIN)

  const free = (rect) => {
    if (samples(rect).some((point) => nearest(point.x, point.z, need) < need || onPit(point.x, point.z) || blocked?.(point.x, point.z))) return false
    return !grid.around(rect).some((other) => rectsOverlap(rect, other, 0.4))
  }

  const headingAt = (index) => pointAt(track, track.cumulative[index]).heading
  const rectAt = (index, side, nearOffset, length, depth) => {
    const centre = offsetPoint(track, index, sign(side) * (nearOffset + depth / 2))
    return { x: centre.x, z: centre.z, rotation: headingAt(index) + (side === 'right' ? 0 : Math.PI), length, depth }
  }

  const buildings = []
  for (const side of SIDES) {
    let index = Math.floor(random() * 6)
    while (index < count && buildings.length < CITY.most) {
      const wall = features.wall[side][index]
      let near = (wall > 0 ? wall : edge + 7) + range(random, CITY.setback)
      let step = Math.max(1, Math.round(10 / track.spacing)) // si rien ne tient ici, on avance de dix mètres
      for (let row = 0; row < CITY.rows; row += 1) {
        const depth = whole(random, CITY.depthBays) * CITY.bay
        let spot = null
        // On raccourcit tant que l'emprise ne tient pas (intérieur d'un virage, autre tronçon proche).
        for (let bays = whole(random, CITY.bays); bays >= CITY.bays[0] && !spot; bays -= 1) {
          const rect = rectAt(index, side, near, bays * CITY.bay, depth)
          if (free(rect)) spot = rect
        }
        if (!spot) break
        // Plus on s'éloigne de la rue, plus les immeubles montent : on les voit par-dessus ceux de devant.
        const floors = Math.min(tallest, whole(random, floorRange) + row * 2)
        const building = { ...spot, floors, row, side, seed: Math.floor(random() * 1e9) }
        buildings.push(building)
        grid.insert(building)
        near += depth + range(random, CITY.alley)
        if (row === 0) step = Math.max(1, Math.round((spot.length + range(random, CITY.alley)) / track.spacing))
      }
      index += step
    }
  }
  return buildings
}

// Immeubles autour du fond du port (Monaco) : deux rangées le long des berges qui ne bordent pas la piste, derrière la
// pente du sol, jamais dans l'eau ni près d'un tronçon de piste. `taken` : emprises déjà posées (immeubles de la
// piste, tribunes). Même forme que `cityBuildings`.
export function shoreBuildings(track, harbour, { nearest, taken, random }) {
  const need = track.width / 2 + NEAR_MARGIN
  const { setback, depthBays, bays, rows, alley } = HARBOURSIDE
  const grid = createRectGrid(taken)
  const free = (rect) => {
    if (samples(rect).some((point) => harbour.contains(point.x, point.z, setback - 4) || nearest(point.x, point.z, need) < need)) return false
    return !grid.around(rect).some((other) => rectsOverlap(rect, other, 0.4))
  }
  const found = []
  for (const [a, b] of harbour.farEdges) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 12) continue
    const t = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    let out = [t[1], -t[0]]
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (harbour.contains(middle[0] + out[0] * 6, middle[1] + out[1] * 6)) out = [-out[0], -out[1]]
    for (let along = 4; along < length - 4; ) {
      let near = setback
      let placedLength = 0
      for (let row = 0; row < rows; row += 1) {
        const depth = whole(random, depthBays) * CITY.bay
        let spot = null
        for (let count = whole(random, bays); count >= bays[0] && !spot; count -= 1) {
          const buildingLength = count * CITY.bay
          const distance = along + buildingLength / 2
          if (distance > length) continue
          const rect = {
            x: a[0] + t[0] * distance + out[0] * (near + depth / 2),
            z: a[1] + t[1] * distance + out[1] * (near + depth / 2),
            rotation: Math.atan2(-t[1], t[0]),
            length: buildingLength,
            depth,
          }
          if (free(rect)) spot = rect
        }
        if (!spot) break
        const building = { ...spot, floors: Math.min(CITY.tallest, whole(random, CITY.floors) + row * 2 + 1), row, side: 'shore', seed: Math.floor(random() * 1e9) }
        found.push(building)
        grid.insert(building)
        near += depth + range(random, alley)
        if (row === 0) placedLength = spot.length
      }
      along += (placedLength || 10) + range(random, alley)
    }
  }
  return found
}
