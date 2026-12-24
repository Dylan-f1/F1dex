// Décor de bord de piste déduit de la ligne centrale : tribunes, bâtiment des stands, portique de départ, panneaux
// de freinage, arbres. MultiViewer ne donne que l'axe du circuit : ce ne sont pas les vraies installations, elles
// sont placées comme sur un circuit moderne. Module pur (pas de three.js), testé avec `node --test`.
//
// Toutes les positions sont en mètres dans le repère de la piste (voir lib/drive-track.js). `rotation` est le cap
// (angle `rotation.y` de three.js) du repère local de l'objet : x local le long de la piste, z local vers l'extérieur
// (loin de la piste), y vers le haut.

import { placeAdExtras } from './ad-extras.js'
import { AD_RULES, AD_SLOTS } from './ad-slots.js'
import { KERB_WIDTH, getFeatures, layoutFeatures } from './circuit-features.js'
import { circuitOptions, cityPalette, settingOf } from './circuit-setting.js'
import { cityBuildings, createRectGrid, hitsRect, rectsOverlap, shoreBuildings } from './city-layout.js'
import { indexAt, offsetPoint, pointAt } from './drive-track.js'
import { getHarbour, hitsWater } from './harbour.js'
import { getLandmarks } from './landmarks.js'
import { getTerrain } from './terrain.js'
import { inWaters } from './water.js'
import { pisteNoyau } from './noyau.js'
import { getTunnel, layoutTunnel } from './tunnel.js'
import { raiseTowers, tunnelTrims, v2 } from './monaco-v2.js'
import { MONACO_PIT, PIT_LANE, getPitLane, laneOuter, legacyPitLane, monacoBlocks, nearLane, nearPitLane } from './pit-lane.js'

export const STAND_DEPTH = 11 // m
export const STAND_ROWS = 8
export const PIT = { depth: 10, height: 4.5 } // bâtiment des stands, posé au bord de la voie (lib/pit-lane.js)
export const GANTRY = { height: 8 }
export const BOARD_DISTANCES = [150, 100, 50] // m avant l'entrée du virage ; 3, 2 puis 1 barre rouge
const MAX_STANDS = 16
const MAX_TREES = 1200
const STRAIGHT_CURVATURE = 1 / 500 // en dessous : « ligne droite » pour y poser une tribune ou le bâtiment des stands
const MIN_SEPARATION = 12 // m entre deux équipements de bord de piste
const CELL = 40 // m, grille de recherche du point de piste le plus proche
const SAFE_MARGIN = 6 // m entre un équipement et le bord d'un autre tronçon de piste

const sign = (side) => (side === 'right' ? 1 : -1)
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Générateur pseudo-aléatoire déterministe : un même circuit a toujours le même décor.
function seeded(text) {
  let hash = 2166136261
  for (const char of String(text)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  let state = hash >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

// Distance (m) de (x, z) au point de ligne centrale le plus proche, si elle est inférieure à `limit`, sinon Infinity.
export function makeNearest(track) {
  // `?moteur=rust` : même recherche dans le noyau (engine/noyau/src/geometrie.rs, `plus_proche`).
  const rust = pisteNoyau(track)
  if (rust) return (x, z, limit) => rust.plus_proche(x, z, limit)
  const cells = new Map()
  const keyOf = (cx, cz) => (cx + 5000) * 10000 + (cz + 5000) // clé numérique : pas de chaîne à construire dans la boucle
  for (const point of track.points) {
    const key = keyOf(Math.floor(point.x / CELL), Math.floor(point.z / CELL))
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(point)
  }
  return (x, z, limit) => {
    const reach = Math.ceil(limit / CELL)
    const cx = Math.floor(x / CELL)
    const cz = Math.floor(z / CELL)
    let best = Infinity
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) {
        const bucket = cells.get(keyOf(cx + dx, cz + dz))
        if (!bucket) continue
        for (const point of bucket) best = Math.min(best, Math.hypot(point.x - x, point.z - z))
      }
    }
    // Les points sont espacés de 2,5 m : la vraie distance à la ligne peut être plus courte de 1,25 m.
    return best < limit ? Math.max(0, best - 1.3) : Infinity
  }
}

// Point du repère local (x le long, z vers l'extérieur) d'un objet posé à (originX, originZ), de cap `rotation`.
function toWorld(originX, originZ, rotation, localX, localZ) {
  return {
    x: originX + localX * Math.cos(rotation) + localZ * Math.sin(rotation),
    z: originZ - localX * Math.sin(rotation) + localZ * Math.cos(rotation),
  }
}

// Emprise rectangulaire (longueur le long de la piste, profondeur vers l'extérieur) : aucun de ses points ne doit être
// près d'un tronçon de piste (le sien compris, pour garder la distance voulue). `nearOffset` : écart du bord proche.
function rectangleIsClear(nearest, track, rect, nearOffset) {
  const edge = track.width / 2
  const need = Math.max(edge + SAFE_MARGIN, nearOffset - 4)
  for (let i = 0; i <= 4; i += 1) {
    for (let j = 0; j <= 3; j += 1) {
      const point = toWorld(rect.x, rect.z, rect.rotation, (i / 4 - 0.5) * rect.length, (j / 3) * rect.depth - rect.depth / 2)
      if (nearest(point.x, point.z, need) < need) return false
    }
  }
  return true
}

const overlaps = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < (a.length + b.length) / 2 + MIN_SEPARATION

// Plus grand rayon de courbure serrée sur [first, last] (indices, avec bouclage) : 0 = ligne droite.
function peakCurvature(track, first, last) {
  const count = track.points.length
  let peak = 0
  for (let index = first; index <= last; index += 1) peak = Math.max(peak, Math.abs(track.curvature[((index % count) + count) % count]))
  return peak
}

// L'emprise mord-elle sur la voie des stands ?
function onPitLane(track, rect, lane = getPitLane(track), margin = 1) {
  for (let i = 0; i <= 8; i += 1) {
    for (let j = 0; j <= 3; j += 1) {
      const point = toWorld(rect.x, rect.z, rect.rotation, (i / 8 - 0.5) * rect.length, (j / 3 - 0.5) * rect.depth)
      if (nearLane(lane, point.x, point.z, margin)) return true
    }
  }
  return false
}

// Rectangle droit posé face au box, reculé de ce qu'il faut pour que la courbe de la voie ne le traverse pas. On le
// raccourcit tant qu'il ne tient pas ; null s'il n'y a pas la place.
function placePitBuilding(track, nearest, lane, rectAt, indexOfS) {
  if (!lane?.building) return null
  if (lane.dims.garages === 'between') return placePitBlocks(track, lane)
  const centre = (lane.building.from + lane.building.to) / 2
  const nearOffset = track.width / 2 + PIT_LANE.width + PIT_LANE.buildingGap
  for (let length = lane.building.to - lane.building.from; length >= PIT_LANE.minBuilding; length *= 0.8) {
    const index = indexOfS(centre)
    let rect = rectAt(index, lane.side, nearOffset, length, PIT.depth)
    let intrusion = 0
    for (let rel = centre - length / 2 - 5; rel <= centre + length / 2 + 5; rel += track.spacing) {
      const spot = offsetPoint(track, indexAt(track, rel), lane.sign * laneOuter(track, lane, rel))
      const dx = spot.x - rect.x
      const dz = spot.z - rect.z
      const along = dx * Math.cos(rect.rotation) - dz * Math.sin(rect.rotation)
      const out = dx * Math.sin(rect.rotation) + dz * Math.cos(rect.rotation)
      if (Math.abs(along) <= length / 2 + 1) intrusion = Math.max(intrusion, out + PIT.depth / 2 + PIT_LANE.buildingGap - 0.1)
    }
    if (intrusion > 0) rect = rectAt(index, lane.side, nearOffset + intrusion, length, PIT.depth)
    if (rectangleIsClear(nearest, track, rect, nearOffset)) return { ...rect, height: PIT.height }
  }
  return null
}

// Monaco : garages entre la piste et la voie, en blocs de 3 garages qui suivent la courbe de la piste (un seul
// rectangle droit couperait la voie ou la piste : la ligne droite des stands tourne d'environ 12° sur 200 m). Chaque
// bloc a son repère : x local le long de la piste, z local négatif (l'avant, les portes) vers la voie. `pit` : le
// bloc du milieu, avec la longueur de l'ensemble et la liste `blocks`.
function placePitBlocks(track, lane) {
  const { dims } = MONACO_PIT
  const { blockLength: length, total, rels } = monacoBlocks()
  const across = lane.sign * (track.width / 2 + dims.slab + dims.garageDepth / 2)
  const blocks = rels.map((rel) => {
    // Cap de la corde du bloc : plus stable que celui d'un seul segment de la ligne centrale.
    const back = pointAt(track, rel - length / 2)
    const ahead = pointAt(track, rel + length / 2)
    const heading = Math.atan2(-(ahead.z - back.z), ahead.x - back.x)
    const spot = { x: (back.x + ahead.x) / 2, z: (back.z + ahead.z) / 2 }
    const rotation = heading + (lane.side === 'right' ? Math.PI : 0)
    // `solidDepth` : le bloc plein qui arrête la voiture va de la barrière (1,2 m) à la façade (10,2 m), espace libre compris ;
    // `solidShift` : de combien son milieu est plus près de la piste que celui des garages (axe local z, vers la piste), en m.
    const solidDepth = dims.garageDepth + dims.slab - dims.barrier
    return { x: spot.x + Math.sin(heading) * across, z: spot.z + Math.cos(heading) * across, rotation, length, depth: dims.garageDepth, rear: dims.rear, solidDepth, solidShift: dims.slab + dims.garageDepth / 2 - (dims.barrier + solidDepth / 2), rel, side: lane.side }
  })
  const middle = blocks[Math.floor(blocks.length / 2)]
  return { ...middle, length: total, height: PIT.height, blocks: blocks.map((block) => ({ ...block, height: PIT.height })) }
}

// Les emprises du bâtiment des stands : ses blocs, ou lui-même.
export const pitBlocks = (pit) => (pit ? (pit.blocks ?? [pit]) : [])

const cache = new WeakMap()

const CAR_HALF_WIDTH = 1 // m : la voiture touche dès que son flanc entre dans l'obstacle
const POST_RADIUS = 0.7 // m, poteaux du portique

// Bloc plein d'un groupe de garages de Monaco, rentré de 0,6 m de chaque côté : la barrière, l'espace libre derrière elle
// et les garages ne font qu'un pour un choc de face. Son milieu est décalé vers la piste (local z positif : le dos des
// garages est côté piste).
function solidBlock(block) {
  const dx = Math.sin(block.rotation) * block.solidShift
  const dz = Math.cos(block.rotation) * block.solidShift
  return { ...block, x: block.x + dx, z: block.z + dz, depth: block.solidDepth - 1.2 }
}

// La voiture en (x, z) est-elle dans une tribune, le bâtiment des stands ou un poteau du portique ? (Pas les arbres.)
export function hitsScenery(track, x, z) {
  const { stands, pit, gantry, cityGrid, adBridge, adScreen } = getScenery(track)
  if (cityGrid && hitsRect(cityGrid, x, z)) return true
  if (hitsWater(track, x, z)) return true
  if (inWaters(track, x, z, 1)) return true // plans d'eau d'un autre circuit (lib/water.js), seulement s'il en déclare
  // Garages de Monaco (`blocks`) : le long des façades, c'est le muret de la voie (pitContact, lib/pit-lane.js) qui
  // fait glisser la voiture ; ici, les blocs sont rentrés de 0,6 m de chaque côté pour ne compter que les chocs de face.
  const solid = pit?.blocks ? pit.blocks.map(solidBlock) : pit ? [pit] : []
  for (const rect of [...stands, ...solid]) {
    const dx = x - rect.x
    const dz = z - rect.z
    const cos = Math.cos(rect.rotation)
    const sin = Math.sin(rect.rotation)
    const along = dx * cos - dz * sin
    const out = dx * sin + dz * cos
    if (Math.abs(along) <= rect.length / 2 + CAR_HALF_WIDTH && Math.abs(out) <= rect.depth / 2 + CAR_HALF_WIDTH) return true
  }
  for (const leg of gantry.legs) {
    if (leg.onPitWall) continue // c'est le muret qui arrête la voiture à cet endroit
    const post = toWorld(gantry.x, gantry.z, gantry.heading, 0, leg.across)
    if (Math.hypot(x - post.x, z - post.z) <= POST_RADIUS + CAR_HALF_WIDTH) return true
  }
  // Pieds de la passerelle publicitaire et poteaux de l'écran (derrière la glissière ou le gravier, mais solides).
  for (const leg of adBridge?.legs ?? []) {
    const post = toWorld(adBridge.x, adBridge.z, adBridge.heading, 0, leg.across)
    if (Math.hypot(x - post.x, z - post.z) <= POST_RADIUS + CAR_HALF_WIDTH) return true
  }
  for (const end of adScreen && !adScreen.roof ? [-1, 1] : []) { // sur un toit (Monaco), les poteaux ne sont pas sur la route
    const post = toWorld(adScreen.x, adScreen.z, adScreen.rotation, (end * adScreen.length) / 3, 0)
    if (Math.hypot(x - post.x, z - post.z) <= POST_RADIUS + CAR_HALF_WIDTH) return true
  }
  return false
}

// Immeubles de `track` : leur recherche est longue, le préchauffage l'appelle à part.
export const getCity = (track) => getScenery(track).city

// Décor de `track` (calculé une fois par piste) : { stands, pit, gantry, boards, trees, city, cityGrid }. `city` : les
// immeubles d'une ville (vide ailleurs, où ce sont les arbres) ; `cityGrid`, leur grille de recherche.
export function getScenery(track) {
  const known = cache.get(track)
  if (known) return known
  const count = track.points.length
  const edge = track.width / 2
  const features = getFeatures(track)
  const nearest = makeNearest(track)
  const random = seeded(`${track.key}:${Math.round(track.length)}`)
  const spacing = track.spacing
  const placed = []

  const headingAt = (index) => pointAt(track, track.cumulative[((index % count) + count) % count]).heading
  const indexOfS = (s) => ((Math.round(s / spacing) % count) + count) % count
  const harbour = getHarbour(track)
  // Le tunnel aux bornes validées, même en essai Monaco v2 (le tunnel allongé retire ensuite ce qu'il touche).
  const tunnel = layoutTunnel(track)
  // Là où le décor ne peut pas aller : dans l'eau du port, ou sur l'emprise du tunnel.
  // Plans d'eau d'un autre circuit (`water`, lib/water.js) : seulement s'il en déclare (sinon inWaters répond toujours non).
  const forbidden = (x, z) => Boolean(harbour?.contains(x, z, 6)) || Boolean(tunnel?.covers(x, z)) || inWaters(track, x, z, 6)
  const forbiddenRect = (rect) => {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].some(([a, b]) => forbidden(rect.x + (a * rect.length * c + b * rect.depth * s) / 2, rect.z + (-a * rect.length * s + b * rect.depth * c) / 2))
  }
  // Repères du circuit (lib/circuits/<slug>.js : Casino de Monaco, Sphere…) : posés d'abord, tout le reste s'écarte d'eux.
  const landmarks = getLandmarks(track, { nearest, forbidden })
  // Un repère `late` (la fontaine) est posé après coup : il retire les immeubles qu'il touche au lieu de faire tout
  // décaler (les immeubles sont tirés à la suite : un seul emplacement refusé change toute la ville).
  // `clear` : place laissée libre autour du repère (pas d'immeuble ni de tribune) pour qu'on le voie depuis la route.
  placed.push(...landmarks.filter((landmark) => !landmark.late).map((landmark) => (landmark.clear ? { ...landmark, length: landmark.length + 2 * landmark.clear, depth: landmark.depth + 2 * landmark.clear } : landmark)))
  const late = landmarks.filter((landmark) => landmark.late)
  const fits = (rect, nearOffset) => placed.every((other) => !overlaps(rect, other)) && rectangleIsClear(nearest, track, rect, nearOffset) && !forbiddenRect(rect)

  // Une emprise posée à l'écart `nearOffset` du bord proche, centrée sur l'échantillon `index`, côté `side`.
  const rectAt = (index, side, nearOffset, length, depth) => {
    const centre = offsetPoint(track, index, sign(side) * (nearOffset + depth / 2))
    return { x: centre.x, z: centre.z, rotation: headingAt(index) + (side === 'right' ? 0 : Math.PI), length, depth, side, index }
  }

  // Portique de départ : à l'abscisse 0, au-dessus de la piste. `legs[].across` : écart de chaque pied à l'axe
  // (positif = droite). Quand le muret des stands passe par la ligne, le pied de ce côté est posé dessus.
  const lane = getPitLane(track)
  const start = pointAt(track, 0)
  const legs = [-1, 1].map((direction) => {
    const onPitWall = Boolean(lane && lane.sign === direction && lane.wallStart < 0 && lane.wallEnd > 0)
    return { across: direction * (onPitWall ? edge + lane.dims.gantryLeg : edge + 1.5), onPitWall }
  })
  const gantry = { x: start.x, z: start.z, heading: start.heading, span: legs[1].across - legs[0].across, legs }

  // Bâtiment des stands : au bord de la voie des stands, face au box.
  const pit = placePitBuilding(track, nearest, lane, rectAt, indexOfS)
  // Monaco (voie propre, 2026-12-14) : tribunes et ville sont tirées comme avant, autour de l'ancienne voie et de
  // l'ancien bâtiment (`layoutLane`, `layoutPit`) ; on retire ensuite ce que touchent la nouvelle voie et ses garages.
  // Sans cela, la ville, tirée en séquence, changeait jusqu'au Casino (117 immeubles à plus de 80 m de la voie).
  const layoutLane = legacyPitLane(track)
  const layoutPit = pit?.blocks ? placePitBuilding(track, nearest, layoutLane, rectAt, indexOfS) : pit
  if (layoutPit) placed.push(layoutPit)
  const blocks = pit?.blocks ?? []
  const hitsNewPit = (rect, margin) => blocks.some((block) => rectsOverlap(rect, block, margin)) || (blocks.length > 0 && onPitLane(track, rect, lane, margin))
  const straightAhead = (() => {
    let length = 0
    while (length < 360 && peakCurvature(track, indexOfS(length), indexOfS(length)) < STRAIGHT_CURVATURE) length += spacing
    return length
  })()

  // Tribunes : d'abord sur la ligne droite de départ, puis à l'extérieur des virages, puis le long des lignes droites.
  const stands = []
  const addStand = (index, side, nearOffset, length, big) => {
    if (stands.length >= MAX_STANDS) return false
    const rect = rectAt(index, side, nearOffset, length, STAND_DEPTH)
    if (peakCurvature(track, index - Math.round(length / 2 / spacing), index + Math.round(length / 2 / spacing)) > 1 / 60) return false
    if (!fits(rect, nearOffset) || onPitLane(track, rect, layoutLane)) return false
    stands.push({ ...rect, rows: STAND_ROWS, roof: big || length >= 60 })
    placed.push(rect)
    return true
  }
  if (straightAhead >= 100) {
    for (const side of ['right', 'left']) {
      if (lane?.side === side) continue // ce côté est pris par les stands
      for (const centre of [120, 220]) addStand(indexOfS(centre), side, edge + 20, 90, true)
    }
  }
  for (const corner of features.cornerList) {
    const outside = corner.direction > 0 ? 'right' : 'left'
    const middle = corner.start + Math.round(((corner.end - corner.start + count) % count) / 2)
    const index = middle % count
    const wall = features.wall[outside][index]
    if (wall <= 0) continue
    // Dans une rue, la glissière est près de la piste : la tribune recule derrière elle (de quoi tenir à SAFE_MARGIN).
    addStand(index, outside, features.street ? edge + SAFE_MARGIN + 2 : wall + 3, clamp(corner.length * 0.8, 30, 55), false)
  }
  for (let attempt = 0; attempt < count && stands.length < MAX_STANDS; attempt += Math.round(260 / spacing)) {
    const index = (attempt + Math.round(random() * 40)) % count
    for (const side of ['right', 'left']) {
      if (peakCurvature(track, index - 30, index + 30) < STRAIGHT_CURVATURE) addStand(index, side, edge + 18, 70, false)
    }
  }

  // Monaco : une tribune sur la nouvelle voie ou ses garages est retirée (son emprise reste dans `placed` : la ville
  // ne change pas, la place reste libre).
  for (let at = stands.length - 1; at >= 0; at -= 1) if (hitsNewPit(stands[at], 1)) stands.splice(at, 1)

  // Panneaux de freinage : 150, 100 et 50 m avant les virages serrés, côté intérieur, sur une partie droite.
  const boards = []
  for (const corner of features.cornerList) {
    if (corner.radius > 140) continue
    const inside = corner.direction > 0 ? 'left' : 'right'
    BOARD_DISTANCES.forEach((distance, order) => {
      const index = (((corner.start - Math.round(distance / spacing)) % count) + count) % count
      if (peakCurvature(track, index - 2, index + 2) > STRAIGHT_CURVATURE) return
      const spot = offsetPoint(track, index, sign(inside) * (edge + 3))
      if (nearest(spot.x, spot.z, edge + 1) < edge + 1) return // près d'un autre tronçon (le sien est à edge + 3)
      if (nearPitLane(track, spot.x, spot.z, 1.5)) return
      if (placed.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < other.length / 2 + other.depth / 2 + 3)) return
      boards.push({ x: spot.x, z: spot.z, rotation: headingAt(index), bars: 3 - order })
    })
  }

  // Panneaux publicitaires : derrière la glissière, face à la piste, sur les lignes droites, espacés. Ni sur la voie des
  // stands, ni près du portique ou d'un panneau de freinage. Leur propre générateur : le décor existant ne bouge pas.
  const ads = []
  const terrain = getTerrain(track)
  const adRandom = seeded(`ads:${track.key}`)
  const half = Math.max(1, Math.round(AD_RULES.length / 2 / spacing))
  const step = Math.max(1, Math.round(AD_RULES.every / spacing))
  let lastAd = -Infinity
  for (let index = Math.round(adRandom() * step); index < count && ads.length < AD_RULES.max; index += 1) {
    if (track.cumulative[index] - lastAd < AD_RULES.every) continue
    const side = ads.length % 2 === 0 ? 'left' : 'right'
    if (peakCurvature(track, index - half, index + half) > AD_RULES.straight) continue
    // Derrière la glissière ; sans glissière, derrière le gravier, sur l'herbe. Le long du panneau, ce niveau ne varie pas.
    const behind = (at) => {
      const around = ((at % count) + count) % count
      const wall = features.wall[side][around]
      return wall > 0 ? wall + AD_RULES.behindWall : edge + KERB_WIDTH + features.gravel[side][around] + AD_RULES.onGrass
    }
    const offset = behind(index)
    if (Math.abs(behind(index - half) - offset) > 1.5 || Math.abs(behind(index + half) - offset) > 1.5) continue
    const spot = offsetPoint(track, index, sign(side) * offset)
    const rect = { x: spot.x, z: spot.z, rotation: headingAt(index) + (side === 'right' ? 0 : Math.PI), length: AD_RULES.length, depth: 0.6 }
    if (nearest(spot.x, spot.z, offset + 3) < offset - 4) continue // un autre tronçon de piste est plus près que le sien
    if (nearPitLane(track, spot.x, spot.z, 4)) continue
    if (terrain && track.relief.heights[index] - terrain.surface(spot.x, spot.z) > AD_RULES.maxDrop) continue // au bord d'une falaise, pas de panneau
    if (Math.hypot(spot.x - start.x, spot.z - start.z) < AD_RULES.fromStart) continue
    if (boards.some((board) => Math.hypot(board.x - spot.x, board.z - spot.z) < AD_RULES.fromBoard)) continue
    if (placed.some((other) => rectsOverlap(rect, other, 1))) continue
    ads.push({ ...rect, side, s: track.cumulative[index], slot: (ads.length + Math.floor(adRandom() * AD_SLOTS.length)) % AD_SLOTS.length })
    placed.push(rect)
    lastAd = track.cumulative[index]
  }

  // Monaco v2 (tunnel allongé, lib/monaco-v2.js) : pubs et tribunes posées comme avant, puis retirées si le nouveau
  // tunnel les couvre (leur place reste prise : la ville ne change pas). Sans l'essai, `trim` est null.
  const trim = tunnelTrims(track, { getTunnel })
  if (trim) {
    for (let at = ads.length - 1; at >= 0; at -= 1) if (trim(ads[at])) ads.splice(at, 1)
    for (let at = stands.length - 1; at >= 0; at -= 1) if (trim(stands[at])) stands.splice(at, 1)
  }

  // Pubs B, C, D (lib/ad-extras.js) : passerelle, écran fixe, bâches de tribune. Leur propre générateur aussi.
  const extras = placeAdExtras(track, {
    nearest,
    behind: (index, side) => {
      const around = ((index % count) + count) % count
      const wall = features.wall[side][around]
      return wall > 0 ? wall + AD_RULES.behindWall : edge + KERB_WIDTH + features.gravel[side][around] + AD_RULES.onGrass
    },
    forbidden,
    drop: (index, x, z) => (terrain ? track.relief.heights[((index % count) + count) % count] - terrain.surface(x, z) : 0),
    free: (rect) => !placed.some((other) => rectsOverlap(rect, other, 1)) && !nearPitLane(track, rect.x, rect.z, 6),
    boards,
    lane,
    pit,
    stands,
    random: seeded(`pubs:${track.key}`),
  })
  if (extras.screen) placed.push(extras.screen)
  // Réglage `stands: false` du circuit (capacité commune du 2026-12-15) : le circuit déclare ses vraies tribunes en
  // repères ; les tribunes génériques et leurs bâches sont retirées après coup. Leur place reste prise (`placed`) : arbres,
  // pubs et ville ne bougent pas.
  if (circuitOptions(track)?.stands === false) {
    stands.length = 0
    extras.banners = []
  }

  // Arbres : le long du circuit, assez loin des équipements et de tout tronçon de piste.
  const urban = settingOf(track) === 'urban'
  const trees = []
  const wallReach = edge + KERB_WIDTH + 14 + 1.5 + 6
  // Écart des arbres à un équipement : un cercle de rayon longueur / 2 + profondeur + 8 m. Réglage `trees.landmarkGap` du
  // circuit (m, capacité commune du 2026-12-15) : autour d'un repère, l'écart suit son emprise (rectangle élargi de ce
  // nombre de mètres) au lieu du cercle, qui laissait de l'herbe nue tout autour (La Source à Spa).
  const landmarkGap = circuitOptions(track)?.trees?.landmarkGap
  const tooClose = (other, x, z) => {
    if (landmarkGap == null || other.id == null) return Math.hypot(other.x - x, other.z - z) < other.length / 2 + other.depth + 8
    const dx = x - other.x
    const dz = z - other.z
    const along = dx * Math.cos(other.rotation) - dz * Math.sin(other.rotation)
    const out = dx * Math.sin(other.rotation) + dz * Math.cos(other.rotation)
    return Math.abs(along) < other.length / 2 + landmarkGap && Math.abs(out) < other.depth / 2 + landmarkGap
  }
  for (let index = 0; !urban && index < count && trees.length < MAX_TREES; index += Math.max(1, Math.round(14 / spacing))) {
    for (const side of ['right', 'left']) {
      const offset = wallReach + 8 + random() * 85
      const spot = offsetPoint(track, index, sign(side) * offset)
      const jitter = (random() - 0.5) * 10
      const x = spot.x + jitter
      const z = spot.z + jitter * 0.7
      if (nearest(x, z, offset) < offset - 8) continue
      if (nearest(x, z, edge + 30) < edge + 30) continue
      if (nearPitLane(track, x, z, 8)) continue
      if (placed.some((other) => tooClose(other, x, z))) continue
      if (inWaters(track, x, z, 4)) continue
      trees.push({ x, z, scale: 0.8 + random() * 0.9 })
    }
  }

  // Ville : des immeubles à la place des arbres, posés après tout le reste. Calculés à la demande (et préparés au repos
  // par le préchauffage), car la recherche de leur place prend plusieurs centaines de millisecondes.
  let city = null
  const scenery = {
    stands,
    pit,
    gantry,
    boards,
    ads,
    adBridge: extras.bridge,
    adScreen: extras.screen,
    adBanners: extras.banners,
    landmarks,
    trees,
    get city() {
      if (!city && urban) {
        city = [...landmarks.filter((landmark) => !landmark.overhead).map((landmark) => ({ ...landmark, landmark: true, row: 0, seed: 0 })), ...cityBuildings(track, { nearest, placed, features: layoutFeatures(track), random, blocked: (x, z) => forbidden(x, z), shape: cityPalette(track), lane: layoutLane })]
        if (harbour) city = [...city, ...shoreBuildings(track, harbour, { nearest, taken: [...placed, ...city], random })]
        if (blocks.length) city = city.filter((building) => building.landmark || !hitsNewPit(building, 1))
        if (late.length) city = city.filter((building) => building.landmark || late.every((landmark) => !rectsOverlap(building, landmark, 2)))
        // Monaco v2 (lib/monaco-v2.js, rien sans ?monaco=) : la ville est tirée comme avant, puis on retire ce que touche
        // le tunnel allongé et on monte quelques immeubles en tours (emprises inchangées).
        if (trim) city = city.filter((building) => building.landmark || !trim(building))
        const towers = v2(track, 'tours')
        if (towers) city = raiseTowers(track, city, { variant: towers, indexAt, offsetPoint })
      }
      city ??= []
      return city
    },
    // Hors ville, seuls les repères sont solides (aucun circuit hors ville n'en a encore : null, comme avant).
    get cityGrid() {
      if (urban) return (grid ??= createRectGrid(this.city))
      const solid = landmarks.filter((landmark) => !landmark.overhead)
      return solid.length ? (grid ??= createRectGrid(solid)) : null
    },
  }
  let grid = null
  cache.set(track, scenery)
  return scenery
}
