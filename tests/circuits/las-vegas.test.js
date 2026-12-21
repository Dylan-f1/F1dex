// Décor de Las Vegas en essai (docs/CIRCUITS.md) : chaque repère à sa place réelle, du bon côté, loin de la piste et de
// la voie des stands ; le paddock derrière le bâtiment des stands sans le toucher ; la ville générique basse et hors des
// emprises des repères.
import test from 'node:test'
import assert from 'node:assert/strict'
import circuit, { FILLER, THEMED, THEMED_LANDMARKS } from '../../lib/circuits/las-vegas.js'
import { circuitBySlug } from '../../lib/circuits/index.js'
import { getScenery, makeNearest, pitBlocks } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

// Centres réels dans le repère du jeu : contours OSM (ou points Wikidata) reportés par le recalage du tracé OSM
// (relation 16696508) sur la ligne centrale MultiViewer, 4 m d'écart moyen (lib/circuits/las-vegas.js, en tête).
const REAL_CENTRES = {
  sphere: [-507, -396], // OSM way 976405284 (centre de la boule)
  lac: [443, 674], // OSM way 22971030 (le repère est moins profond que le contour : jusqu'à 25 m d'écart)
  'harmon-trois-ailes': [1032, 221], // OSM way 276427203
  'harmon-50-etages': [913, 203], // Wikidata Q3391421
  'harmon-doree-1': [1020, -18], // OSM way 95223231
  'harmon-doree-2': [1096, -17], // OSM way 95223232
  'harmon-doree-3': [1179, -5], // OSM way 95223224
  'strip-o-y-nord': [-907, 500], // Wikidata Q1360313
  'strip-o-y-sud': [-485, 629], // Wikidata Q900983
  'strip-o-lac': [415, 920], // OSM way 25723909
  'strip-o-jumelle-1': [735, 663], // OSM way 134795273
  'strip-e-u': [-528, 243], // OSM way 30618090
  'strip-e-39-etages': [742, 413], // OSM way 134921373
  'sands-196-m': [-794, 114], // OSM way 30424125
}

// Décor calculé une fois pour tous les tests (plusieurs secondes) ; `city` est lu pendant l'essai.
let cached = null
function scene() {
  cached ??= withDecor('las-vegas', () => {
    const road = loadCircuit('las-vegas')
    const scenery = getScenery(road)
    return { road, landmarks: scenery.landmarks, pit: scenery.pit, stands: scenery.stands, city: scenery.city }
  })
  return cached
}

// Centre de la boule de la Sphere : décalé de `ball.z` dans son emprise (la place).
function ballCentre(sphere) {
  const offset = circuit.landmarks.find((spec) => spec.id === 'sphere').ball.z
  return { x: sphere.x + offset * Math.sin(sphere.rotation), z: sphere.z + offset * Math.cos(sphere.rotation) }
}

test('Las Vegas en essai : chaque repère déclaré est posé, du côté et à l’abscisse voulus', () => {
  const { landmarks } = scene()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), circuit.landmarks.map((landmark) => landmark.id).sort())
  for (const spec of circuit.landmarks) {
    const placed = landmarks.find((landmark) => landmark.id === spec.id)
    const wanted = spec.plot ?? spec // la Sphere est posée par `plot`
    assert.equal(placed.side, wanted.side, spec.id)
    assert.ok(Math.abs(placed.s - wanted.s) <= 50, `${spec.id} : posé à s ${placed.s} au lieu de ${wanted.s}`)
    assert.equal(placed.length, wanted.length, `${spec.id} : raccourci`)
  }
})

test('Las Vegas : les repères sont à moins de 30 m de leur centre réel (OSM, Wikidata)', () => {
  const { landmarks } = scene()
  for (const [id, [x, z]] of Object.entries(REAL_CENTRES)) {
    const found = landmarks.find((landmark) => landmark.id === id)
    const placed = id === 'sphere' ? ballCentre(found) : found
    const gap = Math.hypot(placed.x - x, placed.z - z)
    assert.ok(gap < 30, `${id} : ${gap.toFixed(0)} m du centre réel`)
  }
})

test('Las Vegas : la Sphere est dans la boucle des virages 7 à 9, à gauche de Sands Avenue (117 m en vrai)', () => {
  const { road, landmarks, city } = scene()
  const ball = ballCentre(landmarks.find((landmark) => landmark.id === 'sphere'))
  const nearest = makeNearest(road)
  const gap = nearest(ball.x, ball.z, 200)
  assert.ok(gap > 85 && gap < 130, `${gap.toFixed(0)} m de l'axe`)
  // On la voit depuis la route : pas d'immeuble générique autour de la boule.
  const crowding = city.filter((building) => !building.landmark && Math.hypot(building.x - ball.x, building.z - ball.z) < 157 / 2 + 40)
  assert.equal(crowding.length, 0)
})

test('Las Vegas : aucune emprise sur la piste, sur la voie des stands ni sur une autre', () => {
  const { road, landmarks } = scene()
  const nearest = makeNearest(road)
  const need = road.width / 2 + 1.9 + 5.5 // glissière puis 5,5 m, comme la pose (lib/landmarks.js)
  for (const landmark of landmarks) {
    const cos = Math.cos(landmark.rotation)
    const sin = Math.sin(landmark.rotation)
    for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1]]) {
      const x = landmark.x + (a * landmark.length * cos + b * landmark.depth * sin) / 2
      const z = landmark.z + (-a * landmark.length * sin + b * landmark.depth * cos) / 2
      assert.ok(nearest(x, z, need) >= need, `${landmark.id} : un coin touche la piste`)
      assert.equal(nearPitLane(road, x, z, 1), false, `${landmark.id} : sur la voie des stands`)
    }
    for (const other of landmarks) if (other !== landmark) assert.equal(rectsOverlap(landmark, other, 0), false, `${landmark.id} / ${other.id}`)
  }
})

test('Las Vegas : le paddock est derrière le bâtiment des stands, sans le toucher', () => {
  const { landmarks, pit } = scene()
  const paddock = landmarks.find((landmark) => landmark.id === 'paddock')
  const blocks = pitBlocks(pit)
  assert.ok(blocks.length > 0, 'un bâtiment des stands')
  for (const block of blocks) assert.equal(rectsOverlap(paddock, block, 1), false)
  // Centre du contour OSM (way 1198427833) : [744, -426] ; le repère n'en garde que l'arrière.
  assert.ok(Math.hypot(paddock.x - 744, paddock.z - -426) < 30)
})

test('Las Vegas : la ville générique est basse comme OSM (2 à 9 niveaux) et hors des emprises des repères', () => {
  const { city, landmarks, stands } = scene()
  const buildings = city.filter((building) => !building.landmark)
  assert.ok(buildings.length > 300, `${buildings.length} immeubles`)
  assert.ok(buildings.every((building) => building.floors <= FILLER.tallest))
  const floors = buildings.map((building) => building.floors).sort((a, b) => a - b)
  const at = (share) => floors[Math.floor(share * (floors.length - 1))]
  const mean = floors.reduce((sum, value) => sum + value, 0) / floors.length
  // Relevé OSM (lib/circuits/las-vegas.js) : 10 % à 2, 25 % à 2,6, médiane 3, 75 % à 5, 90 % à 8,8, moyenne 4,3.
  assert.ok(at(0.1) >= 1 && at(0.1) <= 2, `10 % à ${at(0.1)}`)
  assert.ok(at(0.5) >= 3 && at(0.5) <= 4, `médiane ${at(0.5)}`)
  assert.ok(at(0.75) >= 4 && at(0.75) <= 6, `75 % à ${at(0.75)}`)
  assert.ok(at(0.9) >= 6 && at(0.9) <= 9, `90 % à ${at(0.9)}`)
  assert.ok(mean > 3.5 && mean < 4.8, `moyenne ${mean.toFixed(2)} (OSM : 4,3)`)
  for (const landmark of landmarks) {
    assert.equal(buildings.filter((building) => rectsOverlap(building, landmark, 0)).length, 0, `${landmark.id} : un immeuble dedans`)
    assert.equal(stands.filter((stand) => rectsOverlap(stand, landmark, 0)).length, 0, `${landmark.id} : une tribune dedans`)
  }
})

test('Las Vegas : les tours ont leur hauteur réelle et un plan connu ; les repères à thème sont construits (choix de Dylan)', () => {
  assert.equal(THEMED, true, 'repères à thème construits (point 2 B, 2026-12-15)')
  assert.deepEqual(FILLER.floors, [2, 3])
  const towers = circuit.landmarks.filter((landmark) => landmark.kind === 'tower')
  assert.ok(towers.length >= 30, `${towers.length} tours`)
  for (const tower of towers) {
    assert.ok(tower.height >= 50 && tower.height <= 200, `${tower.id} : ${tower.height} m`)
    assert.ok(['slab', 'y', 'u', 'curve'].includes(tower.plan), tower.id)
  }
  // La plus haute (OSM way 30424125, 196 m) et la Sphere (112 m) : ordre des hauteurs respecté.
  assert.equal(Math.max(...towers.map((tower) => tower.height)), 196)
  for (const spec of THEMED_LANDMARKS) assert.ok(circuit.landmarks.includes(spec), `${spec.id} est dans les repères`)
})

test('Las Vegas : réplique de la tour en treillis et campanile à leur place réelle (OSM)', () => {
  const { landmarks } = scene()
  // Réplique : OSM way 27831699, centre [479, 496] ; campanile : way 43875964, [-522, 438].
  const lattice = landmarks.find((landmark) => landmark.id === 'tour-treillis')
  assert.ok(Math.hypot(lattice.x - 479, lattice.z - 496) < 30)
  const campanile = landmarks.find((landmark) => landmark.id === 'campanile')
  assert.ok(Math.hypot(campanile.x - -522, campanile.z - 438) < 30)
  assert.ok(landmarks.some((landmark) => landmark.id === 'grande-roue'))
})

test('Las Vegas : les tours ajoutées sont à moins de 50 m (abscisse) de leur centre OSM, reporté dans le repère du jeu', () => {
  const { landmarks } = scene()
  // Centres des contours OSM reportés dans le repère du jeu (similitude ajustée sur 11 bâtiments déjà placés).
  const wanted = { 'veer-est': 5132, 'veer-ouest': 5127, 'strip-o-18-niveaux': 5334, 'strip-o-22-niveaux': 4159, 'strip-o-16-niveaux': 4279, 'strip-e-23-niveaux': 3867, 'strip-e-25-niveaux': 4579, 'koval-18-niveaux': 1935, 'koval-20-niveaux': 1810 }
  for (const [id, s] of Object.entries(wanted)) {
    const placed = landmarks.find((landmark) => landmark.id === id)
    assert.ok(placed, `${id} posé`)
    assert.ok(Math.abs(placed.s - s) <= 50, `${id} à s ${placed.s} au lieu de ${s}`)
  }
})

test('Las Vegas : la Sphere n’existe qu’ici', () => {
  assert.ok(circuit.landmarks.some((landmark) => landmark.kind === 'sphere'))
  for (const other of ['singapour', 'bakou', 'djeddah', 'monaco', 'silverstone']) {
    const entry = circuitBySlug(other)
    assert.equal(entry.landmarks.some((landmark) => landmark.kind === 'sphere' || landmark.ball), false, other)
  }
})
