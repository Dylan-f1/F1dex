// Décor de Silverstone en essai (comme /garage?decor=silverstone) : chaque repère trouve sa place, du bon côté, près de
// son abscisse réelle (recalage OpenStreetMap, voir lib/circuits/silverstone.js), loin de la piste et de la voie des
// stands ; le Wing reste derrière le bâtiment des stands générique ; les bois sont à l'extérieur, loin.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import silverstone from '../../lib/circuits/silverstone.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})

let computed = null
const scenery = () => (computed ??= withDecor('silverstone', () => {
  const road = loadCircuit('silverstone')
  return { road, ...getScenery(road) }
}))

test('Silverstone reste hors LIVE, cadre plain', () => {
  assert.equal(silverstone.live, false)
  assert.equal(silverstone.setting, 'plain')
})

test('chaque repère est posé, du bon côté, à moins de 60 m de son abscisse réelle', () => {
  const { landmarks, road } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), silverstone.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = silverstone.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    const gap = Math.abs(((landmark.s - spec.s + road.length / 2) % road.length) - road.length / 2)
    assert.ok(gap <= 60, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
  }
})

test('les repères restent derrière le plus large dégagement (tous tronçons) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + KERB_WIDTH + GRAVEL_WIDTH.max + WALL_GAP + 2 // comme RUNOFF de lib/landmarks.js : 25,4 m de l'axe
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need, `${landmark.id} dans le dégagement`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('le Wing est presque entier, derrière le bâtiment des stands générique, sans le toucher', () => {
  const { landmarks, pit } = scenery()
  const wing = landmarks.find((landmark) => landmark.id === 'wing')
  assert.ok(wing.length >= 300, `Wing de ${wing.length} m`)
  assert.equal(wing.side, 'right')
  assert.ok(pit, 'bâtiment des stands générique posé')
  assert.equal(rectsOverlap(wing, pit, 0.5), false)
  // Aucun repère ne touche le bâtiment générique, ni une tribune générique.
  const { stands } = scenery()
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
})

test('les bois sont à l’extérieur, à plus de 60 m de la piste, et sans pins au milieu', () => {
  const { road, landmarks, trees } = scenery()
  const nearest = makeNearest(road)
  for (const wood of landmarks.filter((landmark) => landmark.kind === 'wood')) {
    assert.equal(wood.side, 'left')
    for (const point of corners(wood)) assert.ok(nearest(point.x, point.z, 60) >= 60, `${wood.id} trop près`)
    const inside = trees.filter((tree) => Math.hypot(tree.x - wood.x, tree.z - wood.z) < Math.min(wood.length, wood.depth) / 2)
    assert.equal(inside.length, 0, `${wood.id} : pins au milieu`)
  }
})
