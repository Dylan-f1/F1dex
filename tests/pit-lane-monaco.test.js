// Voie des stands de Monaco (docs/SPEC-MONACO-STANDS.md, étape 3, variante « repère de la piste », à confirmer par
// Dylan) : entrée après le virage 19, sortie avant le virage 1, ordre piste | garages | voie, 13 blocs de 3 garages.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, createDriveState, pointAt, stepDrive } from '../lib/car-drive.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { closestOnTrack, signedOffset } from '../lib/drive-track.js'
import { playerGarage } from '../lib/pit-garage.js'
import { MONACO_PIT, MONACO_PIT_A, getPitLane, laneInner, laneOuter, onPitSurface, pitContact, pitTrial, relOf, withPitVariant } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'
import { makePitPilot } from './pit-pilot.js'
import { loadCircuit } from './helpers/circuit.js'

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

// --- Variante A (?stands=A) : la voie a sa polyligne (lib/pit-lane.js, MONACO_PIT_A). Défaut inchangé.
const freshMonaco = () => buildCircuitTrack(buildTrack(circuits.monaco).points, { key: '22', relief: RELIEF['22'] })

test('?stands=A : lu dans l’adresse, A seulement, rien d’autre ne change le réglage', () => {
  assert.equal(pitTrial('?stands=A'), 'A')
  assert.equal(pitTrial('?stands=a&decor=bakou'), 'A')
  assert.equal(pitTrial('?stands=B'), 'current')
  assert.equal(pitTrial(''), 'current')
})

test('variante A : entrée avant le virage 19 (après le 18), sortie avant le virage 1, mêmes garages et même emplacement que l’actuelle', () => {
  const road = freshMonaco()
  const current = getPitLane(monaco)
  const lane = withPitVariant('A', () => getPitLane(road))
  assert.ok(lane, 'pas de voie')
  assert.equal(lane.variant, 'A')
  const T18 = 2846 - monaco.length
  assert.ok(lane.entry > T18 && lane.entry < T19 && lane.exit > lane.wallEnd + 100 && lane.exit < T1, `${lane.entry} → ${lane.exit}`)
  for (const key of ['wallStart', 'wallEnd', 'box', 'side', 'sign']) assert.equal(lane[key], current[key], key)
  // Dans le virage 19, la voie reste contre le bord de piste (8,5 m de large) ; elle s'écarte après lui.
  withPitVariant('A', () => {
    assert.ok(Math.abs(laneOuter(road, lane, T19) - road.width / 2 - 8.5) < 0.05 && Math.abs(laneInner(road, lane, T19) - road.width / 2) < 0.01)
    assert.ok(laneOuter(road, lane, lane.entry + 111) - road.width / 2 > 18.6)
    // Sortie : une bande de 5,2 m le long du bord de piste, avant le virage 1.
    const strip = laneOuter(road, lane, 150) - road.width / 2
    assert.ok(Math.abs(strip - 5.2) < 0.05, `bande de sortie ${strip}`)
    assert.ok(Math.abs(laneInner(road, lane, 150) - road.width / 2) < 0.01)
  })
})

test('variante A : un passage piloté de l’entrée à la sortie s’arrête au box, sans heurt ni recul', () => {
  const road = freshMonaco()
  withPitVariant('A', () => {
    const lane = getPitLane(road)
    const pilot = makePitPilot(road)
    const spot = pointAt(road, lane.entry - 90)
    let state = {
      ...createDriveState(road, { lights: false }),
      x: spot.x,
      z: spot.z,
      heading: spot.heading,
      s: (((lane.entry - 90) % road.length) + road.length) % road.length,
      u: 25,
      gear: 4,
    }
    let previous = relOf(road, state.s)
    let stopped = false
    for (let step = 0; step < 7000; step += 1) {
      state = stepDrive(road, state, pilot(state), 1 / 120)
      const rel = relOf(road, state.s)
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
})

test('barrière des garages : la voiture glisse contre la face de la barrière (1,2 m), l’espace libre derrière est plein', () => {
  const lane = getPitLane(monaco)
  const edge = monaco.width / 2
  const rel = (lane.wallStart + lane.wallEnd) / 2
  const face = lane.dims.barrier
  // `from`, `p` : écart à l'axe du centre de la voiture (demi-largeur 1 m). Du côté de la piste : ramenée de sorte que son
  // flanc touche la face de la barrière.
  const back = pitContact(monaco, lane, rel, edge + 0.1, edge + 1)
  assert.ok(back !== null && Math.abs(back - (edge + face - 1)) < 0.01, `ramenée à ${back}`)
  // La voiture ne peut pas entrer dans l'espace libre (de 1,2 à 3,5 m) ni dans les garages : elle est toujours ramenée.
  for (const p of [face + 1, face + 2.2, lane.dims.slab + 1]) assert.ok(pitContact(monaco, lane, rel, edge + 0.1, edge + p) !== null, `p=${p}`)
})

test('?stands=A ne touche que Monaco : la voie des autres circuits est la même', () => {
  for (const slug of ['suzuka', 'interlagos', 'singapour']) {
    const normal = getPitLane(loadCircuit(slug))
    const withA = withPitVariant('A', () => getPitLane(loadCircuit(slug)))
    assert.deepEqual(withA, normal, slug)
  }
})

test('variante A : la bande de sortie se referme avant le virage 1 (rien à couper à l’intérieur du virage)', () => {
  const road = freshMonaco()
  withPitVariant('A', () => {
    const lane = getPitLane(road)
    for (let rel = lane.exit; rel <= T1 + 20; rel += 2.5) {
      assert.equal(onPitSurface(road, (((rel % road.length) + road.length) % road.length), road.width / 2 + 3), false, `rel=${rel}`)
    }
  })
})
