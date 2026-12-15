// Détails communs des tribunes (2026-12-15, « plus de détail partout », immeubles et sol d'abord, puis tunnel et
// tribunes) : sièges un par un, main courante des escaliers, vomitoires, projecteurs et haut-parleurs sous le toit,
// piliers au dos. Tout passe par le lot (components/drive-batch.js) du dessin appelant, sous les noms de matières qu'il
// donne. Repère local d'une tribune : x le long, y vers le haut, z vers l'arrière (la piste est du côté des z négatifs).

let seat = null

// Siège coque : assise (dessus et devant, qui descend jusqu'à `lift` m sous l'assise) et dossier incliné (devant et
// dos). 8 triangles : assez pour se lire de près, peu pour en poser des milliers.
function seatGeometry(THREE) {
  if (seat) return seat
  const half = 0.22
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const n = new THREE.Vector3()
  // Quadrilatère [x0, y, z] × 4, tourné vers `wanted` (inversé au besoin).
  const quad = (points, wanted) => {
    const [p0, p1, p2] = points.map((p) => new THREE.Vector3(...p))
    n.crossVectors(a.subVectors(p1, p0), b.subVectors(p2, p0)).normalize()
    const list = n.dot(new THREE.Vector3(...wanted)) < 0 ? [...points].reverse() : points
    if (n.dot(new THREE.Vector3(...wanted)) < 0) n.negate()
    const base = positions.length / 3
    list.forEach(([x, y, z], corner) => {
      positions.push(x, y, z)
      normals.push(n.x, n.y, n.z)
      uvs.push(corner === 1 || corner === 2 ? 1 : 0, corner >= 2 ? 1 : 0)
    })
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  // Le devant de l'assise descend d'une unité : l'appelant l'étire (échelle y) jusqu'au sol.
  quad([[-half, 0, -0.2], [half, 0, -0.2], [half, 0, 0.16], [-half, 0, 0.16]], [0, 1, 0])
  quad([[-half, -1, -0.2], [half, -1, -0.2], [half, 0, -0.2], [-half, 0, -0.2]], [0, 0, -1])
  quad([[-half, 0, 0.14], [half, 0, 0.14], [half, 0.42, 0.22], [-half, 0.42, 0.22]], [0, 0.2, -1])
  quad([[-half, 0, 0.17], [half, 0, 0.17], [half, 0.42, 0.25], [-half, 0.42, 0.25]], [0, -0.2, 1])
  seat = new THREE.BufferGeometry()
  seat.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  seat.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  seat.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  seat.setIndex(indices)
  return seat
}

export function createStandKit(THREE, batch, names) {
  const geometry = seatGeometry(THREE)
  // Le devant de l'assise est étiré jusqu'au sol : on garde une copie par hauteur.
  const lifted = new Map()
  const seatFor = (lift) => {
    const key = Math.round(lift * 100)
    if (!lifted.has(key)) {
      const made = geometry.clone()
      const position = made.attributes.position
      for (let i = 0; i < position.count; i += 1) if (position.getY(i) < -0.5) position.setY(i, -lift)
      lifted.set(key, made)
    }
    return lifted.get(key)
  }
  const faded = new THREE.Color()
  const sunlit = new THREE.Color('#e8e6df')

  return {
    // Une rangée de sièges entre `from` et `to` (x), assise à `y`, centrée en `z`. `skip` : intervalles [a, b] de x
    // laissés vides (escaliers, vomitoires). Quelques sièges passés au soleil, plus clairs.
    seats(origin, { y, z, from, to, spacing = 0.5, lift = 0.08, skip = [], colour, random }) {
      const shape = seatFor(lift)
      for (let x = from + spacing / 2; x < to; x += spacing) {
        if (skip.some(([a, b]) => x > a - 0.25 && x < b + 0.25)) continue
        const tint = random && random() < 0.06 ? faded.copy(colour).lerp(sunlit, 0.35) : colour
        batch.add(names.seat, shape, origin, { x, y, z }, tint)
      }
    },

    // Main courante au milieu d'un escalier, du bas `[y, z]` au haut `[y, z]` : poteaux tous les 2 rangs et barre.
    rail(origin, { x, from, to, colour, posts = 4 }) {
      const lift = 0.95
      batch.strut(names.metal, origin, x, [from[0] + lift, from[1]], [to[0] + lift, to[1]], 0.05, colour)
      for (let k = 0; k <= posts; k += 1) {
        const t = k / posts
        const y = from[0] + (to[0] - from[0]) * t
        const z = from[1] + (to[1] - from[1]) * t
        batch.box(names.metal, origin, { w: 0.05, h: lift, d: 0.05, x, y: y + lift / 2, z }, colour)
      }
    },

    // Vomitoire : ouverture sombre dans la contremarche, joues de béton et garde-corps au-dessus. `y` : sol de la
    // rangée du bas, `z` : nez de la marche où il débouche, `height` : hauteur de l'ouverture.
    vomitory(origin, { x, y, z, width = 2.4, height = 2, colour, steel, dark }) {
      batch.box(names.dark, origin, { w: width, h: height, d: 0.06, x, y: y + height / 2, z: z - 0.04 }, dark)
      for (const side of [-1, 1]) {
        batch.box(names.concrete, origin, { w: 0.2, h: height + 0.9, d: 1.4, x: x + side * (width / 2 + 0.1), y: y + (height + 0.9) / 2, z: z - 0.7 }, colour, 3)
      }
      batch.box(names.concrete, origin, { w: width + 0.4, h: 0.25, d: 0.3, x, y: y + height + 0.12, z: z - 0.05 }, colour, 3)
      batch.box(names.metal, origin, { w: width + 0.4, h: 0.05, d: 0.05, x, y: y + height + 1.05, z: z + 0.15 }, steel)
      for (const side of [-1, 1]) batch.box(names.metal, origin, { w: 0.05, h: 0.8, d: 0.05, x: x + side * (width / 2 + 0.15), y: y + height + 0.65, z: z + 0.15 }, steel)
    },

    // Sous le bord avant du toit : projecteurs tous les `every` m, un haut-parleur sur deux emplacements.
    roofFittings(origin, { from, to, y, z, every = 6, steel, lamp, dark }) {
      let k = 0
      for (let x = from + every / 2; x < to; x += every, k += 1) {
        batch.box(names.metal, origin, { w: 0.06, h: 0.35, d: 0.06, x, y: y - 0.17, z }, steel)
        batch.box(names.metal, origin, { w: 0.5, h: 0.32, d: 0.3, x, y: y - 0.45, z, tiltX: -0.5 }, steel)
        batch.box(names.lamp, origin, { w: 0.42, h: 0.03, d: 0.24, x, y: y - 0.6, z: z - 0.05, tiltX: -0.5 }, lamp)
        if (k % 2) batch.box(names.dark, origin, { w: 0.35, h: 0.5, d: 0.3, x: x + every / 2, y: y - 0.3, z, tiltX: -0.25 }, dark)
      }
    },

    // Dos de la tribune : piliers tous les `every` m et un bandeau en haut, pour que le mur vu de derrière ne soit pas
    // une plaque nue.
    backFrame(origin, { from, to, z, bottom, top, every = 5, colour }) {
      for (let x = from + every / 2; x < to; x += every) {
        batch.box(names.concrete, origin, { w: 0.5, h: top - bottom, d: 0.35, x, y: (bottom + top) / 2, z: z + 0.17 }, colour, 3)
      }
      batch.box(names.concrete, origin, { w: to - from, h: 0.5, d: 0.4, x: (from + to) / 2, y: top - 0.25, z: z + 0.2 }, colour, 3)
    },
  }
}

