// Glissière aux bouts de la voie des stands (demande de Dylan du 2026-12-18 : « remets la glissière aux bouts des
// stands »). Dans une rue, la glissière est continue ; elle manquait sur la marge de 6 m avant l'entrée et après la
// sortie (`PIT_MARGIN`, lib/circuit-features.js). Elle y revient côté voie des stands, mais pas le long de la voie elle-même.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, createDriveState, pointAt, stepDrive } from '../lib/car-drive.js'
import { getFeatures, wallOffsetAt } from '../lib/circuit-features.js'
import { decorTrial } from '../lib/circuit-setting.js'
import { offsetPoint } from '../lib/drive-track.js'
import { getPitLane, nearLane, relOf, withPitVariant } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'
import { makePitPilot } from './pit-pilot.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
// Singapour, Las Vegas, Bakou et Djeddah ne sont des rues qu'en essai (`?decor=`) tant qu'ils ne sont pas validés : on les met en
// essai pour que la règle soit aussi éprouvée sur eux (chaque fichier de test tourne dans son propre processus).
decorTrial('?decor=bakou,las-vegas,singapour,djeddah')
const roads = Object.entries(circuits).map(([name, raw]) => [name, buildCircuitTrack(buildTrack(raw).points, { key: String(raw.circuitKey), relief: RELIEF[raw.circuitKey] })])
const streets = roads.filter(([, road]) => getFeatures(road).street && getPitLane(road))
const MARGIN = 6 // m : PIT_MARGIN

// Échantillons du côté des stands à moins de 6 m de l'entrée (avant) ou de la sortie (après), hors de la voie.
function marginSamples(road) {
  const lane = getPitLane(road)
  const before = []
  const after = []
  road.points.forEach((_, index) => {
    const rel = relOf(road, road.cumulative[index])
    if (rel >= lane.entry - MARGIN && rel < lane.entry) before.push(index)
    if (rel > lane.exit && rel <= lane.exit + MARGIN) after.push(index)
  })
  return { lane, before, after }
}

test('Monaco et les quatre circuits de rue en essai ont une voie des stands dans les données de test', () => {
  assert.deepEqual(streets.map(([name]) => name).sort(), ['baku', 'jeddah', 'lasvegas', 'monaco', 'singapore'])
})

test('Monaco : la glissière est présente aux deux bouts de la voie, sur les 6 m de marge, et dessinée', () => {
  const road = roads.find(([name]) => name === 'monaco')[1]
  const { lane, before, after } = marginSamples(road)
  const wall = getFeatures(road).wall[lane.side]
  for (const [label, samples, drawn] of [['avant l’entrée', before, before.slice(0, -1)], ['après la sortie', after, after]]) {
    assert.ok(samples.length >= 2, `${label} : ${samples.length} échantillons`)
    for (const index of samples) assert.ok(wall[index] > 0, `${label} : pas de glissière à l'échantillon ${index} (s ${road.cumulative[index].toFixed(0)})`)
    // Dessinée : entre deux échantillons qui en ont tous deux. Le dernier échantillon avant l'entrée (et le premier après la sortie) est le bout.
    for (const index of drawn) assert.ok(wallOffsetAt(road, road.cumulative[index] + 0.1, lane.side) > 0, `${label} : glissière non dessinée en s ${road.cumulative[index].toFixed(1)}`)
  }
})

test('rues : pas de glissière du côté des stands le long de la voie elle-même, de l’entrée à la sortie', () => {
  for (const [name, road] of streets) {
    const lane = getPitLane(road)
    const wall = getFeatures(road).wall[lane.side]
    road.points.forEach((_, index) => {
      const rel = relOf(road, road.cumulative[index])
      if (rel >= lane.entry && rel <= lane.exit) assert.equal(wall[index], 0, `${name} : glissière dans la voie à rel ${rel.toFixed(1)}`)
    })
  }
})

test('rues : la glissière des bouts ne touche pas le revêtement de la voie et reste à la distance habituelle du bord de piste', () => {
  for (const [name, road] of streets) {
    const { lane, before, after } = marginSamples(road)
    const edge = road.width / 2
    for (const index of [...before, ...after]) {
      const offset = getFeatures(road).wall[lane.side][index]
      if (offset === 0) continue
      assert.ok(offset >= edge + 0.9 - 1e-9 && offset <= edge + 1.9 + 1e-9, `${name} : glissière à ${(offset - edge).toFixed(2)} m du bord`)
      const spot = offsetPoint(road, index, lane.sign * offset)
      assert.ok(!nearLane(lane, spot.x, spot.z, 0.5), `${name} : la glissière touche la voie à l'échantillon ${index}`)
    }
  }
})

test('rues : côté opposé aux stands, la glissière reste continue le long de la voie et des marges', () => {
  // Le côté opposé aux stands n'a jamais perdu sa glissière : continue partout où elle existe sans voie.
  for (const [name, road] of streets) {
    const lane = getPitLane(road)
    const other = lane.side === 'right' ? 'left' : 'right'
    const wall = getFeatures(road).wall[other]
    road.points.forEach((_, index) => {
      const rel = relOf(road, road.cumulative[index])
      if (rel >= lane.entry - MARGIN && rel <= lane.exit + MARGIN) assert.ok(wall[index] > 0, `${name} : côté opposé sans glissière à rel ${rel.toFixed(1)}`)
    })
  }
})

// Un passage piloté (entrée, arrêt au box, sortie) ne heurte pas la glissière des bouts : aucune remise en piste.
for (const [name, road] of streets) {
  test(`${name} : un passage piloté par les stands ne heurte pas la glissière des bouts`, () => {
    const lane = getPitLane(road)
    const pilot = makePitPilot(road)
    const startRel = lane.entry - 90
    const spot = pointAt(road, startRel)
    let state = {
      ...createDriveState(road, { lights: false }),
      x: spot.x,
      z: spot.z,
      heading: spot.heading,
      s: ((startRel % road.length) + road.length) % road.length,
      u: 25,
      gear: 4,
    }
    let stopped = false
    let rel = relOf(road, state.s)
    for (let step = 0; step < 8000; step += 1) {
      state = stepDrive(road, state, pilot(state), 1 / 120)
      rel = relOf(road, state.s)
      if (state.pit.service > 0) stopped = true
      if (rel > lane.exit + 20) break
    }
    assert.ok(stopped, `${name} : pas d’arrêt au box`)
    assert.ok(rel > lane.exit, `${name} : voiture restée à rel=${rel.toFixed(0)}`)
    assert.equal(state.crashes, 0, `${name} : chocs`)
    assert.equal(state.recoveries, 0, `${name} : remises en piste`)
  })
}

// ?stands=A (essai de la variante A de la voie, entrée et sortie différentes) : mêmes règles sur une piste neuve.
test('?stands=A, Monaco : glissière aux bouts de la voie, pas dans la voie', () => {
  const raw = circuits.monaco
  const road = buildCircuitTrack(buildTrack(raw).points, { key: String(raw.circuitKey), relief: RELIEF[raw.circuitKey] })
  withPitVariant('A', () => {
    const { lane, before, after } = marginSamples(road)
    const wall = getFeatures(road).wall[lane.side]
    assert.ok(before.length >= 2 && after.length >= 2)
    for (const index of [...before, ...after]) assert.ok(wall[index] > 0, `variante A : pas de glissière à l'échantillon ${index}`)
    road.points.forEach((_, index) => {
      const rel = relOf(road, road.cumulative[index])
      if (rel >= lane.entry && rel <= lane.exit) assert.equal(wall[index], 0, `variante A : glissière dans la voie à rel ${rel.toFixed(1)}`)
    })
  })
})
