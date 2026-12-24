// Dessin propre à Spielberg : une fonction par `kind` de repère de lib/circuits/spielberg.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, positions) : sources dans lib/circuits/spielberg.js. Tout le reste (profils, teintes,
// hauteurs, essences, densité des bois) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune
// enseigne, aucun nom, aucun écran, aucune figure de la sculpture du virage 7. Repère local : x le long de la piste, z
// vers l'extérieur (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/spielberg'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/spielberg/choix.html), un réglage par point, 'A' par
// défaut. `?spielberg=B` dans l'adresse essaie tout en B sans rien changer (comme `?spa=B`), à retirer après le choix.
// 1. Forêts. A : épicéas sombres et serrés ; B : forêt mêlée, épicéas et feuillus (OSM classe la grande forêt en
//    « leaf_type=mixed »), plus claire.
export const WOODS = 'A'
// 2. Tribunes. A : gradins posés sur un talus d'herbe (joues en pente) ; B : gradins sur une charpente d'acier, vide
//    dessous.
export const STANDS = 'A'
// 3. Toit de la tribune du départ. A : appentis plat qui avance vers la piste ; B : voile courbe en trois pans.
export const MAIN_ROOF = 'A'
// 4. Bâtiment des stands. A : garages, deux niveaux vitrés, terrasse ouverte sur le toit (public sur l'onboard t 2) ;
//    B : garages, un niveau vitré, grand auvent blanc qui déborde vers la piste.
export const PITS = 'A'
// 5. Toits des fermes, de l'hôtel et de l'église. A : tuiles rouge-brun ; B : gris anthracite.
export const FARM_ROOFS = 'A'
// 6. Sculpture du virage 7 (emblème d'une marque : aucune figure). A : socle seul ; B : socle et volume abstrait.
export const SCULPTURE = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('spielberg') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const WHITE = '#e8eae6'
const GLASS = '#3a4752'
const CONCRETE = '#b3b1aa'
const STEEL = '#6f7882'
const SEATS = '#80868c' // gradins gris (couleur réelle des sièges : [À FOURNIR])
const DOOR = '#555c64'
const CLADDING = '#8d948e'
const GRASS = '#5f7f3a' // talus des tribunes, proche de l'herbe du jeu
const RENDER = '#e4dfd3' // enduit clair des fermes styriennes (type régional, jugement)
const TIMBER = '#5a4130' // bois sombre des étages et balcons
const TILES = { A: '#8a4a36', B: '#3d4248' }
const SPIRE = '#4b4f52'
const SPRUCE = ['#1c3024', '#213828', '#182b20', '#27402e']
const BROADLEAF = ['#46622f', '#53713a', '#5d7b3f', '#3f5a2c']
const BARK = '#4a3b2e'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const pick = (value) => (all ? 'B' : value)
  const woods = pick(WOODS)
  const stands = pick(STANDS)
  const mainRoof = pick(MAIN_ROOF)
  const pits = pick(PITS)
  const tiles = TILES[pick(FARM_ROOFS)]
  const sculpture = pick(SCULPTURE)
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Prisme à section triangulaire (talus) : `length` le long de x, de z = -depth/2 (pied, y = 0) à z = +depth/2
  // (sommet, y = rise), face arrière verticale.
  const wedges = new Map()
  const wedgeOf = (length, depth, rise) => {
    const key = `${length}:${depth}:${rise}`
    if (wedges.has(key)) return wedges.get(key)
    const hx = length / 2
    const hz = depth / 2
    const a = [-hx, 0, -hz]; const b = [hx, 0, -hz]; const c = [hx, 0, hz]; const d = [-hx, 0, hz]
    const e = [-hx, rise, hz]; const f = [hx, rise, hz]
    const triangles = [a, f, b, a, e, f, d, f, e, d, c, f, a, d, e, b, f, c] // faces tournées vers l'extérieur
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(triangles.length * 2).fill(0), 2))
    geometry.computeVertexNormals()
    wedges.set(key, own(geometry))
    return wedges.get(key)
  }

  // Bâtiment des stands : rez-de-chaussée des garages (portes sombres vers la piste), puis la variante 4.
  function pitBuilding(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 6
    const height = specs.get(landmark.id).height ?? 16
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.6, h: 4.4, d: 0.3, x: along + 1.5, z: front + 0.15, y: high + 2.2 }, tone(DOOR, 0.05))
    }
    if (pits === 'B') {
      // B : un niveau vitré en retrait, grand auvent blanc sur mâts, qui couvre toute la profondeur.
      const glass = garages + 4.5
      batch.box('paint', origin, { w: length - 2, h: glass - garages, d: depth - 8, z: 3, y: (garages + glass) / 2 }, tone(GLASS))
      batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: garages + 0.25 }, tone(WHITE))
      for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 16) {
        batch.box('paint', origin, { w: 0.6, h: high + height - garages, d: 0.6, x: along, z: depth / 2 - 2, y: (garages + high + height) / 2 }, tone(STEEL))
      }
      batch.box('roof', origin, { w: length, h: 0.7, d: depth, y: high + height - 0.6, tiltX: 0.08 }, tone(WHITE))
      return
    }
    // A : deux niveaux vitrés, dalles claires, toit-terrasse : garde-corps vitré, mâts d'éclairage, abri léger au fond.
    const top = high + height - 2
    batch.box('paint', origin, { w: length - 2, h: top - garages, d: depth - 3, z: 1, y: (garages + top) / 2 }, tone(GLASS))
    for (const level of [garages, garages + 4.5]) {
      batch.box('paint', origin, { w: length, h: 0.6, d: depth - 0.5, z: 0.25, y: level + 0.3 }, tone(WHITE))
    }
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - garages, d: 0.4, x: along, z: front + 1.6, y: (garages + top) / 2 }, tone(WHITE))
    }
    batch.box('paint', origin, { w: length, h: 0.8, d: depth, y: top + 0.4 }, tone(CONCRETE, 0.02))
    batch.box('paint', origin, { w: length - 0.4, h: 1.1, d: 0.15, z: front + 0.4, y: top + 1.35 }, tone(GLASS, 0.02))
    batch.box('paint', origin, { w: length - 0.4, h: 0.12, d: 0.2, z: front + 0.4, y: top + 1.95 }, tone(STEEL))
    // Abri du fond (un tiers de la profondeur) sur poteaux.
    const shelter = top + 3.6
    for (let along = -length / 2 + 3; along <= length / 2 - 3; along += 12) {
      batch.box('paint', origin, { w: 0.3, h: shelter - top, d: 0.3, x: along, z: depth / 2 - 7, y: (top + shelter) / 2 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length - 2, h: 0.35, d: 8, z: depth / 2 - 4.5, y: shelter }, tone(WHITE))
  }

  // Tribune. Variante 2, A : talus d'herbe sous les gradins, depuis le bas du sol, joues en pente de chaque côté (3 m) ; B : gradins sur une
  // charpente d'acier, vide dessous. Hauteur : 0,45 m par mètre de profondeur, plafonnée à 14 m (jugement). Toit (départ
  // seulement, `roof: 'cover'`) : variante 3.
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const bank = stands === 'A'
    // En A, le talus part du point le plus bas du sol sous l'emprise (sinon le socle fait un mur sur une pente) : les
    // gradins montent d'autant plus haut.
    const floor = bank ? low : high
    const rise = Math.min(14, depth * 0.45) + (bank ? high - low : 0)
    const span = bank ? length - 6 : length - 1
    const steps = Math.max(5, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    const front = -depth / 2 + 1
    const base = floor + 1.2
    // Pied : socle bas sous toute l'emprise (le sol peut pencher), muret et grillage devant.
    plinth(origin, landmark, low, floor + 0.2, tone(bank ? GRASS : CONCRETE, 0.04))
    if (bank) batch.add('ground', wedgeOf(length, depth - 1, rise + 1.2), origin, { y: floor + 0.2, z: 0.5 }, tone(GRASS, 0.05))
    for (let step = 0; step < steps; step += 1) {
      const y = base + (rise * (step + 1)) / steps
      const z0 = front + run * (step + 0.5)
      if (bank) batch.box('paint', origin, { w: span, h: 1.2, d: run, z: z0, y: y - 0.6 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
      else batch.box('paint', origin, { w: span, h: 0.35, d: run + 0.05, z: z0, y: y - 0.18 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
    }
    if (!bank) {
      // Charpente : portiques tous les 8 m, poutre en pente sous les gradins.
      for (let along = -span / 2 + 0.5; along <= span / 2 - 0.5; along += 8) {
        for (const at of [0.25, 0.6, 0.95]) {
          const zz = front + (depth - 2) * at
          const top = base + rise * at
          batch.box('paint', origin, { w: 0.35, h: top - floor, d: 0.35, x: along, z: zz, y: (floor + top) / 2 }, tone(STEEL))
        }
      }
    }
    const back = base + rise
    batch.box('paint', origin, { w: span, h: 1.4, d: 0.4, z: depth / 2 - 0.3, y: back + 0.7 }, tone(CONCRETE))
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: floor + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: floor + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: floor + 4 }, tone(STEEL))
    if (specs.get(landmark.id).roof !== 'cover') return
    // Toit : poteaux au fond, de l'arrière jusqu'au bord avant de l'emprise.
    const roofBack = back + 5
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: roofBack - back + 1.4, d: 0.6, x: along, z: depth / 2 - 0.6, y: (back + roofBack) / 2 }, tone(STEEL))
    }
    if (mainRoof === 'B') {
      // B : voile courbe, trois pans de plus en plus inclinés vers la piste (au-dessus de la façade, le bord plonge).
      const parts = [{ from: 0.5, to: 0.17, lift: 0 }, { from: 0.17, to: -0.17, lift: 1.6 }, { from: -0.17, to: -0.5, lift: 2.1 }]
      let y = roofBack
      for (const [index, part] of parts.entries()) {
        const d = (part.from - part.to) * depth
        const up = index === 2 ? -1.2 : part.lift
        const zc = ((part.from + part.to) / 2) * depth
        batch.box('roof', origin, { w: length, h: 0.45, d: Math.hypot(d, up), z: zc, y: y + up / 2, tiltX: Math.atan2(up, d) }, tone(WHITE))
        y += up
      }
      return
    }
    // A : appentis plat, le pan remonte vers la piste.
    const roofFront = roofBack + 2
    batch.box('roof', origin, { w: length, h: 0.5, d: Math.hypot(depth, roofFront - roofBack), y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofFront - roofBack, depth) }, tone(WHITE))
  }

  // Hall de service : bardage, bandeau vitré, toit plat. Hauteur : `height` du repère (jugement).
  function hall(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 6
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.05), 0.4)
    batch.box('paint', origin, { w: length - 2, h: 1.6, d: 0.3, z: -depth / 2 + 0.3, y: high + height * 0.6 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: high + height + 0.25 }, tone(CONCRETE))
  }

  // Ferme ou hôtel styrien : rez-de-chaussée enduit clair, étage en bois sombre avec balcon sur la face vers la piste,
  // toit à deux pans raide (variante 5), faîtage le long de la grande dimension. 3 m par niveau (`levels`).
  function farm(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const levels = specs.get(landmark.id).levels ?? 2
    const top = high + levels * 3
    const along = length >= depth
    plinth(origin, landmark, low, high + 3, tone(RENDER, 0.04), 0.6)
    if (levels > 1) batch.box('paint', origin, { w: length - 0.6, h: top - high - 3, d: depth - 0.6, y: (high + 3 + top) / 2 }, tone(levels > 2 ? RENDER : TIMBER, 0.06))
    const span = along ? depth : length
    const ridge = Math.max(2.5, span * 0.4)
    const roof = kit.shapes.gable(THREE, (along ? length : depth) - 1.2, span - 1.2, ridge, resources)
    batch.add('roof', roof, { ...origin, rotation: rotation + (along ? 0 : Math.PI / 2) }, { y: top }, tone(tiles, 0.06))
    // Fenêtres sombres sur la face vers la piste, une par travée de 4 m ; balcon de bois à l'étage.
    for (let at = -length / 2 + 3; at <= length / 2 - 3; at += 4) {
      for (let level = 0; level < levels; level += 1) {
        batch.box('paint', origin, { w: 1.1, h: 1.3, d: 0.2, x: at, z: -depth / 2 + 0.25, y: high + level * 3 + 1.5 }, tone(GLASS))
      }
    }
    if (levels > 1 && length > 8) batch.box('paint', origin, { w: length - 3, h: 0.9, d: 0.5, z: -depth / 2 + 0.3, y: high + 3.5 }, tone(TIMBER, 0.05))
  }

  // Église : nef enduite à toit raide, clocher carré au bout (côté +x) à flèche pyramidale. `tower` : hauteur du
  // clocher (0 : simple oratoire). Hauteurs : jugement, photo [À FOURNIR].
  function church(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const tower = specs.get(landmark.id).tower ?? 0
    const side = Math.min(depth, 7)
    const nave = tower > 0 ? length - side : length
    const wall = high + (tower > 0 ? 9 : 3.5)
    batch.box('paint', origin, { w: nave - 0.4, h: wall - (low - FOUNDATION), d: depth - 0.4, x: -(length - nave) / 2, y: (low - FOUNDATION + wall) / 2 }, tone(RENDER, 0.03))
    const roof = kit.shapes.gable(THREE, nave - 1.2, depth - 1.2, Math.max(2.5, depth * 0.55), resources)
    batch.add('roof', roof, origin, { x: -(length - nave) / 2, y: wall }, tone(tiles, 0.05))
    if (tower <= 0) return
    const tx = length / 2 - side / 2
    batch.box('paint', origin, { w: side - 0.4, h: high + tower - (low - FOUNDATION), d: side - 0.4, x: tx, y: (low - FOUNDATION + high + tower) / 2 }, tone(RENDER, 0.02))
    for (const face of [-1, 1]) batch.box('paint', origin, { w: 1.2, h: 2, d: 0.2, x: tx, z: face * (side / 2 - 0.2), y: high + tower - 3 }, tone(GLASS))
    batch.add('roof', kit.shapes.pyramid(THREE, side - 0.4, side - 0.4, side * 1.6, resources), origin, { x: tx, y: high + tower }, tone(SPIRE, 0.04))
  }

  // Sculpture du virage 7 : socle de béton sur une pelouse ; en variante B, un volume abstrait de plaques d'acier
  // inclinées (aucune figure, aucune allusion à l'œuvre réelle).
  function sculptureBase(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    batch.box('ground', origin, { w: length, h: high + 0.1 - (low - FOUNDATION), d: depth, y: (low - FOUNDATION + high + 0.1) / 2 }, tone(GRASS, 0.04))
    batch.box('paint', origin, { w: 7, h: 1.4, d: 4, y: high + 0.7 }, tone(CONCRETE, 0.02))
    if (sculpture !== 'B') return
    batch.box('paint', origin, { w: 5.2, h: 3.2, d: 0.5, x: -0.6, y: high + 3, tiltZ: 0.25 }, tone(STEEL, 0.05))
    batch.box('paint', origin, { w: 3.6, h: 4.6, d: 0.5, x: 1.2, z: 0.7, y: high + 3.6, tiltZ: -0.32, tiltX: 0.1 }, tone(STEEL, 0.05))
    batch.box('paint', origin, { w: 2.4, h: 2.2, d: 0.5, x: 0.2, z: -0.9, y: high + 5.4, tiltZ: 0.6 }, tone(STEEL, 0.05))
  }

  // Forêts : épicéas faits de deux cônes à six pans (géométries en cache, par taille arrondie), feuillus en boule pour la
  // variante B. Chaque arbre est posé sur le sol réel (`groundY`). Lisière serrée face à la piste, cœur plus lâche.
  const cones = new Map()
  const coneOf = (radius, height) => {
    const key = `${radius}:${height}`
    if (!cones.has(key)) cones.set(key, own(new THREE.ConeGeometry(radius, height, 6, 1).translate(0, height / 2, 0)))
    return cones.get(key)
  }
  const spheres = new Map()
  const sphereOf = (radius) => {
    if (!spheres.has(radius)) spheres.set(radius, own(new THREE.SphereGeometry(1, 7, 5).scale(radius, radius * 0.85, radius)))
    return spheres.get(radius)
  }
  const flat = { y: 0, rotation: 0 }

  function spruce(wx, wz, size, edge) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const colour = tone(SPRUCE[Math.floor(random() * SPRUCE.length)], 0.16)
    const radius = edge ? 3 + Math.round(size * 2) : 4 + Math.round(size * 2)
    const height = 18 + Math.round(size * 2) * 4
    const foot = edge ? 1 : 3
    batch.add('leaf', coneOf(radius, Math.round(height * 0.62)), origin, { y: y + foot }, colour)
    batch.add('leaf', coneOf(Math.max(2, radius - 2), Math.round(height * 0.5)), origin, { y: y + foot + height * 0.42 }, colour)
    if (edge) batch.box('paint', origin, { w: 0.6, h: foot + 1, d: 0.6, y: y + (foot + 1) / 2 - 0.5 }, tone(BARK, 0.1))
  }

  function broadleaf(wx, wz, size, edge) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const radius = edge ? 4 + Math.round(size) : 5 + Math.round(size * 3)
    const trunk = radius * 1.1
    batch.box('paint', origin, { w: 0.7, h: trunk, d: 0.7, y: y + trunk / 2 }, tone(BARK, 0.1))
    batch.add('leaf', sphereOf(radius), origin, { y: y + trunk + radius * 0.55 }, tone(BROADLEAF[Math.floor(random() * BROADLEAF.length)], 0.14))
  }

  function woodland(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const mixed = woods === 'B'
    // Fond du bloc irrégulier (ondulation de 0 à 30 m) : vu d'en haut, un bois réel n'est pas un rectangle.
    const phase = random() * Math.PI * 2
    const back = (lx) => depth / 2 - 15 * (1 + Math.sin(lx / 37 + phase) * 0.6 + Math.sin(lx / 13 + phase * 2) * 0.4)
    const plant = (lx, lz, edge) => {
      const margin = 5 // ≥ rayon de la plus grande couronne de lisière
      const cx = Math.max(-length / 2 + margin, Math.min(length / 2 - margin, lx))
      const cz = Math.max(-depth / 2 + margin, Math.min(Math.min(depth / 2 - 7, back(cx)), lz))
      const wx = x + cx * cos + cz * sin
      const wz = z - cx * sin + cz * cos
      const size = random()
      const rim = edge || Math.abs(cx) > length / 2 - 8
      if (mixed && random() < 0.4) broadleaf(wx, wz, Math.min(size, 0.6), rim)
      else spruce(wx, wz, size, rim)
    }
    // Lisière face à la piste, deux rangs serrés et décalés ; les côtés, un rang.
    const step = mixed ? 9 : 6.5
    for (const inset of [5, 10]) {
      for (let lx = -length / 2 + inset; lx <= length / 2 - inset; lx += step * (0.75 + random() * 0.5)) {
        plant(lx, -depth / 2 + inset + (random() - 0.5) * 3, true)
      }
    }
    for (let lz = -depth / 2 + 14; lz <= depth / 2 - 10; lz += step * 1.4 * (0.75 + random() * 0.5)) {
      for (const end of [-1, 1]) if (lz < back(end * length / 2)) plant(end * (length / 2 - 5), lz, true)
    }
    // Cœur : grille tirée au hasard, jusqu'au fond ondulé.
    const core = mixed ? 17 : 14
    for (let lx = -length / 2 + 16; lx < length / 2 - 12; lx += core) {
      for (let lz = -depth / 2 + 18; lz < back(lx) - 4; lz += core) plant(lx + (random() - 0.5) * core, lz + (random() - 0.5) * core * 0.8, false)
    }
  }

  return { pits: pitBuilding, stand, hall, farm, church, plinth: sculptureBase, wood: woodland }
}
