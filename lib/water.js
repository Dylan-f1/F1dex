// Plans d'eau d'un circuit hors Monaco (réglage `water` de lib/circuits/<slug>.js, capacité commune du 2026-12-15) :
// Marina Bay, mer Rouge et lagune de Djeddah, Caspienne à Bakou, lac de Las Vegas… Le port de Monaco garde son propre
// module (lib/harbour.js : quai, pontons, yachts) ; ici une étendue d'eau simple, accrochée à la piste comme les
// repères (abscisses et côté, pas de coordonnées de carte : le recalage d'une carte a 20 à 25 m d'écart).
//
// Une zone : { id, side, from, to, quay, width, below, step } : du côté `side`, de l'abscisse `from` à `to`, l'eau commence
// à `quay` m de l'axe et s'étend sur `width` m ; sa surface est `below` m (1,2 par défaut) sous le point le plus bas de
// la piste sur ce tronçon. Rien ne s'y pose (immeubles, tribunes, arbres, repères) et la voiture s'arrête à son bord ;
// le sol y est creusé. Hors LIVE et hors essai, ou sans `water`, `getWaters` renvoie [] et rien ne change.
// Module pur, testé.

import { circuitOptions } from './circuit-setting.js'
import { indexAt, offsetPoint } from './drive-track.js'
import { edgeDistance, inPolygon } from './harbour.js'
import { heightAt } from './relief.js'

export const WATER = {
  step: 10, // m entre deux points de la rive
  below: 1.2, // m : surface sous le point le plus bas de la piste du tronçon
  bed: 3, // m : profondeur du fond sous la surface
  under: 10, // m : l'eau dessinée déborde sous les berges (le sol la cache), pour qu'aucun trou n'apparaisse
  minQuay: 3, // m au moins entre le bord de la piste et l'eau
}

const sign = (side) => (side === 'right' ? 1 : -1)
const cache = new WeakMap()

// Stations du tronçon, de `from` à `to` (avec bouclage), une tous les `step` m : abscisse et rive lointaine possible.
// La rive lointaine s'arrête là où un autre tronçon de piste devient plus proche que le sien (dans un virage serré, une
// ligne décalée de plusieurs centaines de mètres se replierait vers la piste).
function stations(track, zone, step, quay, nearest) {
  const list = []
  const span = (((zone.to - zone.from) % track.length) + track.length) % track.length
  for (let along = 0; along <= span; along += step) {
    const s = zone.from + along
    const index = indexAt(track, s)
    let reach = quay
    for (let out = quay + 10; out <= quay + zone.width; out += 10) {
      const spot = offsetPoint(track, index, sign(zone.side) * out)
      if (nearest(spot.x, spot.z) < out - 25) break
      reach = out
    }
    list.push({ s, index, reach })
  }
  // Rive lointaine adoucie : le plus petit des voisins (±2), puis une moyenne (±3) qui ne dépasse jamais ce minimum.
  const low = list.map((_, i) => Math.min(...list.slice(Math.max(0, i - 2), i + 3).map((station) => station.reach)))
  return list.map((station, i) => {
    const around = low.slice(Math.max(0, i - 3), i + 4)
    return { ...station, reach: Math.min(low[i], around.reduce((sum, value) => sum + value, 0) / around.length) }
  })
}

// Distance (m) de (x, z) au point de ligne centrale le plus proche (cases de 50 m, recherche élargie au besoin).
function nearestOf(track) {
  const cells = new Map()
  const key = (cx, cz) => `${cx}:${cz}`
  for (const point of track.points) {
    const k = key(Math.floor(point.x / 50), Math.floor(point.z / 50))
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(point)
  }
  return (x, z) => {
    const cx = Math.floor(x / 50)
    const cz = Math.floor(z / 50)
    let best = Infinity
    for (let ring = 0; ring < 40 && best > (ring - 1) * 50; ring += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        for (let dz = -ring; dz <= ring; dz += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue
          for (const point of cells.get(key(cx + dx, cz + dz)) ?? []) best = Math.min(best, Math.hypot(point.x - x, point.z - z))
        }
      }
    }
    return best
  }
}

function lowest(track, from, to) {
  if (!track.relief) return 0
  let low = Infinity
  const span = (((to - from) % track.length) + track.length) % track.length
  for (let along = 0; along <= span; along += 5) low = Math.min(low, heightAt(track, from + along))
  return low
}

// Les plans d'eau de `track` : [{ id, side, quads, strip, level, bed, bounds, contains(x, z, margin) }]. `quads` : le bassin,
// tranche par tranche ; `strip` : paires (rive proche, rive lointaine) du dessin.
export function getWaters(track) {
  const zones = circuitOptions(track)?.water
  if (!zones?.length || !track.points) return []
  if (cache.has(track)) return cache.get(track)
  const edge = track.width / 2
  const nearest = nearestOf(track)
  const waters = zones.map((zone) => {
    const step = zone.step ?? WATER.step
    const quay = Math.max(zone.quay, edge + WATER.minQuay)
    const list = stations(track, zone, step, quay, nearest)
    const at = (station, offset) => {
      const point = offsetPoint(track, station.index, sign(zone.side) * offset)
      return [point.x, point.z]
    }
    // Le bassin : une bande de quadrilatères, un par tranche (sans croisement, même dans un virage).
    const quads = []
    for (let i = 1; i < list.length; i += 1) {
      const [a, b] = [list[i - 1], list[i]]
      const reach = Math.min(a.reach, b.reach)
      if (reach <= quay) continue
      quads.push([at(a, quay), at(b, quay), at(b, reach), at(a, reach)])
    }
    const polygon = quads.flat()
    // Dessin : rives élargies de `under` m (le sol, plus haut hors du bassin, le cache), sans dépasser la piste.
    const strip = list.map((station) => [at(station, Math.max(edge + 0.5, quay - WATER.under)), at(station, station.reach + WATER.under)])
    const level = lowest(track, zone.from, zone.to) - (zone.below ?? WATER.below)
    const xs = polygon.map((point) => point[0])
    const zs = polygon.map((point) => point[1])
    const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
    const contains = (x, z, margin = 0) =>
      x >= bounds.minX - margin && x <= bounds.maxX + margin && z >= bounds.minZ - margin && z <= bounds.maxZ + margin &&
      quads.some((quad) => inPolygon(quad, x, z) || (margin > 0 && edgeDistance(quad, x, z) <= margin))
    return { id: zone.id, side: zone.side, quads, strip, level, bed: level - WATER.bed, bounds, contains }
  })
  cache.set(track, waters)
  return waters
}

// (x, z) est-il dans un plan d'eau du circuit (à `margin` m près) ?
export const inWaters = (track, x, z, margin = 0) => getWaters(track).some((water) => water.contains(x, z, margin))
