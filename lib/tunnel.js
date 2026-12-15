// Tunnel de Monaco : entre Portier et la Nouvelle Chicane, sous l'hôtel. Module pur, testé avec `node --test`. Seul
// Monaco en a un (circuit 22) ; ailleurs `getTunnel` renvoie null.
//
// Les bornes sont un jugement de Claude (à corriger avec une carte ou une vidéo embarquée [À FOURNIR]) : le tracé
// MultiViewer place Portier à 1 380 m de la ligne et la Nouvelle Chicane à 1 713 m ; le tunnel réel fait environ
// 250 m, on le met de 1 440 à 1 660 m, soit 220 m, avec la sortie à une cinquantaine de mètres de la chicane.

import { inPolygon } from './harbour.js'
import { indexAt, offsetPoint } from './drive-track.js'
import { TUNNEL_V2, v2 } from './monaco-v2.js'

export const TUNNEL = {
  circuit: '22',
  from: 1440, // m d'abscisse de l'entrée
  to: 1660, // et de la sortie
  half: 9.5, // m de l'axe à la paroi côté terre et au muret côté mer (les glissières de rue sont à 8,4 m)
  shell: 0.9, // m d'épaisseur du plafond
  // m : dessus de la structure qui porte la dalle du toit et l'hôtel, au-dessus du plafond de la galerie. Valeur de
  // l'ancienne crête de voûte, gardée pour ne pas changer la hauteur des immeubles du toit ni de l'hôtel.
  crest: 8.4,
  footprint: 12, // m de l'axe : rien d'autre (tribune, immeuble) ne se pose là
  portal: { half: 15, height: 22, depth: 1.6 }, // façade d'entrée et de sortie : demi-largeur, hauteur, épaisseur
  lamps: { every: 7, inset: 1.6 }, // un luminaire tous les 7 m le long de chaque bord du plafond (photo)
  // Ombre : la zone ombrée suit d'ordinaire la voiture (±80 m, ±50 m au doigt) ; au-delà, le soleil éclairait
  // l'intérieur du tunnel. De `before` m avant l'entrée à `after` m après la sortie, elle couvre tout le tunnel.
  shade: { before: 15, after: 5, margin: 12 },
  // Intérieur assombri (demande de Dylan, 2026-12-01) : sous le plafond, le ciel n'entre pas. La lumière d'ambiance (ciel)
  // et l'appoint de caméra y descendent à `light` de leur force (réglage de Claude, modéré : la route reste lisible),
  // en `ramp` m après l'entrée, et remontent sur les `ramp` derniers mètres avant la sortie, sans saut d'exposition.
  dark: { light: 0.45, ramp: 30 },
  // Galerie (choix de Dylan, 2026-12-01), d'après la photo « Dans le tunnel Louis II » (Commons, Horizon06, CC BY-SA
  // 4.0, lue seulement) : plafond plat, côté mer (à gauche, extérieur de la courbe) ouvert entre des
  // piliers derrière un muret, paroi carrelée côté terre. Hauteur, pas et taille des piliers : jugement de Claude.
  gallery: { height: 5.8, every: 9, pillar: 1.2, parapet: 1, tile: '#b9a283' },
}

// Profil de la galerie vue de face, [écart à l'axe, hauteur] : paroi droite (côté terre) puis plafond plat jusqu'au
// bord gauche, ouvert dessous. `grow` épaissit vers l'extérieur (dessus du plafond).
export function galleryProfile(grow = 0) {
  const { half } = TUNNEL
  const { height } = TUNNEL.gallery
  return [[half + grow, -2], [half + grow, height + grow], [-(half + 1 + grow), height + grow]]
}

// Abscisses des piliers côté mer, de l'entrée à la sortie (aucun dans la façade).
export function galleryPillars(track) {
  const tunnel = getTunnel(track)
  if (!tunnel) return []
  const { every } = TUNNEL.gallery
  const margin = TUNNEL.portal.depth + 2
  const pillars = []
  for (let s = tunnel.from + margin; s <= tunnel.to - margin; s += every) pillars.push(s)
  return pillars
}

// Part d'obscurité du tunnel (0 dehors, 1 au cœur du tunnel) pour une voiture à l'abscisse `s`.
export function tunnelDarkness(track, s) {
  const tunnel = getTunnel(track)
  if (!tunnel || !Number.isFinite(s)) return 0
  const { ramp } = TUNNEL.dark
  const inside = Math.min(s - tunnel.from, tunnel.to - s) / ramp
  const t = Math.max(0, Math.min(1, inside))
  return t * t * (3 - 2 * t)
}

// Facteur de la lumière d'ambiance et de l'appoint à l'abscisse `s` (1 dehors, TUNNEL.dark.light au cœur du tunnel).
export const tunnelLight = (track, s) => 1 - tunnelDarkness(track, s) * (1 - TUNNEL.dark.light)

// Toit du tunnel (choix de Dylan, 2026-12-01 : des immeubles sur le tunnel). Une dalle plate posée sur la galerie, de
// la largeur de l'emprise ; dessus, des immeubles sans collision (la voiture passe
// dessous). Forme, hauteurs : jugement de Claude, ce qui est vraiment au-dessus du tunnel hors de l'hôtel [À FOURNIR].
// `skip` : [s début, s fin] déjà occupé (l'hôtel posé sur le tunnel). Tout est donné en abscisse `s` et en écart à
// l'axe `across` (positif = droite), comme la galerie.
export const TUNNEL_ROOF = {
  deck: { overhang: 1, lift: 0.3 }, // m de dalle au-delà de la coque, et au-dessus de sa crête
  blocks: { lengths: [18, 30], floors: [4, 7], gap: 1.5 }, // immeubles : longueur le long de la route, étages
}

export function roofDeck() {
  const { half, shell, crest } = TUNNEL
  const { overhang, lift } = TUNNEL_ROOF.deck
  return { half: half + shell + overhang, top: crest + lift }
}

// { deck, from, to, blocks } ou null hors de Monaco.
export function roofPlan(track, { skip = null, random = Math.random } = {}) {
  const tunnel = getTunnel(track)
  if (!tunnel) return null
  const deck = roofDeck()
  const margin = TUNNEL.portal.depth + 1 // m après la façade d'entrée et avant celle de sortie
  const start = tunnel.from + margin
  const end = tunnel.to - margin
  const { lengths, floors, gap } = TUNNEL_ROOF.blocks
  const blocks = []
  // De part et d'autre de l'hôtel : des immeubles qui se suivent, le dernier de chaque tronçon prend le reste.
  const stretches = skip ? [[start, skip[0] - gap], [skip[1] + gap, end]] : [[start, end]]
  for (const [from, to] of stretches) {
    let s = from
    while (to - s >= lengths[0]) {
      let length = lengths[0] + Math.round(random() * (lengths[1] - lengths[0]))
      if (to - s - length < lengths[0] + gap) length = to - s // pas de bout trop court à la fin
      blocks.push({ from: s, to: s + length, floors: floors[0] + Math.floor(random() * (floors[1] - floors[0] + 1)) })
      s += length + gap
    }
  }
  return { deck, from: start, to: end, blocks }
}

// Boîte d'ombre { x, z, half } à utiliser quand la voiture est à l'abscisse `s`, en (x, z), ou null (ombre habituelle).
// Elle couvre tout le tunnel et garde la voiture dedans (avec `margin` m de marge), pour que son ombre ne disparaisse pas.
export function tunnelShade(track, s, x, z) {
  const tunnel = getTunnel(track)
  if (!tunnel || !Number.isFinite(s)) return null
  const { before, after, margin } = TUNNEL.shade
  if (s < tunnel.from - before || s > tunnel.to + after) return null
  const { shade } = tunnel
  const car = Number.isFinite(x) && Number.isFinite(z) ? Math.hypot(x - shade.x, z - shade.z) + margin : 0
  return { x: shade.x, z: shade.z, half: Math.ceil(Math.max(shade.half, car)) }
}

const cache = new WeakMap()
const layoutCache = new WeakMap()

// Le tunnel de `track` (calculé une fois par piste), ou null. Monaco v2 (?monaco=tunnel, lib/monaco-v2.js) : bornes
// allongées ; sans le paramètre, celles de TUNNEL.
export function getTunnel(track) {
  if (!track || String(track.key) !== TUNNEL.circuit || !track.points || track.length < TUNNEL.to + 10) return null
  if (!cache.has(track)) cache.set(track, makeTunnel(track, TUNNEL_V2[v2(track, 'tunnel')] ?? TUNNEL))
  return cache.get(track)
}

// Le tunnel aux bornes de TUNNEL, toujours : c'est autour de lui que la ville est tirée (lib/circuit-scenery.js), pour
// qu'un essai de tunnel allongé ne déplace pas le reste de Monaco. Sans essai, c'est le même objet que getTunnel.
export function layoutTunnel(track) {
  const tunnel = getTunnel(track)
  if (!tunnel || (tunnel.from === TUNNEL.from && tunnel.to === TUNNEL.to)) return tunnel
  if (!layoutCache.has(track)) layoutCache.set(track, makeTunnel(track, TUNNEL))
  return layoutCache.get(track)
}

function makeTunnel(track, { from, to }) {
  const { footprint } = TUNNEL
  const left = []
  const right = []
  for (let s = from - 6; s <= to + 6; s += 5) {
    const index = indexAt(track, s)
    const a = offsetPoint(track, index, -footprint)
    const b = offsetPoint(track, index, footprint)
    left.push([a.x, a.z])
    right.push([b.x, b.z])
  }
  const outline = [...left, ...right.reverse()]
  // Boîte d'ombre qui couvre tout le tunnel (centre et demi-côté), utilisée tant que la voiture est dedans.
  const centre = outline.reduce((sum, [x, z]) => [sum[0] + x / outline.length, sum[1] + z / outline.length], [0, 0])
  const reach = Math.max(...outline.map(([x, z]) => Math.hypot(x - centre[0], z - centre[1])))
  const tunnel = {
    from,
    to,
    outline,
    shade: { x: centre[0], z: centre[1], half: Math.ceil(reach + TUNNEL.shade.margin) },
    // (x, z) est-il sous le tunnel (ou à `margin` m de son emprise) ?
    covers: (x, z, margin = 0) => {
      if (inPolygon(outline, x, z)) return true
      if (margin <= 0) return false
      return [[margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([dx, dz]) => inPolygon(outline, x + dx, z + dz))
    },
  }
  return tunnel
}
