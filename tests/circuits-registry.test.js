// Registre des circuits (lib/circuits/) : 24 fichiers, un par circuit de la saison, que chaque agent de vague remplit sans
// toucher aux autres (docs/CIRCUITS.md). Ces tests gardent la forme de chaque fichier et les règles communes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { CIRCUITS, circuitByKey, circuitBySlug } from '../lib/circuits/index.js'
import { LIVE, SETTINGS, TRIAL, decorTrial, settingOf } from '../lib/circuit-setting.js'
import { KERB_WIDTH, getFeatures } from '../lib/circuit-features.js'
import { getScenery, makeNearest } from '../lib/circuit-scenery.js'
import { nearPitLane } from '../lib/pit-lane.js'
import { SEASON_SNAPSHOT } from '../lib/season-snapshot.js'
import { loadCircuit, rawCircuit, withDecor } from './helpers/circuit.js'

const libDir = new URL('../lib/circuits/', import.meta.url)
const componentDir = new URL('../components/circuits/', import.meta.url)

test('24 circuits, les mêmes numéros que la saison, des slugs uniques', () => {
  assert.equal(CIRCUITS.length, 24)
  const season = SEASON_SNAPSHOT.calendar.map((race) => String(race.circuitKey)).sort()
  assert.deepEqual(CIRCUITS.map((circuit) => circuit.key).sort(), season)
  const slugs = CIRCUITS.map((circuit) => circuit.slug)
  assert.equal(new Set(slugs).size, 24)
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, slug)
  assert.equal(circuitByKey(22).slug, 'monaco')
  assert.equal(circuitBySlug('monaco').key, '22')
  assert.equal(circuitByKey('fictif'), null)
})

test('un fichier par circuit (données et dessin), nommé d’après son slug', async () => {
  const files = readdirSync(libDir).filter((name) => name !== 'index.js').sort()
  assert.deepEqual(files, CIRCUITS.map((circuit) => `${circuit.slug}.js`).sort())
  for (const circuit of CIRCUITS) {
    const own = (await import(new URL(`${circuit.slug}.js`, libDir))).default
    assert.equal(own, circuit, circuit.slug)
    assert.ok(existsSync(new URL(`${circuit.slug}.js`, componentDir)), `components/circuits/${circuit.slug}.js`)
  }
})

test('chaque circuit a la forme attendue', () => {
  for (const circuit of CIRCUITS) {
    const where = circuit.slug
    assert.match(circuit.key, /^\d+$/, where)
    assert.ok(typeof circuit.name === 'string' && circuit.name.length > 0, where)
    assert.ok(typeof circuit.country === 'string' && circuit.country.length > 0, where)
    assert.ok(circuit.setting in SETTINGS && circuit.setting !== 'open', where)
    assert.equal(typeof circuit.live, 'boolean', where)
    if (circuit.palette) {
      assert.ok(circuit.palette.walls.length >= 3 && circuit.palette.tall.length >= 1 && circuit.palette.roofs.length >= 1, where)
      assert.ok(circuit.palette.ground.lush && circuit.palette.ground.dry, where)
    } else assert.equal(circuit.palette, null, where)
    assert.ok(Array.isArray(circuit.landmarks), where)
    const ids = circuit.landmarks.map((landmark) => landmark.id)
    assert.equal(new Set(ids).size, ids.length, `${where} : identifiants de repères en double`)
    for (const landmark of circuit.landmarks) {
      assert.ok(typeof landmark.id === 'string' && typeof landmark.kind === 'string', `${where} ${landmark.id}`)
      assert.ok(landmark.facing || landmark.plot || landmark.over || (landmark.side && Number.isFinite(landmark.s)), `${where} ${landmark.id} : où le poser ?`)
    }
    assert.ok(Array.isArray(circuit.sources), where)
    for (const source of circuit.sources) assert.ok(source.what && source.where && source.licence, `${where} : source incomplète`)
  }
})

test('les fichiers de circuit sont des données : aucun import (pas de cycle avec les modules partagés)', () => {
  for (const circuit of CIRCUITS) {
    const text = readFileSync(new URL(`${circuit.slug}.js`, libDir), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    assert.doesNotMatch(text, /^\s*import\s/m, circuit.slug)
    assert.doesNotMatch(text, /\bimport\s*\(/, circuit.slug)
  }
})

test('seul Monaco est validé par Dylan (`live`) ; un essai ne vaut que pour la page', () => {
  assert.deepEqual(CIRCUITS.filter((circuit) => circuit.live).map((circuit) => circuit.slug), ['monaco'])
  assert.deepEqual([...LIVE], ['22'])
  assert.equal(TRIAL.size, 0)
  assert.deepEqual(decorTrial('?decor=bakou,las-vegas,inconnu&ciel=soir'), ['144', '152'])
  assert.deepEqual([...TRIAL].sort(), ['144', '152'])
  assert.equal(settingOf({ key: '144' }), 'urban')
  assert.deepEqual(decorTrial('?ciel=soir'), [])
  assert.equal(TRIAL.size, 0)
  assert.equal(settingOf({ key: '144' }), 'open')
})

test('chaque circuit a son tracé dans les données de test', () => {
  for (const circuit of CIRCUITS) assert.equal(String(rawCircuit(circuit.slug).circuitKey), circuit.key, circuit.slug)
})

test('en essai, chaque repère déclaré trouve sa place, loin de la piste et hors de la voie des stands', () => {
  for (const circuit of CIRCUITS.filter((entry) => entry.landmarks.length > 0)) {
    withDecor(circuit.slug, () => {
      const road = loadCircuit(circuit.slug)
      const { landmarks } = getScenery(road)
      assert.deepEqual(landmarks.map((landmark) => landmark.id).sort(), circuit.landmarks.map((landmark) => landmark.id).sort(), `${circuit.slug} : repères sans place`)
      const nearest = makeNearest(road)
      for (const landmark of landmarks.filter((entry) => !entry.overhead)) {
        assert.ok(nearest(landmark.x, landmark.z, road.width / 2 + 9) >= road.width / 2 + 9, `${circuit.slug} ${landmark.id} loin de la piste`)
        assert.equal(nearPitLane(road, landmark.x, landmark.z, 1), false, `${circuit.slug} ${landmark.id} hors de la voie des stands`)
      }
    })
  }
})

test('un circuit hors ville en essai garde ses arbres et n’a pas d’immeubles', () => {
  withDecor('suzuka', () => {
    const road = loadCircuit('suzuka')
    assert.equal(settingOf(road), 'forest')
    assert.ok(getScenery(road).trees.length > 20)
    assert.equal(getScenery(road).city.length, 0)
  })
  assert.equal(settingOf(loadCircuit('suzuka')), 'open')
})

test('hors ville, un repère reste au-delà du gravier et du mur (essai à Suzuka, repères ajoutés le temps du test)', () => {
  const suzuka = circuitBySlug('suzuka')
  const added = [300, 700, 1500, 3200, 4000].flatMap((s) => ['left', 'right'].map((side) => ({ id: `essai-${s}-${side}`, kind: 'essai', side, s, length: 30, depth: 20, floors: 2, near: 0 })))
  const own = suzuka.landmarks.splice(0) // les vrais repères de Suzuka sont retirés le temps du test, puis remis
  suzuka.landmarks.push(...added)
  try {
    withDecor('suzuka', () => {
      const road = loadCircuit('suzuka')
      const features = getFeatures(road)
      const { landmarks } = getScenery(road)
      assert.equal(landmarks.length, added.length)
      for (const landmark of landmarks) {
        let best = Infinity
        let at = 0
        road.points.forEach((point, index) => {
          const distance = Math.hypot(point.x - landmark.x, point.z - landmark.z)
          if (distance < best) [best, at] = [distance, index]
        })
        const runoff = Math.max(features.wall[landmark.side][at], road.width / 2 + KERB_WIDTH + features.gravel[landmark.side][at])
        assert.ok(best - landmark.depth / 2 > runoff, `${landmark.id} dans le dégagement`)
      }
    })
  } finally {
    suzuka.landmarks.splice(0, suzuka.landmarks.length, ...own)
  }
  assert.equal(suzuka.landmarks.length, own.length)
})
