// Décor de Monza (lib/circuits/monza.js), en essai comme /garage?decor=monza. Positions attendues : relevés OSM recalés
// sur le tracé du jeu (2026-12-15, voir l'en-tête de lib/circuits/monza.js), avec la marge qu'impose le dégagement hors
// ville (25,4 m de l'axe au moins).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeNearest, getScenery } from '../../lib/circuit-scenery.js'
import { settingOf } from '../../lib/circuit-setting.js'
import monza, { BANKINGS, BANKING, BRIDGE } from '../../lib/circuits/monza.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import { indexAt, offsetPoint } from '../../lib/drive-track.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const decor = withDecor('monza', () => {
  const road = loadCircuit('monza')
  const scenery = getScenery(road)
  return { road, scenery, setting: settingOf(road), nearest: makeNearest(road) }
})
const { road, scenery, nearest } = decor
const byId = Object.fromEntries(scenery.landmarks.map((landmark) => [landmark.id, landmark]))
const ofKind = (kind) => scenery.landmarks.filter((landmark) => landmark.kind === kind)
const frontOf = (landmark) => nearest(landmark.x, landmark.z, 3000) - landmark.depth / 2
const RUNOFF_EDGE = road.width / 2 + 18.9 // bord + dégagement le plus large (lib/landmarks.js)
const inRect = (rect, point) => {
  const dx = point.x - rect.x
  const dz = point.z - rect.z
  const cos = Math.cos(rect.rotation)
  const sin = Math.sin(rect.rotation)
  return Math.abs(dx * cos - dz * sin) <= rect.length / 2 && Math.abs(dx * sin + dz * cos) <= rect.depth / 2
}

test('hors essai, Monza garde le décor générique (pas `live`)', () => {
  assert.equal(monza.live, false)
  assert.equal(settingOf(loadCircuit('monza')), 'open')
  assert.equal(decor.setting, 'forest')
})

test('chaque repère trouve sa place, au-delà du dégagement, hors de la voie des stands', () => {
  assert.deepEqual(Object.keys(byId).sort(), monza.landmarks.map((landmark) => landmark.id).sort())
  // Le pont de l'anneau enjambe la piste (emprise `overhead`, rien de solide) : il est exempté, voir son test plus bas.
  const solid = scenery.landmarks.filter((landmark) => !landmark.overhead)
  for (const landmark of solid) {
    assert.equal(nearPitLane(road, landmark.x, landmark.z, 6), false, landmark.id)
    assert.ok(frontOf(landmark) > RUNOFF_EDGE - 2, `${landmark.id} : face à ${frontOf(landmark).toFixed(1)} m`)
  }
  for (const a of solid) for (const b of solid) if (a !== b) assert.equal(rectsOverlap(a, b, 0), false, `${a.id} / ${b.id}`)
})

test('ligne droite : tribunes à gauche, bâtiment des stands à droite derrière le bâtiment générique', () => {
  // OSM : Laterale Destra s 45 à 262, Centrale 280 à 348, Laterale Sinistra 360 à 435, toutes à gauche dès 19 à 24 m.
  for (const [id, from, to] of [['laterale-destra', 45, 262], ['centrale', 280, 348], ['laterale-sinistra', 360, 435]]) {
    const stand = byId[id]
    assert.equal(stand.side, 'left', id)
    assert.ok(stand.s - stand.length / 2 >= from - 15 && stand.s + stand.length / 2 <= to + 15, `${id} : s ${stand.s}`)
    assert.ok(frontOf(stand) < 27, `${id} : face à ${frontOf(stand).toFixed(1)} m (OSM : 19 à 24, limite 25,4)`)
  }
  const box = byId.palazzina
  assert.equal(box.side, 'right')
  assert.equal(road.key, '39')
  assert.ok(box.s - box.length / 2 >= 10 && box.s + box.length / 2 <= 245, `s ${box.s}`)
  assert.ok(scenery.pit, 'bâtiment générique des stands')
  assert.equal(rectsOverlap(box, scenery.pit, 0), false, 'ne chevauche pas le bâtiment générique')
  const back = frontOf(box) + box.depth
  assert.ok(back > 45 && back < 56, `arrière à ${back.toFixed(1)} m (OSM : 51 m)`)
})

test('tribunes de la première chicane, d’Ascari, de la Parabolica et de Vedano, du bon côté', () => {
  const expected = { 'alta-velocita-1': ['right', 703], 'alta-velocita-2': ['right', 798], 'prima-variante': ['left', 1015], 'uscita-ascari-a': ['right', 4251], 'uscita-ascari-b': ['right', 4300], 'ascari-uno': ['right', 4093], 'ascari-due': ['right', 3995], parabolica: ['left', 5100], vedano: ['left', 5642] }
  for (const [id, [side, s]] of Object.entries(expected)) {
    assert.equal(byId[id].side, side, id)
    assert.ok(Math.abs(byId[id].s - s) <= 50, `${id} : s ${byId[id].s} (OSM ${s})`)
  }
  assert.equal(ofKind('tribune').length, 12)
})

// Points de l'axe d'un virage relevé, tous les 4 m, comme le dessin (components/circuits/monza.js).
function arcPoints(arc) {
  const index = indexAt(road, arc.s)
  const here = road.points[index]
  const out = offsetPoint(road, index, 1)
  const normal = { x: out.x - here.x, z: out.z - here.z }
  const centre = { x: here.x + normal.x * arc.across, z: here.z + normal.z * arc.across }
  const base = Math.atan2(normal.z, normal.x)
  const points = []
  for (let angle = (arc.from * Math.PI) / 180; angle <= (arc.to * Math.PI) / 180; angle += 4 / arc.radius) {
    points.push({ x: centre.x + Math.cos(base + angle) * arc.radius, z: centre.z + Math.sin(base + angle) * arc.radius })
  }
  return points
}

test('virages relevés : rayons de Wikipédia, au moins les deux tiers de l’arc dessinés, jamais près de la piste', () => {
  assert.ok(Math.abs(BANKINGS.nord.radius - 318) < 5 && Math.abs(BANKINGS.sud.radius - 312) < 5)
  const banks = ofKind('banking')
  for (const [name, arc] of Object.entries(BANKINGS)) {
    const points = arcPoints(arc)
    const far = points.filter((point) => nearest(point.x, point.z, 200) > RUNOFF_EDGE + BANKING.width / 2 + 2)
    const drawn = far.filter((point) => banks.some((bank) => inRect(bank, point)))
    assert.ok(drawn.length / far.length > 0.66, `${name} : ${drawn.length} points sur ${far.length} dans une emprise`)
    for (const point of drawn) assert.ok(nearest(point.x, point.z, RUNOFF_EDGE) >= RUNOFF_EDGE, name)
  }
  // L'anneau nord passe au-dessus du Serraglio (pont OSM 34404729 vers s 3563) : il croise bien la piste du jeu là.
  const crossing = arcPoints(BANKINGS.nord).reduce((best, point) => Math.min(best, nearest(point.x, point.z, 50)), Infinity)
  assert.ok(crossing < 10, `croisement à ${crossing.toFixed(1)} m de l'axe`)
})

test('bois : des deux côtés, surtout dans les Lesmo et le Serraglio, sans arbre générique dedans', () => {
  const woods = ofKind('bois')
  assert.ok(woods.length >= 40, `${woods.length} bois`)
  const lesmo = woods.filter((wood) => wood.s > 2200 && wood.s < 3600)
  assert.ok(lesmo.some((wood) => wood.side === 'left') && lesmo.some((wood) => wood.side === 'right'))
  for (const wood of woods) assert.equal(scenery.trees.filter((tree) => inRect(wood, tree)).length, 0, wood.id)
  // Le long des tribunes de la ligne droite, pas de bois (OSM : aucune forêt de s 0 à 450 à gauche).
  assert.equal(woods.filter((wood) => wood.side === 'left' && wood.s < 450).length, 0)
})

test("pont de l'anneau (choix de Dylan 2026-12-15, point 4 B) : au-dessus de la piste du Serraglio, rien de solide", () => {
  const bridge = byId['pont-anneau']
  assert.ok(bridge, 'le pont est posé')
  assert.equal(bridge.side, 'over')
  assert.equal(bridge.overhead, true)
  assert.ok(Math.abs(bridge.s - 3563) < 1, `s ${bridge.s}`)
  // Il est bien sur l'axe de la piste (la voiture passe dessous) et en travers de l'anneau nord.
  assert.ok(nearest(bridge.x, bridge.z, 50) < 3, "sur l'axe de la piste")
  const crossing = arcPoints(BANKINGS.nord).reduce((best, point) => Math.min(best, nearest(point.x, point.z, 50)), Infinity)
  assert.ok(crossing < 3, `l'anneau croise l'axe à ${crossing.toFixed(1)} m`)
  // Les dalles posées au sol s'arrêtent avant le pont : le tablier couvre l'arc de BRIDGE.from à BRIDGE.to.
  assert.ok(BRIDGE.from < BRIDGE.mid && BRIDGE.mid < BRIDGE.to && BRIDGE.clearance >= 7)
  assert.ok(BANKINGS.nord.from < BRIDGE.from - BRIDGE.ramp && BRIDGE.to + BRIDGE.ramp < BANKINGS.nord.to, "rampes dans l'arc")
  // Pas solide : ni arbre générique, ni repère solide dedans, et aucun arbre ni repère déplacé (empreinte relevée avant le pont).
  assert.equal(scenery.trees.filter((tree) => inRect(bridge, tree)).length, 0)
  const solidInside = scenery.landmarks.filter((other) => other !== bridge && inRect(bridge, other))
  assert.equal(solidInside.length, 0, solidInside.map((other) => other.id).join(', '))
  assert.equal(scenery.landmarks.length, monza.landmarks.length)
})
