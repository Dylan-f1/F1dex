// Décor de Zandvoort en essai (comme /garage?decor=zandvoort) : chaque repère trouve sa place, du bon côté, près de son
// abscisse (recalage OpenStreetMap et guides des tribunes, voir lib/circuits/zandvoort.js), loin de la piste et de la voie
// des stands ; le bâtiment des stands reste derrière le bâtiment générique ; les dunes chassent les pins génériques.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import zandvoort from '../../lib/circuits/zandvoort.js'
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
const scenery = () => (computed ??= withDecor('zandvoort', () => {
  const road = loadCircuit('zandvoort')
  return { road, ...getScenery(road) }
}))
const gapOf = (road, a, b) => Math.abs(((a - b + road.length * 1.5) % road.length) - road.length / 2)

test('Zandvoort reste hors LIVE, cadre plain, chaque repère a un dessin connu', () => {
  assert.equal(zandvoort.live, false)
  assert.equal(zandvoort.setting, 'plain')
  for (const spec of zandvoort.landmarks) assert.ok(['pits', 'stand', 'hall', 'block', 'dune'].includes(spec.kind), spec.id)
})

test('chaque repère est posé, du bon côté, à moins de 15 m de son abscisse, sans être raccourci', () => {
  const { landmarks, road } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), zandvoort.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = zandvoort.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    assert.ok(gapOf(road, landmark.s, spec.s) <= 15, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
  }
})

test('les repères restent derrière le plus large dégagement (tous tronçons) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + KERB_WIDTH + GRAVEL_WIDTH.max + WALL_GAP + 2 // comme RUNOFF de lib/landmarks.js : 25,4 m de l'axe
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need - 0.01, `${landmark.id} dans le dégagement`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('les stands sont à droite de la ligne droite, derrière le bâtiment générique ; aucun repère sur une tribune générique', () => {
  const { landmarks, pit, stands } = scenery()
  const real = landmarks.find((landmark) => landmark.id === 'stands')
  assert.equal(real.side, 'right')
  assert.ok(real.length >= 160, `stands de ${real.length} m`)
  assert.ok(pit, 'bâtiment des stands générique posé')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
})

test('les tribunes de la ligne droite sont en face des stands, celle de Tarzan à l’extérieur du virage 1', () => {
  const { landmarks, road } = scenery()
  const byId = Object.fromEntries(landmarks.map((landmark) => [landmark.id, landmark]))
  for (const id of ['tribune-principale', 'tribune-stands', 'tribune-tarzan-in', 'tribune-tarzan']) assert.equal(byId[id].side, 'left', id)
  assert.ok(gapOf(road, byId['tribune-tarzan'].s, 361) <= 60, 'Tarzan')
  assert.ok(gapOf(road, byId['arena-1'].s, 3153) <= 80 && gapOf(road, byId['arena-2'].s, 3153) <= 80, 'Arena autour du virage 12')
})

test('les dunes sont nombreuses, des deux côtés, et sans pins générique dedans', () => {
  const { landmarks, trees } = scenery()
  const dunes = landmarks.filter((landmark) => landmark.kind === 'dune')
  assert.ok(dunes.length >= 14, `${dunes.length} blocs de dunes`)
  assert.ok(dunes.some((one) => one.side === 'left') && dunes.some((one) => one.side === 'right'))
  for (const dune of dunes) {
    const inside = trees.filter((tree) => Math.hypot(tree.x - dune.x, tree.z - dune.z) < Math.min(dune.length, dune.depth) / 2)
    assert.equal(inside.length, 0, `${dune.id} : pins au milieu`)
  }
})

test('le village reste loin, à gauche du virage 14', () => {
  const { landmarks, road } = scenery()
  const nearest = makeNearest(road)
  for (const id of ['santhorst', 'hotel']) {
    const one = landmarks.find((landmark) => landmark.id === id)
    assert.equal(one.side, 'left')
    assert.ok(nearest(one.x, one.z, 300) >= 300, `${id} trop près`)
  }
})
