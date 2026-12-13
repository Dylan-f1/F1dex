// Repères de Monaco : le Casino et ses tours à dôme, le Café de Paris et sa terrasse, les jardins avec leurs palmiers,
// l'hôtel de l'épingle, la piscine. Les emprises viennent de lib/monaco-landmarks.js (via getScenery, qui les passe aussi aux
// collisions) ; ici on ne dessine que la forme. Silhouettes, étages et couleurs sont un jugement de Claude, pas des
// relevés (photos `[À FOURNIR]`). Pièces réunies par matière (components/drive-batch.js), rien ne bouge.

import { indexAt } from '@/lib/drive-track'
import { getScenery } from '@/lib/circuit-scenery'
import { seededRandom } from '@/lib/noise'
import { heightAt } from '@/lib/relief'
import { getTerrain } from '@/lib/terrain'
import { FORECOURT } from '@/lib/monaco-landmarks'
import { TUNNEL } from '@/lib/tunnel'
import { createBatch } from './drive-batch'
import { facadeTexture, shopTexture } from './drive-textures'

const REACH = 900 // m : au-delà (moins le rayon de la case), les repères ne sont plus dessinés
const FOUNDATION = 0.6 // m sous le point le plus bas de l'emprise
const POOL_MODEL_URL = '/models/piscine-monaco.glb'
const BAY = 4.2 // m : largeur d'une travée et hauteur d'un étage des grands bâtiments
const CREAM = '#e8dcc0'
const STONE = '#cfc3a6'
const VERDIGRIS = '#5b9a86'
const SLATE_DARK = '#4b5058' // dômes et toits de l'Hôtel de Paris (photo de la place)
const WHITE = '#f4f1e8'
const CAFE_CREAM = '#ece0c2' // façade du Café de Paris (photo)
const CAFE_GREEN = '#2e5444' // ferronnerie, marquise et lambrequins (photo)
const CAFE_AWNING = '#e6dfcc' // stores écrus (photo)
const CAFE_ROOF = '#5f7a70' // cuivre patiné, plus sombre que le vert-de-gris du Casino : un vert clair se lisait comme une pelouse vu de haut
// Voitures garées devant le Casino (jugement de Claude) : teintes sobres et claires, lisibles de loin (argent, blanc,
// bleu acier, bordeaux, vert olive, gris, sable), vitrage bleu-gris plutôt que noir.
const CAR_COLOURS = ['#c3c7cc', '#ecebe6', '#3f6488', '#86262c', '#5a6b55', '#8d939a', '#d4c6a8']
const CAR_GLASS = '#3a4a58'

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

export function buildLandmarks(THREE, road, resources) {
  const group = new THREE.Group()
  const { landmarks } = getScenery(road)
  if (!landmarks || landmarks.length === 0) return { group, update() {} }
  const terrain = getTerrain(road)
  const groundY = (x, z) => terrain?.surface(x, z) ?? 0
  const random = seededRandom(`reperes:${road.key}`)
  const batch = createBatch(THREE)
  // Repères dont le modèle (.glb, fabriqué avec Sculta) remplace le dessin en code une fois chargé : le dessin en code reste
  // affiché tant que le fichier n'est pas là, ou s'il ne charge pas. `site` : où poser le modèle (rempli par le dessin).
  const swappable = (url, flat) => ({ url, flat, batch: createBatch(THREE), site: null, fallback: [], scene: null })
  const poolModel = swappable(POOL_MODEL_URL, 'eau')
  const casinoChoice = new URLSearchParams(window.location.search).get('casino') // essai de choix : A ou B, à retirer après le choix
  const casinoModel = swappable(casinoChoice && casinoChoice !== 'C' ? `/models/casino-${casinoChoice}.glb` : null, null)
  const facade = facadeTexture(THREE)
  const shop = shopTexture(THREE)
  resources.push(facade, shop)
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial({ vertexColors: true, ...settings })
    resources.push(made)
    return made
  }
  const materials = {
    facade: { material: material({ map: facade, roughness: 0.92 }), cast: true },
    shop: { material: material({ map: shop, roughness: 0.92 }), cast: true },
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

  // Corps d'un grand bâtiment : rez-de-chaussée voûté, étages à fenêtres, corniche. Renvoie l'altitude du haut.
  function body(origin, { length, depth, floors, base, high, wall, offsetX = 0, offsetZ = 0, ground = 5.4, into = batch }) {
    const groundFloor = high + ground
    into.box('shop', origin, { w: length, h: groundFloor - base, d: depth, x: offsetX, z: offsetZ, y: (base + groundFloor) / 2 }, wall, BAY)
    const upper = (floors - 1) * BAY
    if (upper > 0) into.box('facade', origin, { w: length, h: upper, d: depth, x: offsetX, z: offsetZ, y: groundFloor + upper / 2 }, wall, BAY)
    const top = groundFloor + upper
    into.box('paint', origin, { w: length + 0.8, h: 0.6, d: depth + 0.8, x: offsetX, z: offsetZ, y: top + 0.3 }, tone(STONE))
    return top + 0.6
  }

  function casino(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const wall = tone(CREAM)
    const front = -depth / 2 // la façade principale regarde la piste
    // Le dessin en code va dans le lot de repli ; le socle (du sol le plus bas au niveau de la place) reste dans le lot
    // principal, le modèle (qui commence à `high`) se pose dessus.
    const b = casinoModel.batch
    batch.box('paint', origin, { w: length - 0.4, h: high - base, d: depth - 0.4, y: (base + high) / 2 }, tone(STONE)) // un peu rentré : pas de face confondue avec celle du repli
    casinoModel.site = { x, z, rotation, y: high }
    const roofTop = body(origin, { length, depth, floors: Math.max(3, floors - 3), base, high, wall, into: b })
    // Toit de zinc à deux pans, bas : de loin, le Casino se reconnaît à sa toiture vert-de-gris autant qu'à ses dômes.
    b.add('roof', gable(THREE, length - 1, depth - 1, 5.4, resources), origin, { y: roofTop }, tone('#7d978c'))
    // Avant-corps central : fronton et grande marquise sur piliers.
    const centre = length * 0.3
    b.box('facade', origin, { w: centre, h: roofTop - high - 0.4 + 5, d: 6, x: 0, z: front - 2.6, y: (high + 5 + roofTop) / 2 }, tone(CREAM), BAY)
    b.add('roof', gable(THREE, centre, 6, 4.2, resources), origin, { x: 0, y: roofTop + 5, z: front - 2.6 }, tone(VERDIGRIS))
    b.box('paint', origin, { w: centre + 3, h: 0.5, d: 7.5, x: 0, z: front - 3.2, y: high + 5.6 }, tone(WHITE)) // marquise
    for (let pillar = -3; pillar <= 3; pillar += 1) {
      b.box('paint', origin, { w: 0.9, h: 5.4, d: 0.9, x: (pillar * (centre - 2)) / 6, z: front - 6.4, y: high + 2.7 }, tone(WHITE))
    }
    // Deux tours coiffées d'un dôme et d'un lanternon, qui encadrent l'avant-corps et l'horloge (photo de la place,
    // Commons) : elles ne sont pas aux angles. Couleur des dômes : jugement de Claude.
    if (casinoChoice === 'C') { // essai de choix : détails de la variante B refaits en code, sur le Casino actuel
      b.box('paint', origin, { w: length - 0.4, h: 0.9, d: 0.3, z: front + 0.5, y: roofTop + 0.45 }, tone(STONE)) // balustrade
      for (const side of [-1, 1]) b.box('paint', origin, { w: 0.3, h: 0.9, d: depth - 1, x: side * (length / 2 - 0.5), y: roofTop + 0.45 }, tone(STONE))
      const clock = new THREE.CylinderGeometry(1.8, 1.8, 0.2, 24).rotateX(Math.PI / 2)
      resources.push(clock)
      b.add('paint', clock, origin, { x: 0, y: high + 16.2, z: front - 5.7 }, tone(WHITE))
      for (const bay of [-7, 0, 7]) b.box('carglass', origin, { w: 3, h: 6.5, d: 0.1, x: bay, z: front - 5.65, y: high + 8.6 }, tone(CAR_GLASS))
    }
    const towerX0 = centre / 2 + FORECOURT.tower / 2
    for (const side of [-1, 1]) {
      const tower = { w: FORECOURT.tower, d: FORECOURT.tower }
      const towerX = side * towerX0
      const towerZ = front + tower.d / 2
      const towerHeight = roofTop + 9 - base
      b.box('facade', origin, { w: tower.w, h: towerHeight, d: tower.d, x: towerX, z: towerZ, y: base + towerHeight / 2 }, tone(CREAM), BAY)
      b.box('paint', origin, { w: tower.w + 1.2, h: 0.7, d: tower.d + 1.2, x: towerX, z: towerZ, y: roofTop + 9 + 0.35 }, tone(STONE))
      b.add('roof', dome(THREE, 5.6, resources), origin, { x: towerX, y: roofTop + 9.7, z: towerZ }, tone(VERDIGRIS))
      b.box('paint', origin, { w: 1.6, h: 3, d: 1.6, x: towerX, z: towerZ, y: roofTop + 9.7 + 5.6 + 1.2 }, tone(STONE))
      b.add('roof', pyramid(THREE, 2, 2, 3.2, resources), origin, { x: towerX, y: roofTop + 9.7 + 5.6 + 2.7, z: towerZ }, tone(VERDIGRIS))
    }
    for (const car of landmark.cars ?? []) parkedCar(car)
  }

  // Voiture garée : coupé générique vu de profil (capot long, pare-brise incliné, pavillon bas, arrière fuyant), extrudé
  // sur la largeur avec des arêtes arrondies, vitrage bleu-gris, quatre roues à jante claire, phares et feux. Aucune marque
  // ni plaque. Une géométrie partagée par toutes les voitures, ajoutée au lot : pas d'objet de plus par voiture.
  // Silhouette, tailles et teintes : jugement de Claude.
  const carShapes = new Map()
  function carGeometry(length, width) {
    const key = `${length}|${width}`
    if (carShapes.has(key)) return carShapes.get(key)
    const L = length
    const profile = [[-L / 2, 0.3], [L / 2, 0.3], [L / 2, 0.62], [L * 0.46, 0.76], [L * 0.22, 0.9], [L * 0.05, 1.27], [-L * 0.14, 1.25], [-L * 0.36, 0.88], [-L / 2, 0.8]]
    const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    const bevel = 0.07
    const body = new THREE.ExtrudeGeometry(outline(profile), { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 })
    body.translate(0, 0, -(width - bevel * 2) / 2)
    // Vitrage : la cabine un peu en saillie du profil (côtés, pare-brise et lunette).
    const cabin = [[L * 0.2, 0.9], [L * 0.045, 1.24], [-L * 0.135, 1.22], [-L * 0.33, 0.9]]
    const glass = new THREE.ExtrudeGeometry(new THREE.Shape(cabin.map(([x, y]) => new THREE.Vector2(x * 1.03, y + 0.015))), { depth: width + 0.04, bevelEnabled: false })
    glass.translate(0, 0, -(width + 0.04) / 2) // un peu plus large que la caisse : les vitres latérales se voient
    const tyre = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 16).rotateX(Math.PI / 2)
    const rim = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12).rotateX(Math.PI / 2)
    resources.push(body, glass, tyre, rim)
    const made = { body, glass, tyre, rim }
    carShapes.set(key, made)
    return made
  }

  function parkedCar(car) {
    const y = groundY(car.x, car.z)
    const origin = { x: car.x, y: 0, z: car.z, rotation: car.rotation }
    const { length, width } = car
    const shape = carGeometry(length, width)
    const paint = tone(CAR_COLOURS[car.seed % CAR_COLOURS.length], 0.06)
    batch.add('gloss', shape.body, origin, { y }, paint)
    batch.add('carglass', shape.glass, origin, { y }, tone(CAR_GLASS))
    for (const along of [-1, 1]) {
      for (const side of [-1, 1]) {
        const wheel = { x: along * length * 0.32, z: side * (width / 2 - 0.08), y: y + 0.34 }
        batch.add('paint', shape.tyre, origin, wheel, tone('#1d1f22'))
        batch.add('gloss', shape.rim, origin, wheel, tone('#c7cacd'))
      }
      // Phares (avant) et feux (arrière), de chaque côté.
      for (const side of [-1, 1]) {
        batch.box('paint', origin, { w: 0.06, h: 0.12, d: 0.42, x: along * (length / 2 + 0.09), // devant l'arrondi de la caisse (7 cm)
          y: y + (along > 0 ? 0.52 : 0.7), z: side * (width / 2 - 0.36) }, tone(along > 0 ? '#f3f0e2' : '#b3161c'))
      }
    }
  }

  // Fontaine : bassin rond à margelle de pierre, vasque sur un fût au milieu, jet et couronne de petits jets.
  function fountain(landmark) {
    const { x, z, rotation, length } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const level = high
    const radius = length / 2 - 1.6
    const ring = (r, h, segments = 32) => {
      const geometry = new THREE.CylinderGeometry(r, r, h, segments)
      resources.push(geometry)
      return geometry
    }
    batch.add('paint', ring(length / 2 - 0.4, level - low + FOUNDATION + 0.15, 32), origin, { y: (low - FOUNDATION + level + 0.15) / 2 }, tone('#d9d3c4')) // dalle
    batch.add('paint', ring(radius + 0.5, 0.55), origin, { y: level + 0.42 }, tone(STONE)) // margelle
    batch.add('water', ring(radius, 0.1), origin, { y: level + 0.66 }, tone('#3f8c9a'))
    batch.add('paint', ring(0.7, 2.2, 12), origin, { y: level + 1.6 }, tone(STONE)) // fût
    const basin = new THREE.CylinderGeometry(2.1, 0.9, 0.6, 24)
    resources.push(basin)
    batch.add('paint', basin, origin, { y: level + 2.9 }, tone(STONE)) // vasque
    batch.add('water', ring(1.95, 0.08, 24), origin, { y: level + 3.16 }, tone('#4e9aa6'))
    batch.add('water', ring(0.16, 2.6, 8), origin, { y: level + 4.4 }, tone('#d6ecef')) // jet central
    for (let jet = 0; jet < 12; jet += 1) {
      const angle = (jet / 12) * Math.PI * 2
      const r = radius - 0.9
      batch.box('water', origin, { w: 0.12, h: 1.1, d: 0.12, x: Math.cos(angle) * r, z: Math.sin(angle) * r, y: level + 1.2, tiltZ: Math.cos(angle) * 0.35, tiltX: -Math.sin(angle) * 0.35 }, tone('#d6ecef'))
    }
  }

  function cafe(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    // Couleurs d'après photos (Commons : entrée du Café de Paris, CC0 ; place du Casino, CC BY-SA 3.0) : façade crème,
    // toits de cuivre vert-de-gris, marquise et lambrequins vert sombre, stores écrus. Silhouette : jugement de Claude.
    const wall = tone(CAFE_CREAM)
    const front = -depth / 2
    const roofTop = body(origin, { length, depth, floors, base, high, wall, ground: 4.6 })
    batch.add('roof', gable(THREE, length, depth, depth * 0.24, resources), origin, { y: roofTop }, tone(CAFE_ROOF))
    for (let dormer = -2; dormer <= 2; dormer += 1) {
      batch.box('paint', origin, { w: 2.2, h: 2.6, d: 2, x: dormer * (length / 5.4), z: front + 4.6, y: roofTop + 1.6 }, wall)
      batch.add('roof', gable(THREE, 2.6, 2.4, 1.2, resources), origin, { x: dormer * (length / 5.4), y: roofTop + 2.9, z: front + 4.6 }, tone(CAFE_ROOF))
    }
    // Terrasse : stores écrus sur toute la façade, lambrequin vert sombre, tables et parasols.
    const awningTop = high + 3.6
    const stripes = Math.floor(length / 1.6)
    for (let stripe = 0; stripe < stripes; stripe += 1) {
      batch.box('cloth', origin, { w: 1.6, h: 0.14, d: 3.2, x: -length / 2 + 0.8 + stripe * 1.6, z: front - 1.7, y: awningTop - 0.4 + (stripe % 2) * 0.01, tiltX: -0.12 }, tone(stripe % 2 ? CAFE_AWNING : WHITE))
    }
    batch.box('paint', origin, { w: length, h: 0.5, d: 0.2, z: front - 3.3, y: awningTop - 1 }, tone(CAFE_GREEN)) // lambrequin
    for (let table = 0; table < Math.floor(length / 6); table += 1) {
      const tx = -length / 2 + 3 + table * 6
      batch.box('paint', origin, { w: 1, h: 0.08, d: 1, x: tx, z: front - 3, y: high + 0.8 }, tone('#2c2f33'))
      batch.box('paint', origin, { w: 0.08, h: 0.8, d: 0.08, x: tx, z: front - 3, y: high + 0.4 }, tone('#2c2f33'))
      batch.box('cloth', origin, { w: 2.6, h: 0.1, d: 2.6, x: tx, z: front - 3, y: high + 2.6, tiltZ: 0.06 }, tone(table % 2 ? WHITE : '#e9d6a4'))
      batch.box('paint', origin, { w: 0.07, h: 2.6, d: 0.07, x: tx, z: front - 3, y: high + 1.3 }, tone('#aeb2b8'))
    }
  }

  function palm(spot, height) {
    const origin = { x: spot.x, y: 0, z: spot.z, rotation: spot.rotation }
    const top = spot.y + height
    batch.box('paint', origin, { w: 0.5, h: height, d: 0.5, y: spot.y + height / 2 }, tone('#8a7352', 0.2))
    for (let frond = 0; frond < 7; frond += 1) {
      const angle = (frond / 7) * Math.PI * 2 + random() * 0.4
      const lean = 0.5 + random() * 0.25
      batch.box(
        'leaf',
        { x: spot.x + Math.cos(angle) * 1.5, y: 0, z: spot.z - Math.sin(angle) * 1.5, rotation: angle },
        { w: 3.8, h: 0.08, d: 0.9, y: top - Math.sin(lean) * 0.4, tiltZ: -lean },
        tone('#5b8a3a', 0.35),
      )
    }
  }

  function oak(spot, radius) {
    const origin = { x: spot.x, y: 0, z: spot.z, rotation: 0 }
    batch.box('paint', origin, { w: 0.5, h: radius * 1.4, d: 0.5, y: spot.y + radius * 0.7 }, tone('#6b5640'))
    const crown = new THREE.IcosahedronGeometry(radius, 1)
    crown.scale(1, 0.8, 1)
    resources.push(crown)
    batch.add('leaf', crown, origin, { y: spot.y + radius * 1.8 }, tone('#4d7a35', 0.3))
  }

  function garden(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const level = (low + high) / 2
    const base = low - FOUNDATION
    // Soubassement jusqu'au niveau, pelouse, deux allées croisées, parterre rond au milieu.
    batch.box('paint', origin, { w: length, h: Math.max(0.2, level - base), d: depth, y: (base + level) / 2 }, tone('#bdb297'))
    batch.box('ground', origin, { w: length - 1.6, h: 0.1, d: depth - 1.6, y: level + 0.06 }, tone('#6f9a45', 0.1))
    batch.box('ground', origin, { w: length - 1.6, h: 0.12, d: 2.6, y: level + 0.07 }, tone('#d8cfb4'))
    batch.box('ground', origin, { w: 2.6, h: 0.12, d: depth - 1.6, y: level + 0.07 }, tone('#d8cfb4'))
    const bed = new THREE.CylinderGeometry(5.4, 5.4, 0.5, 24)
    resources.push(bed)
    batch.add('paint', bed, origin, { y: level + 0.3 }, tone('#cfc3a6'))
    const flowers = new THREE.CylinderGeometry(4.6, 4.6, 0.5, 24)
    resources.push(flowers)
    batch.add('ground', flowers, origin, { y: level + 0.45 }, tone('#b44a5a'))
    for (let ring = 0; ring < 14; ring += 1) {
      const angle = (ring / 14) * Math.PI * 2
      batch.box('ground', origin, { w: 0.9, h: 0.5, d: 0.9, x: Math.cos(angle) * 2.8, z: Math.sin(angle) * 2.8, y: level + 0.85 }, tone(ring % 2 ? '#f2c94c' : '#e07a9a'))
    }
    // Palmiers le long des allées, chênes verts dans les coins.
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const world = (lx, lz, extra = {}) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos, y: level, rotation, ...extra })
    for (const along of [-0.38, -0.22, 0.22, 0.38]) {
      for (const across of [-1, 1]) palm(world(along * length, across * 3.4), 7.5 + random() * 3)
    }
    for (const [a, b] of [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36], [-0.2, 0.32], [0.2, -0.32]]) oak(world(a * length, b * depth), 2.6 + random() * 1.1)
    // Pavillon : kiosque à toit de cuivre vert, côté opposé à la piste.
    batch.box('paint', origin, { w: 5, h: 3, d: 5, x: -length * 0.25, z: depth * 0.28, y: level + 1.5 }, tone(CREAM))
    batch.add('roof', pyramid(THREE, 6.4, 6.4, 2.6, resources), origin, { x: -length * 0.25, y: level + 3, z: depth * 0.28 }, tone(VERDIGRIS))
  }

  function hotel(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    // Sur le tunnel, l'hôtel repose sur TUNNEL.crest, au-dessus du plafond de la galerie ;
    // ailleurs, sur le sol.
    const level = landmark.overhead ? heightAt(road, landmark.s) : 0
    const crest = level + TUNNEL.crest
    const { low, high } = landmark.overhead ? { low: crest + FOUNDATION, high: crest } : footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const wall = tone('#ddd3c2')
    const roofTop = body(origin, { length, depth, floors, base, high, wall, ground: 5.4 })
    // Un balcon filant à chaque étage, côté piste, et les deux ailes en retrait au sommet.
    for (let floor = 1; floor < floors; floor += 1) {
      batch.box('paint', origin, { w: length * 0.92, h: 0.22, d: 1.5, z: -depth / 2 - 0.7, y: high + 5.4 + (floor - 1) * BAY + 0.1 }, tone(WHITE))
    }
    if (landmark.overhead) {
      // Le tunnel s'écarte de l'axe de l'hôtel (jusqu'à quelques mètres, il tourne) : tout ce qui est sous l'hôtel suit
      // la route par tranches de 5 m, pour ne jamais entrer dans le tunnel ni laisser de vide.
      const c = Math.cos(rotation)
      const sn = Math.sin(rotation)
      const lateral = (along) => {
        const spot = road.points[indexAt(road, landmark.s + along)]
        return (spot.x - x) * sn + (spot.z - z) * c
      }
      const outer = TUNNEL.half + TUNNEL.shell
      const half = depth / 2
      // Côté mer (gauche), le socle s'arrête au-dessus du plafond plat : la galerie reste ouverte.
      const galleryTop = level + TUNNEL.gallery.height + TUNNEL.shell
      // Deux socles de pierre de chaque côté du tunnel jusqu'à la base de l'hôtel (côté mer, à partir du plafond)...
      const slice = 5
      for (let at = -length / 2; at < length / 2 - 1e-6; at += slice) {
        const along = at + slice / 2
        const shift = lateral(along)
        for (const side of [-1, 1]) {
          const inner = shift + side * (outer + 0.2)
          const lo = Math.min(inner, side * half)
          const hi = Math.max(inner, side * half)
          if (hi - lo < 0.2) continue
          const foot = side < 0 ? galleryTop : level - 1
          batch.box('paint', origin, { w: slice + 0.1, h: crest - foot, d: hi - lo, x: along, z: (lo + hi) / 2, y: (crest + foot) / 2 }, tone(STONE))
        }
      }
      // ... et, aux deux bouts, des cloisons qui ferment l'espace entre le plafond de la galerie et la base de l'hôtel.
      // Posées au-dessus du plafond : invisibles depuis l'intérieur du tunnel.
      for (const end of [-1, 1]) {
        const along = end * (length / 2 - 0.7)
        const shift = lateral(along)
        if (crest - galleryTop > 0.05) batch.box('paint', origin, { w: 1.4, h: crest - galleryTop, d: outer * 2, x: along, z: shift, y: (crest + galleryTop) / 2 }, tone(STONE))
      }
    }
    batch.box('facade', origin, { w: length * 0.7, h: BAY, d: depth * 0.7, y: roofTop + BAY / 2 }, wall, BAY)
    batch.box('paint', origin, { w: length * 0.7 + 0.8, h: 0.5, d: depth * 0.7 + 0.8, y: roofTop + BAY + 0.25 }, tone(STONE))
    batch.box('paint', origin, { w: 3.4, h: 2.6, d: 3.4, x: length * 0.12, y: roofTop + BAY + 1.8 }, tone(STONE))
  }

  // Jardin rond de la place du Casino (photo de la place) : pelouse ovale bordée de pierre, massifs de fleurs en
  // couronne, palmiers sur le pourtour. Formes et teintes : jugement de Claude.
  function roundgarden(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const level = high
    const oval = (scale, h, segments = 40) => {
      const geometry = new THREE.CylinderGeometry(0.5, 0.5, h, segments)
      geometry.scale(length * scale, 1, depth * scale)
      resources.push(geometry)
      return geometry
    }
    batch.add('paint', oval(1, level - low + FOUNDATION + 0.35), origin, { y: (low - FOUNDATION + level + 0.35) / 2 }, tone(STONE)) // socle et bordure
    batch.add('ground', oval(0.94, 0.12), origin, { y: level + 0.38 }, tone('#6f9a45', 0.08)) // pelouse
    // Deux couronnes de fleurs étroites (un disque plein de couleur se lisait comme un bassin).
    batch.add('ground', oval(0.66, 0.14), origin, { y: level + 0.42 }, tone('#d2b640')) // couronne jaune
    batch.add('ground', oval(0.6, 0.16), origin, { y: level + 0.44 }, tone('#6f9a45', 0.08))
    batch.add('ground', oval(0.4, 0.18), origin, { y: level + 0.46 }, tone('#8a5f9e')) // couronne mauve
    batch.add('ground', oval(0.35, 0.2), origin, { y: level + 0.48 }, tone('#6f9a45', 0.08))
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    for (let tree = 0; tree < 10; tree += 1) {
      const angle = (tree / 10) * Math.PI * 2 + 0.3
      const lx = Math.cos(angle) * length * 0.4
      const lz = Math.sin(angle) * depth * 0.4
      palm({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos, y: level + 0.4, rotation }, 6.5 + random() * 3)
    }
  }

  // Hôtel de Paris (photo de la place) : façade crème à balcons, rez-de-chaussée à stores blancs, dômes d'ardoise sombre
  // aux deux angles côté place. 9 étages (Wikidata). Proportions : jugement de Claude.
  function grandhotel(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const wall = tone('#e6dabd')
    const front = -depth / 2
    const roofTop = body(origin, { length, depth, floors, base, high, wall })
    batch.add('roof', gable(THREE, length - 1, depth - 1, 4.2, resources), origin, { y: roofTop }, tone(SLATE_DARK))
    for (let floor = 2; floor < floors; floor += 2) {
      batch.box('paint', origin, { w: length * 0.9, h: 0.22, d: 1.1, z: front - 0.5, y: high + 5.4 + (floor - 1) * BAY + 0.1 }, tone(WHITE))
    }
    for (const side of [-1, 1]) {
      const towerX = side * (length / 2 - 6)
      // Tambour à fenêtres puis dôme plus étroit que lui, et un lanternon.
      batch.box('facade', origin, { w: 10, h: BAY * 1.5, d: 10, x: towerX, z: front + 5, y: roofTop + (BAY * 1.5) / 2 }, wall, BAY)
      batch.box('paint', origin, { w: 10.8, h: 0.6, d: 10.8, x: towerX, z: front + 5, y: roofTop + BAY * 1.5 + 0.3 }, tone(STONE))
      batch.add('roof', dome(THREE, 4.4, resources), origin, { x: towerX, y: roofTop + BAY * 1.5 + 0.6, z: front + 5 }, tone(SLATE_DARK))
      batch.box('paint', origin, { w: 1.2, h: 2.4, d: 1.2, x: towerX, z: front + 5, y: roofTop + BAY * 1.5 + 0.6 + 4.4 + 1 }, tone(STONE))
    }
    const stores = Math.floor(length / 4.2)
    for (let store = 0; store < stores; store += 1) {
      batch.box('cloth', origin, { w: 3.6, h: 0.12, d: 2.4, x: -length / 2 + 2.1 + store * 4.2, z: front - 1.3, y: high + 3.8, tiltX: -0.18 }, tone(WHITE))
    }
  }

  // Stade nautique Rainier-III (photo Commons « Piscine de Monaco.jpg ») : plage de pierre claire, bassin turquoise le long
  // de la piste, bâtiment bas blanc à auvent du côté opposé, plongeoir à trois plateformes à un bout. Proportions
  // ramenées à la place que laisse le tracé (15 m entre les deux rues) : jugement de Claude.
  // Le socle reste en code (le terrain n'est pas plat) ; le reste est le modèle Sculta (`/models/piscine-monaco.glb`,
  // source `scripts/models/piscine-monaco.sculta`, emprise 46 × 36 m, bassin 38 × 25 m : choix de Dylan, 2026-12-12),
  // chargé après coup. Tant qu'il n'est pas là, ou s'il ne charge pas, la piscine en code (`poolModel.batch`) reste affichée.
  function pool(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const level = high
    batch.box('paint', origin, { w: length, h: level - low + FOUNDATION + 0.3, d: depth, y: (low - FOUNDATION + level + 0.3) / 2 }, tone('#d9d3c4'))
    poolModel.site = { x, z, rotation, y: level + 0.3 }
    poolModel.batch.box('water', origin, { w: length * 0.74, h: 0.1, d: depth * 0.48, x: -length * 0.06, z: -depth * 0.08, y: level + 0.32 }, tone('#3ea9c6'))
    poolModel.batch.box('paint', origin, { w: length * 0.74, h: 0.06, d: 0.25, x: -length * 0.06, z: -depth * 0.08, y: level + 0.38 }, tone(WHITE)) // ligne d'eau au milieu
    poolModel.batch.box('paint', origin, { w: length * 0.86, h: 3.2, d: 3.2, z: depth / 2 - 1.6, y: level + 0.3 + 1.6 }, tone(WHITE))
    poolModel.batch.box('cloth', origin, { w: length * 0.86, h: 0.12, d: 2.6, z: depth / 2 - 4.4, y: level + 3.2, tiltX: 0.12 }, tone(WHITE))
    const tower = length * 0.41
    for (const side of [-1, 1]) poolModel.batch.box('paint', origin, { w: 0.6, h: 10.4, d: 0.6, x: tower + side * 1.1, z: -depth * 0.08, y: level + 0.3 + 5.2 }, tone('#cfd2d0'))
    for (const [height, reach] of [[3, 2.2], [5, 2.8], [10, 3.4]]) {
      poolModel.batch.box('paint', origin, { w: reach, h: 0.3, d: 2.4, x: tower - reach / 2 + 0.6, z: -depth * 0.08, y: level + 0.3 + height }, tone('#cfd2d0'))
    }
  }

  // Sphere de Las Vegas (Wikipédia : 157 m de large, 112 m de haut) : la boule posée sur un socle, écran éteint, gris
  // sombre (aucune image affichée). Socle et teinte : jugement de Claude.
  function sphere(landmark) {
    const { x, z, rotation } = landmark
    const { low, high } = footing({ ...landmark, length: 60, depth: 60 })
    const origin = { x, y: 0, z, rotation }
    const radius = 157 / 2
    const ball = new THREE.SphereGeometry(radius, 48, 28)
    resources.push(ball)
    batch.add('paint', ball, origin, { y: high + 112 - radius }, tone('#3d424a'))
    const plinth = new THREE.CylinderGeometry(radius * 0.62, radius * 0.66, high - low + FOUNDATION + 4, 40)
    resources.push(plinth)
    batch.add('paint', plinth, origin, { y: (low - FOUNDATION + high + 4) / 2 }, tone('#cfc9bd'))
  }

  // Singapore Flyer (Wikipédia : 165 m de haut, roue de 150 m, 28 cabines, terminal de trois étages). Roue dans le plan
  // de la rue, deux pieds en A, terminal bas vitré. Orientation, teintes et terminal : jugement de Claude.
  function wheel(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const steel = tone('#e4e7e8')
    const radius = 75
    const hub = high + 165 - radius
    batch.box('paint', origin, { w: length, h: high - low + FOUNDATION + 12, d: depth, y: (low - FOUNDATION + high + 12) / 2 }, tone('#d9dcdc'))
    batch.box('water', origin, { w: length + 0.2, h: 3, d: depth + 0.2, y: high + 8 }, tone('#6f8796')) // bandeau vitré
    const rim = new THREE.TorusGeometry(radius, 1.1, 8, 96)
    resources.push(rim)
    for (const side of [-1.6, 1.6]) batch.add('paint', rim, origin, { y: hub, z: side }, steel)
    for (let spoke = 0; spoke < 28; spoke += 1) {
      const angle = (spoke / 28) * Math.PI * 2
      batch.box('paint', origin, { w: radius, h: 0.35, d: 0.35, x: Math.cos(angle) * radius / 2, y: hub + Math.sin(angle) * radius / 2, tiltZ: angle }, steel)
      batch.box('water', origin, { w: 4.2, h: 3.4, d: 4.2, x: Math.cos(angle) * (radius + 2.6), y: hub + Math.sin(angle) * (radius + 2.6) }, tone('#9fb3bf'))
    }
    for (const lean of [-1, 1]) {
      const footX = lean * 34
      const span = Math.hypot(footX, hub - high - 12)
      batch.box('paint', origin, { w: 2.2, h: span, d: 2.2, x: footX / 2, z: 5, y: (high + 12 + hub) / 2, tiltZ: Math.atan2(footX, hub - high - 12) }, steel)
    }
  }

  const builders = { casino, cafe, garden, hotel, fountain, roundgarden, grandhotel, pool, sphere, wheel }
  for (const landmark of landmarks) builders[landmark.kind]?.(landmark)

  batch.build(group, materials, resources)
  const models = [poolModel, casinoModel]
  for (const model of models) {
    const before = group.children.length
    model.batch.build(group, materials, resources)
    model.fallback = group.children.slice(before)
  }
  const spheres = group.children.map((mesh) => {
    mesh.geometry.computeBoundingSphere()
    return { mesh, sphere: mesh.geometry.boundingSphere }
  })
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
      for (const { scene } of models) if (scene) scene.visible = camera.position.distanceTo(scene.position) < REACH
    },
  }
}
