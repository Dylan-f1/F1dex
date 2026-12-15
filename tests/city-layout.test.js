import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STREET_WALL, STREET_WALL_MIN, getFeatures, wallOffsetAt } from '../lib/circuit-features.js'
import { getScenery, hitsScenery } from '../lib/circuit-scenery.js'
import { CIRCUIT_SETTINGS, LIVE, SETTINGS, cityPalette, settingOf } from '../lib/circuit-setting.js'
import { buildCircuitTrack, buildDriveTrack, createDriveState, pointAt, stepDrive } from '../lib/car-drive.js'
import { CITY, createRectGrid, hitsRect, rectsOverlap } from '../lib/city-layout.js'
import { offsetPoint } from '../lib/drive-track.js'
import { nearPitLane } from '../lib/pit-lane.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey })
const monaco = circuit('monaco')

const gap = (road, x, z) => Math.min(...road.points.map((point) => Math.hypot(point.x - x, point.z - z)))
const corners = (rect) => {
  const cos = Math.cos(rect.rotation)
  const sin = Math.sin(rect.rotation)
  return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => ({
    x: rect.x + (a * rect.length * cos + b * rect.depth * sin) / 2,
    z: rect.z + (-a * rect.length * sin + b * rect.depth * cos) / 2,
  }))
}

test('chaque circuit a un cadre connu ; seuls ceux qui sont prêts changent de décor', () => {
  assert.equal(Object.keys(CIRCUIT_SETTINGS).length, 24)
  for (const setting of Object.values(CIRCUIT_SETTINGS)) assert.ok(setting in SETTINGS, setting)
  for (const key of LIVE) assert.ok(key in CIRCUIT_SETTINGS, `${key} inconnu`)
  assert.equal(settingOf(monaco), 'urban')
  assert.equal(settingOf(circuit('suzuka')), 'open', 'Suzuka garde son décor tant que sa forêt n’est pas dessinée')
  assert.equal(settingOf(buildDriveTrack()), 'open')
  assert.ok(cityPalette(monaco).walls.length >= 5)
  assert.ok(cityPalette({ key: 'inconnu' }).walls.length >= 1)
})

test('les immeubles de Monaco : nombreux, déterministes, à distance de la piste, de la voie des stands et des tribunes', () => {
  const { city, stands, pit } = getScenery(monaco)
  assert.ok(city.length > 200 && city.length <= CITY.most, `${city.length} immeubles`)
  assert.deepEqual(getScenery(circuit('monaco')).city.slice(0, 20), city.slice(0, 20))
  const edge = monaco.width / 2
  for (const building of city) {
    // Les repères (Casino, jardins…) ont leurs propres étages : voir monaco-landmarks.test.js et monaco-freeze.test.js.
    if (!building.landmark) assert.ok(building.floors >= CITY.floors[0] && building.floors <= CITY.tallest, `${building.floors} étages`)
    for (const point of corners(building)) {
      assert.ok(gap(monaco, point.x, point.z) >= edge + 2, `immeuble à ${gap(monaco, point.x, point.z).toFixed(1)} m de la piste`)
      assert.equal(nearPitLane(monaco, point.x, point.z, 1), false, 'immeuble sur la voie des stands')
    }
    for (const other of pit ? [...stands, pit] : stands) assert.equal(rectsOverlap(building, other), false, 'immeuble dans une tribune ou les stands')
  }
})

test('deux immeubles ne se chevauchent pas', () => {
  const { city } = getScenery(monaco)
  const grid = createRectGrid(city)
  for (const building of city) {
    for (const other of grid.around(building)) {
      if (other !== building) assert.equal(rectsOverlap(building, other), false, 'immeubles superposés')
    }
  }
})

test('les immeubles arrêtent la voiture : dedans, contact ; sur la piste, rien', () => {
  const { city, cityGrid } = getScenery(monaco)
  for (const building of city.slice(0, 80)) {
    assert.equal(hitsRect(cityGrid, building.x, building.z), true, 'au centre d’un immeuble')
    assert.equal(hitsScenery(monaco, building.x, building.z), true)
  }
  for (let s = 0; s < monaco.length; s += 25) {
    const spot = pointAt(monaco, s)
    assert.equal(hitsRect(cityGrid, spot.x, spot.z), false, `s=${s} : immeuble sur la piste`)
  }
  // Même résultat qu'une recherche exhaustive, en quelques points autour de la piste.
  for (let s = 0; s < monaco.length; s += 60) {
    for (const offset of [-14, -9, 9, 14]) {
      const spot = offsetPoint(monaco, Math.round(s / monaco.spacing) % monaco.points.length, offset)
      const brute = city.some((rect) => {
        const dx = spot.x - rect.x
        const dz = spot.z - rect.z
        const along = dx * Math.cos(rect.rotation) - dz * Math.sin(rect.rotation)
        const out = dx * Math.sin(rect.rotation) + dz * Math.cos(rect.rotation)
        return Math.abs(along) <= rect.length / 2 + 1 && Math.abs(out) <= rect.depth / 2 + 1
      })
      assert.equal(hitsRect(cityGrid, spot.x, spot.z), brute, `s=${s} offset=${offset}`)
    }
  }
})

test('une rue a une glissière continue au ras de la piste, sans gravier, et rien d’autre que la voie des stands ne l’interrompt', () => {
  const features = getFeatures(monaco)
  assert.equal(features.street, true)
  assert.equal(getFeatures(circuit('suzuka')).street, false)
  const count = monaco.points.length
  const edge = monaco.width / 2
  for (const side of ['left', 'right']) {
    assert.ok(features.gravel[side].every((value) => value === 0), 'gravier dans une rue')
    const covered = features.wall[side].filter((value) => value > 0).length / count
    assert.ok(covered > 0.8, `${side} : glissière sur ${(covered * 100).toFixed(0)} % du tour`)
    // À distance normale, ou rapprochée là où un autre tronçon est tout près (épingle), jamais plus loin.
    for (const value of features.wall[side]) if (value > 0) assert.ok(value <= edge + STREET_WALL + 1e-4 && value >= edge + STREET_WALL_MIN - 1e-4)
    const normal = features.wall[side].filter((value) => Math.abs(value - (edge + STREET_WALL)) < 1e-4).length
    assert.ok(normal / count > 0.7, `${side} : glissière rapprochée sur trop de tour`)
  }
})

test('contre la glissière d’une rue, la voiture glisse et perd son tour, sans être remise en piste', () => {
  // Cherche une ligne droite : on y lance la voiture de biais contre la glissière de droite.
  let found = null
  for (let s = 40; s < monaco.length - 80 && !found; s += 10) {
    const straight = [0, 20, 40, 60].every((ahead) => Math.abs(monaco.curvature[Math.round((s + ahead) / monaco.spacing)]) < 1 / 800)
    if (straight && wallOffsetAt(monaco, s + 30, 'right') > 0) found = s
  }
  assert.ok(found !== null, 'aucune ligne droite murée')
  const spot = pointAt(monaco, found)
  const wall = wallOffsetAt(monaco, found, 'right')
  const start = { ...createDriveState(monaco, { lights: false }), phase: 'racing', running: true }
  const nx = Math.sin(spot.heading)
  const nz = Math.cos(spot.heading)
  let state = {
    ...start,
    s: found,
    x: spot.x + nx * (wall - 3),
    z: spot.z + nz * (wall - 3),
    heading: spot.heading - 0.12, // cap légèrement vers la droite
    u: 40,
    offset: wall - 3,
  }
  for (let step = 0; step < 90; step += 1) {
    state = stepDrive(monaco, state, { throttle: 1, brake: 0, steer: 0 }, 1 / 60)
    assert.ok(Math.abs(state.offset) <= wall + 0.01, `la voiture a traversé la glissière (${state.offset.toFixed(2)} m)`)
  }
  assert.equal(state.crashes, 0, 'remise en piste')
  assert.equal(state.recoveries, 0, 'remise en piste')
  assert.equal(state.lapValid, false, 'tour valide malgré le frottement')
  assert.ok(state.speed > 5, 'la voiture est arrêtée net : elle devait glisser')
})

test('dans l’épingle de Monaco, la voiture lancée contre la glissière intérieure ne passe pas derrière', () => {
  // Les deux tronçons où la glissière gauche manquait autrefois (un autre tronçon était tout près).
  let tried = 0
  for (const [from, to] of [[1140, 1178], [1268, 1295]]) {
    for (let s = from; s <= to; s += 6) {
      const wall = wallOffsetAt(monaco, s, 'left')
      assert.ok(wall > 0, `pas de glissière gauche à s = ${s}`)
      const spot = pointAt(monaco, s)
      let state = {
        ...createDriveState(monaco, { lights: false }),
        phase: 'racing',
        running: true,
        s,
        x: spot.x - Math.sin(spot.heading) * (wall - 2.5),
        z: spot.z - Math.cos(spot.heading) * (wall - 2.5),
        heading: spot.heading + 0.15, // cap vers la gauche, vers la glissière
        u: 20,
        offset: -(wall - 2.5),
      }
      let farthest = 0
      for (let step = 0; step < 60; step += 1) {
        state = stepDrive(monaco, state, { throttle: 1, brake: 0, steer: 0 }, 1 / 60)
        farthest = Math.max(farthest, -state.offset)
      }
      assert.ok(farthest <= wall + 0.3, `s = ${s} : la voiture est passée derrière la glissière (${farthest.toFixed(2)} m pour ${wall.toFixed(2)})`)
      tried += 1
    }
  }
  assert.ok(tried >= 10)
})
