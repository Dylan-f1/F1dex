// Monaco v2, en essai seulement (?monaco=…, lib/monaco-v2.js) : le Rocher de Monaco-Ville et sa vieille ville, les
// arbres de rue, les protections jaunes et orange. Positions et formes : lib/monaco-v2-relief.js. Sans l'essai (ou
// hors de Monaco), rien n'est créé. Aucune emprise solide : la conduite ne change pas.

import { cityPalette } from '@/lib/circuit-setting'
import { CITY } from '@/lib/city-layout'
import { getSurroundings } from '@/lib/monaco-surroundings'
import { PROTECTION_BLOCK, getRocher, protections, streetTrees } from '@/lib/monaco-v2-relief'
import { seededRandom } from '@/lib/noise'
import { getTerrain } from '@/lib/terrain'
import { createBatch } from './drive-batch'
import { facadeAtlasTexture } from './drive-textures'

const REACH = 900 // m : au-delà, arbres et protections ne sont plus dessinés (comme la ville)

// Couleurs relevées à l'œil sur les photos Commons (CC0) du Rocher et de Noghès : calcaire clair, maquis vert sombre,
// pins plus clairs ; protections jaune et orange. Jugement de Claude.
const ROCK = { stone: '#b9ae97', scrub: '#5a6b3f', top: '#7d8a5a' }
const TREE = { trunk: '#6b5a48', pin: '#4f6a3a', plane: '#5f7d3e', cypress: '#34482c' }
const GUARD = { yellow: '#e8c41c', orange: '#e2671d' }
const OLD_TOWN = ['#e3c28f', '#e7b28f', '#d9a074', '#eddcb8', '#d8b27c']

export function buildMonacoV2(THREE, road, resources) {
  const group = new THREE.Group()
  const rocher = getRocher(road)
  const trees = streetTrees(road)
  const guards = protections(road)
  if (!rocher && trees.length === 0 && guards.length === 0) return { group, update() {} }
  const terrain = getTerrain(road)
  const groundY = (x, z) => terrain?.surface(x, z) ?? 0
  const keep = (made) => {
    resources.push(made)
    return made
  }
  const colour = (hex) => new THREE.Color(hex)
  const near = []

  if (rocher) buildRocher(THREE, road, rocher, groundY, group, keep, resources)

  if (trees.length) {
    const batch = createBatch(THREE)
    const crown = keep(new THREE.IcosahedronGeometry(1, 1))
    const cone = keep(new THREE.ConeGeometry(1, 1, 8))
    const trunk = keep(new THREE.CylinderGeometry(0.5, 0.6, 1, 6))
    const shapes = { made: new Map(), keep }
    for (const tree of trees) {
      // Le pied du tronc est au niveau du trottoir, donc de la chaussée (jamais sous le sol).
      const origin = { x: tree.x, y: Math.max(groundY(tree.x, tree.z), levelNear(road, tree.s)), z: tree.z, rotation: tree.heading }
      const k = tree.scale
      if (tree.kind === 'pin') {
        // Pin parasol : fût haut et nu, couronne large et plate (photos Sainte-Dévote, Noghès).
        scaleAdd(shapes, batch, 'trunk-scaled', trunk, origin, [0.45 * k, 9 * k, 0.45 * k], { y: 4.5 * k }, colour(TREE.trunk))
        scaleAdd(shapes, batch, 'leaves', crown, origin, [5.5 * k, 1.8 * k, 5 * k], { y: 9.6 * k, z: 0 }, colour(TREE.pin))
      } else if (tree.kind === 'plane') {
        // Grand arbre à couronne large (Mirabeau ; espèce non vérifiée).
        scaleAdd(shapes, batch, 'trunk-scaled', trunk, origin, [0.6 * k, 6 * k, 0.6 * k], { y: 3 * k }, colour(TREE.trunk))
        scaleAdd(shapes, batch, 'leaves', crown, origin, [5 * k, 4.2 * k, 5 * k], { y: 8.5 * k }, colour(TREE.plane))
      } else {
        // Cyprès : fuseau sombre et serré (Noghès).
        scaleAdd(shapes, batch, 'trunk-scaled', trunk, origin, [0.3, 1.2, 0.3], { y: 0.6 }, colour(TREE.trunk))
        scaleAdd(shapes, batch, 'leaves', cone, origin, [1.4 * k, 11 * k, 1.4 * k], { y: 6.3 * k }, colour(TREE.cypress))
      }
    }
    const bark = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))
    const leaves = keep(new THREE.MeshStandardMaterial({ name: 'feuillage', vertexColors: true, roughness: 0.9, flatShading: true }))
    const part = new THREE.Group()
    batch.build(part, { 'trunk-scaled': { material: bark, cast: true }, leaves: { material: leaves, cast: true } }, resources)
    group.add(part)
    near.push(...part.children)
  }

  if (guards.length) {
    const batch = createBatch(THREE)
    const { length, depth, height } = PROTECTION_BLOCK
    for (const block of guards) {
      // Posées sur le sol réel s'il est plus haut que la piste (talus derrière la glissière, épingle), comme la glissière.
      const origin = { x: block.x, y: Math.max(levelNear(road, block.s), groundY(block.x, block.z)), z: block.z, rotation: block.heading }
      batch.box('guard', origin, { w: length - 0.04, h: height, d: depth, y: height / 2 }, colour(GUARD[block.colour]))
    }
    const material = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }))
    const part = new THREE.Group()
    batch.build(part, { guard: { material, cast: false, receive: false } }, resources)
    group.add(part)
    near.push(...part.children)
  }

  for (const mesh of near) mesh.geometry.computeBoundingSphere()
  return {
    group,
    update(camera) {
      for (const mesh of near) mesh.visible = camera.position.distanceTo(mesh.geometry.boundingSphere.center) - mesh.geometry.boundingSphere.radius < REACH
    },
  }
}

// Hauteur de la piste au point le plus proche de l'abscisse `s` (le trottoir est au niveau de la chaussée).
function levelNear(road, s) {
  const count = road.points.length
  const index = ((Math.round(s / road.spacing) % count) + count) % count
  return road.relief?.heights[index] ?? 0
}

// Ajoute une géométrie mise à l'échelle (la boîte à pièces n'étire que ses boîtes). `shapes` : copies faites pour ce
// décor, libérées avec lui.
function scaleAdd(shapes, batch, material, geometry, origin, [sx, sy, sz], part, colour) {
  const key = `${geometry.uuid}|${sx.toFixed(2)}|${sy.toFixed(2)}|${sz.toFixed(2)}`
  if (!shapes.made.has(key)) shapes.made.set(key, shapes.keep(geometry.clone().scale(sx, sy, sz)))
  batch.add(material, shapes.made.get(key), origin, part, colour)
}

// Le Rocher : un relief en mailles de ROCHER.cell m, falaise de calcaire là où ça monte vite, maquis ailleurs ; dessus,
// la vieille ville en petits pâtés bas (3 à 5 étages : jugement d'après les photos), et le palais à l'ouest (Wikidata
// Q1164788 le met à l'ouest de Monaco-Ville ; volume : jugement de Claude, plan [À FOURNIR]).
function buildRocher(THREE, road, rocher, groundY, group, keep, resources) {
  const around = getSurroundings(road)
  const water = around?.waterLevel ?? 0
  const { bounds, cell, height } = rocher
  const columns = Math.ceil((bounds.maxX - bounds.minX) / cell) + 1
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / cell) + 1
  const heights = new Float32Array(columns * rows)
  const bases = new Float32Array(columns * rows)
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = bounds.minX + column * cell
      const z = bounds.minZ + row * cell
      heights[row * columns + column] = height(x, z)
      bases[row * columns + column] = Math.max(groundY(x, z), water)
    }
  }
  const positions = []
  const colours = []
  const indices = []
  const stone = new THREE.Color(ROCK.stone)
  const scrub = new THREE.Color(ROCK.scrub)
  const top = new THREE.Color(ROCK.top)
  const tint = new THREE.Color()
  const vertexOf = new Map()
  const vertex = (column, row) => {
    const key = row * columns + column
    if (vertexOf.has(key)) return vertexOf.get(key)
    const h = heights[key]
    positions.push(bounds.minX + column * cell, bases[key] + h - (h < 0.5 ? 1.5 : 0), bounds.minZ + row * cell)
    // Pente : écart de hauteur avec les voisins. Raide = calcaire, doux en haut = maquis clair, doux en bas = maquis.
    const at = (c, r) => heights[Math.min(rows - 1, Math.max(0, r)) * columns + Math.min(columns - 1, Math.max(0, c))]
    const slope = Math.max(Math.abs(at(column + 1, row) - at(column - 1, row)), Math.abs(at(column, row + 1) - at(column, row - 1))) / (2 * cell)
    const noise = Math.sin(column * 1.7 + row * 2.3) * 0.5 + 0.5
    // Falaise couverte de végétation (photos Commons Piscine, Rascasse) : le calcaire n'affleure que sur les pentes les plus
    // raides, par plaques.
    tint.copy(h > 45 ? top : scrub).lerp(stone, Math.min(0.85, Math.max(0, (slope - 1.4) * 0.9 + (noise - 0.5) * 0.6)))
    colours.push(tint.r, tint.g, tint.b)
    vertexOf.set(key, positions.length / 3 - 1)
    return vertexOf.get(key)
  }
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const corners = [[column, row], [column + 1, row], [column, row + 1], [column + 1, row + 1]]
      if (corners.every(([c, r]) => heights[r * columns + c] < 0.5)) continue
      const [a, b, c, d] = corners.map(([cc, rr]) => vertex(cc, rr))
      indices.push(a, c, b, b, c, d)
    }
  }
  const geometry = keep(new THREE.BufferGeometry())
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })))
  mesh.receiveShadow = true
  group.add(mesh)

  // Vieille ville sur le plateau, et le palais au bout ouest.
  const random = seededRandom('rocher:vieille-ville')
  const batch = createBatch(THREE)
  const palette = cityPalette(road)
  const facade = keep(facadeAtlasTexture(THREE)) // 4 × 4 travées toutes différentes (2026-12-16)
  const flat = (x, z, half) => [[-half, -half], [half, -half], [-half, half], [half, half], [0, 0]].every(([a, b]) => height(x + a, z + b) > 48)
  let west = null
  for (let x = bounds.minX; x <= bounds.maxX; x += 24) {
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 20) {
      const px = x + (random() - 0.5) * 6
      const pz = z + (random() - 0.5) * 6
      if (!flat(px, pz, 12)) continue
      if (!west || px < west.x) west = { x: px, z: pz }
      const floors = 3 + Math.floor(random() * 3)
      const h = floors * CITY.bay + 1
      const base = Math.max(groundY(px, pz), water) + height(px, pz) - 1.5
      batch.box('town', { x: px, y: base, z: pz, rotation: 16 * (Math.PI / 180) + (random() - 0.5) * 0.2 }, { w: 14 + random() * 6, h, d: 10 + random() * 4, y: h / 2 }, new THREE.Color(OLD_TOWN[Math.floor(random() * OLD_TOWN.length)]).lerp(new THREE.Color(palette.walls[0]), 0.1), CITY.bay, [Math.floor(Math.abs(px)) % 4, Math.floor(Math.abs(pz)) % 4])
    }
  }
  if (west) {
    const base = Math.max(groundY(west.x, west.z), water) + height(west.x, west.z) - 1.5
    batch.box('town', { x: west.x, y: base, z: west.z, rotation: 16 * (Math.PI / 180) }, { w: 70, h: 14, d: 40, y: 7 }, new THREE.Color('#e9d9b4'), CITY.bay)
  }
  const town = new THREE.Group()
  batch.build(town, { town: { material: keep(new THREE.MeshStandardMaterial({ map: facade, vertexColors: true, roughness: 0.92 })) } }, resources)
  group.add(town)
}
