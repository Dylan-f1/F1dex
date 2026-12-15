// Immeubles d'un circuit de ville : des façades à fenêtres et volets, un rez-de-chaussée voûté, des toits de tuiles ou
// en terrasse. Les emprises viennent de lib/city-layout.js (via getScenery) et ce sont elles qui arrêtent la voiture :
// rien ne dépasse au sol. Pièces réunies par matière et par case de terrain, cases lointaines non dessinées.

import { getScenery } from '@/lib/circuit-scenery'
import { cityPalette } from '@/lib/circuit-setting'
import { CITY } from '@/lib/city-layout'
import { seededRandom } from '@/lib/noise'
import { getTerrain } from '@/lib/terrain'
import { createBatch } from './drive-batch'
import { lightWindows } from './drive-night'
import { facadeTexture, shopTexture, towerTexture } from './drive-textures'

const REACH = 800 // m : au-delà (moins le rayon de la case), les immeubles ne sont plus dessinés
const CORNICE = { height: 0.4, overhang: 0.28 }
const ROOF_PITCH = 0.42 // hauteur du faîtage / demi-profondeur
const FOUNDATION = 0.4 // m sous le point le plus bas de l'emprise
const GABLE_SHARE = 62 // % d'immeubles à toit de tuiles ; les autres ont un toit en terrasse (sauf `gables` de la ville)

// Toit à deux pans (le long de l'emprise) : pans et pignons, séparés pour que les pignons reprennent la couleur du mur.
function gableGeometries(THREE, length, depth, cache, resources) {
  const key = `${length}|${depth}`
  if (cache.has(key)) return cache.get(key)
  const rise = (depth / 2) * ROOF_PITCH
  const hx = length / 2 + 0.25
  const hz = depth / 2 + 0.25
  const make = (triangles) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(triangles.length * 2).fill(0), 2))
    geometry.computeVertexNormals()
    resources.push(geometry)
    return geometry
  }
  const slopes = make([
    [-hx, 0, -hz], [hx, 0, -hz], [hx, rise, 0],
    [-hx, 0, -hz], [hx, rise, 0], [-hx, rise, 0],
    [-hx, 0, hz], [hx, rise, 0], [hx, 0, hz],
    [-hx, 0, hz], [-hx, rise, 0], [hx, rise, 0],
  ])
  const inner = length / 2
  const gables = make([
    [-inner, 0, -depth / 2], [-inner, rise * 0.95, 0], [-inner, 0, depth / 2],
    [inner, 0, -depth / 2], [inner, 0, depth / 2], [inner, rise * 0.95, 0],
  ])
  const made = { slopes, gables, rise }
  cache.set(key, made)
  return made
}

export function buildCity(THREE, road, resources) {
  const group = new THREE.Group()
  const { city } = getScenery(road)
  if (city.length === 0) return { group, update() {} }
  const terrain = getTerrain(road)
  const groundY = (x, z) => terrain?.surface(x, z) ?? 0
  const palette = cityPalette(road)
  const random = seededRandom(`ville:${road.key}`)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const batch = createBatch(THREE)
  const gables = new Map()

  // Ville de tours (Singapour, Las Vegas, Djeddah) : mur-rideau vitré du rez-de-chaussée au toit.
  const towers = palette.style === 'tower'
  const facade = towers ? towerTexture(THREE) : facadeTexture(THREE)
  const shop = towers ? facade : shopTexture(THREE)
  const gableShare = palette.gables ?? GABLE_SHARE
  resources.push(...new Set([facade, shop]))
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial({ vertexColors: true, ...settings })
    resources.push(made)
    return made
  }
  const materials = {
    facade: { material: material({ map: facade, roughness: 0.92 }), cast: true },
    shop: { material: material({ map: shop, roughness: 0.92 }), cast: true },
    roof: { material: material({ roughness: 0.82, side: THREE.DoubleSide }), cast: true },
    paint: { material: material({ roughness: 0.85 }), cast: true },
  }
  // De nuit (`night` du circuit, lib/night.js) : une partie des fenêtres s'allume. Sinon rien ne change.
  lightWindows(THREE, road, materials.facade.material, towers ? 'tower' : 'facade', resources)
  lightWindows(THREE, road, materials.shop.material, towers ? 'tower' : 'shop', resources)
  const tone = new THREE.Color()
  const flat = new THREE.Color('#9d978c')

  for (const building of city) {
    if (building.landmark) continue // les repères ont leur propre dessin (drive-landmarks.js)
    const { x, z, rotation, length, depth, floors } = building
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    // Sol sous l'emprise : l'immeuble s'enfonce jusqu'au point le plus bas et monte depuis le plus haut.
    let low = Infinity
    let high = -Infinity
    for (const [along, out] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const y = groundY(x + (along * length * cos + out * depth * sin) / 2, z + (-along * length * sin + out * depth * cos) / 2)
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
    const origin = { x, y: 0, z, rotation }
    tone.set(pick(floors > 9 ? palette.tall : palette.walls)).multiplyScalar(0.93 + random() * 0.12)
    const base = low - FOUNDATION
    const groundFloor = high + CITY.bay
    // Rez-de-chaussée (et soubassement si le sol monte), puis les étages.
    batch.box('shop', origin, { w: length, h: groundFloor - base, d: depth, y: (base + groundFloor) / 2 }, tone, CITY.bay)
    const upper = (floors - 1) * CITY.bay
    batch.box('facade', origin, { w: length, h: upper, d: depth, y: groundFloor + upper / 2 }, tone, CITY.bay)
    const top = groundFloor + upper
    const cornice = tone.clone().multiplyScalar(0.9)
    batch.box('paint', origin, { w: length + CORNICE.overhang * 2, h: CORNICE.height, d: depth + CORNICE.overhang * 2, y: top + CORNICE.height / 2 }, cornice)
    const roofBase = top + CORNICE.height
    if (building.seed % 100 < gableShare) {
      const geometry = gableGeometries(THREE, length, depth, gables, resources)
      batch.add('roof', geometry.slopes, origin, { y: roofBase }, new THREE.Color(pick(palette.roofs)))
      batch.add('paint', geometry.gables, origin, { y: roofBase }, tone)
    } else {
      // Toit en terrasse : acrotère et un local technique.
      batch.box('paint', origin, { w: length, h: 0.12, d: depth, y: roofBase + 0.06 }, flat)
      for (const edge of [-1, 1]) {
        batch.box('paint', origin, { w: length, h: 0.7, d: 0.2, y: roofBase + 0.35, z: edge * (depth / 2 - 0.1) }, cornice)
        batch.box('paint', origin, { w: 0.2, h: 0.7, d: depth, x: edge * (length / 2 - 0.1), y: roofBase + 0.35 }, cornice)
      }
      batch.box('paint', origin, { w: Math.min(4, length * 0.35), h: 2.4, d: Math.min(4, depth * 0.4), x: length * 0.15, y: roofBase + 1.2, z: -depth * 0.1 }, cornice)
    }
  }

  batch.build(group, materials, resources)
  const spheres = group.children.map((mesh) => {
    mesh.geometry.computeBoundingSphere()
    return { mesh, sphere: mesh.geometry.boundingSphere }
  })
  return {
    group,
    update(camera) {
      for (const { mesh, sphere } of spheres) mesh.visible = camera.position.distanceTo(sphere.center) - sphere.radius < REACH
    },
  }
}
