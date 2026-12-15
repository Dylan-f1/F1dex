// Capacités communes du décor (2026-12-15, docs/CIRCUITS.md « Capacités communes ») : chacune s'active par un champ du
// fichier du circuit, seulement quand son décor est dessiné (LIVE ou essai). Ces tests gardent la règle d'or : sans le
// champ, ou hors LIVE et hors essai, rien ne change.
import test from 'node:test'
import assert from 'node:assert/strict'
import { AMBIANCES, NIGHT, ambianceFor, pickAmbiance } from '../lib/ambiance.js'
import { CIRCUITS, circuitBySlug } from '../lib/circuits/index.js'
import { circuitOptions } from '../lib/circuit-setting.js'
import { FLOODLIGHT, floodlights, isNight } from '../lib/night.js'
import { groveTrees } from '../lib/scenery-layout.js'
import { getScenery, hitsScenery, makeNearest } from '../lib/circuit-scenery.js'
import { getTerrain } from '../lib/terrain.js'
import { getWaters, inWaters } from '../lib/water.js'
import { getPitLane, nearLane, nearPitLane } from '../lib/pit-lane.js'
import { getLandmarks } from '../lib/landmarks.js'
import { loadCircuit, withDecor } from './helpers/circuit.js'

// Champs des capacités communes : aucun circuit LIVE ne doit en avoir sans décision de Dylan (Monaco reste figé).
const SHARED_FIELDS = ['night', 'sky', 'grass', 'trees', 'relief', 'water', 'kerbs', 'walls', 'stands', 'runoff']

test('capacités communes : le circuit LIVE (Monaco) n’en active aucune', () => {
  for (const circuit of CIRCUITS.filter((one) => one.live)) {
    for (const field of SHARED_FIELDS) assert.equal(circuit[field], undefined, `${circuit.slug}.${field}`)
    for (const landmark of circuit.landmarks) {
      assert.equal(landmark.silhouette, undefined, `${circuit.slug} ${landmark.id}`)
      assert.equal(landmark.group, undefined, `${circuit.slug} ${landmark.id}`)
      assert.equal(landmark.over?.s, undefined, `${circuit.slug} ${landmark.id}`)
    }
  }
})

test('réglages du circuit : rien hors LIVE et hors essai, le fichier du circuit en essai', () => {
  assert.equal(circuitOptions(loadCircuit('singapour')), null)
  assert.equal(circuitOptions({ key: 'fictif' }), null)
  withDecor('singapour', () => assert.equal(circuitOptions(loadCircuit('singapour')), circuitBySlug('singapour')))
  assert.equal(circuitOptions(loadCircuit('monaco')), circuitBySlug('monaco'))
})

test('ambiance : sans réglage du circuit, exactement celle d’avant ; `?ciel=` passe devant la nuit', () => {
  for (const search of ['', undefined, '?ciel=soir', '?ciel=couvert', '?ciel=nuit', '?decor=singapour', '?ciel=toString']) {
    assert.equal(ambianceFor(null, search), AMBIANCES[pickAmbiance(search)], String(search))
    assert.equal(ambianceFor({}, search), AMBIANCES[pickAmbiance(search)], String(search))
  }
  assert.equal(ambianceFor({ night: true }, ''), NIGHT)
  assert.equal(ambianceFor({ night: true }, '?ciel=nuit'), NIGHT)
  assert.equal(ambianceFor({ night: true }, '?ciel=soir'), AMBIANCES.soir)
  assert.equal(ambianceFor({ sky: 'couvert' }, ''), AMBIANCES.couvert)
  assert.equal(ambianceFor({ sky: 'inconnu' }, ''), AMBIANCES.jour)
  assert.ok(NIGHT.sun.elevation > 0 && NIGHT.fog.far > NIGHT.fog.near)
})

test('nuit : aucun mât hors essai ; en essai, des mâts des deux côtés, hors de la piste et de la voie des stands', () => {
  assert.deepEqual(floodlights(loadCircuit('singapour')), [])
  assert.deepEqual(floodlights(loadCircuit('monaco')), [])
  for (const slug of ['singapour', 'las-vegas', 'djeddah']) {
    withDecor(slug, () => {
      const track = loadCircuit(slug)
      assert.ok(isNight(track), slug)
      const masts = floodlights(track)
      const expected = (track.length / FLOODLIGHT.every) * 2
      assert.ok(masts.length > expected * 0.5 && masts.length <= expected + 2, `${slug} : ${masts.length} mâts pour ${Math.round(expected)} attendus`)
      assert.ok(masts.some((mast) => mast.side === 'left') && masts.some((mast) => mast.side === 'right'), slug)
      const nearest = makeNearest(track)
      const need = track.width / 2 + 1
      for (const mast of masts) {
        assert.ok(nearest(mast.x, mast.z, need) >= need, `${slug} : mât sur la piste à s ${Math.round(mast.s)}`)
        assert.ok(!nearPitLane(track, mast.x, mast.z, 3), `${slug} : mât sur la voie des stands à s ${Math.round(mast.s)}`)
      }
    })
  }
})

test('arbres : `trees` réduit les arbres et les résineux, seulement en essai', () => {
  const base = groveTrees(loadCircuit('silverstone'))
  withDecor('silverstone', () => {
    const own = groveTrees(loadCircuit('silverstone'))
    const pines = (list) => list.filter((tree) => tree.kind === 1).length / list.length
    assert.ok(own.length < base.length * 0.8, `${own.length} arbres contre ${base.length}`)
    assert.ok(pines(own) < 0.2, `résineux : ${pines(own)}`)
  })
})

test('eau : rien hors essai ; en essai, des zones loin de la piste, solides, sans immeuble ni repère dedans', () => {
  assert.deepEqual(getWaters(loadCircuit('bakou')), [])
  for (const slug of ['singapour', 'djeddah', 'bakou']) {
    withDecor(slug, () => {
      const track = loadCircuit(slug)
      const waters = getWaters(track)
      assert.ok(waters.length > 0 && waters.every((water) => water.quads.length > 10), slug)
      const nearest = makeNearest(track)
      for (const water of waters) {
        for (const quad of water.quads) for (const [x, z] of quad) assert.ok(nearest(x, z, track.width / 2 + 2) >= track.width / 2 + 2, `${slug} : eau sur la piste`)
      }
      const { city, landmarks } = getScenery(track)
      const wet = [...city, ...landmarks].filter((rect) => inWaters(track, rect.x, rect.z))
      assert.equal(wet.length, 0, `${slug} : ${wet.map((rect) => rect.id ?? 'immeuble').join(', ')} dans l'eau`)
      const placed = new Set(landmarks.map((landmark) => landmark.id))
      assert.deepEqual(circuitBySlug(slug).landmarks.filter((landmark) => !placed.has(landmark.id)).map((landmark) => landmark.id), [], `${slug} : repères sans place`)
      // Le sol descend au fond du bassin.
      const terrain = getTerrain(track)
      const water = waters[0]
      // La tranche la plus large : en son milieu, loin des bords du bassin.
      const width = (quad) => Math.hypot(quad[2][0] - quad[1][0], quad[2][1] - quad[1][1])
      const quad = water.quads.reduce((best, one) => (width(one) > width(best) ? one : best))
      const middle = [(quad[0][0] + quad[2][0]) / 2, (quad[0][1] + quad[2][1]) / 2]
      assert.ok(terrain.surface(middle[0], middle[1]) < water.level, `${slug} : sol au-dessus de l'eau`)
      assert.ok(hitsScenery(track, middle[0], middle[1]), `${slug} : la voiture s'arrête au bord de l'eau`)
    })
  }
})

test('relief : la colline des Flame Towers seulement en essai, rien sous la piste', () => {
  const plain = loadCircuit('bakou')
  const flat = getTerrain(plain)
  withDecor('bakou', () => {
    const track = loadCircuit('bakou')
    const towers = getScenery(track).landmarks.find((landmark) => landmark.id === 'flame-towers')
    const terrain = getTerrain(track)
    assert.ok(terrain.surface(towers.x, towers.z) > flat.surface(towers.x, towers.z) + 25, 'la colline soulève les tours')
    for (let index = 0; index < track.points.length; index += 20) {
      const point = track.points[index]
      assert.ok(terrain.surface(point.x, point.z) <= track.relief.heights[index], `sol au-dessus de la piste à l'échantillon ${index}`)
    }
  })
})

test('tribunes : `stands: false` retire les tribunes génériques et leurs bâches, sans bouger les arbres ni les pubs', () => {
  withDecor('silverstone', () => {
    const scenery = getScenery(loadCircuit('silverstone'))
    assert.equal(scenery.stands.length, 0)
    assert.equal(scenery.adBanners.length, 0)
    assert.ok(scenery.ads.length > 0)
  })
})

test('voie des stands : le filtre par boîte englobante répond comme avant', () => {
  const track = loadCircuit('silverstone')
  const lane = getPitLane(track)
  const slow = (x, z, margin) => lane.samples.some((sample) => Math.hypot(sample.x - x, sample.z - z) < sample.half + margin)
  for (let x = track.bounds.minX - 50; x <= track.bounds.maxX + 50; x += 23) {
    for (let z = track.bounds.minZ - 50; z <= track.bounds.maxZ + 50; z += 23) {
      for (const margin of [0, 6]) assert.equal(nearLane(lane, x, z, margin), slow(x, z, margin))
    }
  }
  assert.equal(nearLane(null, 0, 0), false)
})

test('repères : `clear` sur un repère posé par `side` + `s`, `over.s` au-dessus de la piste, `group`', () => {
  const base = circuitBySlug('silverstone')
  const extra = [
    { id: 'essai-clear', kind: 'none', side: 'left', s: 1500, length: 30, depth: 20, floors: 1, near: 4, clear: 12 },
    { id: 'essai-pont', kind: 'none', over: { s: 900, length: 8, depth: 30 }, floors: 0 },
    { id: 'essai-a', kind: 'none', side: 'right', s: 2600, length: 40, depth: 20, floors: 1, near: 4, group: 'g' },
    { id: 'essai-b', kind: 'none', side: 'right', s: 2640, length: 40, depth: 20, floors: 1, near: 4, group: 'g' },
  ]
  const saved = base.landmarks
  base.landmarks = extra
  try {
    withDecor('silverstone', () => {
      const track = loadCircuit('silverstone')
      const placed = getLandmarks(track, { nearest: makeNearest(track) })
      const byId = Object.fromEntries(placed.map((landmark) => [landmark.id, landmark]))
      assert.equal(byId['essai-clear'].clear, 12)
      assert.ok(byId['essai-pont'].overhead && Math.abs(byId['essai-pont'].s - 900) < 1)
      assert.ok(byId['essai-a'] && byId['essai-b'] && byId['essai-a'].group === 'g' && byId['essai-b'].group === 'g')
    })
  } finally {
    base.landmarks = saved
  }
})
