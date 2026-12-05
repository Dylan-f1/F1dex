// Ce qui entoure Monaco au-delà des immeubles de la piste (choix de Dylan, 2026-12-01 : la mer et la ville en
// gradins). Module pur, testé.
//
// La MER au sud. Côte grossière tracée par Claude (2026-12-01), sans donnée OpenStreetMap : elle passe par des points
// de bord de mer dont les coordonnées viennent de Wikidata (CC0), placés dans le repère du tracé par une similitude
// calée sur trois autres points Wikidata (Casino, Fairmont, stade nautique Rainier-III ; écarts de 4 à 20 m), chacun
// repoussé vers le large d'une marge forfaitaire (0 pour une plage ou une tête de jetée, 30 à 60 m pour un bâtiment
// du bord de mer). Le long du tunnel et de Portier, la côte suit la route à 25 m : le tunnel est ouvert sur la mer
// (photo Commons « Dans le tunnel Louis II »). Détail des points et des sources dans docs/DECISIONS.md (2026-12-01).
// Ce n'est pas un relevé : `[À FOURNIR]` une carte libre pour l'affiner. La mer ne s'approche jamais à moins de
// `clear` m de la piste ni d'un immeuble : là, la côte suit la façade arrière des immeubles.
// Sur la terre, la « ville en gradins » : des pâtés d'immeubles simples, de plus en plus hauts en s'éloignant de la mer
// (Monaco est un amphithéâtre tourné vers le sud). Hauteurs, densités et couleurs : jugement de Claude.

import { getScenery, makeNearest } from './circuit-scenery.js'
import { createRectGrid, rectsOverlap } from './city-layout.js'
import { offsetPoint } from './drive-track.js'
import { getHarbour } from './harbour.js'
import { seededRandom } from './noise.js'

export const SURROUNDINGS = {
  circuit: '22',
  // Côte : [x, z] dans le repère du tracé, d'ouest en est ; la mer est du côté des z plus grands.
  coast: [
    [-3600, -40], // prolongement à l'ouest
    [-1184, -40], // stade Louis-II (Q318851), quartier gagné sur la mer : +60 m
    [-841, 105], // port de Fontvieille (Q14922134) : la marina compte comme la mer
    [-503, 307], // musée océanographique (Q851527), sur la falaise sud du Rocher : +30 m
    [-201, 313], // fort Antoine (Q17505651), pointe du Rocher : +20 m
    [239, 330], // entrée du port : la digue compte comme de la terre jusqu'aux feux de la contre-jetée (Q99212354)
    [284, 145], [336, 142], [438, 100], [524, 33], [562, -12], // tunnel et Portier : la route + 25 m
    [700, 25], // Le Portier, extension en mer (Q55125) : +40 m
    [806, -100], // Grimaldi Forum (Q1546813) : +40 m
    [1066, -205], // plage du Larvotto (Q122942810) : la plage est le rivage
    [1387, 78], // Monte-Carlo Sporting (Q3494115), presqu'île : +60 m
    [1547, 14], // Monte-Carlo Bay (Q3322510), presqu'île : +60 m
    [3600, 0], // prolongement à l'est
  ],
  shore: 25, // m : la mer atteint sa profondeur à cette distance de la côte
  clear: 16, // m de la piste (bord) ou d'un immeuble : pas de mer plus près
  blend: 28, // m de pente de la berge au-delà
  far: 1100, // m du centre du circuit : au-delà, plus de pâtés (la brume les cache)
  ring: 75, // m de la piste : plus près, ce sont les immeubles de la rue
  blocks: { spacing: 30, sizes: [[16, 14], [22, 16], [26, 20]], floors: [4, 12], margin: 4 },
}

const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

// z de la côte à l'abscisse x (interpolation linéaire, constante au-delà des bouts).
export function coastZ(x) {
  const { coast } = SURROUNDINGS
  if (x <= coast[0][0]) return coast[0][1]
  for (let i = 1; i < coast.length; i += 1) {
    const [x1, z1] = coast[i]
    if (x <= x1) {
      const [x0, z0] = coast[i - 1]
      return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0)
    }
  }
  return coast.at(-1)[1]
}

const FIELD_CELL = 5 // m : maille de la carte des distances

// Carte des distances libres : pour chaque maille autour du circuit, la distance (m) au bord de la piste ou au plus
// proche bâtiment, par une transformée de distance en deux passes (chanfrein 5-7-11). Calculée une fois : interroger la
// piste et les immeubles point par point coûtait plusieurs secondes pour le sol entier. Renvoie (x, z) => distance
// (Infinity hors de la carte : il n'y a plus d'immeuble de rue).
function clearanceField(track, rects) {
  const { bounds, points } = track
  const pad = SURROUNDINGS.ring + 120
  const minX = bounds.minX - pad
  const minZ = bounds.minZ - pad
  const columns = Math.ceil((bounds.maxX - bounds.minX + 2 * pad) / FIELD_CELL) + 1
  const rows = Math.ceil((bounds.maxZ - bounds.minZ + 2 * pad) / FIELD_CELL) + 1
  const far = 1e9
  const distance = new Float32Array(columns * rows).fill(far)
  const mark = (x, z) => {
    const column = Math.round((x - minX) / FIELD_CELL)
    const row = Math.round((z - minZ) / FIELD_CELL)
    if (column >= 0 && row >= 0 && column < columns && row < rows) distance[row * columns + column] = 0
  }
  // La piste (toute sa largeur) et l'intérieur de chaque bâtiment.
  const half = track.width / 2
  points.forEach((_, index) => {
    for (let across = -half; across <= half + 1e-6; across += FIELD_CELL / 2) {
      const spot = offsetPoint(track, index, across)
      mark(spot.x, spot.z)
    }
  })
  for (const rect of rects) {
    const cos = Math.cos(rect.rotation)
    const sin = Math.sin(rect.rotation)
    for (let a = -rect.length / 2; a <= rect.length / 2; a += FIELD_CELL / 2) {
      for (let b = -rect.depth / 2; b <= rect.depth / 2; b += FIELD_CELL / 2) mark(rect.x + a * cos + b * sin, rect.z - a * sin + b * cos)
    }
  }
  // Chanfrein : 1 maille droite = 5 m, diagonale = 7,07 m, saut de cavalier = 11,18 m.
  const steps = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2], [-2, -1, Math.sqrt(5)], [-1, -2, Math.sqrt(5)], [1, -2, Math.sqrt(5)], [2, -1, Math.sqrt(5)]]
  const relax = (row, column, sign) => {
    const here = row * columns + column
    let best = distance[here]
    for (const [dc, dr, cost] of steps) {
      const c = column + sign * dc
      const r = row + sign * dr
      if (c < 0 || r < 0 || c >= columns || r >= rows) continue
      best = Math.min(best, distance[r * columns + c] + cost * FIELD_CELL)
    }
    distance[here] = best
  }
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) relax(row, column, 1)
  for (let row = rows - 1; row >= 0; row -= 1) for (let column = columns - 1; column >= 0; column -= 1) relax(row, column, -1)
  return (x, z) => {
    const u = (x - minX) / FIELD_CELL
    const v = (z - minZ) / FIELD_CELL
    if (!(u >= 0 && v >= 0 && u < columns - 1 && v < rows - 1)) return Infinity
    const column = Math.floor(u)
    const row = Math.floor(v)
    const du = u - column
    const dv = v - row
    const index = row * columns + column
    const top = distance[index] * (1 - du) + distance[index + 1] * du
    const bottom = distance[index + columns] * (1 - du) + distance[index + columns + 1] * du
    return top * (1 - dv) + bottom * dv
  }
}

const cache = new WeakMap()

// Entourage de `track` (calculé une fois par piste) ou null hors de Monaco.
export function getSurroundings(track) {
  if (!track || String(track.key) !== SURROUNDINGS.circuit || !track.points) return null
  if (cache.has(track)) return cache.get(track)
  const harbour = getHarbour(track)
  if (!harbour) return null
  const { city, stands } = getScenery(track)
  const nearest = makeNearest(track)
  const field = clearanceField(track, [...city, ...stands])
  const clearance = (x, z) => field(x, z)

  const surroundings = {
    waterLevel: harbour.waterLevel - 0.02, // un rien sous l'eau du port : jamais de scintillement si elles se touchent
    bed: harbour.bed,
    clearance,
    // Part (0 à 1) dont le sol est tiré vers le fond de la mer en (x, z).
    seaShare(x, z) {
      const beyond = z - coastZ(x)
      if (beyond <= 0) return 0
      const share = smoothstep(0, SURROUNDINGS.shore, beyond)
      return share * smoothstep(SURROUNDINGS.clear, SURROUNDINGS.clear + SURROUNDINGS.blend, clearance(x, z))
    },
    // (x, z) est-il sur la terre, au-delà des immeubles de la rue, assez près pour être dessiné ?
    farLand(x, z, margin = 0) {
      if (Math.hypot(x, z) > SURROUNDINGS.far) return false
      if (z > coastZ(x) - margin) return false
      if (harbour.contains(x, z, 20 + margin)) return false
      return clearance(x, z) > margin && nearest(x, z, SURROUNDINGS.ring) === Infinity
    },
  }
  cache.set(track, surroundings)
  return surroundings
}

// Pâtés d'immeubles en gradins : { x, z, rotation, length, depth, floors, seed }, sur une grille un peu
// dérangée, sans chevauchement ni avec la rue ni entre eux. Plus on monte vers le nord (loin de la mer), plus c'est haut.
export function farBlocks(track) {
  const surroundings = getSurroundings(track)
  if (!surroundings) return []
  const { spacing, sizes, floors, margin } = SURROUNDINGS.blocks
  const random = seededRandom(`gradins:${track.key}`)
  const grid = createRectGrid()
  const blocks = []
  const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => ({
    x: rect.x + (a * rect.length * Math.cos(rect.rotation) + b * rect.depth * Math.sin(rect.rotation)) / 2,
    z: rect.z + (-a * rect.length * Math.sin(rect.rotation) + b * rect.depth * Math.cos(rect.rotation)) / 2,
  }))
  const far = SURROUNDINGS.far
  for (let gx = -far; gx <= far; gx += spacing) {
    for (let gz = -far; gz <= far; gz += spacing) {
      const [length, depth] = sizes[Math.floor(random() * sizes.length)]
      const rect = {
        x: gx + (random() - 0.5) * spacing * 0.3,
        z: gz + (random() - 0.5) * spacing * 0.3,
        rotation: (random() - 0.5) * 0.5,
        length,
        depth,
      }
      if (!corners(rect).every((point) => surroundings.farLand(point.x, point.z, margin))) continue
      if (grid.around(rect).some((other) => rectsOverlap(rect, other, 2))) continue
      // Hauteur : de floors[0] au bord de mer à floors[1] au plus loin de la côte, plus un peu de hasard.
      const inland = Math.max(0, Math.min(1, (coastZ(rect.x) - rect.z) / 700))
      const block = { ...rect, floors: Math.round(floors[0] + (floors[1] - floors[0]) * inland * (0.6 + random() * 0.4)), seed: Math.floor(random() * 1e9) }
      blocks.push(block)
      grid.insert(block)
    }
  }
  return blocks
}
