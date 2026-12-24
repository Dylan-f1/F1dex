// Décor de Mexico en essai (comme /garage?decor=mexico) : chaque repère trouve sa place du premier coup, du bon côté, à
// son abscisse (recalage OpenStreetMap, voir lib/circuits/mexico.js), loin de la piste et de la voie des stands ; le
// stade a une tribune de chaque côté de la piste au passage sous la passerelle ; les bras réels des tribunes et le stade
// de baseball tiennent dans leurs emprises ; le parc tient la ville générique à distance.
import test from 'node:test'
import assert from 'node:assert/strict'
import { STREET_WALL } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import mexico from '../../lib/circuits/mexico.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})
// Le point (x, z) est-il dans l'emprise (à `margin` m près vers l'intérieur) ?
const inside = (rect, x, z, margin = 0) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const along = (x - rect.x) * c - (z - rect.z) * s
  const out = (x - rect.x) * s + (z - rect.z) * c
  return Math.abs(along) <= rect.length / 2 - margin + 1e-6 && Math.abs(out) <= rect.depth / 2 - margin + 1e-6
}
// Coins d'un bras réel { A, B, o }, élargi de `grow` m de part et d'autre (dents du toit du stade de baseball).
const armCorners = ({ A, B, o }, grow = 0) => {
  const length = Math.hypot(o[0], o[1])
  const u = [o[0] / length, o[1] / length]
  const inner = [A, B].map(([x, z]) => [x - u[0] * grow, z - u[1] * grow])
  const outer = [A, B].map(([x, z]) => [x + o[0] + u[0] * grow, z + o[1] + u[1] * grow])
  return [...inner, ...outer]
}

let computed = null
const scenery = () => (computed ??= withDecor('mexico', () => {
  const road = loadCircuit('mexico')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)
const spec = (id) => mexico.landmarks.find((one) => one.id === id)

test('Mexico reste hors LIVE, cadre urban, sens des aiguilles d’une montre', () => {
  assert.equal(mexico.live, false)
  assert.equal(mexico.setting, 'urban')
  const { road } = scenery()
  assert.equal(road.clockwise, true)
  assert.ok(road.length > 4200 && road.length < 4300, `tour de ${Math.round(road.length)} m`)
})

test('chaque repère est posé du premier coup, du bon côté, à sa longueur', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), mexico.landmarks.map((one) => one.id).sort())
  for (const landmark of landmarks) {
    const one = spec(landmark.id)
    assert.equal(landmark.side, one.side, `${landmark.id} : côté`)
    // Réglés pour tenir à leur abscisse : une recherche de place coûte cher au chargement, et les pièces posées en
    // coordonnées du jeu (bras des tribunes, stade de baseball) sortiraient d'une emprise déplacée.
    assert.equal(landmark.s, one.s, `${landmark.id} : s ${landmark.s} au lieu de ${one.s}`)
    assert.equal(landmark.length, one.length, `${landmark.id} : raccourci`)
  }
})

test('les repères restent derrière la glissière et sa marge (tous tronçons) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + STREET_WALL + 5.5 // CLEAR de lib/landmarks.js : 13,9 m de l'axe
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need - 0.01, `${landmark.id} trop près de la piste`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('le stade : une tribune de chaque côté de la piste sous la passerelle (s 3907 à 3929), bras réels dans leurs emprises', () => {
  const left = byId('estadio-sur-codo')
  const right = byId('estadio-norte-codo')
  assert.equal(left.side, 'left')
  assert.equal(right.side, 'right')
  for (const one of [left, right]) assert.ok(one.s >= 3880 && one.s <= 3940, `${one.id} à s ${one.s}`)
  assert.equal(byId('estadio-sur').side, 'left')
  assert.equal(byId('estadio-norte').side, 'right')
  for (const id of ['estadio-sur', 'estadio-sur-codo', 'estadio-norte', 'estadio-norte-codo']) {
    const landmark = byId(id)
    for (const [x, z] of armCorners(spec(id).arm)) assert.ok(inside(landmark, x, z), `${id} : coin (${x}, ${z}) hors de l'emprise`)
  }
})

test('le stade de baseball tient dans son emprise : gradins en arc, tribunes en V, toit, terrain', () => {
  const landmark = byId('beisbol')
  const { field, outfield, arms, plate, roof } = spec('beisbol').park
  for (let angle = outfield.from; angle <= outfield.to; angle += 1) {
    const a = (angle * Math.PI) / 180
    for (const r of [outfield.inner, outfield.outer]) {
      const x = field[0] + Math.cos(a) * r
      const z = field[1] + Math.sin(a) * r
      assert.ok(inside(landmark, x, z), `arc à ${angle}° (r ${r}) hors de l'emprise`)
    }
  }
  // Disque du terrain (rayon jusqu'au marbre).
  const radius = Math.hypot(plate[0] - field[0], plate[1] - field[1])
  for (let angle = 0; angle < 360; angle += 5) {
    const a = (angle * Math.PI) / 180
    assert.ok(inside(landmark, field[0] + Math.cos(a) * radius, field[1] + Math.sin(a) * radius), `terrain à ${angle}°`)
  }
  // Bras du V et leurs lames de toit (dents : 2,9 m de part et d'autre).
  for (const arm of arms) for (const [x, z] of armCorners(arm, 3)) assert.ok(inside(landmark, x, z), `bras (${x}, ${z}) hors de l'emprise`)
  // Lame centrale : même calcul que components/circuits/mexico.js (centralReach), largeur 30 m et dents comprises.
  const width = 30
  const rotation = Math.atan2(-roof.dir[1], roof.dir[0])
  const fits = (t) => [-1, 1].every((edge) => inside(landmark, plate[0] + roof.dir[0] * t + Math.sin(rotation) * edge * (width / 2 + 3), plate[1] + roof.dir[1] * t + Math.cos(rotation) * edge * (width / 2 + 3), 2))
  let reach = roof.reach
  while (reach > 20 && !fits(reach + 3)) reach -= 2
  assert.ok(reach >= 40, `lame centrale réduite à ${reach} m`)
  for (let t = 0; t <= reach + 3; t += 2) assert.ok(fits(t), `lame centrale hors de l'emprise à ${t} m`)
  assert.equal(landmark.side, 'right')
})

test('les stands sont à droite, derrière le bâtiment générique ; les tribunes de la ligne droite à gauche', () => {
  const { landmarks, pit } = scenery()
  assert.ok(pit, 'bâtiment des stands générique posé')
  assert.equal(pit.side, 'right')
  assert.equal(byId('pits').side, 'right')
  for (const landmark of landmarks) assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
  for (const id of ['tribuna-principal', 'tribuna-recta', 'gradas-recta-1', 'gradas-recta-2']) assert.equal(byId(id).side, 'left', id)
})

test('le parc tient la ville générique à distance : peu d’immeubles, bas, jamais sur un repère', () => {
  const { city, landmarks } = scenery()
  const generic = city.filter((building) => !building.landmark)
  assert.ok(generic.length < 60, `${generic.length} immeubles (864 sans le parc)`)
  assert.ok(generic.every((building) => building.floors <= mexico.palette.tallest), 'immeubles plus hauts que la palette')
  for (const landmark of landmarks) {
    const touching = generic.filter((building) => rectsOverlap(building, landmark, 0))
    assert.equal(touching.length, 0, `${landmark.id} : ${touching.length} immeubles dessus`)
  }
  assert.ok(landmarks.filter((landmark) => landmark.kind === 'parque').length >= 100)
})
