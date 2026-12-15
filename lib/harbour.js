// Port de Monaco : le bassin d'eau, ses quais, ses pontons et les yachts amarrés. Module pur, testé avec
// `node --test`. Seul Monaco en a un (circuit 22) ; ailleurs `getHarbour` renvoie null.
//
// Où est le port (jugement de Claude, recoupé avec OpenStreetMap, à valider par Dylan avec des photos [À FOURNIR]) :
// du côté GAUCHE de la piste, de la sortie du tunnel (Nouvelle Chicane) jusqu'à la Rascasse, en passant par Tabac et
// la piscine. La rive suit la piste à `quay` m de l'axe ; les autres rives (le fond du port) sont des points fixes
// dans le repère du tracé, placés à la main sur une carte superposée au tracé. Un test garde le bassin à l'écart de
// tout tronçon de piste : si les données du tracé changent, il échoue au lieu de laisser l'eau passer sur la route.

import { createRectGrid, rectsOverlap } from './city-layout.js'
import { indexAt, offsetPoint } from './drive-track.js'
import { seededRandom } from './noise.js'
import { polygoneNoyau } from './noyau.js'
import { heightAt } from './relief.js'

export const HARBOUR = {
  circuit: '22',
  from: 1850, // m d'abscisse : début de la rive (après la Nouvelle Chicane)
  to: 2650, // fin de la rive (Rascasse)
  step: 10, // m entre deux points de la rive (assez fin pour suivre le virage de l’épingle)
  quay: 16, // m de l'axe de la piste au bord du quai (la glissière de rue est à 8,4 m)
  carve: 12, // m : le sol est creusé à partir de là, sous le quai, pour que la pente ne dépasse jamais dans l'eau
  below: 1.2, // m : surface de l'eau sous le point le plus bas de la piste
  bed: 3, // m : profondeur du fond sous la surface
  dilate: 14, // m : l'eau déborde sous la berge du fond pour rejoindre le sol sans trou
  slope: 110, // m : le sol remonte en pente douce depuis le fond du port (des collines, pas une falaise)
  far: [[-430, 147], [-250, 198], [-56, 175], [93, 119]], // fond du port, de la Rascasse vers la sortie du tunnel
  deckDrop: 0.12, // m : le quai est un peu sous la piste
  pier: { width: 9, length: 115, stations: [2440, 2525, 2610], aim: 2525, margin: 8, minLength: 35 },
  boats: { lengths: [13, 16, 19, 24, 30, 38, 46], gap: [0.8, 2.4], aisle: 1.6, quayBerth: 1 },
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1]

// Le point (x, z) est-il dans le polygone ? (lancer de rayon)
export function inPolygon(polygon, x, z) {
  const rust = polygoneNoyau(polygon) // `?moteur=rust` : même calcul dans le noyau (engine/noyau/src/geometrie.rs)
  if (rust) return rust.dedans(x, z)
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, zi] = polygon[i]
    const [xj, zj] = polygon[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

// Distance de (x, z) au bord du polygone.
export function edgeDistance(polygon, x, z) {
  const rust = polygoneNoyau(polygon)
  if (rust) return rust.distance_bord(x, z)
  let best = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [ax, az] = polygon[j]
    const [bx, bz] = polygon[i]
    const along = [bx - ax, bz - az]
    const squared = dot(along, along)
    const t = squared === 0 ? 0 : Math.max(0, Math.min(1, dot([x - ax, z - az], along) / squared))
    best = Math.min(best, Math.hypot(x - ax - along[0] * t, z - az - along[1] * t))
  }
  return best
}

// Arête la plus proche de (x, z) : { distance, index } (l'arête `index` va du sommet index - 1 au sommet index).
export function nearestEdge(polygon, x, z) {
  let best = { distance: Infinity, index: 0 }
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [ax, az] = polygon[j]
    const [bx, bz] = polygon[i]
    const along = [bx - ax, bz - az]
    const squared = dot(along, along)
    const t = squared === 0 ? 0 : Math.max(0, Math.min(1, dot([x - ax, z - az], along) / squared))
    const distance = Math.hypot(x - ax - along[0] * t, z - az - along[1] * t)
    if (distance < best.distance) best = { distance, index: i }
  }
  return best
}

const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

// Deux segments se croisent-ils (hors extrémités communes) ? Sert à vérifier que le bassin est un polygone simple.
export function segmentsCross(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

const shorelineAt = (track, offset) => {
  const points = []
  for (let s = HARBOUR.from; s <= HARBOUR.to; s += HARBOUR.step) {
    const spot = offsetPoint(track, indexAt(track, s), -offset)
    points.push([spot.x, spot.z])
  }
  return points
}

// Les bords du fond, repoussés vers l'extérieur du port.
function widenedFar(near, far) {
  const all = [...near, ...far]
  const centre = [all.reduce((sum, point) => sum + point[0], 0) / all.length, all.reduce((sum, point) => sum + point[1], 0) / all.length]
  return far.map((point) => {
    const out = [point[0] - centre[0], point[1] - centre[1]]
    const length = Math.hypot(out[0], out[1]) || 1
    return [point[0] + (out[0] / length) * HARBOUR.dilate, point[1] + (out[1] / length) * HARBOUR.dilate]
  })
}

const cache = new WeakMap()

// Le port de `track` (calculé une fois par piste), ou null.
export function getHarbour(track) {
  if (!track || String(track.key) !== HARBOUR.circuit || !track.points || track.length < HARBOUR.to + 10) return null
  if (cache.has(track)) return cache.get(track)
  const { quay, carve, far } = HARBOUR
  const quayLine = shorelineAt(track, quay)
  const carveLine = shorelineAt(track, carve)
  const polygon = [...quayLine, ...far]
  const dug = [...carveLine, ...far]
  const waterPolygon = [...carveLine, ...widenedFar(carveLine, far)]
  const waterLevel = (track.relief?.min ?? 0) - HARBOUR.below
  const box = (list) => ({
    minX: Math.min(...list.map((point) => point[0])),
    maxX: Math.max(...list.map((point) => point[0])),
    minZ: Math.min(...list.map((point) => point[1])),
    maxZ: Math.max(...list.map((point) => point[1])),
  })
  const bounds = box(polygon)
  const within = (list, x, z, margin) =>
    x >= bounds.minX - margin && x <= bounds.maxX + margin && z >= bounds.minZ - margin && z <= bounds.maxZ + margin &&
    (inPolygon(list, x, z) || (margin > 0 && edgeDistance(list, x, z) <= margin))

  // Le quai : un point tous les `step` m, avec la hauteur du pont de la piste (le quai est un peu plus bas).
  const quayPoints = []
  for (let s = HARBOUR.from; s <= HARBOUR.to; s += HARBOUR.step) {
    const index = indexAt(track, s)
    const spot = offsetPoint(track, index, -quay)
    const inner = offsetPoint(track, index, -(quay - 1))
    const length = Math.hypot(spot.x - inner.x, spot.z - inner.z) || 1
    quayPoints.push({
      x: spot.x,
      z: spot.z,
      s,
      out: [(spot.x - inner.x) / length, (spot.z - inner.z) / length], // vers l'eau
      top: (track.relief ? heightAt(track, s) : 0) - HARBOUR.deckDrop,
    })
  }

  const harbour = {
    waterLevel,
    bed: waterLevel - HARBOUR.bed,
    polygon,
    carvePolygon: dug,
    waterPolygon,
    quay: quayPoints,
    piers: [],
    boats: [],
    // (x, z) est-il dans l'eau (à `margin` m près) ?
    contains: (x, z, margin = 0) => within(polygon, x, z, margin),
    // Le sol est-il creusé en (x, z) ?
    carves: (x, z) => within(dug, x, z, 0),
    // Part (0 à 1) dont le sol est tiré vers le fond du port : 1 dans le bassin, puis une pente douce au-delà des
    // berges du fond seulement (jamais du côté de la piste : le sol y garde la hauteur de la route).
    pull(x, z) {
      if (x < bounds.minX - HARBOUR.slope || x > bounds.maxX + HARBOUR.slope || z < bounds.minZ - HARBOUR.slope || z > bounds.maxZ + HARBOUR.slope) return 0
      if (within(dug, x, z, 0)) return 1
      const { distance, index } = nearestEdge(dug, x, z)
      const farEdge = index >= carveLine.length || index === 0
      return farEdge && distance < HARBOUR.slope ? 1 - smoothstep(0, HARBOUR.slope, distance) : 0
    },
    // Arêtes du fond du port (celles qui ne longent pas la piste), pour y poser des immeubles.
    farEdges: dug.map((point, index) => [dug[(index + dug.length - 1) % dug.length], point, index]).filter(([, , index]) => index >= carveLine.length || index === 0).map(([a, b]) => [a, b]),
  }
  cache.set(track, harbour)
  layBoats(track, harbour)
  return harbour
}

// Pontons et yachts. Les pontons partent du quai, perpendiculairement ; les yachts sont amarrés le long des pontons
// et du quai. Tout reste dans l'eau, à distance du bord, et rien ne se chevauche.
function layBoats(track, harbour) {
  const { pier, boats } = HARBOUR
  const random = seededRandom(`port:${track.key}`)
  const range = (low, high) => low + random() * (high - low)
  const placed = []
  const grid = createRectGrid()
  const free = (rect, margin = 0.4) => !grid.around(rect).some((other) => rectsOverlap(rect, other, margin))
  const inside = (rect, margin) => {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    return [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => harbour.contains(rect.x + (a * rect.length * c + b * rect.depth * s) / 2, rect.z + (-a * rect.length * s + b * rect.depth * c) / 2) && edgeDistance(harbour.polygon, rect.x + (a * rect.length * c + b * rect.depth * s) / 2, rect.z + (-a * rect.length * s + b * rect.depth * c) / 2) >= margin)
  }
  const quayTop = (s) => harbour.quay.reduce((best, point) => (Math.abs(point.s - s) < Math.abs(best.s - s) ? point : best)).top

  // Pontons : du quai vers le large, raccourcis jusqu'à tenir dans l'eau.
  // Tous parallèles, perpendiculaires au quai au milieu de la série (sinon ils convergent dans la courbe).
  const aimIndex = indexAt(track, pier.aim)
  const aimBase = offsetPoint(track, aimIndex, -HARBOUR.quay)
  const aimInner = offsetPoint(track, aimIndex, -(HARBOUR.quay - 1))
  const aimLength = Math.hypot(aimBase.x - aimInner.x, aimBase.z - aimInner.z) || 1
  const direction = [(aimBase.x - aimInner.x) / aimLength, (aimBase.z - aimInner.z) / aimLength]
  for (const station of pier.stations) {
    const index = indexAt(track, station)
    const base = offsetPoint(track, index, -HARBOUR.quay)
    for (let length = pier.length; length >= pier.minLength; length -= 5) {
      const rect = {
        x: base.x + direction[0] * (length / 2),
        z: base.z + direction[1] * (length / 2),
        rotation: Math.atan2(-direction[1], direction[0]),
        length,
        depth: pier.width,
      }
      // Le bout du ponton garde ses distances au bord du port ; sa base touche le quai.
      const tip = { ...rect, x: base.x + direction[0] * (length - 3), z: base.z + direction[1] * (length - 3), length: 6 }
      if (inside(tip, pier.margin)) {
        const placedPier = { ...rect, direction, start: [base.x, base.z], top: quayTop(station), station }
        harbour.piers.push(placedPier)
        placed.push(rect)
        grid.insert(rect)
        break
      }
    }
  }

  const addBoat = (x, z, rotation, length, extra) => {
    const beam = length * range(0.22, 0.27)
    const rect = { x, z, rotation, length, depth: beam }
    if (!inside(rect, extra.pier ? 3 : 0.5) || !free(rect, 0.8)) return false
    const boat = {
      ...rect,
      beam,
      seed: Math.floor(random() * 1e9),
      ...extra,
    }
    harbour.boats.push(boat)
    placed.push(rect)
    grid.insert(rect)
    return true
  }
  const pickLength = () => boats.lengths[Math.floor(random() * boats.lengths.length)]

  // Le long de chaque ponton, des deux côtés, de la base vers le large.
  for (const placedPier of harbour.piers) {
    const [dx, dz] = placedPier.direction
    for (const side of [-1, 1]) {
      let cursor = 7
      while (cursor < placedPier.length - 6) {
        const fitting = boats.lengths.filter((length) => cursor + length <= placedPier.length + 4)
        if (fitting.length === 0) break
        const length = fitting[Math.floor(random() * fitting.length)]
        const beam = length * 0.25
        const across = pier.width / 2 + boats.aisle + beam / 2
        const along = cursor + length / 2
        const x = placedPier.start[0] + dx * along + -dz * side * across
        const z = placedPier.start[1] + dz * along + dx * side * across
        addBoat(x, z, placedPier.rotation, length, { pier: true })
        cursor += length + range(...boats.gap)
      }
    }
  }

  // Le long du quai, en laissant les bases des pontons libres.
  let s = HARBOUR.from + 20
  while (s < HARBOUR.to - 20) {
    const length = pickLength()
    const nearPier = pier.stations.some((station) => Math.abs(s + length / 2 - station) < pier.width + length / 2 + 3)
    if (nearPier) {
      s += 10
      continue
    }
    const index = indexAt(track, s + length / 2)
    const beam = length * 0.25
    const centre = offsetPoint(track, index, -(HARBOUR.quay + boats.quayBerth + beam / 2))
    const ahead = offsetPoint(track, indexAt(track, s + length / 2 + 2), -(HARBOUR.quay + boats.quayBerth + beam / 2))
    const direction = [ahead.x - centre.x, ahead.z - centre.z]
    const norm = Math.hypot(direction[0], direction[1]) || 1
    const placedOk = addBoat(centre.x, centre.z, Math.atan2(-direction[1] / norm, direction[0] / norm), length, { pier: false })
    s += placedOk ? length + range(...boats.gap) : 5
  }
}

// La voiture est-elle dans l'eau (ou à moins d'une demi-largeur de voiture) ? Retombe sur false hors de Monaco.
export function hitsWater(track, x, z) {
  const harbour = getHarbour(track)
  return harbour ? harbour.contains(x, z, 1) : false
}
