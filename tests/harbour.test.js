import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { getScenery, hitsScenery } from '../lib/circuit-scenery.js'
import { rectsOverlap } from '../lib/city-layout.js'
import { HARBOUR, edgeDistance, getHarbour, inPolygon, segmentsCross } from '../lib/harbour.js'
import { RELIEF } from '../lib/relief-data.js'
import { getTerrain } from '../lib/terrain.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name, relief) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey, relief })
const monaco = circuit('monaco', RELIEF['22'])
const harbour = getHarbour(monaco)

const gap = (road, x, z) => Math.min(...road.points.map((point) => Math.hypot(point.x - x, point.z - z)))
const corners = (rect) => {
  const cos = Math.cos(rect.rotation)
  const sin = Math.sin(rect.rotation)
  return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => ({
    x: rect.x + (a * rect.length * cos + b * rect.depth * sin) / 2,
    z: rect.z + (-a * rect.length * sin + b * rect.depth * cos) / 2,
  }))
}
// Points régulièrement espacés le long du contour d'un polygone.
function along(polygon, spacing = 2) {
  const points = []
  polygon.forEach((from, index) => {
    const to = polygon[(index + 1) % polygon.length]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    for (let step = 0; step < length; step += spacing) points.push([from[0] + ((to[0] - from[0]) * step) / length, from[1] + ((to[1] - from[1]) * step) / length])
  })
  return points
}

test('seul Monaco a un port', () => {
  assert.ok(harbour)
  assert.equal(getHarbour(circuit('suzuka')), null)
  assert.equal(getHarbour(buildDriveTrack()), null)
  assert.equal(getHarbour(null), null)
  assert.equal(getHarbour(monaco), harbour, 'calculé une seule fois')
})

test('l’eau est sous le point le plus bas de la piste, le fond encore plus bas', () => {
  assert.ok(harbour.waterLevel <= monaco.relief.min - HARBOUR.below + 1e-9)
  assert.ok(harbour.bed < harbour.waterLevel - 1)
  assert.ok(getHarbour(circuit('monaco')).waterLevel < 0, 'sans relief, l’eau reste sous le niveau 0')
})

test('les contours du bassin sont des polygones simples', () => {
  for (const polygon of [harbour.polygon, harbour.carvePolygon, harbour.waterPolygon]) {
    for (let i = 0; i < polygon.length; i += 1) {
      for (let j = i + 2; j < polygon.length; j += 1) {
        if (i === 0 && j === polygon.length - 1) continue
        assert.equal(segmentsCross(polygon[i], polygon[(i + 1) % polygon.length], polygon[j], polygon[(j + 1) % polygon.length]), false, `arêtes ${i} et ${j} se croisent`)
      }
    }
  }
})

test('l’eau n’atteint jamais la route : le quai reste à plus de 14 m de l’axe, le creux à plus de 10 m', () => {
  for (const [x, z] of along(harbour.polygon)) assert.ok(gap(monaco, x, z) >= HARBOUR.quay - 2, `quai à ${gap(monaco, x, z).toFixed(1)} m`)
  for (const [x, z] of along(harbour.carvePolygon, 4)) assert.ok(gap(monaco, x, z) >= HARBOUR.carve - 2, `creux à ${gap(monaco, x, z).toFixed(1)} m`)
  for (const [x, z] of along(harbour.waterPolygon, 4)) assert.ok(gap(monaco, x, z) >= 9, `eau à ${gap(monaco, x, z).toFixed(1)} m`)
})

test('le bassin est à gauche de la piste, du côté du port, et pas sur la piste', () => {
  for (const point of monaco.points) assert.equal(harbour.contains(point.x, point.z), false, 'la piste est dans l’eau')
  const centre = harbour.polygon.reduce((sum, point) => [sum[0] + point[0] / harbour.polygon.length, sum[1] + point[1] / harbour.polygon.length], [0, 0])
  assert.ok(harbour.contains(centre[0], centre[1]), 'le milieu du bassin est dans l’eau')
  assert.equal(inPolygon(harbour.polygon, 0, 400), false)
  assert.ok(edgeDistance(harbour.polygon, centre[0], centre[1]) > 30)
})

test('le sol est creusé sous l’eau dans le bassin, et garde la hauteur de la route à côté', () => {
  const terrain = getTerrain(monaco)
  const [cx, cz] = harbour.polygon.reduce((sum, point) => [sum[0] + point[0] / harbour.polygon.length, sum[1] + point[1] / harbour.polygon.length], [0, 0])
  assert.ok(terrain.surface(cx, cz) < harbour.waterLevel - 1, `sol au milieu du bassin : ${terrain.surface(cx, cz).toFixed(1)} m`)
  // Le sol ne passe jamais au-dessus de la piste, et la voie n’est pas creusée plus que de raison de l’autre côté.
  const strip = monaco.points.filter((_, index) => monaco.cumulative[index] > 2800 && monaco.cumulative[index] < 3100)
  for (const point of strip) assert.ok(terrain.surface(point.x, point.z) <= monaco.relief.max + 1)
})

test('les yachts et les pontons restent dans l’eau, sans se chevaucher', () => {
  assert.ok(harbour.piers.length >= 3, `${harbour.piers.length} pontons`)
  assert.ok(harbour.boats.length >= 25, `${harbour.boats.length} yachts`)
  for (const pier of harbour.piers) {
    assert.ok(pier.length >= HARBOUR.pier.minLength)
    assert.ok(harbour.contains(pier.x + pier.direction[0] * (pier.length / 2 - 3), pier.z + pier.direction[1] * (pier.length / 2 - 3)))
  }
  for (const boat of harbour.boats) {
    for (const point of corners(boat)) assert.ok(harbour.contains(point.x, point.z), `un yacht déborde de l’eau en ${point.x.toFixed(0)}, ${point.z.toFixed(0)}`)
    assert.ok(boat.length >= 13 && boat.beam > 2)
  }
  const solids = [...harbour.piers, ...harbour.boats]
  for (let i = 0; i < solids.length; i += 1) {
    for (let j = i + 1; j < solids.length; j += 1) assert.equal(rectsOverlap(solids[i], solids[j]), false, `éléments ${i} et ${j} superposés`)
  }
  assert.deepEqual(getHarbour(circuit('monaco', RELIEF['22'])).boats.slice(0, 5), harbour.boats.slice(0, 5), 'déterministe')
})

test('aucun immeuble n’est dans l’eau, et le fond du port est bordé d’immeubles', () => {
  const { city } = getScenery(monaco)
  for (const building of city) {
    for (const point of corners(building)) assert.equal(harbour.contains(point.x, point.z, 3), false, 'immeuble dans l’eau')
  }
  const shore = city.filter((building) => building.side === 'shore')
  assert.ok(shore.length >= 15, `${shore.length} immeubles sur les berges`)
  for (const building of shore) {
    for (const point of corners(building)) assert.ok(gap(monaco, point.x, point.z) >= monaco.width / 2 + 2, 'immeuble de berge sur la piste')
  }
})

test('la voiture ne peut pas entrer dans l’eau', () => {
  const [x, z] = harbour.polygon.reduce((sum, point) => [sum[0] + point[0] / harbour.polygon.length, sum[1] + point[1] / harbour.polygon.length], [0, 0])
  assert.equal(hitsScenery(monaco, x, z), true)
  for (const point of monaco.points.filter((_, index) => index % 40 === 0)) assert.equal(hitsScenery(monaco, point.x, point.z), false, 'la piste est bloquée')
})
