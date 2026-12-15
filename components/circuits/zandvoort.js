// Dessin propre à Zandvoort : une fonction par `kind` de repère de lib/circuits/zandvoort.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, niveaux, rangs) : sources dans lib/circuits/zandvoort.js. Tout le reste (profils des
// dunes, teintes, hauteurs des tribunes provisoires, nombre de pièces) est un jugement de Claude, photos et plans
// [À FOURNIR]. Volumes nus : aucune enseigne, aucun nom, aucun écran. Repère local : x le long de la piste, z vers
// l'extérieur (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/zandvoort'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/zandvoort/choix.html), un réglage par point, 'A' par
// défaut. `?zandvoort=B` dans l'adresse essaie tout en B sans rien changer (comme `?silverstone=B`), à retirer après le
// choix.
// 1. Couvert des dunes. A : oyats vert olive et paille par plaques, sable sur les pentes raides, broussailles sombres ;
//    B : sable clair dominant, oyats épars, peu de broussailles (dunes « blanches » du bord de mer).
export const DUNE_COVER = 'A'
// 2. Hauteur des dunes au-dessus du sol. A : 10 m au plus (talus vus sur l'onboard t 34) ; B : 18 m au plus (crêtes de
//    la réserve du Kraansvlak, plus lointaines en vrai).
export const DUNE_HEIGHT = 'A'
// 3. Tribunes provisoires. A : gradins gris, vides ; B : foule orange (le public néerlandais, onboard t 6, t 42, t 58).
export const CROWD = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('zandvoort') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const COVER = {
  // [teinte, poids] : réparties par plaques, le sable revient sur les pentes raides ; `rim` : bord, vers la pelouse.
  A: { rim: '#55692f', sand: '#cfbd90', mix: [['#a69d68', 3], ['#858a58', 3.5], ['#6c7a48', 2.5], ['#b7a877', 1]], tufts: 1.4, bushes: 0.9 },
  B: { rim: '#6d7440', sand: '#ddcfa6', mix: [['#d6c79b', 4], ['#c2b483', 2.5], ['#a39f6d', 1.5], ['#8a8c5c', 1]], tufts: 0.6, bushes: 0.25 },
}
const MAX_HEIGHT = { A: 10, B: 18 }
const TUFT = ['#9d9a5e', '#b3a873', '#7f8650'] // oyats
const BUSH = ['#4c5838', '#56603f', '#5e5a3e'] // argousier, troène des dunes : jugement
const SCAFFOLD = '#8e9296' // échafaudage galvanisé
const DECK = '#6f747a' // gradins
const SEAT = '#9aa0a6'
const CLOTH = '#2f3a46' // bâche du dos des tribunes, sans inscription
const CROWD_TONES = ['#f07a1a', '#e8661c', '#f39a3a', '#d95f17', '#f6f1e8', '#2e4a7a'] // orange surtout, quelques blancs et bleus
const CONCRETE = '#b8b5ae'
const GLASS = '#3d4a55'
const WHITE = '#e9ebea'
const DOOR = '#5a6068'
const RENDER = '#ddd8cc' // enduit clair (Santhorst, hôtel) : photo [À FOURNIR]
const BRICK = '#8f6f5a' // brique : jugement, photo [À FOURNIR]

const smooth = (edge, value) => {
  const t = Math.max(0, Math.min(1, value / edge))
  return t * t * (3 - 2 * t)
}

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const cover = COVER[all ? 'B' : DUNE_COVER]
  const maxHeight = MAX_HEIGHT[all ? 'B' : DUNE_HEIGHT]
  const crowd = (all ? 'B' : CROWD) === 'B'
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const pick = (list) => list[Math.floor(random() * list.length)]

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Bâtiment des stands : garages au rez-de-chaussée (portes vers la piste), deux niveaux vitrés au-dessus, toit plat
  // débordant. 14 m : jugement (onboard t 6, t 14).
  function pits(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 14
    const garages = high + 5
    const top = high + height
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 2.5; along < length / 2 - 2.5; along += 5.5) {
      batch.box('paint', origin, { w: 4.4, h: 3.8, d: 0.3, x: along + 0.5, z: -depth / 2 + 0.1, y: high + 1.9 }, tone(DOOR, 0.05))
    }
    batch.box('paint', origin, { w: length - 1, h: top - garages, d: depth - 3, z: 1.5, y: (garages + top) / 2 }, tone(GLASS))
    for (const level of [garages, garages + (top - garages) / 2]) {
      batch.box('paint', origin, { w: length, h: 0.5, d: depth - 1, z: 0.5, y: level + 0.25 }, tone(WHITE))
    }
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - garages, d: 0.4, x: along, z: -depth / 2 + 1.7, y: (garages + top) / 2 }, tone(WHITE))
    }
    batch.box('paint', origin, { w: length, h: 0.8, d: depth, y: top + 0.4 }, tone(WHITE))
  }

  // Tribune provisoire : gradins sur échafaudage, premier rang surélevé de `raised` m, dos fermé d'une bâche sombre ;
  // la tribune principale (`roof: 'cover'`) a un toit en porte-à-faux. Foule ou gradins vides selon la variante 3.
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const spec = specs.get(landmark.id)
    const height = spec.height ?? 12
    const raised = spec.raised ?? 1.5
    const front = -depth / 2 + 1
    const steps = Math.max(8, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    const bottom = high + raised
    const back = high + height
    batch.box('paint', origin, { w: length, h: high + 0.3 - (low - FOUNDATION), d: depth, y: (low - FOUNDATION + high + 0.3) / 2 }, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const y = bottom + ((back - bottom) * (step + 1)) / steps
      const tread = 0.5
      // Marche : dalle mince (on voit l'échafaudage dessous), contremarche.
      batch.box('paint', origin, { w: length - 1, h: tread, d: run, z: front + run * (step + 0.5), y: y - tread / 2 }, tone(DECK, 0.03))
      if (crowd) {
        // Public : bandes de couleur par tronçon de 6 m (pas une personne par place).
        for (let along = -length / 2 + 0.5; along < length / 2 - 0.5; along += 6) {
          const w = Math.min(6, length / 2 - 0.5 - along)
          batch.box('cloth', origin, { w: w - 0.2, h: 0.9, d: run * 0.55, x: along + w / 2, z: front + run * (step + 0.6), y: y + 0.45 }, tone(random() < 0.78 ? CROWD_TONES[Math.floor(random() * 4)] : pick(CROWD_TONES.slice(4)), 0.12))
        }
      } else {
        batch.box('paint', origin, { w: length - 1.4, h: 0.45, d: 0.35, z: front + run * (step + 0.75), y: y + 0.22 }, tone(SEAT, 0.04))
      }
    }
    // Échafaudage : poteaux sous les gradins (rangées en travers), lisses.
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 4) {
      for (let row = 1; row < steps; row += 3) {
        const y = bottom + ((back - bottom) * row) / steps
        batch.box('paint', origin, { w: 0.18, h: y - high, d: 0.18, x: along, z: front + run * row, y: (high + y) / 2 }, tone(SCAFFOLD))
      }
    }
    for (const end of [-1, 1]) {
      batch.strut('paint', origin, end * (length / 2 - 0.6), [high + 0.3, front], [back, depth / 2 - 0.4], 0.3, tone(SCAFFOLD))
    }
    // Dos : bâche sombre du haut des gradins au sol, garde-corps au sommet.
    batch.box('cloth', origin, { w: length, h: back + 1.2 - high, d: 0.2, z: depth / 2 - 0.15, y: (high + back + 1.2) / 2 }, tone(CLOTH, 0.04))
    batch.box('paint', origin, { w: length, h: 0.12, d: 0.12, z: depth / 2 - 0.4, y: back + 1.1 }, tone(SCAFFOLD))
    // Devant : muret au pied, grillage de sécurité au niveau du premier rang.
    batch.box('paint', origin, { w: length, h: raised + 1.1, d: 0.3, z: -depth / 2 + 0.3, y: high + (raised + 1.1) / 2 }, tone(CONCRETE))
    if (spec.roof !== 'cover') return
    // Toit en porte-à-faux : poteaux au fond, pan qui avance jusqu'au bord avant de l'emprise.
    const roofBack = back + 5
    const roofFront = back + 3
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 12) {
      batch.box('paint', origin, { w: 0.7, h: roofBack - back, d: 0.7, x: along, z: depth / 2 - 0.8, y: (back + roofBack) / 2 }, tone(SCAFFOLD))
    }
    batch.box('roof', origin, { w: length, h: 0.5, d: Math.hypot(depth, roofBack - roofFront), y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofBack - roofFront, depth) }, tone(WHITE))
  }

  // Bâtiment d'usage inconnu : volume nu de bardage clair, toit plat.
  function hall(landmark) {
    const { x, z, rotation } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 7
    plinth(origin, landmark, low, high + height, tone('#a9aca6', 0.05))
    batch.box('paint', origin, { w: landmark.length + 0.4, h: 0.6, d: landmark.depth + 0.4, y: high + height + 0.3 }, tone(CONCRETE))
  }

  // Immeuble du bord du village : `levels` niveaux de 3 m, bandeaux de fenêtres, toit plat. Brique en bas, enduit au-dessus
  // (jugement, photo [À FOURNIR]).
  function block(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const levels = specs.get(landmark.id).levels ?? landmark.floors
    const storey = 3
    const top = high + levels * storey
    plinth(origin, landmark, low, high + storey, tone(BRICK, 0.04), 0.2)
    batch.box('paint', origin, { w: length - 0.6, h: top - high - storey, d: depth - 0.6, y: (high + storey + top) / 2 }, tone(RENDER, 0.03))
    for (let level = 1; level < levels; level += 1) {
      batch.box('paint', origin, { w: length - 2, h: 1.4, d: depth - 0.4, y: high + level * storey + 1.4 }, tone(GLASS))
    }
    batch.box('paint', origin, { w: length, h: 0.7, d: depth, y: top + 0.35 }, tone(CONCRETE))
  }

  // Dune : relief dessiné dans l'emprise (case de 5 m), nul sur les bords, plus raide côté piste ; couvert par case (oyats,
  // paille, sable sur les pentes raides) ; touffes d'oyats et broussailles semées dessus.
  const tuftGeometry = own(new THREE.ConeGeometry(1.1, 0.8, 6, 1, true))
  const bushGeometries = [1.6, 2.4, 3.4].map((r) => own(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.6, 1)))
  function dune(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const origin = { x, y: 0, z, rotation }
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const world = (lx, lz) => groundY(x + lx * cos + lz * sin, z - lx * sin + lz * cos)
    const peak = maxHeight * Math.min(1, depth / 50) * (0.8 + random() * 0.2)
    const phases = Array.from({ length: 6 }, () => random() * Math.PI * 2)
    const waveA = 38 + random() * 30
    const waveB = 17 + random() * 10
    const rise = (lx, lz) => {
      const along = Math.min(lx + length / 2, length / 2 - lx)
      const fromFront = lz + depth / 2
      const fromBack = depth / 2 - lz
      const window = smooth(Math.min(26, length * 0.2), along) * smooth(Math.min(11, depth * 0.28), fromFront) * smooth(Math.min(28, depth * 0.4), fromBack)
      const crest = 0.78 + 0.16 * Math.sin(lx / waveA + phases[0]) * Math.cos(lz / 29 + phases[1]) + 0.1 * Math.sin(lx / waveB + lz / 13 + phases[2]) + 0.05 * Math.sin(lx / 7 + phases[3]) * Math.sin(lz / 6 + phases[4])
      return peak * window * crest
    }
    const cell = 5
    const nx = Math.max(2, Math.round(length / cell))
    const nz = Math.max(2, Math.round(depth / cell))
    const dx = length / nx
    const dz = depth / nz
    // Altitude et normale de chaque nœud (normale du relief propre, le sol du jeu est presque plat).
    const nodes = []
    for (let i = 0; i <= nx; i += 1) {
      for (let j = 0; j <= nz; j += 1) {
        const lx = -length / 2 + i * dx
        const lz = -depth / 2 + j * dz
        const edge = i === 0 || j === 0 || i === nx || j === nz
        const h = rise(lx, lz)
        const gx = (rise(lx + 0.5, lz) - rise(lx - 0.5, lz)) / 1
        const gz = (rise(lx, lz + 0.5) - rise(lx, lz - 0.5)) / 1
        const n = Math.hypot(gx, 1, gz)
        nodes.push({ lx, lz, y: world(lx, lz) + (edge ? -0.4 : h + 0.08), h, normal: [-gx / n, 1 / n, -gz / n], slope: Math.hypot(gx, gz) })
      }
    }
    const node = (i, j) => nodes[i * (nz + 1) + j]
    // Un maillage par teinte (le lot donne une couleur par géométrie).
    // Teinte par plaques (bruit lisse de 20 à 40 m), pas par case : une case au hasard donnait un damier. Bord de l'emprise
    // (là où la dune rejoint la pelouse du jeu) dans une teinte d'herbe plus sombre, pour fondre le rectangle.
    const groups = new Map()
    const weights = cover.mix.reduce((sum, [, w]) => sum + w, 0)
    const patch = (lx, lz) => 0.5 + 0.3 * Math.sin(lx / 23 + phases[5]) * Math.cos(lz / 19 + phases[0]) + 0.2 * Math.sin((lx + lz) / 37 + phases[2])
    const choose = (value) => {
      let roll = Math.max(0, Math.min(0.999, value)) * weights
      for (const [hex, w] of cover.mix) {
        roll -= w
        if (roll <= 0) return hex
      }
      return cover.mix[0][0]
    }
    for (let i = 0; i < nx; i += 1) {
      for (let j = 0; j < nz; j += 1) {
        const corners = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)]
        const slope = Math.max(...corners.map((one) => one.slope))
        const cx = (corners[0].lx + corners[2].lx) / 2
        const cz = (corners[0].lz + corners[2].lz) / 2
        const rim = Math.min(cx + length / 2, length / 2 - cx, cz + depth / 2, depth / 2 - cz)
        const value = patch(cx, cz)
        const hex = rim < 6 ? cover.rim : slope > 0.75 && value > 0.45 ? cover.sand : choose(value)
        if (!groups.has(hex)) groups.set(hex, { positions: [], normals: [], uvs: [] })
        const out = groups.get(hex)
        for (const k of [0, 2, 1, 0, 3, 2]) {
          const one = corners[k]
          out.positions.push(one.lx, one.y, one.lz)
          out.normals.push(...one.normal)
          out.uvs.push(0, 0)
        }
      }
    }
    for (const [hex, data] of groups) {
      const geometry = own(new THREE.BufferGeometry())
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3))
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2))
      batch.add('ground', geometry, origin, { x: 0, y: 0, z: 0 }, tone(hex, 0.04))
    }
    // Touffes d'oyats et broussailles, loin des bords (rien ne dépasse de l'emprise).
    const area = length * depth
    const at = (margin) => {
      const lx = (random() - 0.5) * (length - 2 * margin)
      const lz = (random() - 0.5) * (depth - 2 * margin)
      return { lx, lz, y: world(lx, lz) + rise(lx, lz) }
    }
    for (let k = 0; k < (area / 100) * cover.tufts; k += 1) {
      const p = at(2)
      if (rise(p.lx, p.lz) < 0.4) continue
      batch.add('leaf', tuftGeometry, origin, { x: p.lx, y: p.y + 0.3, z: p.lz }, tone(pick(TUFT), 0.15))
    }
    for (let k = 0; k < (area / 1000) * cover.bushes; k += 1) {
      const p = at(5)
      const size = Math.floor(random() * bushGeometries.length)
      batch.add('leaf', bushGeometries[size], origin, { x: p.lx, y: p.y + [1.6, 2.4, 3.4][size] * 0.3, z: p.lz }, tone(pick(BUSH), 0.12))
    }
  }

  return { pits, stand, hall, block, dune }
}
