// Repères d'un circuit (Casino de Monaco, Sphere de Las Vegas…) : outils partagés et dessin. Les emprises viennent de
// lib/landmarks.js (via getScenery, qui les passe aussi aux collisions) ; ici on ne dessine que la forme. Le dessin de
// chaque `kind` est dans le fichier du circuit (components/circuits/<slug>.js), qui reçoit `kit` : les outils
// ci-dessous. Pièces réunies par matière (components/drive-batch.js), rien ne bouge.

import { getScenery } from '@/lib/circuit-scenery'
import { circuitByKey } from '@/lib/circuits'
import { seededRandom } from '@/lib/noise'
import { getTerrain } from '@/lib/terrain'
import { buildersOf } from './circuits'
import { createBatch } from './drive-batch'
import { lightWindows } from './drive-night'
import { facadeTexture, shopTexture, stoneFacadeTexture, stoneShopTexture } from './drive-textures'

const REACH = 900 // m : au-delà (moins le rayon de la case), les repères ne sont plus dessinés
const FOUNDATION = 0.6 // m sous le point le plus bas de l'emprise
const BAY = 4.2 // m : largeur d'une travée et hauteur d'un étage des grands bâtiments
const STONE = '#cfc3a6' // corniche des grands bâtiments (`body`)

// Pyramide à quatre pans (toit, tour) : base `width` × `depth`, hauteur `height`, sur y = 0.
function pyramid(THREE, width, depth, height, resources) {
  const geometry = new THREE.ConeGeometry(0.5, height, 4, 1).rotateY(Math.PI / 4)
  geometry.scale(width * Math.SQRT2, 1, depth * Math.SQRT2)
  geometry.translate(0, height / 2, 0)
  resources.push(geometry)
  return geometry
}

// Dôme : demi-sphère de rayon `radius` posée sur y = 0.
function dome(THREE, radius, resources) {
  const geometry = new THREE.SphereGeometry(radius, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  resources.push(geometry)
  return geometry
}

// Toit à deux pans sur `length` × `depth`, faîtage le long de x.
function gable(THREE, length, depth, rise, resources) {
  const hx = length / 2 + 0.3
  const hz = depth / 2 + 0.3
  const triangles = [
    [-hx, 0, -hz], [hx, 0, -hz], [hx, rise, 0],
    [-hx, 0, -hz], [hx, rise, 0], [-hx, rise, 0],
    [-hx, 0, hz], [hx, rise, 0], [hx, 0, hz],
    [-hx, 0, hz], [-hx, rise, 0], [hx, rise, 0],
    [-hx + 0.3, 0, -hz + 0.3], [-hx + 0.3, rise * 0.9, 0], [-hx + 0.3, 0, hz - 0.3],
    [hx - 0.3, 0, -hz + 0.3], [hx - 0.3, 0, hz - 0.3], [hx - 0.3, rise * 0.9, 0],
  ]
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(triangles.length * 2).fill(0), 2))
  geometry.computeVertexNormals()
  resources.push(geometry)
  return geometry
}

export function buildLandmarks(THREE, road, resources, fogFar = Infinity) {
  const group = new THREE.Group()
  const { landmarks } = getScenery(road)
  if (!landmarks || landmarks.length === 0) return { group, update() {} }
  const terrain = getTerrain(road)
  const groundY = (x, z) => terrain?.surface(x, z) ?? 0
  const random = seededRandom(`reperes:${road.key}`)
  // Silhouettes (`silhouette: true` dans lib/circuits/<slug>.js : Flame Towers, Marina Bay Sands, Sphere…) : dessinées
  // dans leur propre lot, gardées jusqu'au bout de la brume (`fogFar`) au lieu de REACH. Au-delà, un objet entièrement
  // dans la brume se dessine de la couleur de la brume, plus claire que le ciel au-dessus de l'horizon : une tache en
  // forme de dôme. Les dessins écrivent dans `batch`, qui renvoie vers le lot du repère en cours.
  const specs = circuitByKey(road.key)?.landmarks ?? []
  const silhouettes = new Set(specs.filter((spec) => spec.silhouette).map((spec) => spec.id))
  const near = createBatch(THREE)
  const far = silhouettes.size ? createBatch(THREE) : near
  let current = near
  const batch = {
    box: (...args) => current.box(...args),
    strut: (...args) => current.strut(...args),
    add: (...args) => current.add(...args),
  }
  // Repères dont le modèle (.glb, fabriqué avec Sculta) remplace le dessin en code une fois chargé : le dessin en code reste
  // affiché tant que le fichier n'est pas là, ou s'il ne charge pas. `site` : où poser le modèle (rempli par le dessin).
  // `flat` : nom du matériau du modèle qui ne projette pas d'ombre (l'eau). Un circuit en déclare dans son fichier.
  const models = []
  // Éléments animés (écran LED de la Sphere…) : `animate(fn)` enregistre `fn(camera)`, appelée à chaque image.
  const tickers = []
  const animate = (fn) => tickers.push(fn)
  const swappable = (url, flat) => {
    const model = { url, flat, batch: createBatch(THREE), site: null, fallback: [], scene: null }
    models.push(model)
    return model
  }
  const facade = facadeTexture(THREE)
  const shop = shopTexture(THREE)
  const stoneFront = stoneFacadeTexture(THREE)
  const stoneBase = stoneShopTexture(THREE)
  resources.push(facade, shop, stoneFront, stoneBase)
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial({ vertexColors: true, ...settings })
    resources.push(made)
    return made
  }
  const materials = {
    facade: { material: material({ map: facade, roughness: 0.92 }), cast: true },
    shop: { material: material({ map: shop, roughness: 0.92 }), cast: true },
    // Façade « pierre et hautes fenêtres » (2026-12-15), la même que celle des immeubles `style: 'pierre'` : étages et rez.
    pierre: { material: material({ map: stoneFront, roughness: 0.92 }), cast: true },
    pierreRez: { material: material({ map: stoneBase, roughness: 0.92 }), cast: true },
    paint: { material: material({ roughness: 0.85 }), cast: true },
    roof: { material: material({ roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide }), cast: true },
    cloth: { material: material({ roughness: 0.95, side: THREE.DoubleSide }), cast: true },
    leaf: { material: material({ roughness: 1, side: THREE.DoubleSide }), cast: true },
    ground: { material: material({ roughness: 1 }), cast: false },
    water: { material: material({ roughness: 0.12, metalness: 0.1 }), cast: false },
    // Peinture satinée sans métal : sans carte d'environnement, le métal rendait les voitures presque noires.
    gloss: { material: material({ roughness: 0.32, metalness: 0 }), cast: true },
    carglass: { material: material({ roughness: 0.12, metalness: 0.1 }), cast: false },
  }
  // De nuit : fenêtres allumées sur les façades partagées (les matières propres à un circuit restent éteintes).
  lightWindows(THREE, road, materials.facade.material, 'facade', resources)
  lightWindows(THREE, road, materials.shop.material, 'shop', resources)
  lightWindows(THREE, road, materials.pierre.material, 'pierre', resources)
  lightWindows(THREE, road, materials.pierreRez.material, 'pierre-rez', resources)
  const colour = new THREE.Color()
  const tone = (hex, jitter = 0) => colour.set(hex).multiplyScalar(1 + (random() - 0.5) * jitter).clone()

  // Altitude du sol sous l'emprise : (plus bas, plus haut).
  function footing({ x, z, rotation, length, depth }) {
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    let low = Infinity
    let high = -Infinity
    for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const y = groundY(x + (a * length * cos + b * depth * sin) / 2, z + (-a * length * sin + b * depth * cos) / 2)
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
    return { low, high }
  }

  // Corps d'un grand bâtiment : rez-de-chaussée voûté, étages à fenêtres, corniche. Renvoie l'altitude du haut. `stone` :
  // façade « pierre et hautes fenêtres » (matières `pierre` et `pierreRez`) au lieu de celle des fenêtres à volets.
  function body(origin, { length, depth, floors, base, high, wall, offsetX = 0, offsetZ = 0, ground = 5.4, into = batch, stone = false }) {
    const groundFloor = high + ground
    into.box(stone ? 'pierreRez' : 'shop', origin, { w: length, h: groundFloor - base, d: depth, x: offsetX, z: offsetZ, y: (base + groundFloor) / 2 }, wall, BAY)
    const upper = (floors - 1) * BAY
    if (upper > 0) into.box(stone ? 'pierre' : 'facade', origin, { w: length, h: upper, d: depth, x: offsetX, z: offsetZ, y: groundFloor + upper / 2 }, wall, BAY)
    const top = groundFloor + upper
    into.box('paint', origin, { w: length + 0.8, h: 0.6, d: depth + 0.8, x: offsetX, z: offsetZ, y: top + 0.3 }, tone(STONE))
    return top + 0.6
  }

  // Dessins du circuit affiché (components/circuits/<slug>.js) : un par `kind` de repère. Un circuit qui veut une matière
  // de plus l'ajoute à `materials` (avec `material(réglages)`) avant de dessiner, sous un nom à lui.
  const kit = { THREE, road, resources, batch, tone, footing, body, random, groundY, swappable, animate, material, materials, shapes: { pyramid, dome, gable }, BAY, FOUNDATION }
  const builders = buildersOf(road.key)(kit)
  for (const landmark of landmarks) {
    current = silhouettes.has(landmark.id) ? far : near
    builders[landmark.kind]?.(landmark)
  }
  current = near

  near.build(group, materials, resources)
  for (const model of models) {
    const before = group.children.length
    model.batch.build(group, materials, resources)
    model.fallback = group.children.slice(before)
  }
  const culled = [...group.children]
  if (far !== near) far.build(group, materials, resources)
  const bound = (mesh) => {
    mesh.geometry.computeBoundingSphere()
    return { mesh, sphere: mesh.geometry.boundingSphere }
  }
  const spheres = culled.map(bound)
  const distant = group.children.filter((mesh) => !culled.includes(mesh)).map(bound)
  for (const model of models) if (model.site && model.url) loadModel(model)

  async function loadModel(model) {
    let gone = false
    resources.push({ dispose: () => { gone = true } }) // le circuit a changé pendant le chargement
    try {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { scene } = await new GLTFLoader().loadAsync(model.url)
      const own = []
      scene.traverse((object) => {
        if (!object.isMesh) return
        object.castShadow = object.material.name !== model.flat
        object.receiveShadow = true
        own.push(object.geometry, object.material)
      })
      if (gone) {
        for (const resource of own) resource.dispose()
        return
      }
      resources.push(...own)
      scene.position.set(model.site.x, model.site.y, model.site.z)
      scene.rotation.y = model.site.rotation
      for (const mesh of model.fallback) group.remove(mesh)
      group.add(scene)
      model.scene = scene
    } catch {
      // le fichier manque ou est illisible : on garde le dessin en code
    }
  }

  return {
    group,
    update(camera) {
      for (const { mesh, sphere } of spheres) mesh.visible = camera.position.distanceTo(sphere.center) - sphere.radius < REACH
      for (const { mesh, sphere } of distant) mesh.visible = camera.position.distanceTo(sphere.center) < fogFar
      for (const { scene } of models) if (scene) scene.visible = camera.position.distanceTo(scene.position) < REACH
      for (const tick of tickers) tick(camera)
    },
  }
}
