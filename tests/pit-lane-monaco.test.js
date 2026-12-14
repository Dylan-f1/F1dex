// Voie des stands de Monaco (docs/SPEC-MONACO-STANDS.md, étape 3, variante « repère de la piste », à confirmer par
// Dylan) : entrée après le virage 19, sortie avant le virage 1, ordre piste | garages | voie, 13 blocs de 3 garages.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, createDriveState, pointAt, stepDrive } from '../lib/car-drive.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { closestOnTrack, signedOffset } from '../lib/drive-track.js'
import { playerGarage } from '../lib/pit-garage.js'
import { MONACO_PIT, getPitLane, laneInner, laneOuter, relOf } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'
import { makePitPilot } from './pit-pilot.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const monaco = buildCircuitTrack(buildTrack(circuits.monaco).points, { key: '22', relief: RELIEF['22'] })
const T19 = 2931 - monaco.length // rel du virage 19 (calage du 2026-12-12)
const T1 = 194

test('Monaco : la voie commence après le virage 19 et finit avant le virage 1, à droite', () => {
  const lane = getPitLane(monaco)
  assert.ok(lane, 'pas de voie')
  assert.equal(lane.side, 'right')
  assert.equal(lane.dims.garages, 'between')
  assert.ok(lane.entry > T19 && lane.exit < T1, `${lane.entry} → ${lane.exit}`)
  assert.ok(lane.entry < lane.wallStart && lane.wallStart < lane.box && lane.box < lane.wallEnd && lane.wallEnd < lane.exit)
})

test('Monaco : 13 blocs de garages entre la piste et la voie, les portes vers la voie', () => {
  const lane = getPitLane(monaco)
  const { pit } = getScenery(monaco)
  assert.equal(pit.blocks.length, MONACO_PIT.blocks)
  const edge = monaco.width / 2
  for (const block of pit.blocks) {
    const near = closestOnTrack(monaco, block.x, block.z, ((block.rel % monaco.length) + monaco.length) % monaco.length)
    const p = signedOffset(monaco, block.x, block.z, near.s) * lane.sign
    const expected = edge + lane.dims.slab + lane.dims.garageDepth / 2
    assert.ok(Math.abs(p - expected) < 0.6, `bloc à ${p.toFixed(2)} m de l'axe au lieu de ${expected}`)
    // La voie (son bord intérieur) commence à la façade des garages.
    assert.ok(Math.abs(laneInner(monaco, lane, block.rel) - (edge + lane.dims.apron)) < 0.05)
    assert.ok(laneOuter(monaco, lane, block.rel) > edge + lane.dims.apron + 8)
  }
})

test('Monaco : l’emplacement est devant les deux garages de la voiture, côté piste', () => {
  const garage = playerGarage(monaco)
  assert.equal(garage.own.count, 2)
  assert.equal(garage.garage, -getPitLane(monaco).sign)
  assert.ok(Math.abs(garage.centre) < 0.01, `centre à ${garage.centre} m`)
  assert.ok(garage.facade > 3 && garage.facade < 6)
  const own = garage.bays.slice(garage.own.first, garage.own.first + 2)
  assert.equal(own[0].chunk, own[1].chunk, 'les deux garages sont dans le même bloc')
})

test('Monaco : un passage piloté dans la voie, en relief, s’arrête au box sans heurt ni saut de tronçon', () => {
  const lane = getPitLane(monaco)
  const pilot = makePitPilot(monaco)
  const startRel = lane.entry - 90
  const spot = pointAt(monaco, startRel)
  let state = {
    ...createDriveState(monaco, { lights: false }),
    x: spot.x,
    z: spot.z,
    heading: spot.heading,
    s: ((startRel % monaco.length) + monaco.length) % monaco.length,
    u: 25,
    gear: 4,
  }
  let previous = relOf(monaco, state.s)
  let stopped = false
  for (let step = 0; step < 6000; step += 1) {
    state = stepDrive(monaco, state, pilot(state), 1 / 120)
    const rel = relOf(monaco, state.s)
    assert.ok(rel - previous > -0.5, `recul de l'abscisse à rel=${rel.toFixed(1)}`)
    previous = rel
    if (state.pit.service > 0) stopped = true
    if (rel > lane.exit + 20) break
  }
  assert.ok(stopped, 'pas d’arrêt au box')
  assert.ok(previous > lane.exit, `voiture restée à rel=${previous.toFixed(0)}`)
  assert.equal(state.crashes, 0)
  assert.equal(state.recoveries, 0)
})

test('Monaco : de face, le bout du premier bloc de garages est solide (pas de glissement de côté à travers)', () => {
  const lane = getPitLane(monaco)
  for (const p of [3, 6, 9]) {
    const rel = lane.wallStart - 20
    const spot = pointAt(monaco, rel)
    const offset = monaco.width / 2 + p
    let state = {
      ...createDriveState(monaco, { lights: false }),
      x: spot.x + Math.sin(spot.heading) * offset,
      z: spot.z + Math.cos(spot.heading) * offset,
      heading: spot.heading,
      s: monaco.length + rel,
      offset,
      u: 20,
      gear: 3,
    }
    let crossed = false
    for (let step = 0; step < 400 && state.recoveries === 0; step += 1) {
      const before = state.offset
      state = stepDrive(monaco, state, { throttle: 0.3, brake: 0, steer: 0 }, 1 / 120)
      if (state.recoveries === 0) assert.ok(Math.abs(state.offset - before) < 1, `p=${p} : poussée de côté de ${(state.offset - before).toFixed(2)} m`)
      if (state.recoveries === 0 && relOf(monaco, state.s) > lane.wallStart + 5) crossed = true
    }
    assert.ok(!crossed, `p=${p} : la voiture a traversé le bout des garages`)
    assert.equal(state.recoveries, 1, `p=${p} : pas de choc`)
  }
})
