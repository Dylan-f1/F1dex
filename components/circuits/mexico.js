// Dessin propre à Mexico : une fonction par `kind` de repère de lib/circuits/mexico.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (positions, tailles, bras des tribunes) : sources dans lib/circuits/mexico.js. Le reste (profils,
// hauteurs, teintes, essences et densité des arbres, maisons des quartiers) est un jugement de Claude, photos et coupes
// [À FOURNIR]. Volumes nus : aucune enseigne, aucun nom, aucun écran. Repère local d'une emprise : x le long de la piste,
// z vers l'extérieur (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol (testé pour les pièces posées
// en coordonnées du jeu : bras des tribunes, stade de baseball).

import circuit from '@/lib/circuits/mexico'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/mexico/choix.html), un réglage par point, 'A' par
// défaut. `?mexico=B` dans l'adresse essaie tout en B sans rien changer, à retirer après le choix.
// 1. Stade (tribunes en L). A : gradins de béton à ciel ouvert, sièges gris ; B : sièges sombres et mâts d'éclairage au
//    dos des tribunes (un stade de baseball en a ; nombre et place [À FOURNIR]).
export const STADIUM = 'A'
// 2. Parc. A : allées d'arbres parallèles à la piste, serrées (OSM compte beaucoup de `natural=tree_row`) ; B : grands
//    arbres épars sur la pelouse (onboard t 10 à 14).
export const PARK = 'A'
// 3. Toit du stade de baseball. A : trois lames blanches à dents (le « trident ») ; B : un seul toit blanc en V au-dessus
//    des tribunes, sans lame centrale.
export const BALLPARK_ROOF = 'A'
// 4. Quartiers autour du parc. A : enduits peints de couleurs vives ; B : béton gris et briques nues, peu de façades
//    peintes.
export const COLONIA = 'A'
// 5. Bâtiment des stands. A : garages, deux niveaux vitrés, terrasse sous un toit plat ; B : garages, un niveau vitré,
//    grand auvent blanc mince qui déborde vers la piste.
export const PITS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mexico') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const WHITE = '#e9eae6'
const GLASS = '#3b4853'
const CONCRETE = '#b8b4aa'
const STEEL = '#737b84'
const SEATS = { A: '#8a8f94', B: '#3f4a5c' } // couleur réelle des sièges [À FOURNIR]
const DOOR = '#555c64'
const CLADDING = '#c9c6bd'
const COPPER = '#a0603a' // coupole du Palais des sports (cuivre : connaissance générale, photo [À FOURNIR])
const DOME = '#c9cbc8' // toit bombé du vélodrome (teinte [À FOURNIR])
const BAND = '#8c8f92' // bandeau sous le toit du vélodrome
const LAWN = ['#6b8f45', '#648a40', '#73964a'] // pelouses tondues (onboard t 10, t 22)
const DIRT = '#a87c56' // terre du losange de baseball
const BARK = '#5b4a3a'
const CANOPY = ['#3f5f2e', '#4a6b34', '#38552a', '#557638', '#456530'] // frênes : jugement
const EUCALYPTUS = ['#6f8a6a', '#7a9474', '#647f60'] // feuillage gris-vert des eucalyptus : jugement
const PAINT = ['#e3b35a', '#d98b6a', '#8fb4c8', '#c9637a', '#e8e0cf', '#9cc08a', '#d45b47'] // façades peintes (jugement)
const RAW = ['#9c9a94', '#a8a59e', '#a2654a', '#b07656', '#8f8c86'] // béton gris, briques nues
const SLAB = '#9e9b94' // toits-terrasses de béton
const TINACO = '#2c2f33' // réservoir d'eau noir sur les toits (courant à Mexico, jugement)

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const pick = (value) => (all ? 'B' : value)
  const stadium = pick(STADIUM)
  const parkStyle = pick(PARK)
  const roofStyle = pick(BALLPARK_ROOF)
  const colonia = pick(COLONIA)
  const pits = pick(PITS)
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const choose = (list) => list[Math.floor(random() * list.length)]
  // Point local (lx, lz) d'une emprise vers le monde (même convention que lib/landmarks.js).
  const world = ({ x, z, rotation }, lx, lz) => ({ x: x + lx * Math.cos(rotation) + lz * Math.sin(rotation), z: z - lx * Math.sin(rotation) + lz * Math.cos(rotation) })
  const flat = (x, z) => ({ x, y: 0, z, rotation: 0 })

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Sol d'une emprise : une nappe qui épouse le relief (un sommet tous les `size` m, `lift` m au-dessus du sol).
  function tiles(landmark, size, colours, lift = 0.1) {
    const { length, depth } = landmark
    const sheet = own(new THREE.PlaneGeometry(length, depth, Math.max(1, Math.round(length / size)), Math.max(1, Math.round(depth / size))).rotateX(-Math.PI / 2))
    const position = sheet.attributes.position
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const at = world(landmark, position.getX(vertex), position.getZ(vertex))
      position.setY(vertex, groundY(at.x, at.z) + lift)
    }
    sheet.computeVertexNormals()
    batch.add('ground', sheet, { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }, {}, tone(choose(colours), 0.03))
  }

  // Gradins dans le repère `origin` : x de 0 à `length`, z de 0 (bord intérieur, muret et grillage) à `depth` (mur du
  // fond) dans le sens `dir` (±1). Montée `slope` m par m de profondeur ; `base` : altitude du sol. Renvoie le haut.
  function terraces(origin, length, depth, base, { slope = 0.5, seats = SEATS.A, start = 1.2, dir = 1, fence = true } = {}) {
    const steps = Math.max(4, Math.round((depth - 1.5) / 1.7))
    const run = (depth - 1.5) / steps
    const rise = (depth - 1.5) * slope
    batch.box('paint', origin, { w: length, h: start + FOUNDATION, d: depth, x: length / 2, z: (dir * depth) / 2, y: base + (start - FOUNDATION) / 2 }, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const top = base + start + (rise * (step + 1)) / steps
      batch.box('paint', origin, { w: length - 0.6, h: top - base, d: run, x: length / 2, z: dir * (1.5 + run * (step + 0.5)), y: (base + top) / 2 }, tone(step % 2 ? seats : CONCRETE, 0.025))
    }
    const back = base + start + rise
    batch.box('paint', origin, { w: length, h: back + 1.6 - base, d: 0.6, x: length / 2, z: dir * (depth - 0.3), y: (base + back + 1.6) / 2 }, tone(CONCRETE))
    for (const end of [0.3, length - 0.3]) batch.box('paint', origin, { w: 0.6, h: back + 0.4 - base, d: depth, x: end, z: (dir * depth) / 2, y: (base + back + 0.4) / 2 }, tone(CONCRETE, 0.02))
    if (!fence) return back
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, x: length / 2, z: dir * 0.3, y: base + 0.6 }, tone(CONCRETE))
    for (let along = 0.5; along <= length - 0.5; along += 4) batch.box('paint', origin, { w: 0.1, h: 3.5, d: 0.1, x: along, z: dir * 0.2, y: base + 1.75 }, tone(STEEL))
    batch.box('paint', origin, { w: length, h: 0.08, d: 0.08, x: length / 2, z: dir * 0.2, y: base + 3.5 }, tone(STEEL))
    return back
  }

  // Repère d'un bras réel { A, B, o } : origine en A, x vers B, z du côté de `o` quand dir = 1.
  function armFrame({ A, B, o }) {
    const dx = B[0] - A[0]
    const dz = B[1] - A[1]
    const rotation = Math.atan2(-dz, dx)
    const across = o[0] * Math.sin(rotation) + o[1] * Math.cos(rotation)
    return { origin: { x: A[0], y: 0, z: A[1], rotation }, length: Math.hypot(dx, dz), depth: Math.abs(across), dir: Math.sign(across) || 1 }
  }
  const groundOfArm = ({ A, B, o }) => Math.max(...[A, B, [A[0] + o[0], A[1] + o[1]], [B[0] + o[0], B[1] + o[1]]].map(([x, z]) => groundY(x, z)))

  // 1. Tribunes du stade (bras réels en L). Variante B : sièges sombres et mâts d'éclairage au dos.
  function graderio(landmark) {
    const arm = specs.get(landmark.id).arm
    const { origin, length, depth, dir } = armFrame(arm)
    const base = groundOfArm(arm)
    const back = terraces(origin, length, depth, base, { slope: 0.5, seats: SEATS[stadium], dir })
    if (stadium !== 'B' || length < 50) return
    for (let along = 12; along < length - 6; along += 40) {
      const top = back + 18
      batch.box('paint', origin, { w: 0.9, h: top - base, d: 0.9, x: along, z: dir * (depth - 1.2), y: (base + top) / 2 }, tone(STEEL))
      batch.box('paint', origin, { w: 7, h: 3.2, d: 0.8, x: along, z: dir * (depth - 1.6), y: top + 1.2, tiltX: dir * 0.3 }, tone('#d9dcdc'))
    }
  }

  // Tribune ou gradins d'une emprise : gradins nus vers la piste (montée 0,45 m par m).
  function tribuna(landmark) {
    const { length, depth, rotation } = landmark
    const { high } = footing(landmark)
    terraces({ ...world(landmark, -length / 2, -depth / 2), y: 0, rotation }, length, depth, high, { slope: 0.45 })
  }

  // Bâtiment des stands (variante 5) : rez-de-chaussée des garages, portes sombres vers la piste.
  function pitBuilding(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 5.5
    const height = specs.get(landmark.id).height ?? 15
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.6, h: 4.2, d: 0.3, x: along + 1.5, z: front + 0.15, y: high + 2.1 }, tone(DOOR, 0.05))
    }
    if (pits === 'B') {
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
    const top = high + height - 3.5
    batch.box('paint', origin, { w: length - 2, h: top - garages, d: depth - 4, z: 1.5, y: (garages + top) / 2 }, tone(GLASS))
    for (const level of [garages, garages + 4.4, top - 0.6]) batch.box('paint', origin, { w: length, h: 0.6, d: depth - 0.5, z: 0.25, y: level + 0.3 }, tone(WHITE))
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - garages, d: 0.4, x: along, z: front + 2, y: (garages + top) / 2 }, tone(WHITE))
    }
    batch.box('paint', origin, { w: length, h: 1.1, d: 0.2, z: front + 0.4, y: top + 0.55 }, tone(GLASS))
    for (let along = -length / 2 + 6; along <= length / 2 - 6; along += 14) {
      batch.box('paint', origin, { w: 0.35, h: 3, d: 0.35, x: along, z: front + 3, y: top + 1.5 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length - 2, h: 0.5, d: depth - 4, z: 1.5, y: top + 3.2 }, tone(CONCRETE, 0.02))
  }

  // Stade de baseball (variante 3 pour le toit) : terrain, losange, gradins en arc du champ extérieur, tribunes en V
  // derrière le marbre, toit blanc au-dessus du V. Tout en coordonnées du jeu, dans l'emprise (testé).
  function beisbol(landmark) {
    const { field, outfield, arms, plate, roof } = specs.get(landmark.id).park
    const base = footing(landmark).high
    // Terrain : disque d'herbe qui touche le marbre, losange de terre du côté du marbre.
    const radius = Math.hypot(plate[0] - field[0], plate[1] - field[1])
    batch.add('ground', own(new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2)), flat(field[0], field[1]), { y: base + 0.12 }, tone(LAWN[0], 0.02))
    const toField = Math.atan2(field[1] - plate[1], field[0] - plate[0])
    const diamond = { x: plate[0] + Math.cos(toField) * 19.4, y: 0, z: plate[1] + Math.sin(toField) * 19.4, rotation: -toField + Math.PI / 4 }
    batch.box('ground', diamond, { w: 27.4, h: 0.1, d: 27.4, y: base + 0.2 }, tone(DIRT, 0.03))
    // Gradins du champ extérieur : segments de 5° entre les deux rayons, montée 0,3 m par m (2 niveaux d'après OSM).
    const span = outfield.to - outfield.from
    const pieces = Math.max(6, Math.round(span / 5))
    for (let piece = 0; piece < pieces; piece += 1) {
      const angle = ((outfield.from + (span * (piece + 0.5)) / pieces) * Math.PI) / 180
      const width = (outfield.inner * span * Math.PI) / 180 / pieces
      const out = { x: Math.cos(angle), z: Math.sin(angle) }
      const rotation = Math.atan2(out.x, out.z) // z local vers l'extérieur de l'arc, x local le long de l'arc
      const tangent = { x: Math.cos(rotation), z: -Math.sin(rotation) }
      const origin = { x: field[0] + out.x * outfield.inner - (tangent.x * width) / 2, y: 0, z: field[1] + out.z * outfield.inner - (tangent.z * width) / 2, rotation }
      terraces(origin, width + 0.4, outfield.outer - outfield.inner, base, { slope: 0.3, fence: false })
    }
    // Tribunes en V derrière le marbre.
    let top = base
    for (const arm of arms) {
      const frame = armFrame(arm)
      top = Math.max(top, terraces(frame.origin, frame.length, frame.depth, base, { slope: 0.45, dir: frame.dir }))
    }
    if (roofStyle === 'B') {
      // B : un toit plat en V, du bord intérieur au dos des tribunes, porté par des poteaux.
      for (const arm of arms) {
        const frame = armFrame(arm)
        batch.box('roof', frame.origin, { w: frame.length, h: 0.5, d: frame.depth + 4, x: frame.length / 2, z: frame.dir * (frame.depth / 2 - 2), y: top + 7 }, tone(WHITE))
        for (let along = 5; along < frame.length; along += 18) batch.box('paint', frame.origin, { w: 0.7, h: top + 7 - base, d: 0.7, x: along, z: frame.dir * (frame.depth - 1), y: (base + top + 7) / 2 }, tone(STEEL))
      }
      return
    }
    // A : trois lames blanches, bordées de dents (losanges dont la moitié dépasse), sur des poteaux.
    const blade = (origin, width, reach, lift) => {
      batch.box('roof', origin, { w: reach, h: 0.5, d: width, x: reach / 2, y: lift }, tone(WHITE))
      for (let tooth = 0; tooth < roof.prongs; tooth += 1) {
        const along = (reach * (tooth + 0.5)) / roof.prongs
        for (const edge of [-1, 1]) batch.box('roof', origin, { w: 4, h: 0.45, d: 4, x: along, z: (edge * width) / 2, y: lift - 0.02, tiltY: Math.PI / 4 }, tone(WHITE))
      }
      for (let along = 6; along < reach - 4; along += 16) batch.box('paint', origin, { w: 0.8, h: lift - base, d: 0.8, x: along, y: (base + lift) / 2 }, tone(STEEL))
    }
    for (const arm of arms) {
      const frame = armFrame(arm)
      const { origin, depth, dir } = frame
      const mid = { ...origin, x: origin.x + Math.sin(origin.rotation) * dir * (depth / 2), z: origin.z + Math.cos(origin.rotation) * dir * (depth / 2) }
      blade(mid, depth, frame.length, top + 7)
    }
    // Lame centrale : du sommet du V vers l'esplanade, arrêtée au bord de l'emprise (marge 2 m).
    const rotation = Math.atan2(-roof.dir[1], roof.dir[0])
    blade({ x: plate[0], y: 0, z: plate[1], rotation }, CENTRAL_BLADE, centralReach(landmark, plate, roof), top + 9)
  }

  // Vélodrome : mur bas elliptique, bandeau, toit bombé (hauteur `height` au faîte).
  function velodromo(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const height = specs.get(landmark.id).height ?? 14
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const a = length / 2 - 3
    const b = depth / 2 - 3
    const wall = 6
    batch.add('paint', own(new THREE.CylinderGeometry(1, 1, wall + high - low + FOUNDATION, 40, 1).scale(a, 1, b)), origin, { y: (low - FOUNDATION + high + wall) / 2 }, tone(CLADDING, 0.03))
    batch.add('paint', own(new THREE.CylinderGeometry(1, 1, 1.2, 40, 1).scale(a + 0.4, 1, b + 0.4)), origin, { y: high + wall - 0.6 }, tone(BAND, 0.02))
    batch.add('roof', own(new THREE.SphereGeometry(1, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(a, height - wall, b)), origin, { y: high + wall }, tone(DOME, 0.03))
  }

  // Hall : bardage clair, bandeau vitré vers la piste, toit plat.
  function pabellon(landmark) {
    const { length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const height = specs.get(landmark.id).height ?? 10
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.05), 1)
    batch.box('paint', origin, { w: length - 3, h: 2.6, d: 0.3, z: -depth / 2 + 0.6, y: high + height * 0.55 }, tone(GLASS))
    batch.box('paint', origin, { w: length - 0.5, h: 0.8, d: depth - 0.5, y: high + height + 0.4 }, tone(WHITE))
  }

  // Palais des sports : coupole basse à facettes (32 pans), cuivre, sur un socle circulaire vitré, esplanade autour.
  function palacio(landmark) {
    const { length, depth } = landmark
    const { high } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const radius = (Math.min(length, depth) * 0.75) / 2
    tiles(landmark, 24, ['#b9b4a8'], 0.08)
    batch.add('paint', own(new THREE.CylinderGeometry(radius, radius, 7 + FOUNDATION, 32, 1)), origin, { y: high + (7 - FOUNDATION) / 2 }, tone(GLASS))
    batch.add('roof', own(new THREE.SphereGeometry(1, 32, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(radius + 1, radius * 0.32, radius + 1)), origin, { y: high + 7 }, tone(COPPER, 0.03))
    batch.add('roof', own(new THREE.CylinderGeometry(2, radius * 0.08, 3, 16, 1)), origin, { y: high + 7 + radius * 0.32 }, tone(COPPER, 0.05))
  }

  // Quartier de maisons basses (variante 4) : îlots de 60 à 90 m sur 36 à 46 m séparés par des rues de 12 m ; deux
  // rangées de parcelles étroites dos à dos, 1 à 3 niveaux de 2,8 m, toits-terrasses avec rebord, souvent un réservoir.
  function coloniaBlock(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const painted = colonia === 'A'
    tiles(landmark, 20, ['#8f8b84'], 0.06)
    for (let bx = -length / 2 + 2; bx < length / 2 - 20; ) {
      const blockLength = Math.min(60 + random() * 30, length / 2 - 2 - bx)
      for (let bz = -depth / 2 + 2; bz < depth / 2 - 20; ) {
        const blockDepth = Math.min(36 + random() * 10, depth / 2 - 2 - bz)
        const lotDepth = blockDepth / 2
        for (const row of [0, 1]) {
          for (let lx = bx; lx < bx + blockLength - 6; ) {
            const w = 6 + Math.round(random() * 5)
            if (lx + w > bx + blockLength) break
            const cx = lx + w / 2
            const cz = bz + lotDepth * (row + 0.5)
            const d = lotDepth - 1 - random() * 4
            const at = world(landmark, cx, cz)
            const y = groundY(at.x, at.z)
            const top = y + (1 + Math.floor(random() * random() * 3.3)) * 2.8
            const wall = painted ? (random() < 0.75 ? choose(PAINT) : choose(RAW)) : random() < 0.85 ? choose(RAW) : choose(PAINT)
            batch.box('paint', origin, { w: w - 0.2, h: top - (y - 1.5), d, x: cx, z: cz, y: (top + y - 1.5) / 2 }, tone(wall, 0.1))
            batch.box('paint', origin, { w, h: 0.5, d: d + 0.2, x: cx, z: cz, y: top + 0.25 }, tone(SLAB, 0.06))
            if (random() < 0.6) batch.box('paint', origin, { w: 1.3, h: 1.3, d: 1.3, x: cx + (random() - 0.5) * (w - 2), z: cz + (random() - 0.5) * (d - 2), y: top + 1.15 }, tone(TINACO, 0.05))
            lx += w
          }
        }
        bz += blockDepth + 12
      }
      bx += blockLength + 12
    }
  }

  // Parc (variante 2) : pelouse, puis allées d'arbres parallèles à la piste (A) ou grands arbres épars (B). Deux
  // silhouettes : couronne ronde (frêne, jugement) et couronne haute et grise (eucalyptus, jugement).
  const crowns = new Map()
  const crownOf = (key, make) => {
    if (!crowns.has(key)) crowns.set(key, own(make()))
    return crowns.get(key)
  }
  function tree(wx, wz, size) {
    const y = groundY(wx, wz)
    const origin = flat(wx, wz)
    if (random() < 0.3) {
      const height = 14 + size * 10
      batch.box('paint', origin, { w: 0.6, h: height * 0.7, d: 0.6, y: y + height * 0.35 - 0.5 }, tone('#9c917e', 0.08))
      batch.add('leaf', crownOf('e', () => new THREE.IcosahedronGeometry(1, 0).scale(3.2, 6.5, 3.2)), origin, { y: y + height * 0.72 }, tone(choose(EUCALYPTUS), 0.1))
      return
    }
    const radius = Math.round(3.5 + size * 3)
    const trunk = 3.5 + size * 4
    batch.box('paint', origin, { w: 0.6, h: trunk + 1, d: 0.6, y: y + (trunk - 1) / 2 }, tone(BARK, 0.1))
    batch.add('leaf', crownOf(`r${radius}`, () => new THREE.IcosahedronGeometry(1, 1).scale(radius, radius * 0.8, radius)), origin, { y: y + trunk + radius * 0.55 }, tone(choose(CANOPY), 0.14))
  }

  function parque(landmark) {
    const { length, depth } = landmark
    tiles(landmark, 16, LAWN)
    const margin = 8 // ≥ rayon de la plus grande couronne : rien ne dépasse de l'emprise
    if (length < 2 * margin || depth < 2 * margin) return
    const plant = (lx, lz) => {
      const at = world(landmark, Math.max(-length / 2 + margin, Math.min(length / 2 - margin, lx)), Math.max(-depth / 2 + margin, Math.min(depth / 2 - margin, lz)))
      tree(at.x, at.z, random())
    }
    if (parkStyle === 'B') {
      const count = Math.round((length * depth) / 700)
      for (let n = 0; n < count; n += 1) plant((random() - 0.5) * length, (random() - 0.5) * depth)
      return
    }
    for (let lz = -depth / 2 + margin; lz <= depth / 2 - margin; lz += 15) {
      if (random() < 0.25) continue // allée absente par endroits
      for (let lx = -length / 2 + margin; lx <= length / 2 - margin; lx += 9 + random() * 3) {
        if (random() < 0.12) continue
        plant(lx + (random() - 0.5) * 2, lz + (random() - 0.5) * 2)
      }
    }
  }

  return { graderio, tribuna, pits: pitBuilding, beisbol, velodromo, pabellon, palacio, colonia: coloniaBlock, parque }
}

// Lame centrale du toit en trident : largeur (jugement) et longueur, du sommet du V vers l'esplanade, arrêtée 2 m avant
// le bord de l'emprise (dents comprises). Même calcul dans tests/circuits/mexico.test.js.
const CENTRAL_BLADE = 30
function centralReach(landmark, plate, roof) {
  const rotation = Math.atan2(-roof.dir[1], roof.dir[0])
  const inside = (t) => [-1, 1].every((edge) => {
    const px = plate[0] + roof.dir[0] * t + Math.sin(rotation) * edge * (CENTRAL_BLADE / 2 + 3)
    const pz = plate[1] + roof.dir[1] * t + Math.cos(rotation) * edge * (CENTRAL_BLADE / 2 + 3)
    const dx = px - landmark.x
    const dz = pz - landmark.z
    const along = dx * Math.cos(landmark.rotation) - dz * Math.sin(landmark.rotation)
    const out = dx * Math.sin(landmark.rotation) + dz * Math.cos(landmark.rotation)
    return Math.abs(along) <= landmark.length / 2 - 2 && Math.abs(out) <= landmark.depth / 2 - 2
  })
  let reach = roof.reach
  while (reach > 20 && !inside(reach + 3)) reach -= 2
  return reach
}
