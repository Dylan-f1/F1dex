// Décor de Spa-Francorchamps en essai (comme /garage?decor=spa) : chaque repère trouve sa place, du bon côté, près de son
// abscisse réelle (recalage OpenStreetMap, voir lib/circuits/spa.js), loin de la piste et de la voie des stands ; le
// bâtiment des stands F1 reste derrière le bâtiment générique ; la tribune du Raidillon est entière au sommet de la
// montée ; les bois bordent le Kemmel et Blanchimont sans pins génériques au milieu.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import spa from '../../lib/circuits/spa.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { heightAt } from '../../lib/relief.js'
import { circuitOptions } from '../../lib/circuit-setting.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})

let computed = null
const scenery = () => (computed ??= withDecor('spa', () => {
  const road = loadCircuit('spa')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)

test('Spa reste hors LIVE, cadre forest', () => {
  assert.equal(spa.live, false)
  assert.equal(spa.setting, 'forest')
})

test('chaque repère est posé du premier coup, du bon côté, à sa longueur', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), spa.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = spa.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    // Réglés pour tenir à leur abscisse (la recherche d'une place pour un grand bloc de bois coûte des secondes).
    assert.equal(landmark.s, spec.s, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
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

test('les stands F1 sont entiers, derrière le bâtiment des stands générique ; rien ne touche une tribune générique', () => {
  const { landmarks, pit, stands } = scenery()
  const pits = byId('stands-f1')
  assert.equal(pits.length, 312)
  assert.equal(pits.side, 'right')
  assert.ok(pit, 'bâtiment des stands générique posé')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
})

test('la tribune du Raidillon est à gauche, après le bas de l’Eau Rouge, plus haut que lui', () => {
  const { road } = scenery()
  const raidillon = byId('tribune-raidillon')
  assert.equal(raidillon.side, 'left')
  assert.equal(raidillon.length, 130)
  const at = (s) => heightAt(road, s)
  assert.ok(at(1234) - at(1040) > 15, `montée de ${(at(1234) - at(1040)).toFixed(1)} m seulement`)
})

test('les bois bordent les deux côtés du Kemmel et Blanchimont, sans pins génériques au milieu', () => {
  const { road, landmarks, trees } = scenery()
  const woods = landmarks.filter((landmark) => landmark.kind === 'wood')
  assert.ok(woods.length >= 25, `${woods.length} blocs de bois`)
  const along = (from, to, side) => woods.filter((wood) => wood.side === side && wood.s >= from && wood.s <= to)
  assert.ok(along(1300, 2300, 'right').length >= 4, 'Kemmel, à droite')
  assert.ok(along(1300, 2300, 'left').length >= 4, 'Kemmel, à gauche')
  assert.ok(along(5400, 6400, 'left').length >= 4, 'Blanchimont, à gauche')
  for (const wood of woods) {
    const inside = trees.filter((tree) => Math.hypot(tree.x - wood.x, tree.z - wood.z) < Math.min(wood.length, wood.depth) / 2)
    assert.equal(inside.length, 0, `${wood.id} : pins au milieu`)
  }
  assert.ok(road.length > 6900 && road.length < 7010)
})

// Choix de Dylan du 2026-12-15 (page de choix de Spa) figés : bois A, tribunes toutes couvertes B, stands F1 à grand auvent
// B. Le dessin (components/circuits/spa.js) importe three et l'alias `@` : on lit ses constantes dans le texte.
test('les choix de Dylan sont appliqués : bois A, tribunes B, stands B, sans essai ?spa=B', () => {
  const source = readFileSync(new URL('../../components/circuits/spa.js', import.meta.url), 'utf8')
  assert.match(source, /export const WOODS = 'A'/)
  assert.match(source, /export const STAND_ROOFS = 'B'/)
  assert.match(source, /export const PITS = 'B'/)
  assert.doesNotMatch(source, /get\('spa'\)/, 'l’essai ?spa=B est retiré')
})

test('réglages communs proposés : vibreurs rouge et jaune, ciel couvert, seulement dans le décor dessiné', () => {
  assert.deepEqual(spa.kerbs.length, 2)
  assert.equal(spa.sky, 'couvert')
  withDecor('spa', () => {
    const options = circuitOptions(loadCircuit('spa'))
    assert.equal(options.sky, 'couvert')
    assert.equal(options.kerbs.length, 2)
  })
})
