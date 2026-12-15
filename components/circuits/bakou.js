// Dessin propre à Bakou : une fonction par `kind` de repère de lib/circuits/bakou.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Les emprises viennent de lib/circuits/bakou.js (posées par lib/landmarks.js) ; ici on ne dessine que la forme, sans
// jamais sortir de l'emprise (façade côté -z local, vers la piste). Rien ne bouge, aucune marque, aucun écran allumé.
// Teintes de la pierre : relevées à l'œil sur les photos Commons citées dans lib/circuits/bakou.js (lues seulement).
// Silhouettes et tailles non sourcées : jugement de Claude (2026-12-15).

import bakou from '@/lib/circuits/bakou'

const SPEC = Object.fromEntries(bakou.landmarks.map((landmark) => [landmark.id, landmark]))

// Essai de choix (comme `?casino=` à Monaco) : `/garage?decor=bakou&bakou=B` montre les options B ; sans le paramètre,
// les options A. À retirer après le choix de Dylan (page design/2026-12-14/vague1/bakou/choix.html).
const CHOICE = typeof window === 'undefined' ? 'A' : (new URLSearchParams(window.location.search).get('bakou') ?? 'A').toUpperCase()

// Calcaire des remparts (photos Commons) : A, teinte moyenne relevée à l'ombre ; B, miel plus clair relevé au soleil.
const LIMESTONE = CHOICE === 'B' ? ['#d6bf92', '#cbb084', '#dfc99e'] : ['#c4a97c', '#b99d70', '#cdb488']
const LIMESTONE_DARK = '#8f7a58' // ombre des meurtrières
const MAIDEN = ['#a8977a', '#bcae92'] // tour de la Vierge : assises alternées, calcaire gris (Wikipédia, photo)
const HOUSE = ['#d9c7a1', '#cfb98f', '#e2d3b2'] // maisons de la vieille ville
const LAWN = '#7d955a'
const PAVING = '#cfc5b0'
const LEAF = ['#4f6b3a', '#5a7842', '#46613a']
const TRUNK = '#5b4a3a'
const LAMP = '#3c4146'
const GOVERNMENT = '#e4d6b4' // Maison du gouvernement : teinte crème, photo [À FOURNIR]
const GLASS = '#6f8798' // Flame Towers : verre bleu-gris, écrans éteints (jugement de Claude)

const WALL = { height: 8, thickness: 3, step: 6, footing: 1.5 } // m (jugement de Claude d'après photos)
const TOWER = { radius: 4.2, height: 10.5, every: 36 } // tours rondes du rempart
const MERLON = { width: 1.3, height: 1.1, every: 2.3 }

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, body, random, groundY, material, materials, FOUNDATION } = kit
  materials.bakouGlass = { material: material({ roughness: 0.22, metalness: 0.25 }), cast: true }

  // Point du repère local (x le long de la piste, z vers l'extérieur) en coordonnées du monde.
  const worldOf = (landmark, lx, lz) => {
    const cos = Math.cos(landmark.rotation)
    const sin = Math.sin(landmark.rotation)
    return { x: landmark.x + lx * cos + lz * sin, z: landmark.z - lx * sin + lz * cos }
  }
  const groundAt = (landmark, lx, lz) => {
    const point = worldOf(landmark, lx, lz)
    return groundY(point.x, point.z)
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const made = (geometry) => {
    resources.push(geometry)
    return geometry
  }

  // Géométries partagées (ajoutées au lot à chaque usage, pas d'objet de plus).
  const merlonCap = made(new THREE.CylinderGeometry(MERLON.width / 2, MERLON.width / 2, 0.9, 8).rotateX(Math.PI / 2))
  const towerBody = made(new THREE.CylinderGeometry(TOWER.radius, TOWER.radius * 1.04, 1, 20))
  const towerCorbel = made(new THREE.CylinderGeometry(TOWER.radius + 0.35, TOWER.radius, 0.7, 20))
  const crown = made(new THREE.IcosahedronGeometry(1, 0))
  const trunk = made(new THREE.CylinderGeometry(0.18, 0.24, 1, 5))

  // Arbre simple : tronc et houppier facetté.
  function tree(origin, lx, lz, y, size) {
    batch.add('paint', trunk, origin, { x: lx, z: lz, y: y + 1.4 * size }, tone(TRUNK, 0.1))
    const leaf = tone(pick(LEAF), 0.14)
    const scaled = { x: lx, z: lz, y: y + 3.6 * size }
    batch.add('leaf', crown.clone().scale(2.3 * size, 2 * size, 2.3 * size), origin, scaled, leaf)
  }

  // Merlons arrondis le long d'un mur (de `from` à `to` en x local), posés sur `top`, face à `face` (z local).
  function merlons(origin, from, to, face, top, colour) {
    for (let x = from + MERLON.every / 2; x < to; x += MERLON.every) {
      batch.box('paint', origin, { w: MERLON.width, h: MERLON.height - MERLON.width / 2, d: 0.9, x, z: face + 0.45, y: top + (MERLON.height - MERLON.width / 2) / 2 }, colour)
      batch.add('paint', merlonCap, origin, { x, z: face + 0.45, y: top + MERLON.height - MERLON.width / 2 }, colour)
    }
  }

  // Tour ronde du rempart, avec corbeaux et couronne de merlons.
  function tower(origin, x, z, y) {
    const colour = tone(pick(LIMESTONE), 0.05)
    const bottom = y - WALL.footing
    const height = y + TOWER.height - bottom
    batch.add('paint', towerBody.clone().scale(1, height, 1), origin, { x, z, y: bottom + height / 2 }, colour)
    const top = y + TOWER.height
    batch.add('paint', towerCorbel, origin, { x, z, y: top + 0.35 }, colour)
    for (let k = 0; k < 10; k += 1) {
      const angle = (k / 10) * Math.PI * 2
      const r = TOWER.radius
      batch.box('paint', origin, { w: 1.2, h: 1.2, d: 0.8, x: x + Math.sin(angle) * r, z: z + Math.cos(angle) * r, y: top + 1.3, tiltY: angle }, colour)
    }
    // Meurtrière vers la piste.
    batch.box('paint', origin, { w: 0.5, h: 1.4, d: 0.2, x, z: z - TOWER.radius - 0.05, y: y + 5 }, tone(LIMESTONE_DARK))
  }

  // Vieille ville : jardin devant, rempart crénelé à tours rondes, maisons basses derrière, et la tour de la Vierge
  // quand l'emprise la porte. Le rempart suit la pente par tronçons de 6 m (la piste monte de 8 m le long du passage).
  function rampart(landmark) {
    const spec = SPEC[landmark.id] ?? {}
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const front = -depth / 2
    const back = depth / 2
    const half = length / 2
    const face = front + (spec.wall ?? 0)
    // `low` : côté avenue Neftchilar, pas de rempart crénelé (le pan côté mer a été démoli en 1865, Wikipédia en « Old
    // City (Baku) » ; photo « Baku Walled City.jpg » : jardin, mur de soutènement bas, la tour au-dessus).
    const low = Boolean(spec.low)
    const middle = face + WALL.thickness / 2
    const keepOut = spec.tower ? { z: front + spec.tower, r: 14 } : null

    // Jardin entre la rue et le rempart : pelouse, bordure de pierre basse, quelques arbres.
    if (face - front > 4) {
      for (let x = -half; x < half; x += 8) {
        const w = Math.min(8, half - x)
        const y = groundAt(landmark, x + w / 2, (front + face) / 2)
        batch.box('ground', origin, { w, h: 0.4, d: face - front - 1, x: x + w / 2, z: (front + face) / 2 - 0.5, y: y - 0.12 }, tone(LAWN, 0.08))
        batch.box('paint', origin, { w, h: 0.7, d: 0.5, x: x + w / 2, z: front + 0.3, y: y + 0.1 }, tone(LIMESTONE[1], 0.05))
      }
      for (let x = -half + 6; x < half - 4; x += 9 + random() * 8) {
        const lz = front + 3 + random() * Math.max(0.5, face - front - 7)
        tree(origin, x, lz, groundAt(landmark, x, lz), 0.8 + random() * 0.5)
      }
    }

    // Rempart : tronçons de 6 m posés chacun sur son sol, merlons arrondis, meurtrières.
    const ends = half - TOWER.radius - 0.3
    for (let x = -half; low && x < half; x += WALL.step) {
      const w = Math.min(WALL.step, half - x)
      const y = groundAt(landmark, x + w / 2, middle)
      batch.box('paint', origin, { w: w + 0.05, h: 2.6, d: 1.2, x: x + w / 2, z: face + 0.6, y: y - 1 + 1.3 }, tone(LIMESTONE[1], 0.05))
      batch.box('paint', origin, { w: w + 0.1, h: 0.25, d: 1.4, x: x + w / 2, z: face + 0.6, y: y + 1.7 }, tone(LIMESTONE[2], 0.03))
    }
    for (let x = -half; !low && x < half; x += WALL.step) {
      const w = Math.min(WALL.step, half - x)
      const centre = x + w / 2
      const y = groundAt(landmark, centre, middle)
      const colour = tone(pick(LIMESTONE), 0.05)
      batch.box('paint', origin, { w: w + 0.05, h: WALL.height + WALL.footing, d: WALL.thickness, x: centre, z: middle, y: y - WALL.footing + (WALL.height + WALL.footing) / 2 }, colour)
      merlons(origin, x, x + w, face, y + WALL.height, colour)
      batch.box('paint', origin, { w: 0.35, h: 1.1, d: 0.2, x: centre, z: face - 0.05, y: y + WALL.height - 1.6 }, tone(LIMESTONE_DARK))
    }
    // Tours : aux deux bouts et tous les 36 m environ, en saillie vers la piste quand l'emprise le permet.
    const count = Math.max(1, Math.round((2 * ends) / TOWER.every))
    const towerZ = Math.max(face + 0.6, front + TOWER.radius + 0.2)
    for (let k = 0; !low && k <= count; k += 1) {
      const x = -ends + (2 * ends * k) / count
      tower(origin, x, towerZ, groundAt(landmark, x, towerZ))
    }

    // Maisons basses derrière le rempart (1 à `floors` étages, toits plats à parapet).
    const rear = middle + WALL.thickness / 2 + 2
    for (let z = rear; z < back - 5; ) {
      const d = Math.min(back - 0.5 - z, 7 + random() * 6)
      for (let x = -half + 1; x < half - 4; ) {
        const w = Math.min(half - 1 - x, 6 + random() * 9)
        const cx = x + w / 2
        const cz = z + d / 2
        const hidden = keepOut && Math.hypot(cx, cz - keepOut.z) < keepOut.r + Math.max(w, d) / 2
        if (!hidden && w > 3) {
          const y = groundAt(landmark, cx, cz)
          const floors = 1 + Math.floor(random() * Math.max(1, landmark.floors))
          const h = floors * 3.4
          const colour = tone(pick(HOUSE), 0.06)
          batch.box('paint', origin, { w: w - 0.6, h: h + 1, d: d - 0.6, x: cx, z: cz, y: y - 1 + (h + 1) / 2 }, colour)
          batch.box('paint', origin, { w: w - 0.4, h: 0.6, d: d - 0.4, x: cx, z: cz, y: y + h + 0.3 }, tone(LIMESTONE[0], 0.05))
        }
        x += w + 0.6
      }
      z += d + 2.5 // ruelle
    }

    if (keepOut) maidenTower(landmark, origin, keepOut.z)
  }

  // Tour de la Vierge : cylindre de 16,5 m de diamètre et 29,5 m de haut (Wikidata Q842822, Wikipédia), assises
  // alternées claires et sombres, contrefort plein (posé vers la piste, direction réelle [À FOURNIR]).
  function maidenTower(landmark, origin, z) {
    const y = groundAt(landmark, 0, z)
    const radius = 16.5 / 2
    const height = 29.5
    const band = 1.6
    const bottom = y - FOUNDATION - 1
    batch.add('paint', made(new THREE.CylinderGeometry(radius, radius, y - bottom, 28)), origin, { z, y: (bottom + y) / 2 }, tone(MAIDEN[0]))
    for (let level = 0, k = 0; level < height; level += band, k += 1) {
      const h = Math.min(band, height - level)
      const r = radius - (level / height) * 0.5 // léger fruit
      batch.add('paint', made(new THREE.CylinderGeometry(r - 0.03, r, h, 28)), origin, { z, y: y + level + h / 2 }, tone(MAIDEN[k % 2]))
    }
    // Contrefort : un éperon plein, un peu moins haut que la tour.
    const spur = { w: 8, d: 6, h: height - 1.2 }
    batch.box('paint', origin, { w: spur.w, h: spur.h + 1, d: spur.d + 2, x: 0, z: z - radius - spur.d / 2 + 1, y: y - 1 + (spur.h + 1) / 2 }, tone(MAIDEN[0]))
    batch.box('paint', origin, { w: spur.w + 0.4, h: 0.5, d: spur.d + 2.4, x: 0, z: z - radius - spur.d / 2 + 1, y: y + spur.h + 0.25 }, tone(MAIDEN[1]))
    // Parapet du sommet et fenêtres étroites.
    batch.add('paint', made(new THREE.CylinderGeometry(radius - 0.2, radius - 0.5, 1, 28, 1, true)), origin, { z, y: y + height + 0.5 }, tone(MAIDEN[1]))
    for (const level of [9, 16, 23]) batch.box('paint', origin, { w: 0.6, h: 1.4, d: 0.3, x: radius * 0.7, z: z - radius * 0.7, y: y + level, tiltY: Math.PI / 4 }, tone(LIMESTONE_DARK))
  }

  // Boulevard du bord de mer : pelouses, une promenade le long de la rue, une allée plus loin, des arbres et des
  // réverbères. La mer, au-delà, n'est pas dessinée (changement partagé).
  function boulevard(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const front = -depth / 2
    const half = length / 2
    const promenade = { from: front + 1, to: front + 7 }
    const alley = { from: front + 34, to: front + 38 }
    for (let x = -half; x < half; x += 10) {
      const w = Math.min(10, half - x)
      const y = groundAt(landmark, x + w / 2, 0)
      batch.box('ground', origin, { w, h: 0.4, d: depth - 1, x: x + w / 2, z: 0, y: y - 0.14 }, tone(LAWN, 0.08))
      for (const path of [promenade, alley]) {
        batch.box('ground', origin, { w, h: 0.4, d: path.to - path.from, x: x + w / 2, z: (path.from + path.to) / 2, y: y - 0.1 }, tone(PAVING, 0.04))
      }
    }
    for (let x = -half + 4; x < half; x += 20) {
      const y = groundAt(landmark, x, promenade.from + 0.5)
      batch.box('paint', origin, { w: 0.18, h: 4.6, d: 0.18, x, z: promenade.from + 0.5, y: y + 2.3 }, tone(LAMP))
      batch.box('paint', origin, { w: 0.5, h: 0.35, d: 0.5, x, z: promenade.from + 0.5, y: y + 4.7 }, tone(LAMP))
    }
    // Arbres : par rangées irrégulières, hors des allées.
    for (let lz = front + 9; lz < depth / 2 - 2; lz += 6 + random() * 4) {
      if (lz > alley.from - 2 && lz < alley.to + 2) continue
      for (let x = -half + 3 + random() * 6; x < half - 2; x += 7 + random() * 7) {
        tree(origin, x, lz + (random() - 0.5) * 2, groundAt(landmark, x, lz), 0.85 + random() * 0.6)
      }
    }
  }

  // Maison du gouvernement : grand corps de 7 étages, avant-corps central de 10 étages couronné de deux gradins,
  // pavillons d'angle de 8 étages. Silhouette : jugement de Claude, photo [À FOURNIR].
  function government(landmark) {
    const { length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const base = low - FOUNDATION
    const wall = tone(GOVERNMENT, 0.03)
    body(origin, { length: length - 30, depth: depth - 6, floors: floors - 3, base, high, wall, offsetZ: 3 })
    for (const side of [-1, 1]) body(origin, { length: 15, depth, floors: floors - 2, base, high, wall, offsetX: side * (length / 2 - 7.5) })
    const top = body(origin, { length: length * 0.3, depth: depth - 2, floors, base, high, wall, offsetZ: 1 })
    batch.box('facade', origin, { w: length * 0.2, h: 2 * kit.BAY, d: depth * 0.5, y: top + kit.BAY }, wall, kit.BAY)
    batch.box('paint', origin, { w: length * 0.1, h: kit.BAY * 1.5, d: depth * 0.25, y: top + 2 * kit.BAY + 0.75 * kit.BAY }, wall)
  }

  // Flame Towers : trois tours en flamme (plan en goutte, qui s'amincit et penche vers sa pointe). Hauteurs de
  // Wikipédia (182, 165, 161 m) ; plan, pente et teinte : jugement de Claude. Écrans éteints. Chaque tour reste dans
  // l'emprise (150 × 130 m) quelle que soit son orientation : centre à 32 m au plus du milieu, 42 m de rayon utile.
  function flameGeometry(radius, height, lean) {
    const around = 24
    const levels = 16
    const positions = []
    const indices = []
    for (let j = 0; j <= levels; j += 1) {
      const t = j / levels
      // A : se referme en pointe aux deux tiers (flèche) ; B : reste large plus haut, pointe courte et penchée (flamme).
      const scale = Math.max(0.02, CHOICE === 'B' ? 1 - t ** 5 : 1 - t ** 3.2)
      const shift = lean * radius * t ** 1.8
      for (let i = 0; i < around; i += 1) {
        const a = (i / around) * Math.PI * 2
        const r = radius * scale * (0.62 + 0.38 * Math.cos(a)) // goutte : arrondie côté +x, effilée côté -x
        positions.push(Math.cos(a) * r + shift, t * height, Math.sin(a) * r * 0.8)
      }
    }
    const apex = positions.length / 3
    positions.push(lean * radius * 1.05, height * 1.02, 0)
    for (let j = 0; j < levels; j += 1) {
      for (let i = 0; i < around; i += 1) {
        const a = j * around + i
        const b = j * around + ((i + 1) % around)
        indices.push(a, a + around, b, b, a + around, b + around)
      }
    }
    for (let i = 0; i < around; i += 1) indices.push(levels * around + i, apex, levels * around + ((i + 1) % around))
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((positions.length / 3) * 2).fill(0), 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return made(geometry.toNonIndexed())
  }

  function flames(landmark) {
    const { low } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const base = low - FOUNDATION
    const towers = [
      { x: -32, z: 20, height: 182, radius: 27, turn: 0.3 },
      { x: 4, z: -22, height: 165, radius: 25, turn: 2.4 },
      { x: 32, z: 22, height: 161, radius: 25, turn: 4.4 },
    ]
    for (const spot of towers) {
      batch.add('bakouGlass', flameGeometry(spot.radius * (CHOICE === 'B' ? 1.15 : 1), spot.height, CHOICE === 'B' ? 0.9 : 0.55), origin, { x: spot.x, z: spot.z, y: base, tiltY: spot.turn }, tone(GLASS, 0.05))
    }
    batch.box('paint', origin, { w: landmark.length - 4, h: 3, d: landmark.depth - 4, y: base + 1.5 }, tone('#9a958a'))
  }

  return { rampart, boulevard, government, flames }
}
