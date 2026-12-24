// Monaco v2 : ce qui manque au fond et le long des rues (docs/references/monaco.md, écarts 3, 7 et 8), en essai
// seulement (lib/monaco-v2.js : rien sans ?monaco=). Module pur, testé (tests/monaco-v2.test.js). Rien ici ne
// touche la conduite : ni emprise solide, ni changement de la ville tirée.

import { getFeatures } from './circuit-features.js'
import { createRectGrid, rectsOverlap } from './city-layout.js'
import { getScenery, makeNearest } from './circuit-scenery.js'
import { indexAt, offsetPoint, pointAt } from './drive-track.js'
import { getHarbour } from './harbour.js'
import { coastZ, getSurroundings } from './monaco-surroundings.js'
import { v2 } from './monaco-v2.js'
import { nearPitLane } from './pit-lane.js'

const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
const DEG = Math.PI / 180

// --- Montagnes (écart 3). Les montagnes du ciel (components/drive-sky.js) sont deux anneaux génériques tout autour, mer
// comprise. Ici, deux chaînes seulement au nord, dont la hauteur suit la direction : sommets d'après Wikidata (CC0) :
// mont Agel (Q1517182, 1 148 m, à 3,9 km au nord) et tête de Chien (Q3546930, 575 m, à 1,8 km à l'ouest-nord-ouest).
// Directions calculées avec la similitude qui place la côte de lib/monaco-surroundings.js (mêmes points Wikidata) :
// angle dans le repère de la piste (x = cos, z = sin) : nord ≈ −38°, mont Agel −38°, tête de Chien −139°, la mer vers
// +142°. Hauteur posée sur l'anneau pour garder l'angle sous lequel on voit le sommet (hauteur × rayon / distance).
// Entre ces deux sommets et vers l'est (Roquebrune) : profil estimé par Claude, aucune mesure.
const profile = (points) => (angle) => {
  const a = ((angle / DEG) % 360 + 360) % 360
  for (let i = 0; i < points.length; i += 1) {
    const [a0, h0] = points[i]
    const [a1raw, h1] = points[(i + 1) % points.length]
    const a1 = a1raw <= a0 ? a1raw + 360 : a1raw
    const at = a < a0 ? a + 360 : a
    if (at >= a0 && at <= a1) return h0 + (h1 - h0) * smoothstep(a0, a1, at)
  }
  return 0
}
export const MONACO_RIDGES = [
  // Chaîne lointaine : mont Agel (1 148 m à 3,9 km → 970 m sur un anneau de 3 300 m).
  { radius: 3300, depth: 280, height: 970, haze: 0.62, seed: 'agel', shape: profile([[90, 0], [200, 0], [250, 0.3], [300, 0.8], [322, 1], [350, 0.75], [30, 0.35], [70, 0]]) },
  // Chaîne proche : tête de Chien (575 m à 1,8 km → 860 m sur un anneau de 2 700 m), puis les crêtes au-dessus de la ville.
  { radius: 2700, depth: 320, height: 860, haze: 0.38, seed: 'tete-de-chien', shape: profile([[100, 0], [170, 0], [200, 0.15], [221, 1], [250, 0.7], [290, 0.55], [330, 0.5], [20, 0.4], [60, 0.08]]) },
]
export const monacoRidges = (track) => (v2(track, 'montagnes') ? MONACO_RIDGES : null)

// --- Rocher de Monaco-Ville (écart 3). Le Rocher domine la Piscine, la Rascasse et Noghès (photos Commons CC0, onboard).
// Wikidata (Q3351922) le met au sud-ouest du port ; recalé, ce point tombe à 80 m de la Rascasse du jeu alors qu'en vrai
// le pied de la falaise en est à 150–250 m : le recalage est faux ici d'une centaine de mètres. Le Rocher est donc posé
// par rapport à la piste et à la côte du jeu : entre la Rascasse et la mer, le long de la côte (de Fontvieille au fort
// Antoine), jamais à moins de `clear` m de la piste ni sur un immeuble de la rue. Hauteur : environ 60 m (ordre de
// grandeur courant pour le Rocher ; **estimation**, aucune source chiffrée trouvée sur Wikidata). Forme : jugement.
export const ROCHER = {
  // Promontoire : la côte grossière du jeu coupe l'emprise réelle du Rocher en deux (elle passe de Fontvieille au fort
  // Antoine en diagonale) ; le Rocher sort donc de la mer en falaise côté Fontvieille, comme en vrai.
  centre: [-520, 300], // m, repère de la piste (jugement)
  axis: 16 * DEG, // le long de la côte, de Fontvieille [-841, 105] vers le fort Antoine [-201, 313] (lib/monaco-surroundings.js)
  half: [340, 110], // m : demi-longueur, demi-largeur (le vrai Rocher fait environ 800 × 300 m : jugement d'après carte)
  height: 60, // m au-dessus du sol (estimation)
  cliff: 0.3, // part du rayon sur laquelle la falaise monte
  clear: 70, // m de la piste au pied (et 4 à 16 m des immeubles de la rue : la falaise monte juste derrière eux)
  cell: 8, // m : maille du relief dessiné
}

const rocherCache = new WeakMap()

// { height(x, z), bounds, cell } ou null : hauteur du Rocher au-dessus du sol en (x, z) (0 hors du Rocher).
export function getRocher(track) {
  if (!v2(track, 'rocher')) return null
  if (rocherCache.has(track)) return rocherCache.get(track)
  const around = getSurroundings(track)
  const harbour = getHarbour(track)
  if (!around || !harbour) return null
  const nearest = makeNearest(track)
  const { centre, axis, half, height, cliff, clear } = ROCHER
  const c = Math.cos(axis)
  const s = Math.sin(axis)
  const raw = (x, z) => {
    const dx = x - centre[0]
    const dz = z - centre[1]
    const along = (dx * c + dz * s) / half[0]
    const across = (-dx * s + dz * c) / half[1]
    const inside = 1 - Math.hypot(along, across)
    if (inside <= 0) return 0
    const track = nearest(x, z, clear + 40)
    const fromTrack = Number.isFinite(track) ? track : clear + 40
    const keep = smoothstep(0, cliff, inside) * smoothstep(clear, clear + 30, fromTrack) *
      smoothstep(4, 16, around.clearance(x, z)) * (harbour.contains(x, z, 25) ? 0 : 1)
    // Plateau un peu bombé (la vieille ville monte vers le palais, à l'ouest) : jugement.
    return height * keep * (0.9 + 0.1 * smoothstep(-1, 1, -along))
  }
  const bounds = { minX: centre[0] - half[0] - 10, maxX: centre[0] + half[0] + 10, minZ: centre[1] - half[0] - 10, maxZ: centre[1] + half[0] + 10 }
  const rocher = { height: raw, bounds, cell: ROCHER.cell }
  rocherCache.set(track, rocher)
  return rocher
}

// --- Ville en gradins qui monte (écart 3). Monaco est un amphithéâtre : en vrai la ville monte jusqu'à 100–150 m sur
// les hauteurs de Monte-Carlo et de Beausoleil (photos Commons, onboard depuis la ligne droite). Dans le jeu les pâtés
// lointains (lib/monaco-surroundings.js) sont posés sur un sol plat. Ici, chaque pâté est surélevé sur un socle de
// pierre, d'autant plus qu'il est loin de la côte : pente et plafond estimés par Claude, aucune mesure.
export const TERRACES = { from: 220, slope: 0.16, most: 120, ring: [80, 220] }

// Hauteur (m) dont un pâté lointain en (x, z) est surélevé ; 0 sans l'essai.
export function terraceLift(track) {
  if (!v2(track, 'gradins')) return null
  const nearest = makeNearest(track)
  const [near, far] = TERRACES.ring
  return (x, z) => {
    const inland = coastZ(x) - z
    const lift = Math.min(TERRACES.most, Math.max(0, (inland - TERRACES.from) * TERRACES.slope))
    const fromTrack = nearest(x, z, far)
    return lift * smoothstep(near, far, Number.isFinite(fromTrack) ? fromTrack : far)
  }
}

// --- Arbres de rue (écart 7). Photos Commons (CC0) et onboard : pins parasols à Sainte-Dévote, sur la montée de Beau
// Rivage, sur la ligne droite et à Noghès ; très grands arbres à couronne large à Mirabeau (espèce non vérifiée :
// dessinés comme des platanes) ; arbres et palmiers dans la descente du Casino ; cyprès à Noghès. Plantés sur le
// trottoir, entre la glissière et les façades, sans emprise solide (la glissière arrête la voiture avant). Densité,
// tailles et côtés : jugement de Claude d'après les photos.
export const STREET_TREES = [
  { s: [140, 260], kind: 'pin', every: 22, sides: ['left', 'right'] }, // Sainte-Dévote (Commons Sainte-Dévote 1)
  { s: [380, 640], kind: 'pin', every: 45, sides: ['right'] }, // montée de Beau Rivage (Commons Beau Rivage 2)
  { s: [930, 1040], kind: 'plane', every: 18, sides: ['right'] }, // descente du Casino (onboard t 18–20)
  { s: [1060, 1170], kind: 'plane', every: 15, sides: ['left', 'right'] }, // Mirabeau (Commons Mirabeau 1-3)
  { s: [2880, 3000], kind: 'cypress', every: 12, sides: ['left'] }, // Noghès (Commons Noghès 1)
  { s: [2950, 3060], kind: 'pin', every: 30, sides: ['right'] }, // sortie de Noghès, ligne droite (Commons Départ 1)
]

export function streetTrees(track) {
  if (!v2(track, 'arbres')) return []
  const features = getFeatures(track)
  const { city } = getScenery(track)
  const grid = createRectGrid(city)
  const nearest = makeNearest(track)
  const edge = track.width / 2
  const trees = []
  for (const stretch of STREET_TREES) {
    for (const side of stretch.sides) {
      const sign = side === 'right' ? 1 : -1
      for (let s = stretch.s[0]; s <= stretch.s[1]; s += stretch.every) {
        const index = indexAt(track, s)
        const wall = features.wall[side][index]
        if (!(wall > 0)) continue
        const offset = wall + 1.7
        const spot = offsetPoint(track, index, sign * offset)
        if (nearest(spot.x, spot.z, offset - 0.5) < offset - 0.5) continue // un autre tronçon passe plus près
        if (nearPitLane(track, spot.x, spot.z, 4)) continue
        const trunk = { x: spot.x, z: spot.z, rotation: 0, length: 1.2, depth: 1.2 }
        if (grid.around(trunk).some((building) => rectsOverlap(trunk, building, 0.3))) continue
        if (edge + 1 > offset) continue
        const seed = Math.abs(Math.round(spot.x * 13 + spot.z * 7)) % 1000
        trees.push({ x: spot.x, z: spot.z, s, side, kind: stretch.kind, scale: 0.85 + (seed % 30) / 100, seed, heading: pointAt(track, s).heading })
      }
    }
  }
  return trees
}

// --- Protections jaunes et orange (écart 8) : blocs de mousse et bâches jaunes aux dégagements (onboard t 28, 30,
// 60–64 ; Commons Portier 2, Sainte-Dévote 1). Posées contre la face de la glissière, à l'extérieur des virages
// (côté déduit de la courbure), sur 0,3 m d'épaisseur : la voiture garde presque toute la place qu'elle avait.
// Abscisses : repères de docs/references/monaco.md ; longueurs : jugement de Claude.
export const PROTECTIONS = [
  { name: 'Sainte-Dévote', s: [180, 240] },
  { name: 'Mirabeau', s: [1085, 1125] },
  { name: 'épingle', s: [1195, 1240] },
  { name: 'Portier', s: [1362, 1400] },
  { name: 'Nouvelle Chicane', s: [1700, 1730] },
  { name: 'Rascasse', s: [2715, 2760] },
  { name: 'Rascasse (sortie)', s: [2830, 2865] },
  { name: 'Anthony Noghès', s: [2915, 2950] },
]
export const PROTECTION_BLOCK = { length: 1.2, depth: 0.3, height: 1.0 }

export function protections(track) {
  if (!v2(track, 'protections')) return []
  const features = getFeatures(track)
  const blocks = []
  for (const zone of PROTECTIONS) {
    // Courbure négative : virage à droite, l'extérieur est à gauche.
    let bend = 0
    for (let s = zone.s[0]; s <= zone.s[1]; s += 2.5) bend += track.curvature[indexAt(track, s)]
    const side = bend < 0 ? 'left' : 'right'
    const sign = side === 'right' ? 1 : -1
    let order = 0
    for (let s = zone.s[0]; s <= zone.s[1]; s += PROTECTION_BLOCK.length) {
      const index = indexAt(track, s)
      const wall = features.wall[side][index]
      if (!(wall > 0)) continue
      const spot = offsetPoint(track, index, sign * (wall - PROTECTION_BLOCK.depth / 2 - 0.03))
      blocks.push({ x: spot.x, z: spot.z, s, side, zone: zone.name, heading: pointAt(track, s).heading, colour: order % 2 ? 'orange' : 'yellow' })
      order += 1
    }
  }
  return blocks
}
