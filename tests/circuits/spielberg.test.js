// Décor de Spielberg en essai (comme /garage?decor=spielberg) : chaque repère trouve sa place du premier coup, du bon côté,
// près de son abscisse réelle (recalage OpenStreetMap, voir lib/circuits/spielberg.js), loin de la piste et de la voie
// des stands ; le bâtiment des stands reste derrière le bâtiment générique ; les tribunes sont à l'extérieur, sur les
// pentes ; la tribune du virage 3 est en haut de la montée ; les forêts bordent la montée et la fin du tour sans pins
// génériques au milieu ; aucun identifiant ne porte de marque.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import spielberg from '../../lib/circuits/spielberg.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { heightAt } from '../../lib/relief.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})

let computed = null
const scenery = () => (computed ??= withDecor('spielberg', () => {
  const road = loadCircuit('spielberg')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)

test('Spielberg reste hors LIVE, cadre forest, sans immeubles', () => {
  assert.equal(spielberg.live, false)
  assert.equal(spielberg.setting, 'forest')
  assert.equal(spielberg.palette, null)
  assert.equal(scenery().city.length, 0)
})

test('chaque repère est posé du premier coup, du bon côté, à sa longueur', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), spielberg.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = spielberg.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    assert.equal(landmark.s, spec.s, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
  }
})

test('les repères restent derrière le plus large dégagement (tous tronçons) et hors de la voie des stands', () => {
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

test('les stands sont entiers, à droite, derrière le bâtiment générique ; rien ne touche une tribune générique', () => {
  const { landmarks, pit, stands } = scenery()
  const pits = byId('stands')
  assert.equal(pits.length, 308)
  assert.equal(pits.side, 'right')
  assert.ok(pit, 'bâtiment des stands générique posé')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
})

test('les tribunes réelles sont à l’extérieur (gauche) ; celle du départ couvre la ligne', () => {
  const tribunes = scenery().landmarks.filter((landmark) => landmark.kind === 'stand')
  assert.ok(tribunes.length >= 11, `${tribunes.length} tribunes`)
  for (const one of tribunes) assert.equal(one.side, 'left', one.id)
  const depart = ['tribune-depart-1', 'tribune-depart-2', 'tribune-depart-3'].map(byId)
  const span = depart.reduce((sum, one) => sum + one.length, 0)
  assert.equal(span, 420)
  assert.ok(depart.every((one) => spielberg.landmarks.find((spec) => spec.id === one.id).roof === 'cover'))
})

test('la tribune du virage 3 est en haut de la montée, plus de 40 m au-dessus de la ligne', () => {
  const { road } = scenery()
  const tribune = byId('tribune-virage-3')
  assert.equal(tribune.side, 'left')
  assert.ok(heightAt(road, 1392) - heightAt(road, 0) > 40, `montée de ${(heightAt(road, 1392) - heightAt(road, 0)).toFixed(1)} m`)
})

test('les forêts bordent la montée et la fin du tour, sans pins génériques au milieu', () => {
  const { road, landmarks, trees } = scenery()
  const woods = landmarks.filter((landmark) => landmark.kind === 'wood')
  assert.ok(woods.length >= 12, `${woods.length} blocs`)
  const along = (from, to, side) => woods.filter((wood) => wood.side === side && wood.s >= from && wood.s <= to)
  assert.ok(along(600, 1400, 'left').length >= 4, 'montée vers le virage 3, à gauche')
  assert.ok(along(3700, 4292, 'left').length >= 3, 'virages 9 et 10, à gauche')
  for (const wood of woods) {
    const inside = trees.filter((tree) => Math.hypot(tree.x - wood.x, tree.z - wood.z) < Math.min(wood.length, wood.depth) / 2)
    assert.equal(inside.length, 0, `${wood.id} : pins au milieu`)
  }
  assert.ok(road.length > 4250 && road.length < 4330)
})

test('aucune marque dans les identifiants ni les sortes de repères', () => {
  for (const spec of spielberg.landmarks) {
    assert.doesNotMatch(`${spec.id} ${spec.kind}`, /red|bull|taureau|stier/i, spec.id)
  }
})
