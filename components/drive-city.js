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
import { ATLAS_SIZE, facadeAtlasTexture, roofTilesTexture, shopAtlasTexture, stoneAtlasTexture, stoneShopTexture, towerAtlasTexture } from './drive-textures'

const REACH = 800 // m : au-delà (moins le rayon de la case), les immeubles ne sont plus dessinés
const CORNICE = { height: 0.4, overhang: 0.28 }
const ROOF_PITCH = 0.42 // hauteur du faîtage / demi-profondeur
const FOUNDATION = 0.4 // m sous le point le plus bas de l'emprise
const GABLE_SHARE = 62 // % d'immeubles à toit de tuiles ; les autres ont un toit en terrasse (sauf `gables` de la ville)
const ROOF_TILE = 2.4 // m par répétition de l'image des tuiles

// Toit à deux pans (le long de l'emprise) : pans et pignons, séparés pour que les pignons reprennent la couleur du mur.
function gableGeometries(THREE, length, depth, cache, resources) {
  const key = `${length}|${depth}`
  if (cache.has(key)) return cache.get(key)
  const rise = (depth / 2) * ROOF_PITCH
  const hx = length / 2 + 0.25
  const hz = depth / 2 + 0.25
  // `uvOf` : coordonnées de l'image des tuiles d'un sommet (les pignons n'en ont pas besoin : zéro).
  const make = (triangles, uvOf = null) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvOf ? triangles.flatMap(uvOf) : new Array(triangles.length * 2).fill(0), 2))
    geometry.computeVertexNormals()
    resources.push(geometry)
    return geometry
  }
  const slopes = make([
    [-hx, 0, -hz], [hx, 0, -hz], [hx, rise, 0],
    [-hx, 0, -hz], [hx, rise, 0], [-hx, rise, 0],
    [-hx, 0, hz], [hx, rise, 0], [hx, 0, hz],
    [-hx, 0, hz], [-hx, rise, 0], [hx, rise, 0],
  ], ([x, , z]) => [x / ROOF_TILE, ((hz - Math.abs(z)) / hz) * (Math.hypot(hz, rise) / ROOF_TILE)]) // v : de l'égout au faîtage, le long du pan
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

  // Ville de tours (Singapour, Las Vegas, Djeddah) : mur-rideau vitré du rez-de-chaussée au toit. Ville de pierre
  // (`style: 'pierre'`, choix de Dylan du 2026-12-15 pour Singapour et Bakou) : pierre claire, hautes fenêtres sans volets,
  // corniches, rez-de-chaussée à bossages et haute vitrine.
  const towers = palette.style === 'tower'
  const stone = palette.style === 'pierre'
  // Façades en images de 4 × 4 travées toutes différentes (2026-12-15) ; chaque immeuble en montre une autre partie.
  const facade = towers ? towerAtlasTexture(THREE) : stone ? stoneAtlasTexture(THREE) : facadeAtlasTexture(THREE)
  const shop = towers ? facade : stone ? stoneShopTexture(THREE) : shopAtlasTexture(THREE)
  const gableShare = palette.gables ?? GABLE_SHARE
  const roofTiles = roofTilesTexture(THREE) // tuiles canal (2026-12-16) : les toits n'étaient qu'un aplat de couleur
  resources.push(...new Set([facade, shop, roofTiles]))
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial({ vertexColors: true, ...settings })
    resources.push(made)
    return made
  }
  const materials = {
    facade: { material: material({ map: facade, roughness: 0.92 }), cast: true },
    shop: { material: material({ map: shop, roughness: 0.92 }), cast: true },
    roof: { material: material({ map: roofTiles, roughness: 0.82, side: THREE.DoubleSide }), cast: true },
    paint: { material: material({ roughness: 0.85 }), cast: true },
    metal: { material: material({ roughness: 0.5, metalness: 0.4 }), cast: true },
    cloth: { material: material({ roughness: 0.9, side: THREE.DoubleSide }), cast: true },
  }
  // De nuit (`night` du circuit, lib/night.js) : une partie des fenêtres s'allume. Sinon rien ne change.
  lightWindows(THREE, road, materials.facade.material, towers ? 'tower' : stone ? 'pierre' : 'facade', resources)
  lightWindows(THREE, road, materials.shop.material, towers ? 'tower' : stone ? 'pierre-rez' : 'shop', resources)
  const tone = new THREE.Color()
  const flat = new THREE.Color('#9d978c')
  // Toits encombrés et stores (2026-12-15) : climatiseurs, citernes, antennes, cheminées ; stores de toile au-dessus des
  // boutiques. Couleurs : jugement de Claude, sans marque.
  const steel = new THREE.Color('#b9bcbd')
  const tank = new THREE.Color('#d8d4c8')
  const awnings = ['#8c2f2a', '#2f5d46', '#2d3f66', '#a8742c', '#6b6b66'].map((hex) => new THREE.Color(hex))

  // Pour le dessin en Rust (`?rendu=rust`, components/rendu-pont.js), qui construit lui-même les immeubles « riviera » : ce qui
  // vient d'être tiré pour chacun, et les petites pièces qu'il reprend telles quelles. Rien pour les autres styles.
  const rues = towers || stone ? null : { immeubles: [], details: [], materials }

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
    const detail = (name, part, colour) => {
      batch.box(name, origin, part, colour)
      rues?.details.push([name, origin, part, colour])
    }
    tone.set(pick(floors > 9 ? palette.tall : palette.walls)).multiplyScalar(0.93 + random() * 0.12)
    const base = low - FOUNDATION
    const groundFloor = high + CITY.bay
    // Rez-de-chaussée (et soubassement si le sol monte), puis les étages.
    // Décalage entier du motif (en travées) : deux immeubles voisins ne montrent pas les mêmes fenêtres.
    const shift = [Math.floor(random() * ATLAS_SIZE), Math.floor(random() * ATLAS_SIZE)]
    batch.box('shop', origin, { w: length, h: groundFloor - base, d: depth, y: (base + groundFloor) / 2 }, tone, CITY.bay, shift)
    const upper = (floors - 1) * CITY.bay
    batch.box('facade', origin, { w: length, h: upper, d: depth, y: groundFloor + upper / 2 }, tone, CITY.bay, shift)
    // Store de toile au-dessus du rez-de-chaussée, sur un long côté sur deux (pas sur les tours).
    if (!towers && random() < 0.45) {
      const side = random() < 0.5 ? -1 : 1
      const reach = 1.4
      detail('cloth', { w: Math.min(length - 1, 4 + random() * 8), h: 0.06, d: reach, x: (random() - 0.5) * Math.max(0, length - 12), y: groundFloor - 0.5, z: side * (depth / 2 + reach / 2 - 0.05), tiltX: side * 0.32 }, pick(awnings))
    }
    const top = groundFloor + upper
    const cornice = tone.clone().multiplyScalar(0.9)
    batch.box('paint', origin, { w: length + CORNICE.overhang * 2, h: CORNICE.height, d: depth + CORNICE.overhang * 2, y: top + CORNICE.height / 2 }, cornice)
    const roofBase = top + CORNICE.height
    const pitched = building.seed % 100 < gableShare
    const roof = pitched ? new THREE.Color(pick(palette.roofs)) : flat
    rues?.immeubles.push({ x, z, rotation, length, depth, floors, low, high, wall: tone.clone(), roof, pitched })
    if (pitched) {
      const geometry = gableGeometries(THREE, length, depth, gables, resources)
      batch.add('roof', geometry.slopes, origin, { y: roofBase }, roof)
      batch.add('paint', geometry.gables, origin, { y: roofBase }, tone)
      // Cheminées : souches enduites qui dépassent du faîtage.
      const stacks = Math.floor(random() * 3)
      for (let stack = 0; stack < stacks; stack += 1) {
        detail('paint', { w: 0.7, h: geometry.rise + 1.1, d: 0.6, x: (random() - 0.5) * (length - 2), y: roofBase + (geometry.rise + 1.1) / 2, z: (random() - 0.5) * depth * 0.4 }, cornice)
      }
    } else {
      // Toit en terrasse : acrotère et un local technique.
      batch.box('paint', origin, { w: length, h: 0.12, d: depth, y: roofBase + 0.06 }, flat)
      for (const edge of [-1, 1]) {
        batch.box('paint', origin, { w: length, h: 0.7, d: 0.2, y: roofBase + 0.35, z: edge * (depth / 2 - 0.1) }, cornice)
        batch.box('paint', origin, { w: 0.2, h: 0.7, d: depth, x: edge * (length / 2 - 0.1), y: roofBase + 0.35 }, cornice)
      }
      batch.box('paint', origin, { w: Math.min(4, length * 0.35), h: 2.4, d: Math.min(4, depth * 0.4), x: length * 0.15, y: roofBase + 1.2, z: -depth * 0.1 }, cornice)
      // Climatiseurs et groupes froids, citerne sur pieds, antenne : ce qui encombre un vrai toit-terrasse.
      const units = 2 + Math.floor(random() * 4)
      for (let unit = 0; unit < units; unit += 1) {
        const w = 0.9 + random() * 1.4
        detail('metal', { w, h: 0.8 + random() * 0.6, d: 0.8 + random() * 0.5, x: (random() - 0.5) * (length - w - 1), y: roofBase + 0.5, z: (random() - 0.5) * (depth - 2) }, steel)
      }
      if (random() < 0.5) {
        const tx = -length * 0.25
        const tz = depth * 0.15
        for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) detail('metal', { w: 0.1, h: 1.2, d: 0.1, x: tx + lx, y: roofBase + 0.6, z: tz + lz }, steel)
        detail('paint', { w: 1.6, h: 1.5, d: 1.6, x: tx, y: roofBase + 1.95, z: tz }, tank)
      }
      if (random() < 0.4) detail('metal', { w: 0.08, h: 3 + random() * 3, d: 0.08, x: (random() - 0.5) * length * 0.6, y: roofBase + 2.5, z: (random() - 0.5) * depth * 0.5 }, steel)
    }
  }

  batch.build(group, materials, resources)
  const spheres = group.children.map((mesh) => {
    mesh.geometry.computeBoundingSphere()
    return { mesh, sphere: mesh.geometry.boundingSphere }
  })
  return {
    group,
    rues,
    update(camera) {
      for (const { mesh, sphere } of spheres) mesh.visible = camera.position.distanceTo(sphere.center) - sphere.radius < REACH
    },
  }
}
