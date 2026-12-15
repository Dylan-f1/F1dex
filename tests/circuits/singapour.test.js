// Décor de Singapour en essai (comme /garage?decor=singapour) : chaque repère trouve sa place, du bon côté, près du bon
// virage, loin de la piste et de la voie des stands ; la ville garde ses tours. Repères : lib/circuits/singapour.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { STREET_WALL } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import singapour from '../../lib/circuits/singapour.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

// id : côté attendu, intervalle d'abscisses (virages d'après Wikipédia, voir le fichier du circuit).
const EXPECTED = {
  flyer: { side: 'left', from: 4300, to: 4800 }, // avant le virage 18, stands à côté
  memorial: { side: 'right', from: 1700, to: 1900 }, // virage 7 « Memorial »
  padang: { side: 'left', from: 2160, to: 2580 }, // St Andrew's Road, entre les virages 9 et 10
  gallery: { side: 'right', from: 2160, to: 2580 }, // en face du Padang
  fullerton: { side: 'right', from: 2950, to: 3050 }, // épingle du virage 13
  esplanade: { side: 'right', from: 3530, to: 3800 }, // après le virage 14
  float: { side: 'right', from: 4300, to: 4500 }, // ancien emplacement de la plate-forme, ligne droite de Raffles Avenue
  mbs: { side: 'right', from: 4300, to: 4500 }, // de l'autre côté de la baie
}

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})

// Calculé une fois (une dizaine de secondes) : le décor d'une piste est gardé avec elle.
let computed = null
const scenery = () => (computed ??= withDecor('singapour', () => {
  const road = loadCircuit('singapour')
  return { road, ...getScenery(road) }
}))

test('Singapour reste hors LIVE', () => {
  assert.equal(singapour.live, false)
  assert.equal(singapour.setting, 'urban')
})

test('chaque repère est posé, du bon côté, près du bon virage', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), Object.keys(EXPECTED).sort())
  for (const landmark of landmarks) {
    const expected = EXPECTED[landmark.id]
    assert.equal(landmark.side, expected.side, `${landmark.id} : côté`)
    assert.ok(landmark.s >= expected.from && landmark.s <= expected.to, `${landmark.id} : s ${landmark.s}`)
  }
})

test('les repères restent loin de la piste (tous tronçons) et de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + STREET_WALL + 5 // glissière, puis de quoi respirer (lib/landmarks.js)
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need, `${landmark.id} touche la piste`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('Marina Bay Sands est loin, de l’autre côté de la baie ; le Fullerton est au bord de l’épingle', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const mbs = landmarks.find((landmark) => landmark.id === 'mbs')
  assert.ok(nearest(mbs.x, mbs.z, 2000) > 400, 'Marina Bay Sands à plus de 400 m de la piste')
  assert.equal(mbs.length, 340, 'SkyPark de 340 m')
  const fullerton = landmarks.find((landmark) => landmark.id === 'fullerton')
  assert.ok(nearest(fullerton.x, fullerton.z, 2000) < 120, 'Fullerton face à l’épingle')
})

test('la ville garde ses tours, hors des repères et des places libres', () => {
  const { city, landmarks } = scenery()
  const buildings = city.filter((building) => !building.landmark)
  assert.ok(buildings.length > 300, `${buildings.length} immeubles`)
  assert.ok(buildings.every((building) => building.floors <= singapour.palette.tallest))
  for (const id of ['flyer', 'memorial', 'mbs', 'padang', 'float']) {
    const landmark = landmarks.find((one) => one.id === id)
    const reach = Math.min(landmark.length, landmark.depth) / 2
    const inside = buildings.filter((building) => Math.hypot(building.x - landmark.x, building.z - landmark.z) < reach)
    assert.equal(inside.length, 0, `${id} : aucun immeuble au milieu`)
  }
})
