// Voie des stands des circuits autres que Monaco : figée le 2026-12-14, avant la voie propre à Monaco (étape 3 de
// docs/SPEC-MONACO-STANDS.md). Les autres circuits ne doivent pas bouger : entrée, sortie, muret, box, côté, bâtiment
// des stands et emplacement de la voiture. Valeurs relevées sur le code d'avant le changement.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { playerGarage } from '../lib/pit-garage.js'
import { getPitLane } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { FICTIVE_RELIEF } from '../lib/relief.js'
import { buildTrack } from '../lib/track.js'

// lane : entrée, sortie, début et fin du muret, box, côté, début et fin du bâtiment ; pit : x, z, cap, longueur ;
// box : x, z de l'emplacement, distance à la façade, milieu des deux garages, côté des garages.
const FROZEN = {
  fictif: { lane: [10, 202.52, 52.35, 160.17, 112.36, -1, 54.85, 159.86], pit: [36.41, -24.36, 3.18, 105.01], box: [41.67, -13.63, 5.94, -2.32, -1] },
  'fictif-relief': { lane: [10, 202.52, 52.35, 160.17, 112.36, -1, 54.85, 159.86], pit: [36.41, -24.36, 3.18, 105.01], box: [41.67, -13.63, 5.94, -0.45, -1] },
  suzuka: { lane: [-222.48, 302.47, -152.48, 232.47, 45.01, 1, -64.99, 155.01], pit: [307.23, -468.58, -0.01, 220], box: [307.32, -479.1, 5.53, -0.01, 1] },
  interlagos: { lane: [-220.03, 297.55, -150.03, 227.55, 44.99, -1, -65.01, 154.99], pit: [-199.66, -309.23, 0.05, 220], box: [-200.16, -320.27, 6.05, 0.02, -1] },
  singapore: { lane: [-154.97, 302.43, -84.97, 232.43, 77.5, -1, -32.5, 187.5], pit: [625.07, 182.2, 4.44, 220], box: [635.13, 185.03, 5.45, -0.02, -1] },
  lasvegas: { lane: [-222.47, 237.47, -152.47, 167.47, 12.51, -1, -57.48, 162.52], pit: [804.55, -419.92, 5.56, 220], box: [841.44, -401.01, 5.32, 0.15, -1] },
  baku: { lane: [-222.45, 262.44, -152.45, 192.44, 25.02, -1, -84.98, 135.02], pit: [794.06, -307.77, 3.48, 220], box: [797.65, -297.71, 5.69, -0.03, -1] },
  jeddah: { lane: [-220.01, 300.02, -150.01, 230.02, 45, -1, -40.01, 179.99], pit: [694.54, -233.29, 0.6, 220], box: [708.69, -256.68, 6.29, -0.11, -1] },
}

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const roads = [
  ['fictif', buildDriveTrack()],
  ['fictif-relief', buildDriveTrack({ relief: FICTIVE_RELIEF })],
  ...Object.keys(circuits)
    .filter((name) => name !== 'monaco')
    .map((name) => {
      const key = String(circuits[name].circuitKey)
      return [name, buildCircuitTrack(buildTrack(circuits[name]).points, { key, relief: RELIEF[key] })]
    }),
]

const close = (actual, expected, label) => {
  assert.equal(actual.length, expected.length, label)
  actual.forEach((value, index) => {
    if (expected[index] === null) assert.equal(value, null, label)
    else assert.ok(Math.abs(value - expected[index]) <= 0.02, `${label} [${index}] : ${value} au lieu de ${expected[index]}`)
  })
}

test('la voie des stands des autres circuits ne bouge pas', () => {
  for (const [name, road] of roads) {
    const expected = FROZEN[name]
    assert.ok(expected, `${name} : pas de valeur figée`)
    const lane = getPitLane(road)
    const pit = getScenery(road).pit
    const garage = playerGarage(road)
    close([lane.entry, lane.exit, lane.wallStart, lane.wallEnd, lane.box, lane.sign, lane.building?.from ?? null, lane.building?.to ?? null], expected.lane, `${name} voie`)
    close([pit.x, pit.z, pit.rotation, pit.length], expected.pit, `${name} bâtiment`)
    close([garage.box.x, garage.box.z, garage.facade, garage.centre, garage.garage], expected.box, `${name} emplacement`)
  }
})
