// Décor d'Austin en essai (comme /garage?decor=austin) : chaque repère trouve sa place du premier coup, du bon côté, à son
// abscisse (recalage OpenStreetMap, voir lib/circuits/austin.js), loin de la piste et de la voie des stands ; la tour, son
// socle et la scène tiennent dans l'emprise de la tour ; le vrai bâtiment des stands reste derrière le générique ; aucun
// repère ne touche une tribune générique ni un autre repère.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GRAVEL_WIDTH, KERB_WIDTH, WALL_GAP } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import austin from '../../lib/circuits/austin.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})
const local = (rect, x, z) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  return { along: (x - rect.x) * c - (z - rect.z) * s, out: (x - rect.x) * s + (z - rect.z) * c }
}

let computed = null
const scenery = () => (computed ??= withDecor('austin', () => {
  const road = loadCircuit('austin')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)
const specOf = (id) => austin.landmarks.find((spec) => spec.id === id)

test('Austin reste hors LIVE, cadre plain, sens inverse des aiguilles d’une montre, tour de 5,4 km', () => {
  assert.equal(austin.live, false)
  assert.equal(austin.setting, 'plain')
  const { road } = scenery()
  assert.equal(road.clockwise, false)
  assert.ok(road.length > 5380 && road.length < 5470, `tour de ${Math.round(road.length)} m`)
})

test('chaque repère est posé du premier coup, du bon côté, à sa longueur', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), austin.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = specOf(landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    // Réglés pour tenir à leur abscisse : une recherche de place coûte cher au chargement du décor.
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

test('la tour, son socle et la scène tiennent dans l’emprise de la tour, à droite du virage 17', () => {
  const tour = byId('tour')
  const spec = specOf('tour')
  assert.equal(tour.side, 'right')
  assert.ok(tour.s > 4550 && tour.s < 4700, `s ${tour.s}`)
  // Le dessin tourne le fût et le socle vers la scène et pose la scène dans l'axe de l'emprise (components/circuits/austin.js) :
  // leurs coins doivent tenir.
  const rotation = Math.atan2(-(spec.stage.z - spec.tower.z), spec.stage.x - spec.tower.x)
  for (const key of ['tower', 'base', 'stage']) {
    const part = spec[key]
    for (const corner of corners({ x: part.x, z: part.z, rotation: key === 'stage' ? tour.rotation : rotation, length: part.w + 1, depth: part.d + 1 })) {
      const { along, out } = local(tour, corner.x, corner.z)
      assert.ok(Math.abs(along) <= tour.length / 2, `${key} dépasse le long de la piste (${along.toFixed(1)})`)
      assert.ok(Math.abs(out) <= tour.depth / 2, `${key} dépasse en travers (${out.toFixed(1)})`)
    }
  }
  assert.equal(spec.height, 77)
  assert.equal(spec.deck, 70)
})

test('le bâtiment des stands est à gauche, entier, derrière le générique ; la tribune principale en face, à droite', () => {
  const { landmarks, pit, stands } = scenery()
  const pits = byId('stands')
  assert.equal(pits.side, 'left')
  assert.equal(pits.length, 360)
  assert.ok(pit, 'bâtiment des stands générique posé')
  assert.equal(pit.side, 'left')
  assert.equal(byId('tribune-principale').side, 'right')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands générique`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
    for (const other of landmarks) {
      if (other !== landmark) assert.equal(rectsOverlap(landmark, other, 0), false, `${landmark.id} sur ${other.id}`)
    }
  }
})

test('aucun arbre générique sur un repère', () => {
  const { landmarks, trees } = scenery()
  for (const landmark of landmarks) {
    const inside = trees.filter((tree) => {
      const { along, out } = local(landmark, tree.x, tree.z)
      return Math.abs(along) < landmark.length / 2 && Math.abs(out) < landmark.depth / 2
    })
    assert.equal(inside.length, 0, `${landmark.id} : ${inside.length} arbres dessus`)
  }
})
