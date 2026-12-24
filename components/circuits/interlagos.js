// Dessin propre à Interlagos : une fonction par `kind` de repère de lib/circuits/interlagos.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, positions) : sources dans lib/circuits/interlagos.js. Le reste (profils, teintes,
// hauteurs, densité des maisons et des arbres) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus :
// aucune enseigne, aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers
// la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/interlagos'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/interlagos/choix.html), un réglage par point, 'A' par
// défaut. `?interlagos=B` dans l'adresse essaie les trois en B sans rien changer, à retirer après le choix.
// 1. Bâtiment des stands. A : garages, deux niveaux vitrés, terrasse sous un toit plat ; B : garages, un niveau vitré, un
//    grand toit blanc mince qui déborde vers la piste.
export const PITS = 'A'
// 2. Bois. A : forêt tropicale serrée (couronnes rondes, verts mêlés, quelques grands arbres qui dépassent) ; B : plus
//    clairsemée, avec des palmiers (l'onboard en montre quelques-uns, t 42).
export const WOODS = 'A'
// 3. Vila Autódromo. A : briques nues et blocs de béton gris, toits de tuiles et de fibrociment, serrées ; B : enduits
//    peints de couleurs vives, un peu moins serrées.
export const VILA = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('interlagos') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const WHITE = '#e8e9e6'
const GLASS = '#3b4853'
const CONCRETE = '#b3b0a8'
const STEEL = '#737b84'
const SEATS = '#6f7f8f'
const DOOR = '#555c64'
const CLADDING = '#a9aca6'
const ASPHALT = '#4a4c50'
const LAWN = ['#5f8a3c', '#56803a', '#678f42']
const KERB = ['#d8d8d2', '#c7473d']
const TANK = '#c4c1b8'
const BRICK = ['#a65a3c', '#b4694a', '#9a5236', '#8f8c86', '#a3a09a'] // briques nues, blocs de béton
const PAINT = ['#e2bd55', '#6fa3b8', '#d4806c', '#9cc08a', '#ebe5d6', '#c98fb0']
const TILE = ['#9c4e34', '#a65b3e', '#8a8984', '#9a9993'] // tuiles rouges, fibrociment gris
const CAIXA = '#3d6fa8' // réservoir d'eau en plastique bleu sur les toits (« caixa d'água »), courant à São Paulo
const CANOPY = ['#2f5a2a', '#3a6a30', '#2a4f27', '#46753a', '#335f2c']
const PALM = '#4f7a34'
const TRUNK = '#5a4636'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const pits = all ? 'B' : PITS
  const woods = all ? 'B' : WOODS
  const vila = all ? 'B' : VILA
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  // Point local (lx, lz) d'une emprise vers le monde (même convention que lib/landmarks.js).
  const world = ({ x, z, rotation }, lx, lz) => ({ x: x + lx * Math.cos(rotation) + lz * Math.sin(rotation), z: z - lx * Math.sin(rotation) + lz * Math.cos(rotation) })

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Sol d'une emprise : une nappe qui épouse le relief (un sommet tous les `size` m, `lift` m au-dessus du sol ; une
  // emprise de 360 m traverse plusieurs mètres de pente). Une teinte par emprise.
  function tiles(landmark, size, colours, lift = 0.12) {
    const { length, depth } = landmark
    const nx = Math.max(1, Math.round(length / size))
    const nz = Math.max(1, Math.round(depth / size))
    const sheet = own(new THREE.PlaneGeometry(length, depth, nx, nz).rotateX(-Math.PI / 2))
    const position = sheet.attributes.position
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const at = world(landmark, position.getX(vertex), position.getZ(vertex))
      position.setXYZ(vertex, at.x, groundY(at.x, at.z) + lift, at.z)
    }
    sheet.computeVertexNormals()
    batch.add('ground', sheet, { x: 0, y: 0, z: 0, rotation: 0 }, {}, tone(pick(colours), 0.04))
  }

  // Bâtiment des stands : rez-de-chaussée des garages (portes sombres vers la piste), puis la variante 1.
  function pitBuilding(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 5.5
    const height = specs.get(landmark.id).height ?? 16
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.6, h: 4.2, d: 0.3, x: along + 1.5, z: front + 0.15, y: high + 2.1 }, tone(DOOR, 0.05))
    }
    if (pits === 'B') {
      // B : un niveau vitré en retrait, puis un grand toit blanc mince qui déborde de 4 m vers la piste, sur des poteaux.
      const glass = garages + 4.5
      batch.box('paint', origin, { w: length - 2, h: glass - garages, d: depth - 10, z: 4, y: (garages + glass) / 2 }, tone(GLASS))
      batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: garages + 0.25 }, tone(WHITE))
      const roof = high + height - 3
      for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 12) {
        batch.box('paint', origin, { w: 0.5, h: roof - garages, d: 0.5, x: along, z: front + 1, y: (garages + roof) / 2 }, tone(STEEL))
      }
      batch.box('roof', origin, { w: length, h: 0.45, d: depth, y: roof + 0.2 }, tone(WHITE))
      return
    }
    // A : deux niveaux vitrés, dalles claires, terrasse avec garde-corps sous un toit plat.
    const top = high + height - 3.5
    batch.box('paint', origin, { w: length - 2, h: top - garages, d: depth - 4, z: 1.5, y: (garages + top) / 2 }, tone(GLASS))
    for (const level of [garages, garages + 4.6, top - 0.6]) {
      batch.box('paint', origin, { w: length, h: 0.6, d: depth - 0.5, z: 0.25, y: level + 0.3 }, tone(WHITE))
    }
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - garages, d: 0.4, x: along, z: front + 2, y: (garages + top) / 2 }, tone(WHITE))
    }
    batch.box('paint', origin, { w: length, h: 1.1, d: 0.2, z: front + 0.4, y: top + 0.55 }, tone(GLASS))
    for (let along = -length / 2 + 6; along <= length / 2 - 6; along += 14) {
      batch.box('paint', origin, { w: 0.35, h: 3, d: 0.35, x: along, z: front + 3, y: top + 1.5 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length - 2, h: 0.5, d: depth - 4, z: 1.5, y: top + 3.2 }, tone(CONCRETE, 0.02))
  }

  // Tribune : gradins qui montent vers l'arrière, mur du fond, joues, muret et grillage devant, toit en appentis (onboard
  // t 70 à 74 : couvertes). Hauteur : 0,5 m par mètre de profondeur (jugement).
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2 + 1
    const rise = depth * 0.5
    const steps = Math.max(5, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    plinth(origin, landmark, low, high + 0.3, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1.2 + (rise * (step + 1)) / steps
      batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z: front + run * (step + 0.5), y: (high + y) / 2 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
    }
    const back = high + 1.2 + rise
    batch.box('paint', origin, { w: length, h: back + 1.4 - high, d: 0.5, z: depth / 2 - 0.25, y: (high + back + 1.4) / 2 }, tone(CONCRETE))
    for (const end of [-1, 1]) batch.box('paint', origin, { w: 0.5, h: back - high, d: depth - 1, x: end * (length / 2 - 0.25), z: 0.5, y: (high + back) / 2 }, tone(CONCRETE))
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: high + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: high + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: high + 4 }, tone(STEEL))
    if (specs.get(landmark.id).roof !== 'cover') return
    const roofBack = back + 4
    const roofFront = back + 6
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: roofBack - back, d: 0.6, x: along, z: depth / 2 - 0.6, y: (back + roofBack) / 2 }, tone(STEEL))
    }
    const span = Math.hypot(depth, roofFront - roofBack)
    batch.box('roof', origin, { w: length, h: 0.5, d: span, y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofFront - roofBack, depth) }, tone(WHITE))
  }

  // Hall (paddock) : bardage clair, bandeau vitré, toit plat. Hauteur : `height` du repère (jugement).
  function hall(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 10
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.05), 0.4)
    batch.box('paint', origin, { w: length - 2, h: 2.4, d: 0.3, z: -depth / 2 + 0.3, y: high + height * 0.6 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.7, d: depth, y: high + height + 0.35 }, tone(WHITE))
  }

  // Pelouse : herbe par carreaux de 12 m sur le relief.
  function lawn(landmark) {
    tiles(landmark, 12, LAWN)
  }

  // Kartódromo : pelouse, puis une piste de karting de 8 m en boucle (dessinée à la main dans l'emprise : jugement, le vrai
  // tracé n'est pas copié), bordée de vibreurs rouge et blanc, et un bâtiment bas des stands au bout côté Curva do Sol.
  function kart(landmark) {
    const { length, depth } = landmark
    tiles(landmark, 14, LAWN)
    const L = length / 2 - 12
    const D = depth / 2 - 10
    // Boucle en coordonnées réduites (−1 à 1), parcourue dans l'ordre : une ligne droite, deux épingles, un « S ».
    const loop = [[-0.55, -1], [0.75, -1], [1, -0.6], [0.9, 0.1], [0.45, 0.2], [0.3, 0.75], [0.7, 1], [0.95, 0.85], [0.6, 0.45],
      [0.1, 0.55], [-0.25, 1], [-0.8, 1], [-1, 0.6], [-0.7, 0.15], [-0.2, 0.05], [-0.35, -0.45], [-0.85, -0.5], [-1, -0.8]]
    const points = loop.map(([a, b]) => [a * L, b * D])
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    for (let i = 0; i < points.length; i += 1) {
      const [ax, az] = points[i]
      const [bx, bz] = points[(i + 1) % points.length]
      const run = Math.hypot(bx - ax, bz - az)
      const steps = Math.max(1, Math.ceil(run / 10))
      for (let k = 0; k < steps; k += 1) {
        const lx = ax + ((bx - ax) * (k + 0.5)) / steps
        const lz = az + ((bz - az) * (k + 0.5)) / steps
        const at = world(landmark, lx, lz)
        const y = groundY(at.x, at.z)
        const tiltY = Math.atan2(-(bz - az), bx - ax)
        batch.box('ground', origin, { w: run / steps + 8, h: 1.6, d: 8, x: lx, z: lz, y: y + 0.22 - 0.8, tiltY }, tone(ASPHALT, 0.04))
      }
      // Vibreurs aux sommets de la boucle (un coin sur deux) : rouge et blanc, comme sur la plupart des karts (jugement).
      if (i % 2 === 0) {
        const at = world(landmark, ax, az)
        const y = groundY(at.x, at.z)
        batch.box('ground', origin, { w: 6, h: 1.62, d: 1.2, x: ax, z: az, y: y + 0.24 - 0.81, tiltY: Math.atan2(-(bz - az), bx - ax) }, tone(KERB[i % 4 === 0 ? 1 : 0]))
      }
    }
    // Bâtiment bas des stands et petite tribune, au bout de l'emprise vers la Curva do Sol (x < 0), le long du bord proche.
    const { high } = footing({ ...world(landmark, -length / 2 + 26, -depth / 2 + 9), rotation: landmark.rotation, length: 40, depth: 12 })
    batch.box('paint', origin, { w: 40, h: 4.5 + FOUNDATION, d: 10, x: -length / 2 + 26, z: -depth / 2 + 6, y: high + (4.5 - FOUNDATION) / 2 }, tone(WHITE, 0.03))
    batch.box('roof', origin, { w: 42, h: 0.4, d: 12, x: -length / 2 + 26, z: -depth / 2 + 6, y: high + 4.7 }, tone(STEEL))
  }

  // Réservoirs d'eau : cuves cylindriques de béton (12 m, jugement), centre et diamètre tirés d'OSM (posées sur le sol réel).
  function tanks(landmark) {
    const spec = specs.get(landmark.id)
    tiles(landmark, 16, LAWN)
    const cylinders = new Map()
    const cylinder = (radius, height) => {
      const key = `${radius}:${height}`
      if (!cylinders.has(key)) cylinders.set(key, own(new THREE.CylinderGeometry(radius, radius, height, 28, 1)))
      return cylinders.get(key)
    }
    for (const tank of spec.tanks) {
      const radius = tank.d / 2 - 0.5
      const y = groundY(tank.x, tank.z)
      const height = 12
      const origin = { x: tank.x, y: 0, z: tank.z, rotation: 0 }
      batch.add('paint', cylinder(radius, height + FOUNDATION), origin, { y: y + (height - FOUNDATION) / 2 }, tone(TANK, 0.05))
      // Toit en cône très plat et bandeau sombre au sommet.
      batch.add('roof', own(new THREE.ConeGeometry(radius + 0.4, 1.6, 28, 1)), origin, { y: y + height + 0.8 }, tone('#9d9a93', 0.03))
      batch.add('paint', cylinder(radius + 0.15, 0.8), origin, { y: y + height - 0.4 }, tone('#8b8a85'))
    }
  }

  // Vila Autódromo : maisons basses serrées (« autoconstruction »), un à trois niveaux de 2,8 m, ruelles de 1,5 à 2,5 m.
  // Toits plats de dalle (souvent avec une caisse d'eau bleue) ou en tuiles et fibrociment à une pente. Chaque maison est
  // posée sur le sol réel. Variante 3 : teintes et densité.
  function vilaBlock(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const painted = vila === 'B'
    const gap = painted ? 2.6 : 1.6
    tiles(landmark, 12, ['#9b6a4c', '#8e6247'], 0.06) // terre battue des ruelles
    for (let lx = -length / 2 + 1; lx < length / 2 - 5; ) {
      const w = 5 + Math.round(random() * 4)
      if (lx + w > length / 2 - 1) break
      for (let lz = -depth / 2 + 1; lz < depth / 2 - 6; ) {
        const d = 6 + Math.round(random() * 5)
        if (lz + d > depth / 2 - 1) break
        const cx = lx + w / 2
        const cz = lz + d / 2
        const at = world(landmark, cx, cz)
        const y = groundY(at.x, at.z)
        const levels = 1 + Math.floor(random() * random() * 3.2)
        const top = y + levels * 2.8
        const wall = painted ? (random() < 0.8 ? pick(PAINT) : pick(BRICK)) : (random() < 0.85 ? pick(BRICK) : pick(PAINT))
        batch.box('paint', origin, { w, h: top - (y - 2), d, x: cx, z: cz, y: (top + y - 2) / 2 }, tone(wall, 0.12))
        if (random() < 0.55) {
          // Dalle plate, rebord, et souvent la caisse d'eau bleue.
          batch.box('paint', origin, { w: w + 0.2, h: 0.3, d: d + 0.2, x: cx, z: cz, y: top + 0.15 }, tone('#9c9a94', 0.08))
          if (random() < 0.6) batch.box('paint', origin, { w: 1.4, h: 1.1, d: 1.4, x: cx + (random() - 0.5) * (w - 2), z: cz + (random() - 0.5) * (d - 2), y: top + 0.85 }, tone(CAIXA, 0.08))
        } else {
          // Toit à une pente (tuiles ou fibrociment), qui descend vers l'arrière.
          batch.box('roof', origin, { w: w + 0.4, h: 0.25, d: d + 0.6, x: cx, z: cz, y: top + 0.55, tiltX: -0.12 }, tone(pick(TILE), 0.1))
        }
        lz += d + gap * (0.6 + random() * 0.8)
      }
      lx += w + gap * (0.6 + random() * 0.8)
    }
  }

  // Bois tropical (Mata Atlântique, jugement) : couronnes rondes et aplaties de verts mêlés, quelques grands arbres qui
  // dépassent ; variante B plus claire, avec des palmiers. Lisière serrée face à la piste, cœur plus lâche.
  const crowns = new Map()
  const crownOf = (radius) => {
    if (!crowns.has(radius)) crowns.set(radius, own(new THREE.SphereGeometry(1, 8, 6).scale(radius, radius * 0.6, radius)))
    return crowns.get(radius)
  }
  const fronds = own(new THREE.ConeGeometry(4.2, 2.4, 7, 1).rotateX(Math.PI))
  const flat = { y: 0, rotation: 0 }

  function tree(wx, wz, size) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const radius = 3 + Math.round(size * 4)
    const trunk = 4 + size * 9
    batch.box('paint', origin, { w: 0.7, h: trunk + 1, d: 0.7, y: y + (trunk - 1) / 2 }, tone(TRUNK, 0.1))
    batch.add('leaf', crownOf(radius), origin, { y: y + trunk + radius * 0.35 }, tone(pick(CANOPY), 0.18))
  }

  function palm(wx, wz) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const height = 9 + random() * 6
    batch.box('paint', origin, { w: 0.5, h: height + 1, d: 0.5, y: y + (height - 1) / 2 }, tone(TRUNK, 0.1))
    batch.add('leaf', fronds, origin, { y: y + height }, tone(PALM, 0.15))
  }

  function woodland(landmark) {
    const { length, depth } = landmark
    const open = woods === 'B'
    const plant = (lx, lz) => {
      const margin = 7 // ≥ rayon de la plus grande couronne : rien ne dépasse de l'emprise
      const cx = Math.max(-length / 2 + margin, Math.min(length / 2 - margin, lx))
      const cz = Math.max(-depth / 2 + margin, Math.min(depth / 2 - margin, lz))
      const at = world(landmark, cx, cz)
      if (open && random() < 0.22) palm(at.x, at.z)
      else tree(at.x, at.z, random() < 0.12 ? 1 : random() * 0.7)
    }
    const step = open ? 13 : 8
    for (let lx = -length / 2 + 7; lx <= length / 2 - 7; lx += step * (0.75 + random() * 0.5)) plant(lx, -depth / 2 + 7 + (random() - 0.5) * 3)
    const core = open ? 17 : 11
    for (let lx = -length / 2 + 10; lx < length / 2 - 7; lx += core) {
      for (let lz = -depth / 2 + 16; lz < depth / 2 - 6; lz += core) plant(lx + (random() - 0.5) * core, lz + (random() - 0.5) * core * 0.8)
    }
    if (open) tiles(landmark, 14, LAWN, 0.08)
  }

  return { pits: pitBuilding, stand, hall, gramado: lawn, kart, tanks, vila: vilaBlock, mata: woodland }
}
