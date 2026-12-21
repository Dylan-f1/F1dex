// Décor de Djeddah en essai (docs/CIRCUITS.md) : promenade de la corniche côté mer, place de la lagune, hôtel du
// yacht-club, et terrains vagues de la variante B. Les deux variantes sont essayées en remplaçant les repères du circuit
// le temps du test.
import test from 'node:test'
import assert from 'node:assert/strict'
import { circuitBySlug } from '../../lib/circuits/index.js'
import { CORNICHE, LAGOON, VACANT, VARIANT, YACHT_HOTEL, landmarksOf } from '../../lib/circuits/djeddah.js'
import { STREET_WALL } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { CITY_PALETTES, settingOf } from '../../lib/circuit-setting.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import { signedOffset } from '../../lib/drive-track.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const circuit = circuitBySlug('djeddah')

// Décor d'une variante, calculé une fois.
const memo = new Map()
function sceneryOf(variant) {
  if (memo.has(variant)) return memo.get(variant)
  const own = circuit.landmarks
  circuit.landmarks = landmarksOf(variant)
  try {
    const result = withDecor('djeddah', () => {
      const road = loadCircuit('djeddah')
      const scenery = getScenery(road)
      return { road, scenery, city: scenery.city, setting: settingOf(road) }
    })
    memo.set(variant, result)
    return result
  } finally {
    circuit.landmarks = own
  }
}

// Points de l'emprise (coins, milieux des bords, centre).
function corners(rect) {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const points = []
  for (const a of [-1, 0, 1]) {
    for (const b of [-1, 0, 1]) {
      const lx = (a * rect.length) / 2
      const lz = (b * rect.depth) / 2
      points.push({ x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c })
    }
  }
  return points
}

// Abscisse du point de piste le plus proche.
function closestS(road, x, z) {
  let best = Infinity
  let at = 0
  road.points.forEach((point, index) => {
    const distance = Math.hypot(point.x - x, point.z - z)
    if (distance < best) [best, at] = [distance, road.cumulative[index]]
  })
  return at
}

test('la variante par défaut est B (choix de Dylan du 2026-12-15) ; ses repères sont ceux du circuit', () => {
  assert.equal(VARIANT, 'B')
  assert.deepEqual(circuit.landmarks.map((landmark) => landmark.id), landmarksOf('B').map((landmark) => landmark.id))
  assert.equal(circuit.live, false)
})

for (const variant of ['A', 'B']) {
  test(`variante ${variant} : chaque repère trouve sa place, loin de la piste, hors de la voie des stands, sans chevauchement`, () => {
    const { road, scenery } = sceneryOf(variant)
    assert.equal(sceneryOf(variant).setting, 'urban')
    const { landmarks } = scenery
    assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), landmarksOf(variant).map((landmark) => landmark.id).sort())
    const nearest = makeNearest(road)
    const need = road.width / 2 + STREET_WALL + 5.5 - 1.3 // bord, glissière, marge ; points espacés de 2,5 m
    for (const landmark of landmarks) {
      for (const point of corners(landmark)) {
        assert.ok(nearest(point.x, point.z, need) >= need, `${landmark.id} trop près de la piste`)
        assert.equal(nearPitLane(road, point.x, point.z, 4), false, `${landmark.id} sur la voie des stands`)
      }
    }
    for (const [i, a] of landmarks.entries()) {
      for (const b of landmarks.slice(i + 1)) assert.ok(!rectsOverlap(a, b, 1), `${a.id} chevauche ${b.id}`)
    }
  })
}

test('la corniche est à droite du retour, côté mer ; la lagune à gauche de la dernière boucle ; l’hôtel à droite du virage relevé', () => {
  const { road, scenery } = sceneryOf('A')
  const byId = new Map(scenery.landmarks.map((landmark) => [landmark.id, landmark]))
  for (const spec of CORNICHE.filter((entry) => byId.has(entry.id))) {
    const landmark = byId.get(spec.id)
    assert.equal(landmark.side, 'right', spec.id)
    const s = closestS(road, landmark.x, landmark.z)
    assert.ok(s > 2600 && s < 4600, `${spec.id} à s ${Math.round(s)}`)
    assert.ok(signedOffset(road, landmark.x, landmark.z, s) > 0, `${spec.id} à droite`)
  }
  assert.ok(CORNICHE.filter((entry) => byId.has(entry.id)).length >= 7, 'presque toute la corniche est posée')
  const lagoon = byId.get(LAGOON.id)
  const lagoonS = closestS(road, lagoon.x, lagoon.z)
  assert.ok(lagoonS > 5500 || lagoonS < 100, `lagune à s ${Math.round(lagoonS)}`)
  assert.ok(signedOffset(road, lagoon.x, lagoon.z, lagoonS) < 0, 'lagune à gauche')
  const hotel = byId.get(YACHT_HOTEL.id)
  assert.ok(Math.abs(hotel.s - YACHT_HOTEL.s) <= 50 && hotel.side === 'right', 'hôtel du yacht-club')
})

test('aucun immeuble sur la corniche ni sur la lagune ; des tours à la hauteur du profil ailleurs (variante A)', () => {
  const { scenery } = sceneryOf('A')
  const buildings = scenery.city.filter((building) => !building.landmark)
  assert.ok(buildings.length > 300, `${buildings.length} immeubles`)
  assert.ok(buildings.every((building) => building.floors <= CITY_PALETTES['149'].tallest))
  const kept = scenery.landmarks.filter((landmark) => ['corniche', 'lagoon', 'vacant'].includes(landmark.kind))
  for (const building of buildings) {
    for (const landmark of kept) assert.ok(!rectsOverlap(building, landmark, 0), `immeuble sur ${landmark.id}`)
  }
})

test('côté mer du retour, il ne reste que quelques tours, dans les virages (limite connue : la mer est un changement partagé)', () => {
  const { road, scenery } = sceneryOf('A')
  const seaSide = scenery.city.filter((building) => {
    if (building.landmark) return false
    const s = closestS(road, building.x, building.z)
    return s > 2650 && s < 4700 && signedOffset(road, building.x, building.z, s) > 0
  })
  // 17 le 2026-12-14 (244 sans aucun repère) : des coins entre deux pièces droites où rien d'autre ne tient.
  assert.ok(seaSide.length <= 20, `${seaSide.length} tours côté mer`)
})

test('variante B : terrains vagues ; bien moins d’immeubles, mêmes tribunes que la variante A', () => {
  const a = sceneryOf('A')
  const b = sceneryOf('B')
  const count = (entry) => entry.city.filter((building) => !building.landmark).length
  assert.ok(count(b) < count(a) * 0.6, `${count(b)} immeubles contre ${count(a)}`)
  assert.equal(b.scenery.stands.length, a.scenery.stands.length)
  assert.ok(VACANT.every((entry) => entry.late && entry.floors === 0))
  const lots = b.scenery.landmarks.filter((landmark) => landmark.kind === 'vacant')
  for (const building of b.city.filter((entry) => !entry.landmark)) {
    for (const lot of lots) assert.ok(!rectsOverlap(building, lot, 0), `immeuble sur ${lot.id}`)
  }
})
