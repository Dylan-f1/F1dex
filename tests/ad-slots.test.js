import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AD_RULES, AD_SLOTS } from '../lib/ad-slots.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { nearPitLane } from '../lib/pit-lane.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey })
const roads = [
  ['fictif', buildDriveTrack()],
  ['monaco', circuit('monaco')],
  ['suzuka', circuit('suzuka')],
  ['interlagos', circuit('interlagos')],
]
const gap = (road, x, z) => Math.min(...road.points.map((point) => Math.hypot(point.x - x, point.z - z)))

test('les emplacements portent le nom du jeu, sans marque inventée, sans logo ni message de vente', () => {
  assert.ok(AD_SLOTS.length >= 2)
  for (const slot of AD_SLOTS) {
    assert.ok(slot.id && slot.background && slot.colour && slot.accent)
    assert.equal(slot.sub, '', `${slot.id} : sous-titre`)
    assert.equal(slot.lines.join(' '), 'SPEEDTRACK PADDOCK', `${slot.id} : texte`)
  }
})

test('chaque circuit a quelques panneaux publicitaires, sans dépasser le plafond', () => {
  for (const [name, road] of roads) {
    const { ads } = getScenery(road)
    if (name !== 'fictif') assert.ok(ads.length >= 2, `${name} : ${ads.length} panneaux`)
    assert.ok(ads.length <= AD_RULES.max)
    for (const ad of ads) assert.ok(ad.slot >= 0 && ad.slot < AD_SLOTS.length)
  }
})

test('les panneaux sont hors piste, hors voie des stands, espacés, loin des panneaux de freinage et du portique', () => {
  for (const [name, road] of roads) {
    const { ads, boards, gantry } = getScenery(road)
    for (const ad of ads) {
      assert.ok(gap(road, ad.x, ad.z) >= road.width / 2 + 1, `${name} : panneau sur la piste`)
      assert.ok(!nearPitLane(road, ad.x, ad.z, 3), `${name} : panneau sur la voie des stands`)
      for (const board of boards) assert.ok(Math.hypot(board.x - ad.x, board.z - ad.z) >= AD_RULES.fromBoard - 0.01, `${name} : trop près d’un panneau de freinage`)
      assert.ok(Math.hypot(gantry.x - ad.x, gantry.z - ad.z) >= AD_RULES.fromStart - 0.01, `${name} : trop près du portique`)
    }
    for (let a = 0; a < ads.length; a += 1) {
      for (let b = a + 1; b < ads.length; b += 1) assert.ok(Math.hypot(ads[a].x - ads[b].x, ads[a].z - ads[b].z) > AD_RULES.length, `${name} : deux panneaux se touchent`)
    }
  }
})

test('les panneaux sont déterministes', () => {
  const first = getScenery(circuit('suzuka')).ads.map((ad) => [ad.x, ad.z, ad.slot])
  const again = getScenery(circuit('suzuka')).ads.map((ad) => [ad.x, ad.z, ad.slot])
  assert.deepEqual(again, first)
})
