// Ville lointaine d'un circuit « semi-ville » (cadre `semiville`, 2026-12-15 : Interlagos, Mexico, Miami). Ces circuits
// permanents sont dans une ville mais n'ont aucun immeuble près de la piste (retour de Dylan, point 7.3) : seulement
// herbe, vibreurs, dégagements, tribunes et voie des stands. La ville ne se voit qu'au loin, basse, en silhouette : des
// pâtés de petits immeubles posés par plaques entre 620 et 1 750 m de la piste (la brume les efface au-delà). Module pur,
// testé ; le dessin est dans components/drive-skyline.js. Hauteurs et densité : jugements de Claude, à comparer aux
// onboards (quartiers de 3 à 12 étages, quelques tours isolées) ; plan réel [À FOURNIR].

import { settingOf } from './circuit-setting.js'
import { createNoise, fbm, seededRandom } from './noise.js'

export const SKYLINE = {
  from: 620, // m : aucun immeuble plus près de la piste
  to: 1750, // m : au-delà, tout est dans la brume
  pitch: 64, // m : pas de la grille de pâtés
  floorHeight: 3.2, // m par étage
  patchCut: 0.47, // seuil du bruit : sous lui, pas de ville (trouées, parcs, collines)
  sample: 20, // un point de piste sur 20 suffit pour la distance (50 m)
}

const cache = new WeakMap()

// Pâtés : [{ x, z, w, d, h, rotation, seed }]. [] hors du cadre `semiville` (et pour le circuit fictif).
export function skylineBlocks(track) {
  if (!track?.points || !track.bounds || settingOf(track) !== 'semiville') return []
  if (cache.has(track)) return cache.get(track)
  const random = seededRandom(`ville-loin:${track.key}`)
  const noise = createNoise(`ville-loin:${track.key}`)
  const samples = track.points.filter((_, index) => index % SKYLINE.sample === 0)
  const { minX, maxX, minZ, maxZ } = track.bounds
  const grid = Math.PI * (random() * 0.5) // la grille de rues est tournée au hasard
  const blocks = []
  const reach = SKYLINE.to
  // La distance est mesurée à un point de piste sur 20 : on garde de quoi être sûr qu'aucun pâté (demi-diagonale 30 m) n'est
  // plus près que `from` d'un point quelconque de la piste.
  const from = SKYLINE.from + (SKYLINE.sample * track.spacing) / 2 + 30
  for (let gx = minX - reach; gx <= maxX + reach; gx += SKYLINE.pitch) {
    for (let gz = minZ - reach; gz <= maxZ + reach; gz += SKYLINE.pitch) {
      const x = gx + (random() - 0.5) * SKYLINE.pitch * 0.5
      const z = gz + (random() - 0.5) * SKYLINE.pitch * 0.5
      const patch = fbm(noise, x / 520 + 40, z / 520 + 40, 3)
      const draw = random() // tiré dans tous les cas : la suite des tirages ne dépend pas du reste
      if (patch < SKYLINE.patchCut || draw > 0.5 + (patch - SKYLINE.patchCut) * 1.4) continue
      let near = Infinity
      for (const point of samples) {
        near = Math.min(near, Math.hypot(point.x - x, point.z - z))
        if (near < from) break
      }
      if (near < from || near > SKYLINE.to) continue
      // Surtout 3 à 8 étages ; au cœur d'une plaque, quelques tours isolées (jusqu'à 22 étages).
      const core = patch > SKYLINE.patchCut + 0.12
      const floors = core && random() < 0.07 ? 12 + Math.floor(random() * 11) : 3 + Math.floor(random() * 6)
      blocks.push({
        x,
        z,
        w: 22 + random() * 30,
        d: 18 + random() * 24,
        h: floors * SKYLINE.floorHeight,
        rotation: grid + (random() < 0.15 ? Math.PI / 2 : 0),
        seed: Math.floor(random() * 1e6),
      })
    }
  }
  cache.set(track, blocks)
  return blocks
}
