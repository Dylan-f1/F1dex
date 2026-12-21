// Repères de Monaco : le Casino et ses tours à dôme, le Café de Paris et sa terrasse, les jardins avec leurs palmiers,
// l'hôtel de l'épingle, la piscine. Les emprises viennent de lib/circuits/monaco.js (posées par lib/landmarks.js, via
// getScenery, qui les passe aussi aux collisions) ; ici on ne dessine que la forme. Silhouettes, étages et couleurs sont
// un jugement de Claude, pas des relevés (photos `[À FOURNIR]`). Pièces réunies par matière (components/drive-batch.js),
// rien ne bouge. Appelé par components/drive-landmarks.js avec `kit` (outils partagés). Figé : les agents de vague n'y
// touchent pas (docs/CIRCUITS.md).

import { FORECOURT } from '@/lib/circuits/monaco'
import { indexAt } from '@/lib/drive-track'
import { heightAt } from '@/lib/relief'
import { TUNNEL } from '@/lib/tunnel'
import { v2 } from '@/lib/monaco-v2'
import { casinoTextures } from './monaco-pierre'
import { seededRandom } from '@/lib/noise'

const POOL_MODEL_URL = '/models/piscine-monaco.glb'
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
// Casino (2026-12-16, option C de Dylan) : pierre claire des encadrements, vitrage bleu-gris des baies et des portes,
// forme des trois baies. Jugements de Claude, à valider.
const CASINO_STONE_LIGHT = '#e9e2cf'
const CASINO_GLASS = '#41515f'
const CASINO_BAY = { width: 3, frame: 4, straight: 4.4, every: 6.7 } // m : vitre, encadrement, partie droite avant l'arc, écart entre baies
// Tirages de `random` que le Casino consommait avant le 2026-12-16 (24 appels à `tone`, avant les voitures) : voir `fixed`.
const CASINO_DRAWS = 24

export default function builders(kit) {
  const { THREE, road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, BAY, FOUNDATION } = kit
  const { pyramid, dome, gable } = kit.shapes
  // Matières de détail (façades en atlas, arcades, pierre de taille, dalles, gravier, pelouse) : créées ici, à la demande. Les
  // détails ajoutés le 2026-12-16 (chantier monaco-matieres) tirent leur hasard d'un générateur à eux : `random` du kit sert
  // encore aux palmiers et aux chênes, leur place ne doit pas bouger. Le Casino, sa place et sa fontaine ne sont pas touchés.
  kit.detail()
  const rng = seededRandom('monaco-matieres')
  const col = (hex) => new THREE.Color(hex)
  const STEEL = '#b9bcbd'
  const DARK = '#2b2f35'
  // Seule la Piscine a un modèle (.glb, fabriqué avec Sculta) qui remplace le dessin en code une fois chargé (voir
  // `swappable`). Le Casino reste entièrement en code (choix de Dylan, 2026-12-16, option C).
  const poolModel = swappable(POOL_MODEL_URL, 'eau')

  // Couleurs fixes du Casino : `tone()` consomme un tirage de `random` à chaque appel, même sans écart. Le Casino en
  // consommait 24 (voir `CASINO_DRAWS`) : on les rend d'un coup, puis on colore sans `tone`, pour que les voitures, le
  // Café de Paris, les jardins et tout ce qui est dessiné après gardent exactement leurs tirages.
  const colours = new Map()
  const fixed = (hex) => {
    if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex))
    return colours.get(hex)
  }

  // Matières de pierre du Casino (components/circuits/monaco-pierre.js), ajoutées au premier dessin.
  function casinoStone() {
    if (!materials.casinoPierre) {
      const textures = casinoTextures(THREE)
      resources.push(textures.stone, textures.base, textures.ashlar)
      materials.casinoPierre = { material: material({ map: textures.stone, roughness: 0.92 }), cast: true }
      materials.casinoRez = { material: material({ map: textures.base, roughness: 0.92 }), cast: true }
      materials.casinoMur = { material: material({ map: textures.ashlar, roughness: 0.92 }), cast: true }
    }
  }

  // Balustrade : lisses haute et basse, balustres carrés entre des piliers (un aux deux bouts et un tous les 6 m). `axis`
  // : 'x' (le long de la façade, à la profondeur `at`) ou 'z' (le long d'un côté, à l'abscisse `at`) ; `from` → `to` : la
  // portée ; `y` : le pied ; `height` : la hauteur totale. Jugement de Claude (proportions de la photo de la place).
  function railing(origin, axis, from, to, at, y, height, colour, step = 1.15) {
    const part = (middle, along, across, h, up) => (axis === 'x'
      ? { w: along, h, d: across, x: middle, z: at, y: up }
      : { w: across, h, d: along, x: at, z: middle, y: up })
    const span = to - from
    const piers = Math.max(1, Math.round(span / 6))
    const rail = 0.15
    batch.box('paint', origin, part((from + to) / 2, span, 0.34, rail, y + rail / 2), colour)
    batch.box('paint', origin, part((from + to) / 2, span, 0.4, rail + 0.03, y + height - (rail + 0.03) / 2), colour)
    for (let pier = 0; pier <= piers; pier += 1) batch.box('paint', origin, part(from + (span * pier) / piers, 0.5, 0.5, height, y + height / 2), colour)
    const baluster = height - rail * 2 - 0.03
    for (let pier = 0; pier < piers; pier += 1) {
      const gap = span / piers
      const count = Math.max(1, Math.floor((gap - 0.5) / step))
      for (let post = 0; post < count; post += 1) {
        batch.box('paint', origin, part(from + pier * gap + (gap * (post + 0.5)) / count, 0.22, 0.22, baluster, y + rail + baluster / 2), colour)
      }
    }
  }

  // Baie en plein cintre : encadrement de pierre (anneau extrudé), vitre en retrait, meneau, traverse et store. `shape` :
  // contour d'une arche dont le pied est à y = 0, droite sur `straight` puis demi-cercle.
  const archShape = (width, straight, base = 0) => {
    const radius = width / 2
    const shape = new THREE.Shape()
    shape.moveTo(-radius, base)
    shape.lineTo(-radius, straight)
    shape.absarc(0, straight, radius, Math.PI, 0, true)
    shape.lineTo(radius, base)
    shape.closePath()
    return shape
  }
  let bayGeometry = null
  function bayShapes() {
    if (!bayGeometry) {
      const outer = archShape(CASINO_BAY.frame, CASINO_BAY.straight, -0.15)
      const hole = archShape(CASINO_BAY.width, CASINO_BAY.straight, 0)
      outer.holes.push(hole)
      const frame = new THREE.ExtrudeGeometry(outer, { depth: 0.3, bevelEnabled: false, curveSegments: 12 })
      const glass = new THREE.ExtrudeGeometry(archShape(CASINO_BAY.width, CASINO_BAY.straight), { depth: 0.06, bevelEnabled: false, curveSegments: 12 })
      resources.push(frame, glass)
      bayGeometry = { frame, glass }
    }
    return bayGeometry
  }

  function bay(origin, face, x, y0, blind) {
    const { frame, glass } = bayShapes()
    const { width, straight } = CASINO_BAY
    batch.add('paint', frame, origin, { x, y: y0, z: face - 0.3 }, fixed(CASINO_STONE_LIGHT)) // son devant est à face − 0,3
    batch.add('carglass', glass, origin, { x, y: y0, z: face - 0.1 }, fixed(CASINO_GLASS)) // vitre en retrait de 0,2 m
    if (blind > 0) batch.box('cloth', origin, { w: width - 0.1, h: blind, d: 0.03, x, z: face - 0.115, y: y0 + straight - blind / 2 }, fixed('#f1ede2')) // store baissé depuis la naissance de l'arc
    batch.box('paint', origin, { w: 0.12, h: straight + width / 2, d: 0.1, x, z: face - 0.15, y: y0 + (straight + width / 2) / 2 }, fixed('#ece6d6')) // meneau
    batch.box('paint', origin, { w: width, h: 0.12, d: 0.1, x, z: face - 0.15, y: y0 + straight }, fixed('#ece6d6')) // traverse à la naissance de l'arc
    batch.box('paint', origin, { w: width, h: 0.12, d: 0.1, x, z: face - 0.15, y: y0 + straight * 0.62 }, fixed('#ece6d6'))
    batch.box('paint', origin, { w: 0.6, h: 0.95, d: 0.5, x, z: face - 0.15, y: y0 + straight + CASINO_BAY.frame / 2 - 0.15 }, fixed('#e4dcc8')) // clé de l'arc, saillante
  }

  // Ouverture rectangulaire à encadrement (portes sous la marquise, jours du dernier étage des tours) : vitre en retrait,
  // montants et linteau de pierre qui avancent de 0,16 m. `face` : z de la paroi.
  function opening(origin, face, x, y0, w, h) {
    const frame = 0.3
    batch.box('carglass', origin, { w, h, d: 0.1, x, z: face - 0.01, y: y0 + h / 2 }, fixed(CASINO_GLASS))
    for (const side of [-1, 1]) batch.box('paint', origin, { w: frame, h: h + frame, d: 0.2, x: x + side * (w / 2 + frame / 2), z: face - 0.06, y: y0 + (h + frame) / 2 }, fixed(CASINO_STONE_LIGHT))
    batch.box('paint', origin, { w: w + frame * 2, h: frame, d: 0.2, x, z: face - 0.06, y: y0 + h + frame / 2 }, fixed(CASINO_STONE_LIGHT))
  }

  // Horloge de l'avant-corps : panneau de pierre carré, anneau, cadran blanc cassé, douze repères, deux aiguilles sombres.
  // Ni chiffres ni texte. L'heure est figée (14 h 40). Le spectateur est du côté -z et regarde vers +z : sa droite est -x,
  // donc un angle d'horloge θ (horaire, depuis midi) va vers (-sin θ, cos θ) et la pièce tourne de `tiltZ = θ`.
  function clock(origin, face, y) {
    const disc = (radius, depth) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, depth, 40).rotateX(Math.PI / 2)
      resources.push(geometry)
      return geometry
    }
    batch.box('paint', origin, { w: 5, h: 5, d: 0.3, x: 0, z: face - 0.15, y }, fixed(STONE))
    batch.add('paint', disc(2.05, 0.2), origin, { x: 0, y, z: face - 0.4 }, fixed(CASINO_STONE_LIGHT))
    batch.add('paint', disc(1.8, 0.1), origin, { x: 0, y, z: face - 0.55 }, fixed(WHITE))
    const spot = (angle, reach, length, width, z, colour) => {
      const radians = (angle * Math.PI) / 180
      batch.box('paint', origin, { w: width, h: length, d: 0.04, x: -Math.sin(radians) * reach, y: y + Math.cos(radians) * reach, z, tiltZ: radians }, fixed(colour))
    }
    for (let hour = 0; hour < 12; hour += 1) spot(hour * 30, 1.5, hour % 3 ? 0.26 : 0.42, hour % 3 ? 0.08 : 0.12, face - 0.62, '#3a3833')
    spot(80, 0.45, 0.95, 0.17, face - 0.66, '#2b2a28') // heure : 2 h 40
    spot(240, 0.7, 1.45, 0.1, face - 0.7, '#2b2a28') // minutes
    batch.add('paint', disc(0.16, 0.06), origin, { x: 0, y, z: face - 0.73 }, fixed('#2b2a28'))
  }

  // Casino (photo de la place, Commons) : socle, ailes à deux étages de fenêtres sous une balustrade, deux tours à dôme qui
  // encadrent un avant-corps (marquise sur piliers et terrasse à balustrade, trois baies en plein cintre, horloge).
  // Choix de Dylan du 2026-12-16 : le Casino reste en code, avec horloge, balustrade et trois baies (option C). Mêmes
  // emprises, mêmes hauteurs et même `FORECOURT` qu'avant : les voitures garées ne bougent pas. Détail de matière :
  // components/circuits/monaco-pierre.js. Proportions et teintes : jugement de Claude, à valider.
  function casino(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const front = -depth / 2 // la façade principale regarde la piste
    for (let draw = 0; draw < CASINO_DRAWS; draw += 1) random() // voir `fixed`
    casinoStone()
    const groundFloor = high + 5.4
    const top = groundFloor + (Math.max(3, floors - 3) - 1) * BAY // haut des murs, sous la corniche
    const roofTop = top + 0.6
    const cream = fixed(CREAM)
    const light = fixed(CASINO_STONE_LIGHT)
    const centre = length * 0.3
    const tower = FORECOURT.tower
    // Socle jusqu'au niveau de la place, et masse pleine un peu rentrée derrière les murs (dos et côtés du centre).
    batch.box('paint', origin, { w: length, h: high - base, d: depth, y: (base + high) / 2 }, fixed(STONE))
    batch.box('paint', origin, { w: length - 0.6, h: top - high, d: depth - 0.6, y: (high + top) / 2 }, cream)
    // Ailes : rez-de-chaussée à arcades (4 travées de 5,65 m), puis 5 travées de fenêtres de 4,2 m et un pilier d'angle
    // plein côté tour. La texture part du côté de la tour pour l'aile gauche, du côté du bout pour la droite : les
    // travées entières sont toujours du côté du bout, le pilier plein côté tour.
    const wing = (length - centre) / 2 - tower // 22,6 m
    const bays = Math.floor((wing - 1) / BAY) // 5 travées
    const pier = wing - bays * BAY // 1,6 m
    for (const side of [-1, 1]) {
      batch.box('casinoRez', origin, { w: wing, h: 5.4, d: depth, x: side * (centre / 2 + tower + wing / 2), y: high + 2.7 }, cream, wing / 4, [side > 0 ? 0 : 2, 0])
      batch.box('casinoPierre', origin, { w: bays * BAY, h: top - groundFloor, d: depth, x: side * (length / 2 - (bays * BAY) / 2), y: (groundFloor + top) / 2 }, cream, BAY, [side > 0 ? 1 : 3, 0])
      batch.box('casinoMur', origin, { w: pier, h: top - groundFloor, d: depth + 0.2, x: side * (centre / 2 + tower + pier / 2), z: -0.1, y: (groundFloor + top) / 2 }, cream, 8.4)
      batch.box('paint', origin, { w: wing, h: 0.4, d: depth + 0.6, x: side * (centre / 2 + tower + wing / 2), y: groundFloor }, light) // bandeau au-dessus des arcades
    }
    batch.box('paint', origin, { w: length + 0.8, h: 0.6, d: depth + 0.8, y: top + 0.3 }, fixed(STONE)) // corniche
    // Balustrade du toit : devant les ailes, sur les deux côtés et au dos (les tours et l'avant-corps la coupent devant).
    const edge = { x: length / 2 + 0.15, z: depth / 2 + 0.15 } // axe des balustrades : leurs piliers (0,5 m) affleurent la corniche
    for (const side of [-1, 1]) {
      const near = side * (centre / 2 + tower)
      railing(origin, 'x', Math.min(near, side * edge.x), Math.max(near, side * edge.x), -edge.z, roofTop, 1, light)
      railing(origin, 'z', -edge.z, edge.z, side * edge.x, roofTop, 1, light, 2.2) // côtés et dos, peu vus : balustres plus espacés
    }
    railing(origin, 'x', -edge.x, edge.x, edge.z, roofTop, 1, light, 2.2)
    // Toit de zinc à deux pans, bas : de loin, le Casino se reconnaît à sa toiture vert-de-gris autant qu'à ses dômes.
    batch.add('roof', gable(THREE, length - 1, depth - 1, 5.4, resources), origin, { y: roofTop }, fixed('#7d978c'))
    // Avant-corps central : mur plein de pierre, trois baies, horloge, marquise sur piliers, terrasse à balustrade.
    const face = front - 5.6 // le devant de l'avant-corps
    const frontTop = roofTop + 4.8
    batch.box('casinoMur', origin, { w: centre, h: frontTop - high - 0.2, d: 6, x: 0, z: front - 2.6, y: (high + 0.2 + frontTop) / 2 }, cream, 8.4)
    batch.box('paint', origin, { w: centre + 1.2, h: 0.6, d: 7.2, x: 0, z: front - 2.6, y: frontTop }, fixed(STONE)) // corniche de l'avant-corps
    batch.add('roof', gable(THREE, centre, 6, 4.2, resources), origin, { x: 0, y: roofTop + 5, z: front - 2.6 }, fixed(VERDIGRIS))
    for (const side of [-1, 1]) batch.box('paint', origin, { w: 0.9, h: frontTop - high - 0.4, d: 0.3, x: side * (centre / 2 - 0.45), z: face - 0.15, y: (high + 0.2 + frontTop - 0.2) / 2 }, light) // pilastres d'angle
    const deck = high + 5.85 // dessus de la marquise
    batch.box('paint', origin, { w: centre + 3, h: 0.5, d: 7.5, x: 0, z: front - 3.2, y: high + 5.6 }, fixed(WHITE)) // marquise
    for (let pillar = -3; pillar <= 3; pillar += 1) {
      batch.box('paint', origin, { w: 0.9, h: 5.4, d: 0.9, x: (pillar * (centre - 2)) / 6, z: front - 6.4, y: high + 2.7 }, fixed(WHITE))
    }
    const rim = (centre + 3) / 2 - 0.17
    railing(origin, 'x', -rim, rim, front - 6.78, deck, 0.95, fixed('#f0ece0'))
    for (const side of [-1, 1]) railing(origin, 'z', front - 6.78, face - 0.05, side * rim, deck, 0.95, fixed('#f0ece0'))
    for (const door of [-6.7, -2.23, 2.23, 6.7]) opening(origin, face, door, high + 0.15, 2.4, 3.9) // portes sous la marquise
    const bayBase = deck + 0.1
    for (const [bayX, blind] of [[-CASINO_BAY.every, 1.7], [0, 0], [CASINO_BAY.every, 3.1]]) bay(origin, face, bayX, bayBase, blind)
    clock(origin, face, high + 16.3)
    // Deux tours coiffées d'un dôme et d'un lanternon, qui encadrent l'avant-corps et l'horloge (photo de la place,
    // Commons) : elles ne sont pas aux angles. Couleur des dômes : jugement de Claude. Deux étages de fenêtres de 5,5 m,
    // un bandeau, puis un étage de pierre pleine percé de deux jours étroits.
    const towerX0 = centre / 2 + tower / 2
    const cell = tower / 2 // 5,5 m : deux travées par face
    const stage = groundFloor + cell * 2
    for (const side of [-1, 1]) {
      const towerX = side * towerX0
      const towerZ = front + tower / 2
      batch.box('casinoRez', origin, { w: tower, h: 5.4, d: tower, x: towerX, z: towerZ, y: high + 2.7 }, cream, cell, [side > 0 ? 0 : 2, 0])
      batch.box('casinoPierre', origin, { w: tower, h: cell * 2, d: tower, x: towerX, z: towerZ, y: groundFloor + cell }, cream, cell, [side > 0 ? 2 : 0, 0])
      batch.box('paint', origin, { w: tower + 0.6, h: 0.4, d: tower + 0.6, x: towerX, z: towerZ, y: groundFloor }, light) // bandeau au-dessus des arcades
      batch.box('paint', origin, { w: tower + 0.8, h: 0.5, d: tower + 0.8, x: towerX, z: towerZ, y: stage + 0.05 }, fixed(STONE)) // corniche entre les deux étages
      batch.box('casinoMur', origin, { w: tower, h: roofTop + 9 - stage, d: tower, x: towerX, z: towerZ, y: (stage + roofTop + 9) / 2 }, cream, 8.4)
      for (const jour of [-2.4, 2.4]) opening(origin, front, towerX + jour, stage + 1.5, 1.2, 3.6)
      batch.box('paint', origin, { w: tower + 1.2, h: 0.7, d: tower + 1.2, x: towerX, z: towerZ, y: roofTop + 9 + 0.35 }, fixed(STONE))
      batch.add('roof', dome(THREE, 5.6, resources), origin, { x: towerX, y: roofTop + 9.7, z: towerZ }, fixed(VERDIGRIS))
      batch.box('paint', origin, { w: 1.6, h: 3, d: 1.6, x: towerX, z: towerZ, y: roofTop + 9.7 + 5.6 + 1.2 }, fixed(STONE))
      batch.add('roof', pyramid(THREE, 2, 2, 3.2, resources), origin, { x: towerX, y: roofTop + 9.7 + 5.6 + 2.7, z: towerZ }, fixed(VERDIGRIS))
    }
    // Monaco v2 (?monaco=casino) : pendant la course, aucune voiture garée sur la place (onboard 2025, t 18–20).
    // Les emplacements restent calculés (tests/monaco-freeze.test.js), seul le dessin est retiré.
    if (!v2(road, 'casino')) for (const car of landmark.cars ?? []) parkedCar(car)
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
    const roofTop = body(origin, { length, depth, floors, base, high, wall, ground: 4.6, detail: 'riviera' })
    batch.add('roof', gable(THREE, length, depth, depth * 0.24, resources), origin, { y: roofTop }, tone(CAFE_ROOF))
    chimneys(origin, { length, depth, roofTop, rise: depth * 0.24, wall, count: 5 })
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
    // Plancher de la terrasse : dalles de pierre à la hauteur du seuil (l'épaisseur rattrape la pente), bordure de la terrasse.
    batch.box('paving', origin, { w: length - 1, h: 0.5, d: 3.9, z: front - 2.2, y: high - 0.15 }, col('#d6cbb0'), 7)
    batch.box('paint', origin, { w: length - 1, h: 0.14, d: 0.22, z: front - 4.2, y: high + 0.07 }, col(STONE))
    planter(origin, -length / 2 + 1.2, front - 4.0, high)
    planter(origin, length / 2 - 1.2, front - 4.0, high)
    for (let table = 0; table < Math.floor(length / 6); table += 1) {
      const tx = -length / 2 + 3 + table * 6
      for (const [dx, dz] of [[-0.78, 0], [0.78, 0], [0, -0.78], [0, 0.78]]) chair(origin, tx + dx, front - 3 + dz, high, [dx, dz])
      if (table % 2 === 0) planter(origin, tx + 3, front - 4.0, high, 1.8)
      batch.box('paint', origin, { w: 1, h: 0.08, d: 1, x: tx, z: front - 3, y: high + 0.8 }, tone('#2c2f33'))
      batch.box('paint', origin, { w: 0.08, h: 0.8, d: 0.08, x: tx, z: front - 3, y: high + 0.4 }, tone('#2c2f33'))
      batch.box('cloth', origin, { w: 2.6, h: 0.1, d: 2.6, x: tx, z: front - 3, y: high + 2.6, tiltZ: 0.06 }, tone(table % 2 ? WHITE : '#e9d6a4'))
      batch.box('paint', origin, { w: 0.07, h: 2.6, d: 0.07, x: tx, z: front - 3, y: high + 1.3 }, tone('#aeb2b8'))
    }
  }

  // Cheminées qui percent un toit à deux pans (faîtage le long de x, hauteur `rise` au faîtage) : souche enduite, couvre-mur de
  // pierre, deux boisseaux de terre cuite.
  function chimneys(origin, { length, depth, roofTop, rise, wall, count }) {
    for (let stack = 0; stack < count; stack += 1) {
      const x = ((stack + 0.5) / count - 0.5) * length * 0.82 + (rng() - 0.5) * 3
      const z = (rng() < 0.5 ? -1 : 1) * depth * (0.08 + rng() * 0.14)
      const height = rise * (1 - Math.abs(z) / (depth / 2 + 0.3)) + 1.7
      batch.box('paint', origin, { w: 1.1, h: height, d: 0.9, x, y: roofTop + height / 2, z }, wall)
      batch.box('paint', origin, { w: 1.4, h: 0.25, d: 1.2, x, y: roofTop + height + 0.12, z }, col(STONE))
      for (const side of [-1, 1]) batch.box('paint', origin, { w: 0.34, h: 0.5, d: 0.34, x: x + side * 0.25, y: roofTop + height + 0.5, z }, col('#8c5a43'))
    }
  }

  // Position d'un point (lx, lz) du repère d'un bâtiment dans le monde, et origine d'un objet posé là, tourné de `turn`.
  const placed = (origin, lx, lz, turn = 0) => {
    const cos = Math.cos(origin.rotation)
    const sin = Math.sin(origin.rotation)
    return { x: origin.x + lx * cos + lz * sin, y: 0, z: origin.z - lx * sin + lz * cos, rotation: origin.rotation + turn }
  }

  // Chaise de bistrot : assise, dossier du côté opposé à la table, quatre pieds (une boîte pour les deux pieds d'un côté).
  function chair(origin, lx, lz, y, away) {
    const at = placed(origin, lx, lz, Math.atan2(-away[0], -away[1]))
    const wood = col('#4a3b2c')
    batch.box('paint', at, { w: 0.42, h: 0.05, d: 0.42, y: y + 0.45 }, wood)
    batch.box('paint', at, { w: 0.42, h: 0.42, d: 0.04, z: -0.19, y: y + 0.69 }, wood)
    for (const side of [-1, 1]) batch.box('paint', at, { w: 0.04, h: 0.45, d: 0.4, x: side * 0.18, y: y + 0.225 }, wood)
  }

  // Jardinière de terrasse : caisson vert sombre, terre, buis taillé en boule ou en haie basse.
  function planter(origin, lx, lz, y, wide = 1.3) {
    batch.box('paint', origin, { w: wide, h: 0.55, d: 0.55, x: lx, z: lz, y: y + 0.275 }, col(CAFE_GREEN))
    batch.box('paint', origin, { w: wide + 0.1, h: 0.08, d: 0.62, x: lx, z: lz, y: y + 0.58 }, col('#3b6a56'))
    batch.box('leaf', origin, { w: wide - 0.15, h: 0.5, d: 0.42, x: lx, z: lz, y: y + 0.85 }, col('#476f33'))
  }

  // Réverbère : socle, fût, lanterne.
  function lampPost(origin, lx, lz, y) {
    batch.box('paint', origin, { w: 0.34, h: 0.55, d: 0.34, x: lx, z: lz, y: y + 0.27 }, col(DARK))
    batch.box('paint', origin, { w: 0.13, h: 3.4, d: 0.13, x: lx, z: lz, y: y + 2.25 }, col(DARK))
    batch.box('paint', origin, { w: 0.4, h: 0.55, d: 0.4, x: lx, z: lz, y: y + 4.2 }, col('#ece4cc'))
    batch.box('paint', origin, { w: 0.52, h: 0.1, d: 0.52, x: lx, z: lz, y: y + 4.52 }, col(DARK))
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
    // 2026-12-16 : soubassement en pierre de taille, pelouse et allées en vraies matières (herbe, gravier), haie basse et bancs.
    batch.box('wallStone', origin, { w: length, h: Math.max(0.2, level - base), d: depth, y: (base + level) / 2 }, col('#cdc2a4'), 3)
    batch.box('lawn', origin, { w: length - 1.6, h: 0.1, d: depth - 1.6, y: level + 0.06 }, col('#8cae5e'), 7)
    batch.box('pathGravel', origin, { w: length - 1.6, h: 0.12, d: 2.6, y: level + 0.07 }, col('#e4dcc2'), 3.5)
    batch.box('pathGravel', origin, { w: 2.6, h: 0.12, d: depth - 1.6, y: level + 0.07 }, col('#e4dcc2'), 3.5)
    for (const edge of [-1, 1]) {
      batch.box('paint', origin, { w: length - 1.6, h: 0.16, d: 0.3, z: edge * (depth / 2 - 0.6), y: level + 0.08 }, col(STONE)) // bordure de pierre
      batch.box('leaf', origin, { w: length - 3, h: 0.75, d: 0.7, z: edge * (depth / 2 - 1.3), y: level + 0.45 }, col('#42672f')) // haie basse
    }
    for (const [bx, bz] of [[-10, 2.1], [10, -2.1], [-10, -2.1], [10, 2.1]]) {
      const bench = placed(origin, bx, bz, bz > 0 ? Math.PI : 0)
      batch.box('paint', bench, { w: 1.8, h: 0.06, d: 0.45, y: level + 0.5 }, col('#6a5238'))
      batch.box('paint', bench, { w: 1.8, h: 0.4, d: 0.05, z: -0.2, y: level + 0.75 }, col('#6a5238'))
      for (const side of [-1, 1]) batch.box('paint', bench, { w: 0.08, h: 0.5, d: 0.4, x: side * 0.8, y: level + 0.25 }, col(DARK))
    }
    for (const at of [-0.3, 0.3]) lampPost(origin, at * length, 2.0, level)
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
    const roofTop = body(origin, { length, depth, floors, base, high, wall, ground: 5.4, detail: 'riviera' })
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
    batch.box('detailFacade', origin, { w: length * 0.7, h: BAY, d: depth * 0.7, y: roofTop + BAY / 2 }, wall, BAY, [1, 2])
    batch.box('paint', origin, { w: length * 0.7 + 0.8, h: 0.5, d: depth * 0.7 + 0.8, y: roofTop + BAY + 0.25 }, tone(STONE))
    batch.box('paint', origin, { w: 3.4, h: 2.6, d: 3.4, x: length * 0.12, y: roofTop + BAY + 1.8 }, tone(STONE))
    // Détails de toit (2026-12-16) : groupes de climatisation en batterie, deux citernes, antennes, garde-corps du toit-terrasse.
    const roof = roofTop + BAY + 0.5
    for (let unit = 0; unit < 7; unit += 1) {
      batch.box('paint', origin, { w: 1.5, h: 1.1, d: 0.9, x: -length * 0.3 + unit * 1.9, y: roof + 0.55, z: depth * 0.18 }, col(STEEL))
      batch.box('paint', origin, { w: 1.3, h: 0.08, d: 0.8, x: -length * 0.3 + unit * 1.9, y: roof + 1.14, z: depth * 0.18 }, col('#6d7276'))
    }
    for (const side of [-1, 1]) batch.box('paint', origin, { w: 1.7, h: 2.2, d: 1.7, x: length * 0.22 + side * 2.2, y: roof + 1.1, z: -depth * 0.14 }, col('#d8d4c8'))
    for (const side of [-1, 1]) batch.box('paint', origin, { w: 0.08, h: 6.5, d: 0.08, x: length * 0.1 + side * 7, y: roof + 3.25, z: depth * 0.05 }, col(STEEL))
    const railing = length * 0.7 - 0.6
    for (const edge of [-1, 1]) {
      batch.box('paint', origin, { w: railing, h: 0.07, d: 0.07, y: roof + 1.0, z: edge * (depth * 0.35 - 0.3) }, col(STEEL))
      batch.box('paint', origin, { w: railing, h: 0.05, d: 0.05, y: roof + 0.5, z: edge * (depth * 0.35 - 0.3) }, col(STEEL))
    }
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
    const roofTop = body(origin, { length, depth, floors, base, high, wall, detail: 'pierre' })
    batch.add('roof', gable(THREE, length - 1, depth - 1, 4.2, resources), origin, { y: roofTop }, tone(SLATE_DARK))
    chimneys(origin, { length: length - 8, depth: depth - 1, roofTop, rise: 4.2, wall, count: 6 })
    for (let floor = 2; floor < floors; floor += 2) {
      batch.box('paint', origin, { w: length * 0.9, h: 0.22, d: 1.1, z: front - 0.5, y: high + 5.4 + (floor - 1) * BAY + 0.1 }, tone(WHITE))
    }
    for (const side of [-1, 1]) {
      const towerX = side * (length / 2 - 6)
      // Tambour à fenêtres puis dôme plus étroit que lui, et un lanternon.
      batch.box('detailStone', origin, { w: 10, h: BAY * 1.5, d: 10, x: towerX, z: front + 5, y: roofTop + (BAY * 1.5) / 2 }, wall, BAY, [side > 0 ? 1 : 2, 1])
      batch.box('paint', origin, { w: 10.8, h: 0.6, d: 10.8, x: towerX, z: front + 5, y: roofTop + BAY * 1.5 + 0.3 }, tone(STONE))
      batch.add('roof', dome(THREE, 4.4, resources), origin, { x: towerX, y: roofTop + BAY * 1.5 + 0.6, z: front + 5 }, tone(SLATE_DARK))
      batch.box('paint', origin, { w: 1.2, h: 2.4, d: 1.2, x: towerX, z: front + 5, y: roofTop + BAY * 1.5 + 0.6 + 4.4 + 1 }, tone(STONE))
    }
    const stores = Math.floor(length / 4.2)
    for (let store = 0; store < stores; store += 1) {
      batch.box('cloth', origin, { w: 3.6, h: 0.12, d: 2.4, x: -length / 2 + 2.1 + store * 4.2, z: front - 1.3, y: high + 3.8, tiltX: -0.18 }, tone(WHITE))
    }
    // Détails de l'entrée et des balcons (2026-12-16) : emmarchement, marquise de verre sur deux colonnes, jardinières à buis en
    // boule, réverbères, garde-corps de fer sur les balcons. Proportions : jugement de Claude, photos [À FOURNIR].
    const stone = col('#d9d1bd')
    for (let step = 0; step < 3; step += 1) {
      const rise = 0.17 * (3 - step)
      batch.box('paint', origin, { w: 9.4 - step * 0.4, h: rise, d: 0.45, z: front - 0.3 - step * 0.45 - 0.22, y: high + rise / 2 }, stone)
    }
    batch.box('carglass', origin, { w: 9.4, h: 0.1, d: 3.2, z: front - 1.9, y: high + 4.7, tiltX: -0.06 }, col('#27333c'))
    batch.box('paint', origin, { w: 9.6, h: 0.22, d: 0.2, z: front - 3.4, y: high + 4.6 }, col(DARK))
    for (const side of [-1, 1]) batch.box('paint', origin, { w: 0.22, h: 4.6, d: 0.22, x: side * 4.5, z: front - 3.3, y: high + 2.3 }, col(DARK))
    const crown = new THREE.IcosahedronGeometry(0.7, 1)
    resources.push(crown)
    for (const side of [-1, 1]) {
      for (const at of [6.2, 9.0]) {
        batch.box('paint', origin, { w: 0.9, h: 0.75, d: 0.9, x: side * at, z: front - 1.2, y: high + 0.375 }, stone)
        batch.add('leaf', crown, origin, { x: side * at, z: front - 1.2, y: high + 1.45 }, col('#3f6a2f'))
      }
    }
    for (const at of [-15, -5, 5, 15]) lampPost(origin, at, front - 2.6, high)
    for (let floor = 2; floor < floors; floor += 2) {
      const rail = high + 5.4 + (floor - 1) * BAY + 0.22
      batch.box('paint', origin, { w: length * 0.9, h: 0.06, d: 0.06, z: front - 1.0, y: rail + 0.95 }, col(DARK))
      batch.box('paint', origin, { w: length * 0.9, h: 0.05, d: 0.05, z: front - 1.0, y: rail + 0.45 }, col(DARK))
      for (let post = -9; post <= 9; post += 1) batch.box('paint', origin, { w: 0.05, h: 0.95, d: 0.05, x: (post * length * 0.9) / 19, z: front - 1.0, y: rail + 0.47 }, col(DARK))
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
    batch.box('wallStone', origin, { w: length, h: level - low + FOUNDATION + 0.3, d: depth, y: (low - FOUNDATION + level + 0.3) / 2 }, col('#e2dccd'), 3) // socle en pierre de taille (2026-12-16)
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

  return { casino, cafe, garden, hotel, fountain, roundgarden, grandhotel, pool }
}
