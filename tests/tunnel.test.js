import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { STREET_WALL } from '../lib/circuit-features.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { indexAt, offsetPoint } from '../lib/drive-track.js'
import { TUNNEL, galleryPillars, galleryProfile, getTunnel } from '../lib/tunnel.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey })
const monaco = circuit('monaco')
const tunnel = getTunnel(monaco)
const at = (s, across = 0) => offsetPoint(monaco, indexAt(monaco, s), across)
const corners = (rect) => {
  const cos = Math.cos(rect.rotation)
  const sin = Math.sin(rect.rotation)
  return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => ({
    x: rect.x + (a * rect.length * cos + b * rect.depth * sin) / 2,
    z: rect.z + (-a * rect.length * sin + b * rect.depth * cos) / 2,
  }))
}

test('seul Monaco a un tunnel', () => {
  assert.ok(tunnel)
  assert.equal(getTunnel(circuit('suzuka')), null)
  assert.equal(getTunnel(buildDriveTrack()), null)
  assert.equal(getTunnel(null), null)
  assert.equal(getTunnel(monaco), tunnel, 'calculé une seule fois')
})

test('le tunnel est entre Portier (1 380 m) et la Nouvelle Chicane (1 713 m), long de 200 à 280 m', () => {
  assert.ok(TUNNEL.from > 1380 && TUNNEL.to < 1713)
  assert.ok(TUNNEL.to - TUNNEL.from >= 200 && TUNNEL.to - TUNNEL.from <= 280)
})

test('galerie (photo) : plus large que la route et ses glissières, plafond plat sous la façade, côté mer ouvert', () => {
  assert.ok(TUNNEL.half > monaco.width / 2 + STREET_WALL, 'la paroi et le muret sont derrière les glissières')
  assert.ok(TUNNEL.portal.half > TUNNEL.half && TUNNEL.portal.height > TUNNEL.crest)
  const profile = galleryProfile(0)
  assert.deepEqual(profile.map(([, up]) => up).slice(1), [TUNNEL.gallery.height, TUNNEL.gallery.height], 'plafond plat')
  assert.ok(TUNNEL.gallery.height >= 5, 'assez haut pour la caméra')
  assert.ok(profile[0][0] > 0 && profile.every(([across]) => across >= -(TUNNEL.half + 1)), 'paroi côté terre (droite), rien sous le plafond côté mer')
  assert.ok(Math.max(...galleryProfile(TUNNEL.shell).map(([, up]) => up)) < TUNNEL.crest, 'le plafond passe sous la structure du toit')
  const tunnel = getTunnel(monaco)
  const pillars = galleryPillars(monaco)
  assert.ok(pillars.length > 15)
  assert.ok(pillars.every((s) => s > tunnel.from + TUNNEL.portal.depth && s < tunnel.to - TUNNEL.portal.depth), 'aucun pilier dans une façade')
  assert.deepEqual(galleryPillars(null), [])
})

test('l’emprise couvre la route dans le tunnel et nulle part ailleurs', () => {
  for (let s = TUNNEL.from + 2; s <= TUNNEL.to - 2; s += 10) {
    const centre = at(s)
    assert.equal(tunnel.covers(centre.x, centre.z), true, `s ${s}`)
    const edge = at(s, TUNNEL.footprint - 1)
    assert.equal(tunnel.covers(edge.x, edge.z), true)
    const outside = at(s, TUNNEL.footprint + 8)
    assert.equal(tunnel.covers(outside.x, outside.z), false)
  }
  for (const s of [1200, 1380, 1760, 2000, 100]) {
    const point = at(s)
    assert.equal(tunnel.covers(point.x, point.z), false, `s ${s}`)
  }
})

test('ni tribune ni immeuble sur l’emprise du tunnel', () => {
  const { stands, city, pit } = getScenery(monaco)
  for (const rect of [...stands, ...city, ...(pit ? [pit] : [])]) {
    for (const point of corners(rect)) assert.equal(tunnel.covers(point.x, point.z), false, 'un élément du décor est sur le tunnel')
  }
})
