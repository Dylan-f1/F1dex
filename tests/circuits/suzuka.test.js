// Décor de Suzuka en essai (comme /garage?decor=suzuka) : chaque repère trouve sa place, du bon côté, près de son
// abscisse réelle (recalage OpenStreetMap, voir lib/circuits/suzuka.js), loin de la piste (des deux branches du huit) et de
// la voie des stands ; le bâtiment des stands reste derrière le générique ; la grande roue se voit de la ligne droite.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import suzuka from '../../lib/circuits/suzuka.js'
import { pointAt, signedOffset } from '../../lib/drive-track.js'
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
const scenery = () => (computed ??= withDecor('suzuka', () => {
  const road = loadCircuit('suzuka')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)

test('Suzuka reste hors LIVE, cadre forest', () => {
  assert.equal(suzuka.live, false)
  assert.equal(suzuka.setting, 'forest')
})

test('chaque repère est posé, entier, du bon côté, à moins de 30 m de son abscisse réelle', () => {
  const { landmarks, road } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), suzuka.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = suzuka.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
    const gap = Math.abs(((landmark.s - spec.s + road.length / 2) % road.length) - road.length / 2)
    assert.ok(gap <= 30, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
  }
})

test('les repères restent derrière le plus large dégagement (les deux branches du huit) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + KERB_WIDTH + GRAVEL_WIDTH.max + WALL_GAP + 2 // RUNOFF de lib/landmarks.js : 25,4 m de l'axe
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need, `${landmark.id} dans le dégagement`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('rien ne touche le croisement du huit (s 2512 sous s 4877)', () => {
  const { road, landmarks } = scenery()
  const cross = pointAt(road, 2512)
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) assert.ok(Math.hypot(point.x - cross.x, point.z - cross.z) > 30, `${landmark.id} sur le croisement`)
  }
})

test('le bâtiment des stands est entier, à droite, derrière le bâtiment générique, sans rien toucher', () => {
  const { landmarks, pit, stands } = scenery()
  const pits = byId('stands')
  assert.equal(pits.side, 'right')
  assert.ok(pits.length >= 340)
  assert.ok(pit, 'bâtiment des stands générique posé')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
})

test('la grande roue est à gauche de la ligne droite, à 89 m de l’axe (OSM), et se voit depuis la sortie de chicane', () => {
  const { road } = scenery()
  const wheel = byId('grande-roue')
  assert.equal(wheel.side, 'left')
  const offset = Math.abs(signedOffset(road, wheel.x, wheel.z, wheel.s))
  assert.ok(Math.abs(offset - 89) < 6, `centre à ${offset.toFixed(0)} m`)
  // Onboard t 82 : vue à gauche, devant, en sortie de chicane (s 5440). Elle doit être devant la voiture et à moins de 300 m.
  const exit = pointAt(road, 5440)
  const dx = wheel.x - exit.x
  const dz = wheel.z - exit.z
  const ahead = dx * Math.sin(exit.heading) + dz * Math.cos(exit.heading)
  assert.ok(ahead > 0, 'derrière la voiture')
  assert.ok(Math.hypot(dx, dz) < 300, `à ${Math.hypot(dx, dz).toFixed(0)} m`)
})

test('les tribunes principales V1 et V2 sont à gauche de la ligne droite, en face des stands', () => {
  const v1 = byId('tribune-v1')
  const v2 = byId('tribune-v2')
  assert.equal(v1.side, 'left')
  assert.equal(v2.side, 'left')
  assert.equal(rectsOverlap(v1, v2, 0), false)
})

test('les bois sont à plus de 30 m de toute piste et sans pins au milieu', () => {
  const { road, landmarks, trees } = scenery()
  const nearest = makeNearest(road)
  for (const wood of landmarks.filter((landmark) => landmark.kind === 'wood')) {
    for (const point of corners(wood)) assert.ok(nearest(point.x, point.z, 30) >= 30, `${wood.id} trop près`)
    const inside = trees.filter((tree) => Math.hypot(tree.x - wood.x, tree.z - wood.z) < Math.min(wood.length, wood.depth) / 2)
    assert.equal(inside.length, 0, `${wood.id} : pins au milieu`)
  }
})
