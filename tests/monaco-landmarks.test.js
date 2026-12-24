import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack, pointAt } from '../lib/car-drive.js'
import { STREET_WALL } from '../lib/circuit-features.js'
import { getScenery, hitsScenery } from '../lib/circuit-scenery.js'
import { rectsOverlap } from '../lib/city-layout.js'
import { getHarbour } from '../lib/harbour.js'
import { LANDMARKS } from '../lib/circuits/monaco.js'
import { getLandmarks } from '../lib/landmarks.js'
import { RELIEF } from '../lib/relief-data.js'
import { getTunnel } from '../lib/tunnel.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name, relief) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey, relief })
const monaco = circuit('monaco', RELIEF['22'])
const scenery = getScenery(monaco)
const landmarks = scenery.landmarks
const byId = Object.fromEntries(landmarks.map((landmark) => [landmark.id, landmark]))

const gap = (x, z) => Math.min(...monaco.points.map((point) => Math.hypot(point.x - x, point.z - z)))
const corners = (rect) => {
  const cos = Math.cos(rect.rotation)
  const sin = Math.sin(rect.rotation)
  return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => ({
    x: rect.x + (a * rect.length * cos + b * rect.depth * sin) / 2,
    z: rect.z + (-a * rect.length * sin + b * rect.depth * cos) / 2,
  }))
}

test('seul Monaco a des repères', () => {
  assert.equal(landmarks.length, LANDMARKS.length, 'tous les repères ont trouvé leur place')
  for (const track of [circuit('suzuka'), buildDriveTrack()]) {
    assert.deepEqual(getScenery(track).landmarks, [])
    assert.deepEqual(getLandmarks(track, { nearest: () => Infinity }), [])
  }
  assert.deepEqual(getLandmarks(null, {}), [])
  assert.equal(getScenery(monaco).landmarks, landmarks, 'calculés une seule fois')
})

test('le Casino est du côté droit, le Café de Paris du côté gauche (coordonnées Wikidata)', () => {
  assert.equal(byId.casino.side, 'right')
  assert.equal(byId['cafe-de-paris'].side, 'left')
  assert.ok(byId.casino.length >= 70 && byId.casino.depth >= 40, `Casino ${byId.casino.length} × ${byId.casino.depth}`)
})

test('le Fairmont est à l’extérieur de l’épingle, du côté du tunnel, sur 7 étages (photos, Wikidata)', () => {
  const hotel = byId['hotel-epingle']
  assert.equal(hotel.side, 'right')
  const tunnel = getTunnel(monaco)
  const towardTunnel = Math.min(...tunnel.outline.map(([x, z]) => Math.hypot(x - hotel.x, z - hotel.z)))
  const pocket = pointAt(monaco, 1330)
  assert.ok(towardTunnel < 40, `${towardTunnel.toFixed(0)} m du tunnel`)
  assert.ok(Math.hypot(pocket.x - hotel.x, pocket.z - hotel.z) > 80, 'pas dans la poche entre l’épingle et Portier')
  assert.equal(hotel.floors, 7)
  assert.equal(byId['hotel-tunnel'].floors, 7)
})

test('place du Casino (photo, Wikidata) : jardin rond dans le virage, Casino derrière tourné vers lui, Hôtel de Paris en face', () => {
  const apex = pointAt(monaco, 880)
  const dist = (l) => Math.hypot(l.x - apex.x, l.z - apex.z)
  const garden = byId['jardin-casino']
  const casino = byId.casino
  const hotel = byId['hotel-de-paris']
  assert.equal(garden.side, 'right')
  assert.equal(casino.side, 'right')
  assert.ok(dist(garden) < dist(casino), 'le jardin est entre le virage et le Casino')
  assert.ok(dist(casino) - casino.depth / 2 >= dist(garden) + garden.depth / 2, 'parvis libre entre le jardin et la façade')
  // Façade (côté -z local) tournée vers le sommet du virage, à 30° près.
  const facing = Math.atan2(apex.x - casino.x, apex.z - casino.z)
  const front = Math.atan2(-Math.sin(casino.rotation), -Math.cos(casino.rotation))
  assert.ok(Math.abs(Math.atan2(Math.sin(facing - front), Math.cos(facing - front))) < Math.PI / 6 + 0.05, 'façade tournée vers le virage')
  assert.equal(hotel.side, 'left')
  assert.equal(hotel.floors, 9)
  assert.ok(Math.abs(hotel.s - 878) < 40, `Hôtel de Paris à s ${hotel.s}`)
  assert.ok(byId['cafe-de-paris'].s > hotel.s, 'le Café de Paris vient après l’Hôtel de Paris')
})

test('aucun repère ne touche la piste, la glissière, le port, le tunnel ou un autre repère', () => {
  const harbour = getHarbour(monaco)
  const tunnel = getTunnel(monaco)
  for (const landmark of landmarks.filter((one) => !one.overhead)) {
    for (const point of corners(landmark)) {
      assert.ok(gap(point.x, point.z) >= monaco.width / 2 + STREET_WALL + 3, `${landmark.id} à ${gap(point.x, point.z).toFixed(1)} m de l'axe`)
      assert.equal(harbour.contains(point.x, point.z, 4), false, `${landmark.id} dans l'eau`)
      assert.equal(tunnel.covers(point.x, point.z), false, `${landmark.id} sur le tunnel`)
    }
  }
  for (let i = 0; i < landmarks.length; i += 1) {
    for (let j = i + 1; j < landmarks.length; j += 1) assert.equal(rectsOverlap(landmarks[i], landmarks[j]), false, `${landmarks[i].id} et ${landmarks[j].id} se touchent`)
  }
  // L'hôtel du tunnel est centré sur la voûte et la dépasse des deux côtés.
  const over = byId['hotel-tunnel']
  assert.equal(over.overhead, true)
  assert.ok(tunnel.covers(over.x, over.z))
})

test('les immeubles de rue et les tribunes s’écartent des repères, et la voiture ne les traverse pas', () => {
  const { city, stands } = scenery
  for (const landmark of landmarks) {
    for (const other of [...city.filter((building) => !building.landmark), ...stands]) assert.equal(rectsOverlap(landmark, other), false, `${landmark.id} chevauche un autre bâtiment`)
    assert.equal(hitsScenery(monaco, landmark.x, landmark.z), Boolean(landmark.overhead) === false, `${landmark.id} : collision inattendue`)
  }
  assert.equal(city.filter((building) => building.landmark).length, landmarks.filter((landmark) => !landmark.overhead).length)
})
