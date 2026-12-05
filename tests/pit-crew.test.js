import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getScenery } from '../lib/circuit-scenery.js'
import { buildDriveTrack } from '../lib/car-drive.js'
import { CREW, CREW_SIZE, LIFT, POSES, STOP_TIMES, WHEEL_SPOTS, crewMode, crewTargets, hipHeight, idleTargets, stopFrame } from '../lib/pit-crew.js'
import { BAY, alongPit, pitLayout, playerGarage, teamKit } from '../lib/pit-garage.js'
import { getPitLane } from '../lib/pit-lane.js'
import { createPit, PIT_RULES } from '../lib/pit-stop.js'
import { FICTIVE_RELIEF, heightAt } from '../lib/relief.js'

const CAR = { halfLength: 2.75, halfWidth: 1.05 }
const inCar = ({ x, z }) => Math.abs(x) < CAR.halfLength && Math.abs(z) < CAR.halfWidth

test('le déroulé tient dans la durée de l’arrêt', () => {
  assert.ok(STOP_TIMES.clear <= PIT_RULES.service)
  assert.ok(STOP_TIMES.liftDown[1] <= STOP_TIMES.clear)
  assert.ok(STOP_TIMES.liftUp[1] <= STOP_TIMES.wheelsOff, 'la voiture est levée avant que les roues partent')
  assert.ok(STOP_TIMES.wheelsOn <= STOP_TIMES.liftDown[0], 'les roues sont posées avant de redescendre')
})

test('la voiture monte, change de roues, puis redescend', () => {
  assert.deepEqual([stopFrame(0).lift, stopFrame(0).mounted, stopFrame(0).fresh], [0, true, false])
  const middle = stopFrame(1.2)
  assert.equal(middle.lift, LIFT)
  assert.equal(middle.mounted, false)
  const end = stopFrame(PIT_RULES.service)
  assert.deepEqual([end.lift, end.mounted, end.fresh, end.gun], [0, true, true, false])
})

test('l’équipe suit l’arrivée, l’arrêt et le départ', () => {
  const pit = createPit()
  const arriving = { ...pit, inLane: true }
  assert.equal(crewMode(pit, 40, Infinity), 'idle')
  assert.equal(crewMode(arriving, CREW.approach + 1, Infinity), 'idle')
  assert.equal(crewMode(arriving, 40, Infinity), 'ready')
  assert.equal(crewMode(arriving, -PIT_RULES.boxHalf - 1, Infinity), 'idle')
  assert.equal(crewMode({ ...arriving, service: 1 }, 0, Infinity), 'service')
  const served = { ...arriving, served: true }
  assert.equal(crewMode(served, -3, 0.2), 'release')
  assert.equal(crewMode(served, -30, CREW.hold + 0.1), 'idle')
})

test('trois mécaniciens par roue, et personne dans la voiture pendant l’arrêt (sauf les crics à ses bouts)', () => {
  assert.equal(CREW_SIZE, 19)
  for (const t of [0, 0.5, 0.9, 1.4, 2, 2.7]) {
    const targets = crewTargets(WHEEL_SPOTS, 'service', t, 1)
    targets.forEach((target, index) => assert.ok(!inCar(target), `mécanicien ${index} dans la voiture à ${t} s`))
  }
})

test('avant l’arrivée, personne sur le chemin de la voiture', () => {
  // La voiture arrive par l'arrière, le long de l'axe z = 0 ; seul le cric avant s'y place, au-delà de son nez.
  for (const toBox of [60, 10, 1]) {
    for (const target of crewTargets(WHEEL_SPOTS, 'ready', 0, 1, toBox)) {
      assert.ok(Math.abs(target.z) >= CAR.halfWidth || target.x > CAR.halfLength, `quelqu'un devant la voiture à ${toBox} m`)
    }
  }
})

test('les crics se mettent en place pour lever, puis libèrent le passage', () => {
  const jacks = (t) => crewTargets(WHEEL_SPOTS, 'service', t, 1).slice(12, 14)
  for (const jack of jacks(0.2)) assert.deepEqual([jack.z, jack.pose], [0, POSES.lever])
  for (const jack of jacks(STOP_TIMES.clear + 0.05)) assert.ok(Math.abs(jack.z) > CAR.halfWidth)
})

test('à chaque pose, les pieds ou un genou touchent le sol', () => {
  assert.ok(Math.abs(hipHeight(POSES.stand) - 0.91) < 0.02)
  assert.ok(hipHeight(POSES.kneel) < 0.6)
  for (const pose of Object.values(POSES)) assert.ok(hipHeight(pose) > 0.3 && hipHeight(pose) < 0.95)
})

test('en attente, toute l’équipe est dans le garage', () => {
  const idle = idleTargets(6, 2, -1)
  assert.equal(idle.length, CREW_SIZE)
  for (const target of idle) assert.ok(-target.z > 6 && -target.z < 9)
})

test('le bâtiment se découpe en garages d’environ cinq mètres', () => {
  for (const chunked of [false, true]) {
    const { chunks, bays } = pitLayout({ length: 105 }, chunked)
    assert.ok(bays.every((bay) => Math.abs(bay.width - BAY) < 1))
    assert.ok(Math.abs(bays.reduce((sum, bay) => sum + bay.width, 0) - 105) < 1e-6)
    assert.equal(chunks.length, chunked ? 6 : 1)
  }
})

for (const [name, options] of [
  ['à plat', {}],
  ['en relief', { relief: FICTIVE_RELIEF }],
]) {
  test(`les deux garages de la voiture font face à son emplacement (${name})`, () => {
    const road = buildDriveTrack(options)
    const garage = playerGarage(road)
    const { pit } = getScenery(road)
    assert.equal(garage.own.count, 2)
    assert.ok(Math.abs(garage.centre) <= BAY / 2 + 0.01, `centre à ${garage.centre} m`)
    assert.ok(garage.facade > 4 && garage.facade < 9, `façade à ${garage.facade} m`)
    assert.ok(Math.abs(alongPit(pit, garage.box.x, garage.box.z)) < pit.length / 2)
    // En relief, leur tronçon est posé à la hauteur de la voie.
    const { level } = garage.chunks[garage.bays[garage.own.first].chunk]
    assert.ok(Math.abs(level - heightAt(road, getPitLane(road).box)) < 0.5, `tronçon à ${level} m`)
  })
}

test('les couleurs des stands viennent de la livrée', () => {
  assert.deepEqual(teamKit({ base: '#dc0000', trim: '#f4f4f2' }), { main: '#dc0000', accent: '#f4f4f2' })
  assert.equal(teamKit({ base: '#f4f4f4', trim: '#f4f4f4' }).accent, '#15171b')
  assert.equal(teamKit({ base: '#102030', trim: '#102030' }).accent, '#f2f3f5')
})
