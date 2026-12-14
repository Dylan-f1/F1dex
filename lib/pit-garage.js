// Découpe du bâtiment des stands en garages, et repérage des deux garages de la voiture : ceux qui font face à son
// emplacement. Module pur, testé avec `node --test` ; le dessin est dans components/drive-scenery.js.
// `pit` : le rectangle de lib/circuit-scenery.js ({ x, z, rotation, length, depth }).

import { getScenery } from './circuit-scenery.js'
import { pointAt } from './drive-track.js'
import { getPitLane } from './pit-lane.js'
import { heightAt } from './relief.js'

const SILL = 0.09 // m : en relief, le bâtiment est posé de cette hauteur sous la route, son sol au niveau de la voie

export const BAY = 5 // m par garage
export const PIT_CHUNK = 20 // m : en relief, le bâtiment est découpé en tronçons posés chacun à son altitude

// [{ chunk, bay, x (depuis le milieu du tronçon), width, at (depuis le milieu du bâtiment) }], et les tronçons.
export function pitLayout(pit, chunked) {
  const count = chunked ? Math.ceil(pit.length / PIT_CHUNK) : 1
  const size = pit.length / count
  const chunks = Array.from({ length: count }, (_, index) => ({ along: -pit.length / 2 + (index + 0.5) * size, size }))
  const bays = chunks.flatMap(({ along }, chunk) => {
    const inChunk = Math.max(1, Math.round(size / BAY))
    const width = size / inChunk
    return Array.from({ length: inChunk }, (_, bay) => {
      const x = -size / 2 + (bay + 0.5) * width
      return { chunk, bay, x, width, at: along + x }
    })
  })
  return { chunks, bays }
}

// Position d'un point le long du bâtiment, depuis son milieu.
export const alongPit = (pit, x, z) => (x - pit.x) * Math.cos(pit.rotation) - (z - pit.z) * Math.sin(pit.rotation)

// Les deux garages voisins les plus proches de l'emplacement : { first (rang dans `bays`), count, centre (le long du
// bâtiment) }.
export function ownGarage(pit, bays, spot) {
  const along = alongPit(pit, spot.x, spot.z)
  const count = Math.min(2, bays.length)
  let first = 0
  let best = Infinity
  for (let index = 0; index + count <= bays.length; index += 1) {
    const centre = (bays[index].at + bays[index + count - 1].at) / 2
    if (Math.abs(centre - along) < best) {
      best = Math.abs(centre - along)
      first = index
    }
  }
  return { first, count, centre: (bays[first].at + bays[first + count - 1].at) / 2 }
}

// L'emplacement de la voiture et les deux garages en face : { pit, chunks, bays, own, box ({ x, z, heading } : le repère
// de l'emplacement), facade (m de l'emplacement à la façade), centre (milieu des deux garages, le long de la voie
// depuis l'emplacement), width (leur largeur totale), garage (+1 s'ils sont à droite) }. Chaque tronçon a son repère
// `origin` ({ x, z, rotation }), son altitude `level` et sa pente `slope`. null sans voie des stands.
export function playerGarage(road) {
  const lane = getPitLane(road)
  const pit = lane && getScenery(road).pit
  if (!pit) return null
  const spot = pointAt(road, lane.box)
  const offset = lane.sign * (road.width / 2 + lane.dims.box)
  const box = { x: spot.x + Math.sin(spot.heading) * offset, z: spot.z + Math.cos(spot.heading) * offset, heading: spot.heading }
  if (pit.blocks) return blockGarage(road, lane, pit, box)
  const layout = pitLayout(pit, Boolean(road.relief))
  const own = ownGarage(pit, layout.bays, box)
  const out = (box.x - pit.x) * Math.sin(pit.rotation) + (box.z - pit.z) * Math.cos(pit.rotation)
  const forward = Math.sign(Math.cos(box.heading - pit.rotation)) || 1
  const boxAlong = alongPit(pit, box.x, box.z)
  const chunks = layout.chunks.map((chunk) => {
    const rel = lane.box + (chunk.along - boxAlong) * forward
    const end = (forward * chunk.size) / 2
    return {
      ...chunk,
      origin: { x: pit.x + chunk.along * Math.cos(pit.rotation), z: pit.z - chunk.along * Math.sin(pit.rotation), rotation: pit.rotation },
      level: road.relief ? heightAt(road, rel) - SILL : 0,
      slope: road.relief ? Math.atan2(heightAt(road, rel + end) - heightAt(road, rel - end), chunk.size) : 0, // vers les x du bâtiment
    }
  })
  return {
    pit,
    bays: layout.bays,
    chunks,
    own,
    box,
    facade: Math.abs(out) - pit.depth / 2,
    centre: (own.centre - boxAlong) * forward,
    width: layout.bays.slice(own.first, own.first + own.count).reduce((sum, bay) => sum + bay.width, 0),
    garage: lane.sign,
  }
}

// Monaco : un tronçon par bloc de garages (lib/circuit-scenery.js), chacun dans son repère ; les deux garages de la
// voiture sont deux voisins du même bloc, les plus proches de l'emplacement. Les garages sont entre la piste et la
// voie : de l'emplacement, ils sont du côté de la piste (`garage` = −lane.sign).
function blockGarage(road, lane, pit, box) {
  const chunks = pit.blocks.map((block) => {
    const forward = Math.sign(Math.cos(box.heading - block.rotation)) || 1 // sens des x du bloc le long de la piste
    const end = (forward * block.length) / 2
    return {
      along: 0,
      size: block.length,
      rel: block.rel,
      forward,
      origin: { x: block.x, z: block.z, rotation: block.rotation },
      level: road.relief ? heightAt(road, block.rel) - SILL : 0,
      slope: road.relief ? Math.atan2(heightAt(road, block.rel + end) - heightAt(road, block.rel - end), block.length) : 0,
    }
  })
  const bays = chunks.flatMap((chunk, index) => {
    const inChunk = Math.max(1, Math.round(chunk.size / BAY))
    const width = chunk.size / inChunk
    return Array.from({ length: inChunk }, (_, bay) => {
      const x = -chunk.size / 2 + (bay + 0.5) * width
      return { chunk: index, bay, x, width, at: x, rel: chunk.rel + x * chunk.forward }
    })
  })
  let first = 0
  let best = Infinity
  for (let index = 0; index + 1 < bays.length; index += 1) {
    if (bays[index].chunk !== bays[index + 1].chunk) continue
    const distance = Math.abs((bays[index].rel + bays[index + 1].rel) / 2 - lane.box)
    if (distance < best) {
      best = distance
      first = index
    }
  }
  const centre = (bays[first].rel + bays[first + 1].rel) / 2
  return {
    pit,
    bays,
    chunks,
    own: { first, count: 2, centre },
    box,
    facade: lane.dims.box - lane.dims.apron,
    centre: centre - lane.box,
    width: bays[first].width + bays[first + 1].width,
    garage: -lane.sign,
  }
}

// Couleurs de l'équipe à partir de la livrée de la voiture (lib/liveries.js) : combinaisons et murs en couleur de
// carrosserie, détails dans la seconde couleur, ou en noir ou blanc si la livrée n'en a pas.
export function teamKit({ base, trim }) {
  if (trim !== base) return { main: base, accent: trim }
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(base.slice(at, at + 2), 16) / 255)
  return { main: base, accent: 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#15171b' : '#f2f3f5' }
}
