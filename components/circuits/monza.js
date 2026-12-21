// Dessin propre à Monza : une fonction par `kind` de repère de lib/circuits/monza.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Les emprises viennent de lib/circuits/monza.js (posées par lib/landmarks.js) ; ici on ne dessine que la forme, sans
// jamais sortir de l'emprise (façade côté -z local, vers la piste). Rien ne bouge, aucune marque, aucun écran allumé,
// aucune inscription. Teintes et silhouettes non sourcées : jugement de Claude (2026-12-15), relevé [À FOURNIR].

import circuit, { BANKING, BANKINGS, BRIDGE, CONCRETE, LEAVES, STANDS } from '@/lib/circuits/monza'
import { indexAt, offsetPoint } from '@/lib/drive-track'
import { heightAt } from '@/lib/relief'

const SPEC = Object.fromEntries(circuit.landmarks.map((landmark) => [landmark.id, landmark]))

// Choix de Dylan (2026-12-15) : feuillage B, béton B, tribunes A (voir lib/circuits/monza.js). Le réglage d'essai
// `?monza=B` est retiré le 2026-12-16 : le choix est fait et il aurait montré des options refusées.
const leaves = LEAVES
const concrete = CONCRETE
const crowd = STANDS === 'foule'

// Feuillus du parc (chênes, charmes, tilleuls : essences [À FOURNIR]) : vert relevé à l'œil sur l'onboard de septembre
// (t 18 à 22, t 50 à 58) ; B : plus clair, un houppier sur sept jauni.
const LEAF = leaves === 'fin-ete' ? ['#6f8a3f', '#7d9447', '#62803a', '#8a9a4c'] : ['#3f5f2c', '#4a6a31', '#36552a', '#557436']
const LEAF_TURNED = ['#b09a45', '#a8823a']
const TRUNK = '#4f4034'
const UNDERGROWTH = '#3a5128'
// Béton de l'anneau : A lavé clair, B sombre et taché.
const CONCRETE_TONES = concrete === 'patine' ? { slab: '#8d8b84', wall: '#7c7a73', pier: '#5f5d57', stain: '#55574d' } : { slab: '#bdbab1', wall: '#b1ada3', pier: '#8f8b82', stain: '#9a978d' }
// Tribunes : béton clair, sièges gris, foule surtout rouge (onboard t 2, t 18, t 34), toits d'acier gris.
const STAND_CONCRETE = '#c9c6be'
const SEAT = '#7d8590'
const CROWD = ['#b8231d', '#c62f26', '#a51f1a', '#b8231d', '#e6e4df', '#d9b13c', '#2c2e33', '#c62f26']
const STEEL = '#8a9097'
// Bâtiment des stands : béton blanc cassé, bandeau vitré sombre, garde-corps gris.
const PIT_WALL = '#dcd9d1'
const PIT_GLASS = '#41566a'

export default function builders(kit) {
  const { THREE, road, resources, batch, tone, footing, random, groundY, material, materials, FOUNDATION } = kit
  materials.monzaGlass = { material: material({ roughness: 0.25, metalness: 0.1 }), cast: true }

  const made = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  // Point local (x le long de la piste, z vers l'extérieur) d'un repère en coordonnées du monde, et l'inverse.
  const worldOf = (landmark, lx, lz) => {
    const cos = Math.cos(landmark.rotation)
    const sin = Math.sin(landmark.rotation)
    return { x: landmark.x + lx * cos + lz * sin, z: landmark.z - lx * sin + lz * cos }
  }
  const inside = (landmark, point, margin = 0) => {
    const dx = point.x - landmark.x
    const dz = point.z - landmark.z
    const cos = Math.cos(landmark.rotation)
    const sin = Math.sin(landmark.rotation)
    return Math.abs(dx * cos - dz * sin) <= landmark.length / 2 - margin && Math.abs(dx * sin + dz * cos) <= landmark.depth / 2 - margin
  }

  // Géométries partagées.
  // Houppier des arbres de lisière (80 triangles) ; arbustes et fond du bois plus simples (20 triangles), vus de plus loin.
  const crown = made(new THREE.IcosahedronGeometry(1, 1))
  const roughCrown = made(new THREE.IcosahedronGeometry(1, 0))
  const trunk = made(new THREE.CylinderGeometry(0.22, 0.32, 1, 5, 1, true))

  // `batch.add` ajoute la géométrie telle quelle : une copie mise à l'échelle par taille, arrondie au demi-mètre.
  const crowns = new Map()
  function crownOf(rx, ry, rz, rough = false) {
    const key = `${rough ? 'r' : 'f'}:${Math.round(rx * 2)}:${Math.round(ry * 2)}:${Math.round(rz * 2)}`
    if (!crowns.has(key)) crowns.set(key, made((rough ? roughCrown : crown).clone().scale(Math.round(rx * 2) / 2, Math.round(ry * 2) / 2, Math.round(rz * 2) / 2)))
    return crowns.get(key)
  }
  // Feuillu : tronc droit, houppier arrondi un peu aplati, posé sur le sol.
  function broadleaf(lx, lz, origin, landmark, size, room, rough = false) {
    const point = worldOf(landmark, lx, lz)
    const y = groundY(point.x, point.z)
    const bole = 2.6 + size * 2
    // Rayon du houppier borné par la place jusqu'au bord de l'emprise (`room`) : rien ne dépasse.
    const radius = Math.max(2, Math.min(4.6 + size * 2.6, room))
    batch.add('paint', trunk.clone().scale(size, bole + radius * 0.4, size), origin, { x: lx, z: lz, y: y + (bole + radius * 0.4) / 2 - 0.3 }, tone(TRUNK, 0.15))
    const colour = leaves === 'fin-ete' && random() < 1 / 7 ? pick(LEAF_TURNED) : pick(LEAF)
    const shape = crownOf(radius * (0.9 + random() * 0.1), radius * 0.85, radius * (0.9 + random() * 0.1), rough)
    batch.add('leaf', shape, origin, { x: lx, z: lz, y: y + bole + radius * 0.8, tiltY: random() * Math.PI }, tone(colour, 0.12))
  }

  // Bois du parc : une lisière dense de grands feuillus face à la piste (deux rangs, arbustes devant), puis des
  // houppiers plus larges et plus espacés derrière, qui ferment la vue. Densités et tailles : jugement de Claude d'après
  // l'onboard. Chaque houppier est borné par la place qui reste jusqu'au bord de l'emprise.
  function bois(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const half = length / 2
    const front = -depth / 2
    const back = depth / 2
    // Place en plan jusqu'au bord le plus proche (la rotation tiltY fait tourner un houppier un peu plus large que haut).
    const room = (x, z) => Math.min(half - Math.abs(x), z - front, back - z) - 0.3
    for (let row = 0; row < 2; row += 1) {
      const lz = Math.min(front + 5 + row * 6.5 + random() * 1.5, back - 5)
      for (let x = -half + 4 + random() * 4; x < half - 4; x += 6.5 + random() * 3.5) {
        broadleaf(x, lz, origin, landmark, 0.7 + random() * 0.6, room(x, lz))
        // Sous-bois : arbustes entre les troncs du premier rang, qui ferment la lisière.
        if (row === 0) {
          const bx = Math.min(half - 3.5, x + 3 + random() * 1.5)
          const bz = front + 3.2
          const size = Math.min(2.4 + random() * 1.2, room(bx, bz))
          const point = worldOf(landmark, bx, bz)
          batch.add('leaf', crownOf(size, size * 0.7, size, true), origin, { x: bx, z: bz, y: groundY(point.x, point.z) + size * 0.45, tiltY: random() * Math.PI }, tone(UNDERGROWTH, 0.15))
        }
      }
    }
    for (let lz = front + 19; lz < back - 6; lz += 12 + random() * 4) {
      for (let x = -half + 7 + random() * 6; x < half - 6; x += 13 + random() * 5) {
        const point = worldOf(landmark, x, lz)
        const y = groundY(point.x, point.z)
        const radius = Math.max(2, Math.min(6.5 + random() * 2, room(x, lz)))
        batch.add('leaf', crownOf(radius, radius * 0.85, radius, true), origin, { x, z: lz, y: y + 5 + radius * 0.8, tiltY: random() * Math.PI }, tone(pick(LEAF), 0.14))
      }
    }
  }

  // Virages relevés de l'anneau de vitesse : le cercle de lib/circuits/monza.js (BANKINGS), échantillonné tous les 4 m ;
  // chaque tranche n'est dessinée que si elle tient tout entière dans l'emprise (les emprises suivent la piste, pas
  // l'anneau : là où deux emprises se touchent, un joint de quelques mètres reste vide). Dalle inclinée vers l'intérieur,
  // mur extérieur plein avec pilastres et parapet. Pente et hauteur : jugement de Claude (BANKING).
  const arcs = Object.values(BANKINGS).map((arc) => {
    const index = indexAt(road, arc.s)
    const here = road.points[index]
    const out = offsetPoint(road, index, 1)
    const normal = { x: out.x - here.x, z: out.z - here.z }
    const centre = { x: here.x + normal.x * arc.across, z: here.z + normal.z * arc.across }
    return { ...arc, centre, base: Math.atan2(normal.z, normal.x) }
  })
  const STEP = 4 // m le long de l'anneau
  // Pont de l'anneau nord au-dessus du Serraglio (BRIDGE, choix de Dylan du 2026-12-15) : de chaque côté, l'anneau monte en
  // remblai (rampe lissée) jusqu'à un tablier épais dont le dessous est à `clearance` m au-dessus de la piste ; le tablier
  // repose sur deux piles de chaque côté de la route. Hauteurs et portée : jugement de Claude, relevé [À FOURNIR].
  const north = arcs[0]
  const degrees = (rad) => (rad * 180) / Math.PI
  const innerPoint = (arc, deg, offset) => ({ x: arc.centre.x + Math.cos(arc.base + (deg * Math.PI) / 180) * (arc.radius + offset), z: arc.centre.z + Math.sin(arc.base + (deg * Math.PI) / 180) * (arc.radius + offset) })
  const midGround = innerPoint(north, BRIDGE.mid, -BANKING.width / 2)
  // Hauteur dont l'anneau monte au pont : haut du tablier au bord intérieur moins le sol.
  const LIFT = heightAt(road, BRIDGE.s) + BRIDGE.clearance + BRIDGE.deck - groundY(midGround.x, midGround.z)
  const smooth = (t) => {
    const c = Math.min(1, Math.max(0, t))
    return c * c * (3 - 2 * c)
  }
  // Montée de l'anneau (m) à l'angle `deg` de l'arc : pleine sous le pont, lissée sur `ramp` degrés de part et d'autre.
  const liftAt = (arc, deg) => {
    if (arc !== north) return 0
    const away = deg < BRIDGE.from ? BRIDGE.from - deg : deg > BRIDGE.to ? deg - BRIDGE.to : 0
    return LIFT * smooth(1 - away / BRIDGE.ramp)
  }
  const inBridge = (arc, angle) => arc === north && degrees(angle) >= BRIDGE.from - 1e-6 && degrees(angle) < BRIDGE.to
  function banking(landmark) {
    const { width, rise } = BANKING
    const tilt = Math.atan2(rise, width)
    const slabDepth = Math.hypot(width, rise)
    let count = 0
    for (const arc of arcs) {
      const step = STEP / arc.radius
      const from = (arc.from * Math.PI) / 180
      const to = (arc.to * Math.PI) / 180
      const fits = (angle) => angle >= from && angle + step <= to && [angle - step * 0.04, angle + step * 1.04].flatMap((a) => [arc.radius - width / 2 - 0.5, arc.radius + width / 2 + 1.2].map((r) => ({ x: arc.centre.x + Math.cos(arc.base + a) * r, z: arc.centre.z + Math.sin(arc.base + a) * r }))).every((corner) => inside(landmark, corner))
      for (let angle = from; angle + step <= to; angle += step) {
        if (inBridge(arc, angle) || !fits(angle)) continue
        const middle = arc.base + angle + step / 2
        const ux = Math.cos(middle)
        const uz = Math.sin(middle)
        const at = { x: arc.centre.x + ux * arc.radius, z: arc.centre.z + uz * arc.radius }
        const ground = groundY(arc.centre.x + ux * (arc.radius - width / 2), arc.centre.z + uz * (arc.radius - width / 2))
        const lift = liftAt(arc, degrees(angle + step / 2))
        const y = ground + lift
        // Repère de la tranche : x le long de l'anneau, z vers l'extérieur du cercle.
        const origin = { x: at.x, y: 0, z: at.z, rotation: Math.atan2(ux, uz) }
        const along = STEP + 0.15
        const joint = count % 3 === 0
        batch.box('paint', origin, { w: along, h: 0.5, d: slabDepth, x: 0, z: 0, y: y + rise / 2 - 0.1, tiltX: -tilt }, tone(CONCRETE_TONES.slab, 0.03))
        // Joint de dilatation toutes les trois tranches : une bande sombre étroite sur la dalle.
        if (joint) batch.box('paint', origin, { w: 0.3, h: 0.5, d: slabDepth, x: -STEP / 2 + 0.2, z: 0, y: y + rise / 2 - 0.08, tiltX: -tilt }, tone(CONCRETE_TONES.stain, 0.03))
        // Mur extérieur plein, du sol au parapet, et pilastre toutes les trois tranches.
        const wallHeight = rise + 1.1 + FOUNDATION + lift
        batch.box('paint', origin, { w: along * ((arc.radius + width / 2) / arc.radius), h: wallHeight, d: 0.6, z: width / 2 + 0.3, y: ground - FOUNDATION + wallHeight / 2 }, tone(CONCRETE_TONES.wall, 0.04))
        if (joint) batch.box('paint', origin, { w: 0.9, h: rise + 0.6, d: 0.5, z: width / 2 + 0.85, y: y + (rise + 0.6) / 2 - 0.2 }, tone(CONCRETE_TONES.pier, 0.04))
        // Dans la rampe du pont, l'anneau est un remblai : un massif plein sous la dalle, du sol au bord intérieur.
        if (lift > 0.2) batch.box('paint', origin, { w: along, h: lift + FOUNDATION - 0.1, d: width, z: 0, y: ground - FOUNDATION + (lift + FOUNDATION - 0.1) / 2 }, tone(CONCRETE_TONES.pier, 0.04))
        // Bord intérieur : bordure basse au pied de la dalle.
        batch.box('paint', origin, { w: along, h: 0.35, d: 0.6, z: -width / 2 - 0.2, y: y + 0.1 }, tone(CONCRETE_TONES.pier, 0.04))
        // Bout d'un tronçon (joint entre deux emprises, ou avant le pont) : un mur de tête ferme la tranche.
        for (const end of [-1, 1]) {
          if (fits(angle + end * step) || inBridge(arc, angle + end * step)) continue
          batch.box('paint', origin, { w: 0.6, h: rise + 1.1 + FOUNDATION + lift, d: width + 0.6, x: end * (STEP / 2 - 0.3), y: ground - FOUNDATION + (rise + 1.1 + FOUNDATION + lift) / 2 }, tone(CONCRETE_TONES.wall, 0.04))
        }
        count += 1
      }
    }
    // Le parc autour de l'anneau : des feuillus dans le reste de l'emprise, à la densité de forêt relevée (`woods`), à
    // 7 m au moins de la dalle et du mur. Sans eux, l'emprise (solide) serait une grande pelouse vide.
    const share = SPEC[landmark.id]?.woods ?? 0
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const half = landmark.length / 2
    const deep = landmark.depth / 2
    for (let lx = -half + 5; share > 0 && lx < half - 4; lx += 11) {
      for (let lz = -deep + 5; lz < deep - 4; lz += 11) {
        if (random() > share) continue
        const x = lx + (random() - 0.5) * 5
        const z = lz + (random() - 0.5) * 5
        const point = worldOf(landmark, x, z)
        const clearOfRing = Math.min(...arcs.map((arc) => Math.abs(Math.hypot(point.x - arc.centre.x, point.z - arc.centre.z) - arc.radius))) - width / 2 - 1.5
        if (clearOfRing < 5.5) continue
        const room = Math.min(half - Math.abs(x), deep - Math.abs(z), clearOfRing) - 0.3
        broadleaf(x, z, origin, landmark, 0.8 + random() * 0.5, room, true)
      }
    }
  }

  // Pont : le tablier de l'anneau entre les deux remblais, de BRIDGE.from à BRIDGE.to (sur la même grille de tranches que les
  // dalles au sol, qui s'arrêtent à BRIDGE.from). Dalle épaisse inclinée comme l'anneau, mur extérieur qui descend jusqu'au
  // dessous du tablier, bordure intérieure, piles de chaque côté de la route (hors piste, non solides).
  function pont() {
    const { width, rise } = BANKING
    const { deck } = BRIDGE
    const tilt = Math.atan2(rise, width)
    const slabDepth = Math.hypot(width, rise)
    const step = STEP / north.radius
    const fromRad = (north.from * Math.PI) / 180
    const first = Math.ceil(((BRIDGE.from * Math.PI) / 180 - fromRad) / step - 1e-6)
    let count = 0
    for (let angle = fromRad + first * step; degrees(angle) < BRIDGE.to; angle += step) {
      const middle = north.base + angle + step / 2
      const ux = Math.cos(middle)
      const uz = Math.sin(middle)
      const at = { x: north.centre.x + ux * north.radius, z: north.centre.z + uz * north.radius }
      const ground = groundY(north.centre.x + ux * (north.radius - width / 2), north.centre.z + uz * (north.radius - width / 2))
      const y = ground + LIFT
      const origin = { x: at.x, y: 0, z: at.z, rotation: Math.atan2(ux, uz) }
      const along = STEP + 0.15
      batch.box('paint', origin, { w: along, h: deck, d: slabDepth, y: y + rise / 2 + 0.15 - deck / 2, tiltX: -tilt }, tone(CONCRETE_TONES.slab, 0.03))
      if (count % 3 === 0) batch.box('paint', origin, { w: 0.3, h: deck, d: slabDepth, x: -STEP / 2 + 0.2, y: y + rise / 2 + 0.17 - deck / 2, tiltX: -tilt }, tone(CONCRETE_TONES.stain, 0.03))
      const mid = degrees(angle + step / 2)
      // Au-delà de la portée libre, le tablier repose sur un remblai plein (comme la rampe) : mur extérieur jusqu'au sol.
      const solid = Math.abs(mid - BRIDGE.mid) * ((Math.PI * north.radius) / 180) > BRIDGE.span
      const wallHeight = solid ? rise + 1.1 + FOUNDATION + LIFT : deck + 1.5
      batch.box('paint', origin, { w: along * ((north.radius + width / 2) / north.radius), h: wallHeight, d: 0.6, z: width / 2 + 0.3, y: solid ? ground - FOUNDATION + wallHeight / 2 : y + rise + 1.1 - wallHeight / 2 }, tone(CONCRETE_TONES.wall, 0.04))
      if (solid) batch.box('paint', origin, { w: along, h: LIFT + FOUNDATION - 0.1, d: width, z: 0, y: ground - FOUNDATION + (LIFT + FOUNDATION - 0.1) / 2 }, tone(CONCRETE_TONES.pier, 0.04))
      batch.box('paint', origin, { w: along, h: 0.35, d: 0.6, z: -width / 2 - 0.2, y: y + 0.1 }, tone(CONCRETE_TONES.pier, 0.04))
      count += 1
    }
    // Piles : deux de chaque côté de la route, à BRIDGE.pierAt m de l'axe de la piste le long de l'anneau ; trois fûts sous la
    // largeur de la dalle, jusqu'à son dessous.
    for (const side of [-1, 1]) {
      const deg = BRIDGE.mid + side * degrees(BRIDGE.pierAt / north.radius)
      const spot = innerPoint(north, deg, 0)
      const ground = groundY(spot.x, spot.z)
      const rad = north.base + (deg * Math.PI) / 180
      const origin = { x: spot.x, y: 0, z: spot.z, rotation: Math.atan2(Math.cos(rad), Math.sin(rad)) }
      const y = ground + LIFT
      for (const z of [-width / 2 + 1.4, 0, width / 2 - 1.4]) {
        const under = y + (rise * (z + width / 2)) / width - deck - 0.1
        batch.box('paint', origin, { w: 2.2, h: under - ground + FOUNDATION, d: 1.6, z, y: (under + ground - FOUNDATION) / 2 }, tone(CONCRETE_TONES.pier, 0.04))
      }
    }
  }

  // Tribune à gradins, face à la piste : muret avant, rangs qui montent vers l'arrière, mur arrière, toit sur poteaux
  // pour les grandes. Foule en bandes de couleur (A) ou sièges vides (B). Pas de pub ni d'inscription.
  function tribune(landmark) {
    const spec = SPEC[landmark.id] ?? {}
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const { low, high } = footing(landmark)
    const base = low - FOUNDATION
    const front = -depth / 2
    const back = depth / 2
    const half = length / 2
    const sill = high + 1.6
    const row = { depth: 0.85, rise: 0.42 }
    const rows = Math.max(4, Math.min(26, Math.floor((depth - 2.2) / row.depth)))
    batch.box('paint', origin, { w: length, h: sill - base, d: 0.5, z: front + 0.25, y: (base + sill) / 2 }, tone(STAND_CONCRETE, 0.03))
    let top = sill
    for (let k = 0; k < rows; k += 1) {
      const z = front + 1 + k * row.depth + row.depth / 2
      top = sill + (k + 1) * row.rise
      batch.box('paint', origin, { w: length - 0.6, h: top - base, d: row.depth + 0.02, z, y: (base + top) / 2 }, tone(STAND_CONCRETE, 0.02))
      if (crowd) {
        for (let x = -half + 0.6; x < half - 1; ) {
          const w = Math.min(half - 0.6 - x, 2 + random() * 5)
          if (random() < 0.88) batch.box('cloth', origin, { w, h: 0.85, d: 0.45, x: x + w / 2, z: z + 0.05, y: top + 0.42 }, tone(pick(CROWD), 0.12))
          x += w + random() * 0.8
        }
      } else {
        batch.box('paint', origin, { w: length - 1.2, h: 0.35, d: 0.45, z: z + 0.1, y: top + 0.18 }, tone(SEAT, 0.04))
      }
    }
    const rear = front + 1 + rows * row.depth
    batch.box('paint', origin, { w: length, h: top + 1.2 - base, d: Math.max(0.5, back - rear), z: (rear + back) / 2, y: (base + top + 1.2) / 2 }, tone(STAND_CONCRETE, 0.03))
    for (const x of [-half + 0.25, half - 0.25]) batch.box('paint', origin, { w: 0.5, h: top + 1.2 - base, d: back - front - 0.5, x, z: (front + back) / 2 + 0.25, y: (base + top + 1.2) / 2 }, tone(STAND_CONCRETE, 0.03))
    if (spec.roof) {
      const roofY = top + 4.2
      for (let x = -half + 1; x <= half - 1; x += Math.max(10, length / Math.ceil(length / 14))) {
        batch.box('paint', origin, { w: 0.5, h: roofY - top, d: 0.5, x, z: back - 0.6, y: (top + roofY) / 2 }, tone(STEEL, 0.03))
      }
      const span = back - front - 0.4
      batch.box('paint', origin, { w: length, h: 0.35, d: span, z: (front + back) / 2, y: roofY + 0.6, tiltX: -0.06 }, tone(STEEL, 0.04))
    }
  }

  // Bâtiment des stands, vu de dos et de la ligne droite : deux niveaux de béton clair, bandeau vitré à l'étage, terrasse
  // sur le toit, et le podium au milieu (plate-forme couverte, plus haute). En vrai le podium avance au-dessus de la piste
  // (changement partagé). Proportions : jugement de Claude, photo [À FOURNIR].
  function palazzina(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const { low, high } = footing(landmark)
    const base = low - FOUNDATION
    const ground = high + 4.6
    const first = ground + 3.8
    batch.box('paint', origin, { w: length, h: ground - base, d: depth, y: (base + ground) / 2 }, tone(PIT_WALL, 0.02))
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: ground + 0.25 }, tone(PIT_WALL, 0.02))
    batch.box('monzaGlass', origin, { w: length - 2, h: 3, d: depth - 1.6, y: ground + 0.5 + 1.5 }, tone(PIT_GLASS, 0.03))
    for (let x = -length / 2 + 1; x <= length / 2 - 1; x += 8) batch.box('paint', origin, { w: 0.5, h: 3, d: depth - 1, x, y: ground + 2 }, tone(PIT_WALL, 0.02))
    batch.box('paint', origin, { w: length, h: 0.6, d: depth, y: first - 0.3 + 0.2 }, tone(PIT_WALL, 0.02))
    // Garde-corps de la terrasse.
    for (const z of [-depth / 2 + 0.15, depth / 2 - 0.15]) batch.box('paint', origin, { w: length, h: 1.1, d: 0.12, z, y: first + 0.55 }, tone('#8e949b', 0.02))
    // Podium : au milieu, côté piste.
    const podium = { w: 34, d: Math.min(12, depth - 2) }
    const pz = -depth / 2 + podium.d / 2 + 0.5
    batch.box('monzaGlass', origin, { w: podium.w - 1, h: 3, d: podium.d - 1, z: pz, y: first + 1.6 }, tone(PIT_GLASS, 0.03))
    batch.box('paint', origin, { w: podium.w, h: 0.6, d: podium.d, z: pz, y: first + 3.4 }, tone(PIT_WALL, 0.02))
    for (const x of [-podium.w / 2 + 0.4, podium.w / 2 - 0.4]) batch.box('paint', origin, { w: 0.6, h: 6, d: 0.6, x, z: pz - podium.d / 2 + 0.4, y: first + 3 }, tone(STEEL, 0.03))
    batch.box('paint', origin, { w: podium.w + 2, h: 0.3, d: podium.d, z: pz, y: first + 6.1 }, tone(STEEL, 0.03))
  }

  return { bois, banking, pont, tribune, palazzina }
}
