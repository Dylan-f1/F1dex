// Port de Monaco : l'eau, le quai de béton avec ses bornes et ses lampadaires, les pontons et les yachts amarrés.
// Tout vient de lib/harbour.js (qui décide aussi du sol creusé, voir lib/terrain.js). Rien n'est dessiné hors de
// Monaco. L'eau est un plan unique, animé par le seul décalage de sa texture ; les yachts (forme : lib/yachts.js) sont
// réunis par matière (components/drive-batch.js) et n'arrêtent pas la voiture : elle ne peut pas aller jusque-là.

import { HARBOUR, getHarbour } from '@/lib/harbour'
import { seededRandom } from '@/lib/noise'
import { yachtParts } from '@/lib/yachts'
import { createBatch } from './drive-batch'
import { concreteTexture, waterTexture } from './drive-textures'

const DECK_FROM = 7.9 // m de l'axe : le quai commence au bord du vibreur
const WATER_TILE = 30 // m par répétition de la texture de l'eau
const WALL_BELOW = 2.6 // m sous l'eau : le pied du quai
const HULL_COLOURS = ['#f4f2ec', '#f4f2ec', '#f4f2ec', '#ebe7dc', '#1f2c46', '#3a3f48', '#cdd5dc']
const WHITE = '#f7f6f1'
const GLASS = '#1a232d'
const POSTS = { bollardEvery: 14, lampEvery: 42 }

// Remet les triangles dans le sens qui regarde le ciel (la triangulation ne le garantit pas) : sans cela, un matériau
// à double face les éclaire par en dessous et l'eau paraît noire.
function facingUp(positions, indices) {
  const turned = []
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]]
    const up = (positions[b * 3 + 2] - positions[a * 3 + 2]) * (positions[c * 3] - positions[a * 3]) - (positions[b * 3] - positions[a * 3]) * (positions[c * 3 + 2] - positions[a * 3 + 2])
    turned.push(...(up >= 0 ? [a, b, c] : [a, c, b]))
  }
  return turned
}

// Géométrie à faces plates (non indexée, normales par face) à partir d'une liste de triangles [[x, y, z] × 3].
function flatGeometry(THREE, triangles, resources) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(triangles.length * 6).fill(0), 2))
  geometry.computeVertexNormals()
  resources.push(geometry)
  return geometry
}

// Coque profilée : sections de la poupe à l'étrave, pont qui remonte vers l'avant, fond en V.
function shapedHull(THREE, hull, cache, resources) {
  const key = ['coque', hull.length, hull.beam.toFixed(2), hull.aft.toFixed(2), hull.bow.toFixed(2), hull.entry, hull.stern].join('|')
  if (cache.has(key)) return cache.get(key)
  const half = hull.length / 2
  const entryX = half - hull.length * hull.entry
  const stations = 10
  const sections = []
  for (let i = 0; i <= stations; i += 1) {
    const x = -half + (hull.length * i) / stations
    const t = (x + half) / hull.length
    const width = x <= entryX
      ? (hull.beam / 2) * (hull.stern + (1 - hull.stern) * Math.min(1, (x + half) / Math.max(1, entryX + half) * 1.6))
      : (hull.beam / 2) * Math.max(0, 1 - ((x - entryX) / (half - entryX)) ** 1.7)
    const top = hull.aft + (hull.bow - hull.aft) * t * t
    const keel = -hull.below * (i === stations ? 0.2 : 1)
    // Section : bord gauche du pont, bouchain, quille, bouchain, bord droit.
    sections.push([[x, top, -width], [x, keel * 0.55, -width * 0.86], [x, keel, 0], [x, keel * 0.55, width * 0.86], [x, top, width]])
  }
  const triangles = []
  for (let i = 0; i < stations; i += 1) {
    const [a, b] = [sections[i], sections[i + 1]]
    for (let k = 0; k < 4; k += 1) triangles.push([a[k], b[k], a[k + 1]], [a[k + 1], b[k], b[k + 1]])
    triangles.push([a[0], a[4], b[0]], [b[0], a[4], b[4]]) // pont
  }
  const stern = sections[0]
  for (let k = 1; k < 4; k += 1) triangles.push([stern[0], stern[k + 1], stern[k]]) // tableau arrière
  const geometry = flatGeometry(THREE, triangles, resources)
  cache.set(key, geometry)
  return geometry
}

// Étage à face avant inclinée : un prisme de `aft` à `fore` (le haut de la face avant recule de `rake`).
function wedge(THREE, block, cache, resources) {
  const key = ['etage', block.aft, block.fore, block.rake, block.width, block.height].map((value) => (typeof value === 'number' ? value.toFixed(2) : value)).join('|')
  if (cache.has(key)) return cache.get(key)
  const w = block.width / 2
  const h = block.height
  const p = {
    a0: [block.aft, 0, -w], a1: [block.aft, 0, w], a2: [block.aft, h, w], a3: [block.aft, h, -w],
    f0: [block.fore, 0, -w], f1: [block.fore, 0, w], f2: [block.fore - block.rake, h, w], f3: [block.fore - block.rake, h, -w],
  }
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]]
  const triangles = [
    ...quad(p.a0, p.a1, p.a2, p.a3), // arrière
    ...quad(p.f0, p.f3, p.f2, p.f1), // avant incliné
    ...quad(p.a3, p.a2, p.f2, p.f3), // dessus
    ...quad(p.a0, p.f0, p.f1, p.a1), // dessous
    ...quad(p.a1, p.f1, p.f2, p.a2), // flanc droit
    ...quad(p.a0, p.a3, p.f3, p.f0), // flanc gauche
  ]
  const geometry = flatGeometry(THREE, triangles, resources)
  cache.set(key, geometry)
  return geometry
}

export function buildHarbour(THREE, road, resources) {
  const group = new THREE.Group()
  const harbour = getHarbour(road)
  if (!harbour) return { group, update() {} }
  const { waterLevel } = harbour
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial(settings)
    resources.push(made)
    return made
  }

  // --- L'eau : un plan triangulé sur le contour du bassin, rallongé sous les berges du fond.
  const water = waterTexture(THREE)
  const concrete = concreteTexture(THREE)
  resources.push(water, concrete)
  const contour = harbour.waterPolygon.map(([x, z]) => new THREE.Vector2(x, z))
  const faces = THREE.ShapeUtils.triangulateShape(contour, [])
  const surface = new THREE.BufferGeometry()
  const surfacePositions = contour.flatMap((point) => [point.x, waterLevel, point.y])
  surface.setAttribute('position', new THREE.Float32BufferAttribute(surfacePositions, 3))
  surface.setAttribute('normal', new THREE.Float32BufferAttribute(contour.flatMap(() => [0, 1, 0]), 3))
  surface.setAttribute('uv', new THREE.Float32BufferAttribute(contour.flatMap((point) => [point.x / WATER_TILE, point.y / WATER_TILE]), 2))
  surface.setIndex(facingUp(surfacePositions, faces.flat()))
  resources.push(surface)
  const sea = new THREE.Mesh(surface, material({ map: water, roughness: 0.2, metalness: 0.05, side: THREE.FrontSide }))
  sea.receiveShadow = true
  group.add(sea)

  // --- Le quai : une dalle de béton du vibreur au bord, et le mur qui descend dans l'eau.
  const ground = harbour.quay
  const deck = []
  const deckUv = []
  const wall = []
  const wallUv = []
  const deckIndices = []
  const wallIndices = []
  ground.forEach((point, index) => {
    const inner = [point.x - point.out[0] * (HARBOUR.quay - DECK_FROM), point.z - point.out[1] * (HARBOUR.quay - DECK_FROM)]
    const along = point.s / 5
    deck.push(inner[0], point.top, inner[1], point.x, point.top, point.z)
    deckUv.push(along, 0, along, (HARBOUR.quay - DECK_FROM) / 5)
    const bottom = waterLevel - WALL_BELOW
    wall.push(point.x, point.top, point.z, point.x, bottom, point.z)
    wallUv.push(along, 0, along, (point.top - bottom) / 5)
    if (index > 0) {
      const a = (index - 1) * 2
      const b = index * 2
      deckIndices.push(a, b, a + 1, a + 1, b, b + 1)
      wallIndices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  })
  const strip = (positions, uvs, indices, up) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(up ? facingUp(positions, indices) : indices)
    geometry.computeVertexNormals()
    if (up) {
      // La dalle regarde le ciel quel que soit le sens des triangles.
      const normal = geometry.attributes.normal
      for (let i = 0; i < normal.count; i += 1) normal.setXYZ(i, 0, 1, 0)
    }
    resources.push(geometry)
    return geometry
  }
  const stone = material({ map: concrete, color: '#a9a499', roughness: 0.95, side: THREE.DoubleSide })
  const wallStone = material({ map: concrete, color: '#7f858a', roughness: 0.95, side: THREE.DoubleSide })
  const deckMesh = new THREE.Mesh(strip(deck, deckUv, deckIndices, true), stone)
  deckMesh.receiveShadow = true
  const wallMesh = new THREE.Mesh(strip(wall, wallUv, wallIndices, false), wallStone)
  wallMesh.receiveShadow = true
  group.add(deckMesh, wallMesh)

  // --- Pièces réunies : pontons, bornes, lampadaires, yachts.
  const batch = createBatch(THREE)
  const random = seededRandom(`port:${road.key}:rendu`)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const colour = new THREE.Color()
  const dark = new THREE.Color('#2b2f35')
  const lamp = new THREE.Color('#d9dde2')
  const hulls = new Map()
  const materials = {
    concrete: { material: material({ map: concrete, vertexColors: true, roughness: 0.95 }), cast: true },
    // Les coques et étages profilés sont des faces assemblées à la main : visibles des deux côtés.
    paint: { material: material({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }), cast: true },
    glass: { material: material({ vertexColors: true, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide }), cast: false },
    post: { material: material({ vertexColors: true, roughness: 0.7 }), cast: true },
  }
  const origin = (x, z, rotation, y = 0) => ({ x, y, z, rotation })

  for (const pier of harbour.piers) {
    const base = waterLevel - WALL_BELOW
    batch.box('concrete', origin(pier.x, pier.z, pier.rotation), { w: pier.length, h: pier.top - base, d: pier.depth, y: (pier.top + base) / 2 }, colour.set('#b4afa4'), 5)
    for (let along = POSTS.bollardEvery / 2; along < pier.length; along += POSTS.bollardEvery) {
      for (const side of [-1, 1]) {
        batch.box('post', origin(pier.x, pier.z, pier.rotation), { w: 0.4, h: 0.55, d: 0.4, x: along - pier.length / 2, y: pier.top + 0.27, z: side * (pier.depth / 2 - 0.4) }, dark)
      }
    }
  }
  // Bornes d'amarrage au bord du quai (entre deux points de la rive) et lampadaires de loin en loin.
  ground.forEach((point, index) => {
    const next = ground[index + 1]
    if (!next) return
    const heading = Math.atan2(-(next.z - point.z), next.x - point.x)
    if (index % Math.round(POSTS.bollardEvery / HARBOUR.step) === 0) {
      const edge = { x: point.x - point.out[0] * 0.5, z: point.z - point.out[1] * 0.5 }
      batch.box('post', origin(edge.x, edge.z, heading), { w: 0.4, h: 0.5, d: 0.4, y: point.top + 0.25 }, dark)
    }
    if (index % Math.round(POSTS.lampEvery / HARBOUR.step) === 0) {
      const spot = { x: point.x - point.out[0] * 1.6, z: point.z - point.out[1] * 1.6 }
      batch.box('post', origin(spot.x, spot.z, heading), { w: 0.14, h: 5.2, d: 0.14, y: point.top + 2.6 }, dark)
      batch.box('post', origin(spot.x, spot.z, heading), { w: 0.9, h: 0.14, d: 0.3, x: 0.3, y: point.top + 5.2 }, lamp)
    }
  })

  for (const boat of harbour.boats) {
    const rotation = boat.seed % 2 ? boat.rotation + Math.PI : boat.rotation
    const place = origin(boat.x, boat.z, rotation, waterLevel)
    const parts = yachtParts(boat)
    batch.add('paint', shapedHull(THREE, parts.hull, hulls, resources), place, {}, colour.set(pick(HULL_COLOURS)).clone())
    for (const block of parts.blocks) {
      const glass = block.kind === 'glass'
      batch.add(glass ? 'glass' : 'paint', wedge(THREE, block, hulls, resources), place, { y: block.bottom }, colour.set(glass ? GLASS : WHITE).clone())
    }
    for (const post of parts.posts) {
      // Arceau radar : deux montants réunis par une traverse.
      batch.box('post', place, { w: post.size, h: post.height, d: post.size, x: post.x, y: post.bottom + post.height / 2 }, colour.set(WHITE))
      batch.box('paint', place, { w: post.size * 2, h: post.size, d: boat.beam * 0.5, x: post.x, y: post.bottom + post.height }, colour.set(WHITE))
    }
  }

  batch.build(group, materials, resources)
  group.children.forEach((mesh) => {
    mesh.frustumCulled = true
  })

  return {
    group,
    // L'eau glisse doucement : un décalage de texture, rien d'autre à calculer.
    update(_view, time = performance.now() / 1000) {
      water.offset.set(time * 0.006, time * 0.004)
    },
  }
}
