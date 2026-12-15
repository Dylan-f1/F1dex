// Décor de Melbourne en essai (comme /garage?decor=melbourne) : chaque repère trouve sa place, du bon côté, près de son
// abscisse (recalage OpenStreetMap, voir lib/circuits/melbourne.js), loin de la piste et de la voie des stands ; le
// bâtiment des stands reste derrière le bâtiment générique ; le lac (intérieur) est à droite, la ville à gauche.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import melbourne from '../../lib/circuits/melbourne.js'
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
const scenery = () => (computed ??= withDecor('melbourne', () => {
  const road = loadCircuit('melbourne')
  return { road, ...getScenery(road) }
}))
const gapOf = (road, a, b) => Math.abs(((a - b + road.length * 1.5) % road.length) - road.length / 2)
const byId = () => Object.fromEntries(scenery().landmarks.map((landmark) => [landmark.id, landmark]))

test('Melbourne reste hors LIVE, cadre park, chaque repère a un dessin connu', () => {
  assert.equal(melbourne.live, false)
  assert.equal(melbourne.setting, 'park')
  for (const spec of melbourne.landmarks) assert.ok(['pits', 'aquatic', 'brick', 'stadium', 'stand', 'oval', 'tower', 'grove'].includes(spec.kind), spec.id)
  for (const source of melbourne.sources) for (const key of ['what', 'where', 'licence', 'used']) assert.ok(source[key], `source sans ${key}`)
})

test('chaque repère est posé, du bon côté, à moins de 30 m de son abscisse, sans être raccourci', () => {
  const { landmarks, road } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), melbourne.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = melbourne.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    assert.ok(gapOf(road, landmark.s, spec.s) <= 30, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
  }
})

test('les repères restent derrière le plus large dégagement (tous tronçons) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + KERB_WIDTH + GRAVEL_WIDTH.max + WALL_GAP + 2 // comme RUNOFF de lib/landmarks.js
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need - 0.01, `${landmark.id} dans le dégagement`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('les stands sont à droite de la ligne droite, derrière le bâtiment générique ; aucun repère sur une tribune générique ni sur un autre', () => {
  const { landmarks, pit, stands, road } = scenery()
  const real = byId().stands
  assert.equal(real.side, 'right')
  assert.ok(gapOf(road, real.s, 0) <= 160, 'stands le long de la ligne droite')
  assert.ok(pit, 'bâtiment des stands générique posé')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
    for (const other of landmarks) if (other !== landmark) assert.equal(rectsOverlap(landmark, other, 0), false, `${landmark.id} sur ${other.id}`)
  }
})

test('MSAC à l’extérieur du virage 3, Lakeside Stadium à l’intérieur des virages 4 à 6', () => {
  const { road } = scenery()
  const placed = byId()
  assert.equal(placed.msac.side, 'left')
  assert.ok(gapOf(road, placed.msac.s, 1079) <= 60, 'MSAC au virage 3')
  for (const id of ['lakeside-tribune', 'lakeside-ouest', 'lakeside-est']) {
    assert.equal(placed[id].side, 'right', id)
    assert.ok(placed[id].s > 1232 - 20 && placed[id].s < 1861, `${id} entre les virages 4 et 6`)
  }
})

test('les tours de St Kilda Road sont à gauche des virages 6 à 8, entre 200 et 650 m de la piste, hautes de 36 à 72 m', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const towers = landmarks.filter((landmark) => landmark.kind === 'tower')
  assert.ok(towers.length >= 8)
  for (const tower of towers) {
    const spec = melbourne.landmarks.find((one) => one.id === tower.id)
    assert.equal(tower.side, 'left')
    assert.ok(tower.s > 1800 && tower.s < 2400, `${tower.id} à s ${tower.s}`)
    assert.ok(nearest(tower.x, tower.z, 200) >= 200 && nearest(tower.x, tower.z, 700) < 700, `${tower.id} distance`)
    assert.ok(spec.height >= 36 && spec.height <= 72, `${tower.id} hauteur`)
  }
})

test('les bosquets et les ovales chassent les pins génériques de leur emprise', () => {
  const { landmarks, trees } = scenery()
  const open = landmarks.filter((landmark) => landmark.kind === 'grove' || landmark.kind === 'oval')
  assert.ok(open.filter((one) => one.kind === 'grove').length >= 10)
  assert.ok(open.filter((one) => one.kind === 'oval').length >= 8)
  for (const one of open) {
    const inside = trees.filter((tree) => Math.hypot(tree.x - one.x, tree.z - one.z) < Math.min(one.length, one.depth) / 2)
    assert.equal(inside.length, 0, `${one.id} : pins au milieu`)
  }
})

test('les tribunes provisoires sont à gauche, en face des stands et à l’extérieur du freinage du virage 1', () => {
  const { road } = scenery()
  const placed = byId()
  for (const id of ['tribune-ligne', 'tribune-virage-1', 'tribune-virage-11']) assert.equal(placed[id].side, 'left', id)
  assert.ok(gapOf(road, placed['tribune-ligne'].s, 0) <= 120, 'en face des stands')
  assert.ok(placed['tribune-virage-1'].s < 350, 'avant le virage 1')
})
