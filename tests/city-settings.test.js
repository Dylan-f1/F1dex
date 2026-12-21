import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack } from '../lib/car-drive.js'
import { CITY_PALETTES, LIVE, settingOf } from '../lib/circuit-setting.js'
import { makeNearest, getScenery } from '../lib/circuit-scenery.js'
import { getLandmarks } from '../lib/landmarks.js'
import { nearPitLane } from '../lib/pit-lane.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => buildCircuitTrack(buildTrack(circuits[name]).points, { key: String(circuits[name].circuitKey), relief: RELIEF[String(circuits[name].circuitKey)] })
const CITIES = { singapore: '61', lasvegas: '152', baku: '144', jeddah: '149' }
// Immeubles génériques attendus au moins, par ville (300 par défaut). Djeddah : variante B choisie par Dylan le 2026-12-15
// (corniche dégagée, terrains vagues) : 177 immeubles mesurés le 2026-12-16, contre plus de 300 en variante A.
const MIN_BUILDINGS = { 149: 120 }

// Valider un circuit, c'est l'ajouter à LIVE : simulé ici le temps d'un test, puis retiré.
function whileLive(key, run) {
  LIVE.add(key)
  try {
    return run()
  } finally {
    LIVE.delete(key)
  }
}

test('seul Monaco est validé : les autres villes gardent le décor générique, sans repère', () => {
  assert.deepEqual([...LIVE], ['22'])
  for (const name of Object.keys(CITIES)) {
    const road = circuit(name)
    assert.equal(settingOf(road), 'open', name)
    assert.deepEqual(getLandmarks(road, { nearest: makeNearest(road) }), [], name)
    assert.ok(getScenery(road).trees.length > 20, `${name} : encore des arbres`)
    assert.equal(getScenery(road).city.length, 0, name)
  }
})

test('chaque ville de la tranche a son profil : couleurs, étages, style de façade', () => {
  for (const key of Object.values(CITIES)) {
    const profile = CITY_PALETTES[key]
    assert.ok(profile.walls.length >= 3 && profile.ground.lush && profile.ground.dry, key)
    assert.ok(['tower', 'riviera', 'pierre'].includes(profile.style), key)
    assert.ok(profile.floors[0] < profile.floors[1] && profile.floors[1] <= profile.tallest, key)
  }
})

test('une fois validées, les villes ont des immeubles à leur hauteur, et leurs repères à leur place', () => {
  for (const [name, key] of Object.entries(CITIES)) {
    whileLive(key, () => {
      const road = circuit(name)
      const { city, trees, landmarks } = getScenery(road)
      assert.equal(trees.length, 0, `${name} : pas d'arbres en ville`)
      const buildings = city.filter((building) => !building.landmark)
      assert.ok(buildings.length > (MIN_BUILDINGS[key] ?? 300), `${name} : ${buildings.length} immeubles`)
      assert.ok(buildings.every((building) => building.floors <= CITY_PALETTES[key].tallest), name)
      if (key === '152') {
        const sphere = landmarks.find((landmark) => landmark.kind === 'sphere')
        // Emprise de 157 m (posée par `plot`), ou raccourcie jusqu'à 100 m si elle est posée par `side` + `s` avec `clear`
        // (pour la remettre à 117 m de l'axe, 2026-12-15) : le dessin de la Sphere doit alors tenir dans son emprise.
        assert.ok(sphere && sphere.side === 'left' && sphere.length >= 100 && sphere.length <= 157, 'la Sphere, dans la grande courbe à gauche')
        const hidden = buildings.filter((building) => Math.hypot(building.x - sphere.x, building.z - sphere.z) < sphere.length / 2 + 40)
        assert.equal(hidden.length, 0, 'aucun immeuble autour de la Sphere : elle se voit depuis la route')
      }
      if (key === '61') {
        const flyer = landmarks.find((landmark) => landmark.kind === 'wheel')
        assert.ok(flyer && flyer.side === 'left', 'la grande roue, à gauche avant le virage 18')
      }
      const nearest = makeNearest(road)
      for (const landmark of landmarks) {
        assert.ok(nearest(landmark.x, landmark.z, road.width / 2 + 9) >= road.width / 2 + 9, `${landmark.id} loin de la piste`)
        assert.equal(nearPitLane(road, landmark.x, landmark.z, 1), false, `${landmark.id} hors de la voie des stands`)
      }
    })
  }
})
