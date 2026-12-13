import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack } from '../lib/car-drive.js'
import { STREET_WALL } from '../lib/circuit-features.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { rectsOverlap } from '../lib/city-layout.js'
import { indexAt, offsetPoint } from '../lib/drive-track.js'
import { getHarbour } from '../lib/harbour.js'
import { FORECOURT } from '../lib/monaco-landmarks.js'
import { SURROUNDINGS, coastZ, farBlocks, getSurroundings } from '../lib/monaco-surroundings.js'
import { RELIEF } from '../lib/relief-data.js'
import { TUNNEL, getTunnel, roofDeck, roofPlan, tunnelDarkness, tunnelLight, tunnelShade } from '../lib/tunnel.js'
import { buildTrack } from '../lib/track.js'
import { yachtParts } from '../lib/yachts.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name, relief) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: circuits[name].circuitKey, relief })
const monaco = circuit('monaco', RELIEF['22'])
const suzuka = circuit('suzuka')
const gap = (x, z) => Math.min(...monaco.points.map((point) => Math.hypot(point.x - x, point.z - z)))

test('intérieur du tunnel assombri en douceur : plein dehors, réduit au cœur, sans saut', () => {
  assert.equal(tunnelLight(monaco, 800), 1)
  assert.equal(tunnelLight(suzuka, 1550), 1)
  assert.equal(tunnelLight(monaco, TUNNEL.from), 1, 'à l’entrée, encore la lumière du dehors')
  assert.ok(Math.abs(tunnelLight(monaco, (TUNNEL.from + TUNNEL.to) / 2) - TUNNEL.dark.light) < 1e-9)
  assert.ok(TUNNEL.dark.light > 0.2 && TUNNEL.dark.light < 1, 'niveau modéré')
  let previous = tunnelLight(monaco, TUNNEL.from - 5)
  for (let s = TUNNEL.from - 5; s <= TUNNEL.to + 5; s += 0.5) {
    const light = tunnelLight(monaco, s)
    assert.ok(Math.abs(light - previous) < 0.03, `saut d’exposition à s ${s}`)
    assert.ok(tunnelDarkness(monaco, s) >= 0 && tunnelDarkness(monaco, s) <= 1)
    previous = light
  }
})

test('dans le tunnel, la zone ombrée couvre toute la voûte et la voiture', () => {
  const tunnel = getTunnel(monaco)
  assert.equal(tunnelShade(monaco, 800), null, 'loin du tunnel : ombre habituelle')
  assert.equal(tunnelShade(suzuka, 1500), null)
  for (const s of [TUNNEL.from - 10, TUNNEL.from, (TUNNEL.from + TUNNEL.to) / 2, TUNNEL.to]) {
    const car = offsetPoint(monaco, indexAt(monaco, s), 0)
    const box = tunnelShade(monaco, s, car.x, car.z)
    assert.ok(box, `s ${s}`)
    // Tout le contour de l'emprise et la voiture tiennent dans le carré (l'ombre est un carré dans le repère du soleil :
    // le cercle inscrit suffit à tout couvrir quel que soit son cap).
    for (const [x, z] of tunnel.outline) assert.ok(Math.hypot(x - box.x, z - box.z) <= box.half, `contour hors de l'ombre à s ${s}`)
    assert.ok(Math.hypot(car.x - box.x, car.z - box.z) <= box.half - 5, `voiture au bord de l'ombre à s ${s}`)
  }
})

test('toit du tunnel : la dalle couvre la galerie, des immeubles dessus, rien sous l’hôtel ni dans les façades', () => {
  const deck = roofDeck()
  assert.ok(deck.top > TUNNEL.crest && deck.top > TUNNEL.gallery.height + TUNNEL.shell, 'la dalle passe au-dessus du plafond')
  assert.ok(deck.half > TUNNEL.half + 1, 'la dalle couvre la galerie et son muret')
  assert.ok(deck.half <= TUNNEL.footprint, 'la dalle reste dans l’emprise réservée au tunnel')
  assert.equal(roofPlan(suzuka), null)
  const skip = [1515, 1585]
  let calls = 0
  const blocks = roofPlan(monaco, { skip, random: () => ((calls += 1) % 7) / 7 }).blocks
  assert.ok(blocks.length >= 4)
  for (const block of blocks) {
    assert.ok(block.to > block.from && block.to - block.from >= 18)
    assert.ok(block.to <= skip[0] || block.from >= skip[1], 'immeuble sous l’hôtel')
    assert.ok(block.from >= TUNNEL.from + TUNNEL.portal.depth && block.to <= TUNNEL.to - TUNNEL.portal.depth)
    assert.ok(block.floors >= 4 && block.floors <= 7)
  }
  blocks.slice(1).forEach((block, index) => assert.ok(block.from >= blocks[index].to, 'pas de chevauchement'))
})

test('fontaine du Casino à gauche vers s 898, voitures devant le Casino derrière la glissière', () => {
  const { landmarks } = getScenery(monaco)
  const fountain = landmarks.find((landmark) => landmark.id === 'fontaine-casino')
  assert.equal(fountain.side, 'left')
  assert.ok(Math.abs(fountain.s - 898) <= 40, `fontaine à s ${fountain.s}`)
  // À moins de 30 m du point d'OpenStreetMap recalé (283, -112).
  assert.ok(Math.hypot(fountain.x - 283, fountain.z + 112) < 30)
  const casino = landmarks.find((landmark) => landmark.kind === 'casino')
  assert.ok(casino.cars.length >= 4, `${casino.cars.length} voitures`)
  const wall = monaco.width / 2 + STREET_WALL
  for (const car of casino.cars) {
    assert.ok(gap(car.x, car.z) >= wall + FORECOURT.car.width / 2, 'voiture devant la glissière')
    const rect = { x: car.x, z: car.z, rotation: car.rotation, length: car.length, depth: car.width }
    assert.equal(rectsOverlap(rect, casino), false, 'voiture dans le Casino')
    assert.ok(Math.abs(car.along) > (casino.length * FORECOURT.porch) / 2 + FORECOURT.tower, 'voiture sous la marquise ou devant une tour')
  }
  casino.cars.slice(1).forEach((car, index) => assert.ok(car.along - casino.cars[index].along >= FORECOURT.car.length))
})

test('yachts profilés : pièces dans la coque, au-dessus de l’eau, pont qui remonte vers l’étrave', () => {
  for (const length of [13, 16, 19, 24, 30, 38, 46]) {
    const boat = { length, beam: length * 0.25, seed: 2 }
    const parts = yachtParts(boat)
    assert.ok(parts.hull.bow > parts.hull.aft, 'le pont remonte vers l’étrave')
    assert.ok(parts.hull.below > 0)
    assert.ok(parts.blocks.some((block) => block.kind === 'glass'), 'bandeau vitré')
    for (const block of parts.blocks) {
      assert.ok(block.aft >= -length / 2 && block.fore <= length / 2, `${length} : étage hors de la coque`)
      assert.ok(block.width <= boat.beam + 0.2 && block.bottom >= 0 && block.height > 0)
      assert.ok(block.fore - block.rake > block.aft, 'face avant moins inclinée que l’étage n’est long')
    }
    assert.ok(parts.posts.length >= 1 && parts.posts.every((post) => post.kind === 'arch'), 'arceau radar, pas de mât')
    assert.equal(parts.blocks.filter((block) => block.kind === 'deck').length, (length < 17 ? 1 : length < 30 ? 2 : 3) + (length >= 24 ? 1 : 0))
  }
})

test('entourage : la mer au sud de la côte, jamais près de la piste ni d’un immeuble', () => {
  assert.equal(getSurroundings(suzuka), null)
  assert.equal(getSurroundings(buildDriveTrack()), null)
  const around = getSurroundings(monaco)
  assert.equal(getSurroundings(monaco), around, 'calculé une fois')
  assert.ok(coastZ(-5000) === SURROUNDINGS.coast[0][1] && coastZ(5000) === SURROUNDINGS.coast.at(-1)[1])
  assert.equal(around.seaShare(0, -400), 0, 'au nord : la terre')
  assert.equal(around.seaShare(0, 1500), 1, 'loin au sud : la mer')
  // Sur toute la piste et à moins de `clear` m d'elle, le sol n'est jamais tiré vers la mer.
  monaco.points.forEach((_, index) => {
    for (const across of [-16, 0, 16]) {
      const spot = offsetPoint(monaco, index, across)
      assert.equal(around.seaShare(spot.x, spot.z), 0, `mer sur la piste (point ${index})`)
    }
  })
  for (const building of getScenery(monaco).city) assert.equal(around.seaShare(building.x, building.z), 0, 'mer sous un immeuble')
})

test('ville en gradins : pâtés sur la terre, au-delà des immeubles de la rue', () => {
  const city = getScenery(monaco).city
  const harbour = getHarbour(monaco)
  const blocks = farBlocks(monaco)
  assert.ok(blocks.length > 200, `${blocks.length} pâtés`)
  for (const block of blocks) {
    assert.ok(block.z < coastZ(block.x), 'pâté dans la mer')
    assert.equal(harbour.contains(block.x, block.z, 10), false)
    assert.ok(gap(block.x, block.z) > SURROUNDINGS.ring - 1)
    assert.ok(block.floors >= SURROUNDINGS.blocks.floors[0] && block.floors <= SURROUNDINGS.blocks.floors[1])
  }
  const sample = blocks.filter((_, index) => index % 7 === 0)
  for (const block of sample) for (const building of city) assert.equal(rectsOverlap(block, building), false, 'pâté sur un immeuble de rue')
  assert.deepEqual(farBlocks(suzuka), [])
})

test('entre le Tabac et Beau Rivage, le sol reste au niveau de la rue du bas (plus de pyramides)', async () => {
  const { getTerrain } = await import('../lib/terrain.js')
  const terrain = getTerrain(monaco)
  for (let s = 1900; s <= 2200; s += 10) {
    const index = indexAt(monaco, s)
    for (const out of [8, 14, 18]) { // la bande entre les deux rues fait au moins 24 m ici
      const spot = offsetPoint(monaco, index, monaco.width / 2 + out)
      const rise = terrain.surface(spot.x, spot.z) - monaco.relief.heights[index]
      assert.ok(rise < 3, `s ${s}, ${out} m à droite : le sol monte de ${rise.toFixed(1)} m`)
    }
  }
  // Ailleurs (hors ville), la règle ne change rien : Suzuka n'est pas une rue.
  assert.equal(getTerrain(suzuka), null, 'Suzuka sans relief dans ce test')
})

test('piscine : à droite entre les chicanes 13-14 et 15-16, hors de la voie des stands et de la glissière', async () => {
  const { nearPitLane } = await import('../lib/pit-lane.js')
  const pool = getScenery(monaco).landmarks.find((landmark) => landmark.kind === 'pool')
  assert.ok(pool, 'la piscine est posée')
  assert.equal(pool.side, 'right')
  assert.ok(pool.s > 2501 && pool.s < 2635, `abscisse ${pool.s}`)
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = pool.x + (a * pool.length * Math.cos(pool.rotation) + b * pool.depth * Math.sin(pool.rotation)) / 2
    const z = pool.z + (-a * pool.length * Math.sin(pool.rotation) + b * pool.depth * Math.cos(pool.rotation)) / 2
    assert.ok(gap(x, z) > monaco.width / 2 + STREET_WALL, 'derrière la glissière')
    assert.equal(nearPitLane(monaco, x, z, 1), false, 'pas sur la voie des stands')
  }
})
