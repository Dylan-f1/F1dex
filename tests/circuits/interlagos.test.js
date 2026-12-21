// Décor d'Interlagos en essai (comme /garage?decor=interlagos) : chaque repère trouve sa place du premier coup, du bon
// côté, à son abscisse (recalage OpenStreetMap, voir lib/circuits/interlagos.js), loin de la piste et de la voie des
// stands ; le vrai bâtiment des stands reste derrière le générique ; les cinq cuves tiennent dans leur emprise ; la ville
// générique ne se pose ni sur un repère ni sur la rive du lac.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STREET_WALL } from '../../lib/circuit-features.js'
import { getScenery, makeNearest } from '../../lib/circuit-scenery.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import interlagos from '../../lib/circuits/interlagos.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { SKYLINE, skylineBlocks } from '../../lib/skyline.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

const corners = (rect) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const lx = (a * rect.length) / 2
  const lz = (b * rect.depth) / 2
  return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
})
const local = (rect, x, z) => {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  return { along: (x - rect.x) * c - (z - rect.z) * s, out: (x - rect.x) * s + (z - rect.z) * c }
}

let computed = null
const scenery = () => (computed ??= withDecor('interlagos', () => {
  const road = loadCircuit('interlagos')
  return { road, ...getScenery(road) }
}))
const byId = (id) => scenery().landmarks.find((landmark) => landmark.id === id)

test('Interlagos reste hors LIVE, cadre semiville, sens inverse des aiguilles d’une montre', () => {
  assert.equal(interlagos.live, false)
  assert.equal(interlagos.setting, 'semiville')
  const { road } = scenery()
  assert.equal(road.clockwise, false)
  assert.ok(road.length > 4200 && road.length < 4320, `tour de ${Math.round(road.length)} m`)
})

test('chaque repère est posé du premier coup, du bon côté, à sa longueur', () => {
  const { landmarks } = scenery()
  assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), interlagos.landmarks.map((spec) => spec.id).sort())
  for (const landmark of landmarks) {
    const spec = interlagos.landmarks.find((one) => one.id === landmark.id)
    assert.equal(landmark.side, spec.side, `${landmark.id} : côté`)
    // Réglés pour tenir à leur abscisse : une recherche de place coûte cher au chargement du décor.
    assert.equal(landmark.s, spec.s, `${landmark.id} : s ${landmark.s} au lieu de ${spec.s}`)
    assert.equal(landmark.length, spec.length, `${landmark.id} : raccourci`)
  }
})

test('les repères restent derrière la glissière et sa marge (tous tronçons) et hors de la voie des stands', () => {
  const { road, landmarks } = scenery()
  const nearest = makeNearest(road)
  const need = road.width / 2 + STREET_WALL + 5.5 // CLEAR de lib/landmarks.js : 13,9 m de l'axe
  for (const landmark of landmarks) {
    for (const point of [landmark, ...corners(landmark)]) {
      assert.ok(nearest(point.x, point.z, need) >= need - 0.01, `${landmark.id} trop près de la piste`)
      assert.equal(nearPitLane(road, point.x, point.z, 1), false, `${landmark.id} sur la voie des stands`)
    }
  }
})

test('les stands sont à gauche, entiers, derrière le bâtiment générique ; les tribunes de la ligne droite à droite', () => {
  const { landmarks, pit, stands } = scenery()
  const boxes = byId('boxes')
  assert.equal(boxes.side, 'left')
  assert.equal(boxes.length, 280)
  assert.ok(pit, 'bâtiment des stands générique posé')
  assert.equal(pit.side, 'left')
  for (const landmark of landmarks) {
    assert.equal(rectsOverlap(landmark, pit, 0.5), false, `${landmark.id} sur le bâtiment des stands`)
    for (const one of stands) assert.equal(rectsOverlap(landmark, one, 0), false, `${landmark.id} sur une tribune générique`)
  }
  for (const id of ['tribune-m', 'tribune-reta', 'tribune-chegada']) assert.equal(byId(id).side, 'right', id)
})

test('les cinq réservoirs tiennent dans leur emprise, à droite de la Subida dos Boxes', () => {
  const reservoirs = byId('reservatorios')
  const { tanks } = interlagos.landmarks.find((spec) => spec.id === 'reservatorios')
  assert.equal(tanks.length, 5)
  for (const tank of tanks) {
    const { along, out } = local(reservoirs, tank.x, tank.z)
    assert.ok(Math.abs(along) + tank.d / 2 <= reservoirs.length / 2, `cuve en (${tank.x}, ${tank.z}) : dépasse le long de la piste`)
    assert.ok(Math.abs(out) + tank.d / 2 <= reservoirs.depth / 2, `cuve en (${tank.x}, ${tank.z}) : dépasse en travers`)
  }
  assert.equal(reservoirs.side, 'right')
  assert.ok(reservoirs.s > 3500 && reservoirs.s < 3640)
})

test('cadre semi-ville : aucun immeuble générique près de la piste, la ville seulement au loin, basse, hors du lac', () => {
  const { road, city, landmarks } = scenery()
  assert.equal(city.filter((building) => !building.landmark).length, 0, 'immeubles génériques près de la piste')
  assert.ok(landmarks.length > 0)
  const blocks = withDecor('interlagos', () => skylineBlocks(road))
  assert.ok(blocks.length > 100, `${blocks.length} pâtés lointains`)
  const nearest = makeNearest(road)
  for (const block of blocks) assert.ok(nearest(block.x, block.z, SKYLINE.from) >= SKYLINE.from - 0.01, 'pâté trop près de la piste')
  assert.ok(blocks.every((block) => block.h <= 22 * SKYLINE.floorHeight), 'pâté trop haut')
  // Centre du lac (OSM way 138417940, recalé dans le repère du jeu) : la ville loin de la piste ne le recouvre pas non plus
  // plus près que sa propre limite (le lac est à moins de 620 m de la piste, donc hors de la zone des pâtés).
  const lake = { x: 338, z: 307 }
  assert.equal(blocks.filter((block) => Math.hypot(block.x - lake.x, block.z - lake.z) < 90).length, 0)
})

// Choix de Dylan du 2026-12-15 (page de choix d'Interlagos) figés : stands B (grand toit blanc mince), bois B (clairsemés,
// palmiers), cadre semi-ville. Le dessin importe three et l'alias `@` : on lit ses constantes dans le texte.
test('les choix de Dylan sont appliqués : stands B, bois B, sans essai ?interlagos=B', () => {
  const source = readFileSync(new URL('../../components/circuits/interlagos.js', import.meta.url), 'utf8')
  assert.match(source, /export const PITS = 'B'/)
  assert.match(source, /export const WOODS = 'B'/)
  assert.doesNotMatch(source, /get\('interlagos'\)/, 'l’essai ?interlagos=B est retiré')
})

test('réglages communs proposés : vibreurs jaune, bleu et vert, ciel couvert', () => {
  assert.ok(interlagos.kerbs.length >= 2)
  assert.equal(interlagos.sky, 'couvert')
})
