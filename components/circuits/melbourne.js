// Dessin propre à Melbourne (Albert Park) : une fonction par `kind` de repère de lib/circuits/melbourne.js. Seul l'agent de
// ce circuit modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés :
// THREE, road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, hauteurs) : sources dans lib/circuits/melbourne.js. Le reste (profils, teintes, toits,
// densité et essences des arbres) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune enseigne,
// aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers la piste) ; rien
// ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/melbourne'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/melbourne/choix.html), un réglage par point, 'A' par
// défaut. `?melbourne=B` dans l'adresse essaie les trois en B sans rien changer, à retirer après le choix.
// 1. Arbres du parc. A : eucalyptus seuls, hauts et clairsemés, feuillage gris-vert, troncs pâles ; B : eucalyptus plus
//    serrés, avec des palmiers des Canaries mêlés (l'onboard en montre le long de la piste, t 42, t 50).
export const TREES = 'A'
// 2. Toit du MSAC. A : une suite de voûtes basses en travers du bâtiment ; B : un toit plat clair qui déborde, bandeau vitré
//    continu dessous.
export const MSAC_ROOF = 'A'
// 3. Tours de St Kilda Road. A : béton clair, bandeaux de fenêtres ; B : murs-rideaux de verre sombre bleuté.
export const TOWERS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('melbourne') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const CONCRETE = '#b7b4ad'
const WHITE = '#e6e7e3'
const GLASS = '#3c4955'
const DOOR = '#545b63'
const CLADDING = '#a7aaa5'
const BRICK = '#9a4a33' // brique rouge (onboard t 22)
const SLATE = '#5d6166'
const STEEL = '#7d848b'
const SEATS = '#3f5f86'
const TURF = ['#5d8a3a', '#64913f'] // pelouse tondue des ovales
const PITCH = '#c9b98d' // bande de terre battue du cricket, au centre
const FENCE = '#ecebe5'
const GUM_LEAF = ['#5f6e48', '#6a7652', '#566440', '#78825c'] // eucalyptus : vert gris olive
const GUM_LEAF_B = ['#4f6a3c', '#5a7444', '#466136', '#6b7d4c']
const GUM_BARK = '#cbc2b0' // tronc pâle d'eucalyptus
const PALM_LEAF = '#58803a'
const PALM_TRUNK = '#7b6a55'
const TOWER_A = ['#cfcac0', '#bdb8ae', '#d8d3c8']
const TOWER_B = ['#3a4a5c', '#33424f', '#465667']

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const trees = all ? 'B' : TREES
  const msacRoof = all ? 'B' : MSAC_ROOF
  const towers = all ? 'B' : TOWERS
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  // Point local (lx, lz) d'une emprise vers le monde (même convention que lib/landmarks.js).
  const world = ({ x, z, rotation }, lx, lz) => ({ x: x + lx * Math.cos(rotation) + lz * Math.sin(rotation), z: z - lx * Math.sin(rotation) + lz * Math.cos(rotation) })
  const originOf = ({ x, z, rotation }) => ({ x, y: 0, z, rotation })

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0, w = landmark.length, d = landmark.depth, x = 0, z = 0) =>
    batch.box('paint', origin, { w: w - inset, h: top - (low - FOUNDATION), d: d - inset, x, z, y: (low - FOUNDATION + top) / 2 }, colour)

  // Bâtiment des stands d'Aughtie Drive : garages au rez-de-chaussée (portes vers la piste), un étage vitré, toit plat ; au
  // bout côté ligne de départ, le « Pavilion » d'un niveau de plus. 10 m : jugement (onboard t 2, t 74).
  function pits(landmark) {
    const { length, depth, side } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const height = specs.get(landmark.id).height ?? 10
    const garages = high + 4.5
    const top = high + height
    // Le Pavilion (38 m) est du côté des s croissants : +x à droite de la piste, −x à gauche.
    const end = side === 'right' ? 1 : -1
    const pavilion = 38
    const main = length - pavilion
    const mainX = -end * (pavilion / 2)
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03), 0, main, depth, mainX)
    for (let along = -main / 2 + 3; along < main / 2 - 3; along += 5.5) {
      batch.box('paint', origin, { w: 4.4, h: 3.6, d: 0.3, x: mainX + along, z: -depth / 2 + 0.1, y: high + 1.8 }, tone(DOOR, 0.05))
    }
    batch.box('paint', origin, { w: main - 1, h: top - garages, d: depth - 4, x: mainX, z: 2, y: (garages + top) / 2 }, tone(GLASS))
    batch.box('paint', origin, { w: main, h: 0.5, d: depth, x: mainX, y: garages + 0.25 }, tone(WHITE))
    batch.box('paint', origin, { w: main, h: 0.7, d: depth, x: mainX, y: top + 0.35 }, tone(WHITE))
    // Pavilion : trois niveaux, socle de béton, deux niveaux vitrés en retrait.
    const px = end * (length / 2 - pavilion / 2)
    const ptop = top + 4
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03), 0, pavilion, depth, px)
    batch.box('paint', origin, { w: pavilion - 1, h: ptop - garages, d: depth - 3, x: px, z: 1.5, y: (garages + ptop) / 2 }, tone(GLASS))
    for (const level of [garages, garages + (ptop - garages) / 2]) batch.box('paint', origin, { w: pavilion, h: 0.5, d: depth - 1, x: px, z: 0.5, y: level + 0.25 }, tone(WHITE))
    batch.box('roof', origin, { w: pavilion + 1, h: 0.6, d: depth, x: px, y: ptop + 0.3 }, tone('#d0cdc6')) // `roof:colour` OSM
  }

  // MSAC : grand volume bas, façade vitrée vers la piste, toit selon la variante 2. 13 m (OSM).
  const vault = own(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, -Math.PI / 2, Math.PI))
  function aquatic(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const height = specs.get(landmark.id).height ?? 13
    const walls = high + height - (msacRoof === 'A' ? 5 : 1)
    plinth(origin, landmark, low, walls, tone(CLADDING, 0.04), 0.6)
    // Bandeau vitré sur la façade côté piste et sur les pignons.
    batch.box('paint', origin, { w: length - 6, h: 4.5, d: 0.3, z: -depth / 2 + 0.2, y: high + 3.2 }, tone(GLASS))
    batch.box('paint', origin, { w: length - 0.4, h: 0.6, d: depth - 0.4, y: walls + 0.3 }, tone(CONCRETE))
    if (msacRoof === 'A') {
      // Voûtes basses en travers (axe le long de z), d'environ 30 m chacune, 5 m de flèche.
      const count = Math.max(1, Math.round(length / 30))
      const span = (length - 1) / count
      const shell = own(vault.clone().scale(span / 2, depth - 1, 5).rotateX(-Math.PI / 2))
      for (let k = 0; k < count; k += 1) {
        batch.add('roof', shell, origin, { x: -length / 2 + 0.5 + span * (k + 0.5), y: walls + 0.6, z: 0 }, tone(WHITE, 0.03))
      }
    } else {
      batch.box('roof', origin, { w: length - 0.2, h: 0.8, d: depth - 0.2, y: walls + 1, z: 0 }, tone(WHITE, 0.02))
      batch.box('paint', origin, { w: length - 1, h: 1.2, d: depth - 1, y: walls - 0.2 }, tone(GLASS))
    }
  }

  // Ancienne salle d'exercice : brique rouge, deux niveaux, toit à deux pans d'ardoise, chaînages clairs. 11 m au faîte.
  function brick(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const eaves = high + 7.5
    const ridge = high + (specs.get(landmark.id).height ?? 11)
    plinth(origin, landmark, low, eaves, tone(BRICK, 0.04), 0.6)
    for (let level = 0; level < 2; level += 1) {
      for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 4.5) {
        batch.box('paint', origin, { w: 1.4, h: 2.2, d: 0.2, x: along, z: -depth / 2 + 0.25, y: high + 1.9 + level * 3.4 }, tone(GLASS))
      }
    }
    batch.box('paint', origin, { w: length - 0.4, h: 0.4, d: depth - 0.4, y: high + 3.6 }, tone('#d9cfbd'))
    const rise = ridge - eaves
    const half = (depth - 1) / 2
    const slope = Math.atan2(rise, half)
    for (const sign of [-1, 1]) {
      batch.box('roof', origin, { w: length - 0.6, h: 0.35, d: Math.hypot(half, rise), z: (sign * half) / 2, y: eaves + rise / 2, tiltX: sign * slope }, tone(SLATE, 0.03))
    }
  }

  // Tribune du Lakeside Stadium : tournée vers le stade (loin de la piste, +z) ; depuis la piste on voit son dos haut et
  // fermé, son toit en porte-à-faux. Gradins bleus : jugement.
  function stadium(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const height = specs.get(landmark.id).height ?? 12
    const top = high + height - 2
    plinth(origin, landmark, low, high + 0.3, tone(CONCRETE, 0.03))
    // Dos (côté piste) : mur plein jusqu'au haut des gradins.
    batch.box('paint', origin, { w: length, h: top - high, d: 1, z: -depth / 2 + 0.5, y: (high + top) / 2 }, tone(CLADDING, 0.03))
    const steps = Math.max(6, Math.round((depth - 4) / 1.4))
    const run = (depth - 4) / steps
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1 + ((top - high - 1) * (steps - step)) / steps
      batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z: -depth / 2 + 1 + run * (step + 0.5), y: (high + y) / 2 }, tone(CONCRETE, 0.02))
      batch.box('paint', origin, { w: length - 1.4, h: 0.45, d: 0.4, z: -depth / 2 + 1 + run * (step + 0.7), y: y + 0.22 }, tone(SEATS, 0.04))
    }
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: 2.5, d: 0.6, x: along, z: -depth / 2 + 0.6, y: top + 1.25 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length, h: 0.5, d: depth, y: high + height + 0.25, tiltX: -0.06 }, tone(WHITE))
  }

  // Tribune provisoire du Grand Prix : gradins sur échafaudage tournés vers la piste, dos fermé d'une bâche sombre sans
  // inscription, toit léger en porte-à-faux pour `roof: 'cover'`. Gradins vides (pas de foule dessinée).
  function stand(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const spec = specs.get(landmark.id)
    const back = high + (spec.height ?? 12)
    const bottom = high + 2
    const front = -depth / 2 + 1
    const steps = Math.max(8, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    plinth(origin, landmark, low, high + 0.3, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const y = bottom + ((back - bottom) * (step + 1)) / steps
      batch.box('paint', origin, { w: length - 1, h: 0.5, d: run, z: front + run * (step + 0.5), y: y - 0.25 }, tone('#6f747a', 0.03))
      batch.box('paint', origin, { w: length - 1.4, h: 0.45, d: 0.35, z: front + run * (step + 0.75), y: y + 0.22 }, tone(SEATS, 0.05))
    }
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 4) {
      for (let row = 1; row < steps; row += 3) {
        const y = bottom + ((back - bottom) * row) / steps
        batch.box('paint', origin, { w: 0.18, h: y - high, d: 0.18, x: along, z: front + run * row, y: (high + y) / 2 }, tone(STEEL))
      }
    }
    batch.box('cloth', origin, { w: length, h: back + 1.2 - high, d: 0.2, z: depth / 2 - 0.15, y: (high + back + 1.2) / 2 }, tone('#2c3540', 0.04))
    batch.box('paint', origin, { w: length, h: 3.1, d: 0.3, z: -depth / 2 + 0.3, y: high + 1.55 }, tone(CONCRETE))
    if (spec.roof !== 'cover') return
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 12) {
      batch.box('paint', origin, { w: 0.6, h: 5, d: 0.6, x: along, z: depth / 2 - 0.8, y: back + 2.5 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length, h: 0.4, d: depth, y: back + 4, tiltX: Math.atan2(2, depth) }, tone(WHITE))
  }

  // Ovale : pelouse tondue (deux teintes en bandes), bande de cricket au centre, clôture basse blanche.
  const disc = own(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2))
  const ring = own(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true))
  function oval(landmark) {
    const { length, depth } = landmark
    const { high } = footing(landmark)
    const origin = originOf(landmark)
    const a = length / 2 - 1
    const b = depth / 2 - 1
    batch.add('ground', own(disc.clone().scale(a, 1, b)), origin, { y: high + 0.05 }, tone(TURF[0], 0.03))
    // Bandes de tonte : rectangles plus clairs coupés à l'ellipse (largeur 8 m).
    for (let lx = -a + 4; lx < a - 4; lx += 16) {
      const w = 8
      const edge = Math.max(Math.abs(lx), Math.abs(lx + w)) // bord extérieur de la bande : elle reste dans l'ovale
      const half = b * Math.sqrt(Math.max(0, 1 - (edge / a) ** 2)) - 1
      if (half < 4) continue
      batch.box('ground', origin, { w, h: 0.02, d: 2 * half, x: lx + w / 2, y: high + 0.08 }, tone(TURF[1], 0.02))
    }
    batch.box('ground', origin, { w: 3, h: 0.03, d: 20, y: high + 0.1 }, tone(PITCH, 0.03))
    batch.add('paint', own(ring.clone().scale(a, 1.1, b)), origin, { y: high + 0.55 }, tone(FENCE, 0.02))
    // Eucalyptus dans les coins de l'emprise, hors de l'ovale : les ovales d'Albert Park sont bordés de grands arbres, et
    // le décor générique ne pose pas d'arbres près d'un repère.
    for (let lx = -length / 2 + 8; lx <= length / 2 - 8; lx += 10) {
      for (let lz = -depth / 2 + 8; lz <= depth / 2 - 8; lz += 10) {
        if ((lx / a) ** 2 + (lz / b) ** 2 < 1.25 || random() < 0.35) continue
        const at = world(landmark, lx, lz)
        gum(at.x, at.z, random() * 0.8, 1.6)
      }
    }
  }

  // Tour : volume nu à la hauteur OSM, bandeaux de fenêtres (A) ou mur-rideau (B), édicule technique sur le toit.
  function tower(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = originOf(landmark)
    const height = specs.get(landmark.id).height ?? 40
    const top = high + height
    if (towers === 'A') {
      plinth(origin, landmark, low, top, tone(pick(TOWER_A), 0.03), 0.4)
      for (let y = high + 4; y < top - 2; y += 3.2) {
        batch.box('paint', origin, { w: length, h: 1.5, d: depth, y: y + 0.75 }, tone(GLASS, 0.03))
      }
    } else {
      plinth(origin, landmark, low, top, tone(pick(TOWER_B), 0.03), 0.4)
      for (let y = high + 6.4; y < top - 2; y += 6.4) {
        batch.box('paint', origin, { w: length, h: 0.3, d: depth, y }, tone('#8a96a2'))
      }
    }
    batch.box('paint', origin, { w: length * 0.4, h: 3, d: depth * 0.4, y: top + 1.5 }, tone(CONCRETE))
  }

  // Arbres : eucalyptus (tronc pâle, deux ou trois couronnes irrégulières décalées) et, en variante B, palmiers.
  const crowns = [3.2, 4.4, 5.6].map((r) => own(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.6, 1)))
  const fronds = own(new THREE.ConeGeometry(4.2, 2.4, 7, 1).rotateX(Math.PI))
  const flat = { y: 0, rotation: 0 }
  // `reach` : plus grand décalage d'un paquet de feuillage par rapport au tronc (la couronne reste dans l'emprise).
  function gum(wx, wz, size, reach = 4) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const trunk = 9 + size * 10
    const leaves = trees === 'A' ? GUM_LEAF : GUM_LEAF_B
    batch.box('paint', origin, { w: 0.8, h: trunk + 1, d: 0.8, y: y + (trunk - 1) / 2, tiltZ: (random() - 0.5) * 0.12 }, tone(GUM_BARK, 0.08))
    // Couronne d'eucalyptus : plusieurs paquets de feuillage épars à des hauteurs différentes (pas une boule).
    const clumps = 3 + Math.floor(random() * 3)
    for (let k = 0; k < clumps; k += 1) {
      const r = Math.floor(random() * crowns.length * (0.5 + size * 0.5))
      const angle = random() * Math.PI * 2
      const off = Math.min(reach, 1 + random() * 4)
      batch.add('leaf', crowns[Math.min(crowns.length - 1, r)], origin, { x: Math.cos(angle) * off, y: y + trunk * (0.7 + random() * 0.4), z: Math.sin(angle) * off, tiltY: random() * 3 }, tone(pick(leaves), 0.12))
    }
  }
  function palm(wx, wz) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const height = 8 + random() * 5
    batch.box('paint', origin, { w: 0.9, h: height + 1, d: 0.9, y: y + (height - 1) / 2 }, tone(PALM_TRUNK, 0.08))
    batch.add('leaf', fronds, origin, { y: y + height }, tone(PALM_LEAF, 0.12))
  }
  function grove(landmark) {
    const { length, depth } = landmark
    const dense = trees === 'B'
    const step = dense ? 10 : 14
    const margin = 10 // ≥ rayon de couronne + décalage : rien ne dépasse de l'emprise
    for (let lx = -length / 2 + margin; lx <= length / 2 - margin; lx += step * (0.7 + random() * 0.6)) {
      for (let lz = -depth / 2 + margin; lz <= depth / 2 - margin; lz += step * (0.8 + random() * 0.6)) {
        if (!dense && random() < 0.25) continue // clairières
        const cx = Math.max(-length / 2 + margin, Math.min(length / 2 - margin, lx + (random() - 0.5) * step * 0.6))
        const cz = Math.max(-depth / 2 + margin, Math.min(depth / 2 - margin, lz + (random() - 0.5) * step * 0.6))
        const at = world(landmark, cx, cz)
        if (dense && random() < 0.2) palm(at.x, at.z)
        else gum(at.x, at.z, random())
      }
    }
  }

  return { pits, aquatic, brick, stadium, stand, oval, tower, grove }
}
