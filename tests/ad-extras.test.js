import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { straightRuns } from '../lib/ad-extras.js'
import { AD_FORMATS, AD_SLOTS } from '../lib/ad-slots.js'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { getScenery, hitsScenery } from '../lib/circuit-scenery.js'
import { offsetPoint, indexAt, pointAt } from '../lib/drive-track.js'
import { nearPitLane } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => {
  const key = String(circuits[name].circuitKey)
  return buildCircuitTrack(buildTrack(circuits[name]).points, { key, relief: RELIEF[key] })
}
const roads = [['fictif', buildDriveTrack()], ...Object.keys(circuits).map((name) => [name, circuit(name)])]
const gap = (road, x, z) => Math.min(...road.points.map((point) => Math.hypot(point.x - x, point.z - z)))
const along = (road, a, b) => {
  const d = Math.abs((((a - b) % road.length) + road.length) % road.length)
  return Math.min(d, road.length - d)
}

test('les lignes droites sont triées de la plus longue à la plus courte', () => {
  const runs = straightRuns(circuit('suzuka'))
  assert.ok(runs.length > 2)
  for (let index = 1; index < runs.length; index += 1) assert.ok(runs[index - 1].length >= runs[index].length)
})

test('passerelle : au plus une, sur une ligne droite, pieds hors piste, loin du départ, des stands et des panneaux de freinage', () => {
  for (const [name, road] of roads) {
    const { adBridge: bridge, boards } = getScenery(road)
    if (!bridge) continue
    assert.ok(bridge.slot >= 0 && bridge.slot < AD_SLOTS.length)
    assert.ok(along(road, bridge.s, 0) >= AD_FORMATS.bridge.fromStart, `${name} : trop près du départ`)
    const index = indexAt(road, bridge.s)
    for (const leg of bridge.legs) {
      const foot = offsetPoint(road, index, leg.across)
      assert.ok(gap(road, foot.x, foot.z) >= road.width / 2 + 1, `${name} : pied sur la piste`)
      assert.ok(!nearPitLane(road, foot.x, foot.z, 3), `${name} : pied sur la voie des stands`)
      for (const board of boards) assert.ok(Math.hypot(board.x - foot.x, board.z - foot.z) >= AD_FORMATS.bridge.fromBoard - 0.01, `${name} : près d'un panneau de freinage`)
    }
    // Sous le tablier, la piste est libre : la voiture passe dessous.
    assert.equal(hitsScenery(road, bridge.x, bridge.z), false, `${name} : la passerelle barre la piste`)
  }
  for (const name of ['monaco', 'suzuka', 'interlagos']) assert.ok(getScenery(circuit(name)).adBridge, `${name} : pas de passerelle`)
})

test('écran : au plus un, hors piste et hors voie des stands, loin de la passerelle', () => {
  for (const [name, road] of roads) {
    const { adScreen: screen, adBridge: bridge } = getScenery(road)
    if (!screen) continue
    if (screen.roof) continue // Monaco : sur le toit des stands (test dédié plus bas)
    assert.ok(gap(road, screen.x, screen.z) >= road.width / 2 + AD_FORMATS.screen.back, `${name} : écran trop près de la piste`)
    assert.ok(!nearPitLane(road, screen.x, screen.z, 4), `${name} : écran sur la voie des stands`)
    if (bridge) assert.ok(along(road, screen.s, bridge.s) >= AD_FORMATS.screen.fromBridge, `${name} : écran près de la passerelle`)
  }
  // Monaco n'a pas de place derrière la glissière (ville dense, sol plus bas derrière les murs) : écran sur le toit des stands.
  for (const name of ['suzuka', 'interlagos', 'baku']) assert.ok(getScenery(circuit(name)).adScreen, `${name} : pas d’écran`)
  assert.ok(getScenery(circuit('monaco')).adScreen?.roof, 'monaco : pas d’écran sur le toit des stands')
})

test('écran de Monaco : sur le toit du premier bloc de garages, tourné vers les voitures qui arrivent', () => {
  const road = circuit('monaco')
  const { adScreen: screen, pit } = getScenery(road)
  const block = pit.blocks[0]
  const dx = screen.x - block.x
  const dz = screen.z - block.z
  const along = dx * Math.cos(block.rotation) - dz * Math.sin(block.rotation)
  const out = dx * Math.sin(block.rotation) + dz * Math.cos(block.rotation)
  assert.ok(Math.abs(along) < block.length / 2 && Math.abs(out) < block.depth / 2, 'hors de l’emprise du bloc')
  // La face regarde vers l'arrière de la piste (d'où l'on arrive) et vers la piste.
  const heading = pointAt(road, block.rel).heading
  const normal = { x: -Math.sin(screen.rotation), z: -Math.cos(screen.rotation) }
  const forward = { x: Math.cos(heading), z: -Math.sin(heading) }
  const toTrack = { x: -Math.sin(heading), z: -Math.cos(heading) } // à gauche de la marche : la piste, les garages sont à droite
  assert.ok(normal.x * forward.x + normal.z * forward.z < -0.7, 'pas tourné vers l’arrière')
  assert.ok(normal.x * toTrack.x + normal.z * toTrack.z > 0.3, 'pas tourné vers la piste')
})

test('bâches : sur des tribunes existantes, trois au plus, plus courtes que la tribune', () => {
  for (const [name, road] of roads) {
    const { adBanners, stands } = getScenery(road)
    assert.ok(adBanners.length <= AD_FORMATS.banner.max)
    for (const banner of adBanners) {
      const stand = stands[banner.stand]
      assert.ok(stand, `${name} : tribune absente`)
      assert.ok(banner.length <= stand.length && banner.length <= AD_FORMATS.banner.most)
      assert.equal(banner.roof, Boolean(stand.roof))
    }
  }
})

test('les pubs B, C, D sont déterministes', () => {
  const pick = (road) => {
    const { adBridge, adScreen, adBanners } = getScenery(road)
    return [adBridge?.s, adBridge?.slot, adScreen?.s, adScreen?.slot, adBanners.map((banner) => [banner.stand, banner.slot])]
  }
  assert.deepEqual(pick(circuit('suzuka')), pick(circuit('suzuka')))
})
