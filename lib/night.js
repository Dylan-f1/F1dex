// Nuit d'un circuit (`night: true` dans lib/circuits/<slug>.js, 2026-12-15) : où poser les mâts de projecteurs le long
// de la piste. Rien ne s'allume ailleurs : hors LIVE et hors essai (`?decor=`), ou sans `night`, `floodlights` renvoie [].
// Module pur, testé. Le dessin est dans components/drive-night.js, l'ambiance (ciel, brume, lumières) dans
// lib/ambiance.js (`nuit`).
//
// Les vraies courses de nuit (Singapour, Las Vegas, Djeddah, Sakhir, Lusail, Abou Dhabi) éclairent la piste par des
// mâts ou des portiques serrés, derrière les murs, des deux côtés (onboards 2025, docs/references/*.md). Espacement,
// hauteur et alternance : jugement de Claude, à comparer aux photos.

import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP, getFeatures } from './circuit-features.js'
import { circuitOptions } from './circuit-setting.js'
import { offsetPoint, pointAt } from './drive-track.js'
import { nearPitLane } from './pit-lane.js'

export const FLOODLIGHT = {
  every: 34, // m entre deux mâts d'un même côté (les deux côtés sont décalés d'une demi-période)
  height: 14, // m au-dessus du sol
  arm: 2.4, // m : la tête avance au-dessus du mur, vers la piste
  behind: 1.1, // m derrière le mur (ou derrière le gravier, sans mur)
  clearance: 1.5, // m entre le pied et le bord de la piste (le sien ou un autre)
}

const sign = (side) => (side === 'right' ? 1 : -1)
const cache = new WeakMap()

// La nuit est-elle demandée pour cette piste (circuit validé ou en essai, avec `night: true`) ?
export const isNight = (track) => Boolean(circuitOptions(track)?.night)

// Mâts : [{ x, z, heading, side, s, index, lateral, height, arm }]. `heading` : cap de la piste ; la tête avance vers l'axe ;
// `index` : échantillon de piste du pied ; `lateral` : écart de la tête à l'axe (positif à droite).
export function floodlights(track) {
  if (!track?.points || !isNight(track)) return []
  if (cache.has(track)) return cache.get(track)
  const { wall, gravel } = getFeatures(track)
  const count = track.points.length
  const edge = track.width / 2
  const masts = []
  const step = Math.max(1, Math.round(FLOODLIGHT.every / track.spacing))
  const half = Math.round(step / 2)
  // Distance à la ligne centrale (grille de 40 m), pour ne pas planter un mât sur un autre tronçon.
  const cells = new Map()
  const key = (x, z) => `${Math.floor(x / 40)}:${Math.floor(z / 40)}`
  for (const point of track.points) {
    const k = key(point.x, point.z)
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(point)
  }
  const nearest = (x, z) => {
    let best = Infinity
    const cx = Math.floor(x / 40)
    const cz = Math.floor(z / 40)
    for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) for (const p of cells.get(`${cx + dx}:${cz + dz}`) ?? []) best = Math.min(best, Math.hypot(p.x - x, p.z - z))
    return best
  }
  for (const side of ['left', 'right']) {
    for (let index = side === 'left' ? 0 : half; index < count; index += step) {
      const behind = wall[side][index] > 0 ? wall[side][index] : edge + KERB_WIDTH + Math.max(gravel[side][index], GRAVEL_WIDTH.min) + WALL_GAP
      const offset = behind + FLOODLIGHT.behind
      const foot = offsetPoint(track, index, sign(side) * offset)
      // Un autre tronçon plus proche que le sien (épingle, croisement), ou à moins de `clearance` de son bord : pas de mât.
      const gap = nearest(foot.x, foot.z)
      if (gap < offset - 1.5 || gap < edge + FLOODLIGHT.clearance) continue
      if (nearPitLane(track, foot.x, foot.z, 3)) continue
      const s = track.cumulative[index]
      masts.push({ x: foot.x, z: foot.z, heading: pointAt(track, s).heading, side, s, index, lateral: sign(side) * (offset - FLOODLIGHT.arm), height: FLOODLIGHT.height, arm: FLOODLIGHT.arm })
    }
  }
  cache.set(track, masts)
  return masts
}

// Éclairage de la piste : chaque mât laisse un bassin de lumière sur l'asphalte, et la piste est plus sombre entre deux mâts
// (2026-12-15 : sans cela, tout le tour était éclairé d'un seul ton, comme en plein jour). `trackLight(track)` renvoie
// `(index, lateral) → facteur de `POOL.floor` à 1` (index : échantillon de piste ; lateral : écart à l'axe, positif à droite) à
// multiplier à la couleur du sol, ou null hors nuit. Décroissance en 1 / (1 + (d / portée)²)^1,5 (portée courte le long de la piste, longue en travers : un bassin
// allongé en travers, comme sous une lampe haute sur un mât) ; portées, plancher et poids : jugements de Claude, à comparer aux onboards de nuit.
export const POOL = { floor: 0.3, along: 5, across: 10, full: 0.55, window: 50 } // plancher du facteur, portées le long et en travers de la piste (m), somme qui éclaire à plein, m de recherche autour d'un échantillon

export function trackLight(track) {
  const masts = floodlights(track)
  if (masts.length === 0) return null
  const key = (side, index) => `${side}:${index}`
  const byIndex = new Map(masts.map((mast) => [key(mast.side, mast.index), mast]))
  const step = Math.max(1, Math.round(FLOODLIGHT.every / track.spacing))
  const half = Math.round(step / 2)
  const count = track.points.length
  const around = Math.ceil(POOL.window / track.spacing)
  return (index, lateral) => {
    let sum = 0
    for (const side of ['left', 'right']) {
      const start = side === 'left' ? 0 : half
      const first = Math.ceil((index - around - start) / step)
      const last = Math.floor((index + around - start) / step)
      for (let k = first; k <= last; k += 1) {
        const at = start + k * step
        const mast = byIndex.get(key(side, ((at % count) + count) % count))
        if (!mast) continue
        const along = (index - at) * track.spacing
        const across = lateral - mast.lateral
        sum += 1 / (1 + (along * along) / (POOL.along * POOL.along) + (across * across) / (POOL.across * POOL.across)) ** 1.5
      }
    }
    return POOL.floor + (1 - POOL.floor) * Math.min(1, sum / POOL.full)
  }
}
