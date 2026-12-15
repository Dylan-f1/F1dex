// Monaco v2 en essai (lib/monaco-v2.js, ?monaco=…) : rien ne change sans le paramètre (tests/monaco-freeze.test.js le
// vérifie pour le défaut) ; avec, chaque écart fait ce qu'il dit, sans casser la conduite ni toucher aux autres circuits.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createDriveState, pointAt, stepDrive } from '../lib/car-drive.js'
import { getScenery, makeNearest } from '../lib/circuit-scenery.js'
import { getFeatures } from '../lib/circuit-features.js'
import { getHarbour } from '../lib/harbour.js'
import { ACTIVE, MONACO_V2, TOWERS, TUNNEL_V2, monacoTrial, v2 } from '../lib/monaco-v2.js'
import { MONACO_RIDGES, ROCHER, getRocher, monacoRidges, protections, streetTrees, terraceLift } from '../lib/monaco-v2-relief.js'
import { getPitLane, relOf } from '../lib/pit-lane.js'
import { TUNNEL, getTunnel, layoutTunnel } from '../lib/tunnel.js'
import { loadCircuit, withDecor } from './helpers/circuit.js'
import { makePilot } from './pilot.js'
import { makePitPilot } from './pit-pilot.js'

// Exécute `run` avec l'essai `query` (comme ?monaco=…), puis le retire. Les calculs sont gardés par piste : charger une
// piste neuve dans `run`.
function withMonaco(query, run) {
  monacoTrial(`?monaco=${query}`)
  try {
    return run()
  } finally {
    ACTIVE.clear()
  }
}
const rectKey = (b) => [b.x, b.z, b.rotation, b.length, b.depth].map((v) => v.toFixed(3)).join()
const defaultScenery = getScenery(loadCircuit('monaco'))

test('adresse : rien sans paramètre, v2 = tout sauf la glissière, écarts et variantes un par un', () => {
  assert.deepEqual(monacoTrial(''), [])
  assert.deepEqual(monacoTrial('?decor=bakou'), [])
  const all = monacoTrial('?monaco=v2')
  assert.ok(!all.some((gap) => gap.startsWith('glissiere')), 'la glissière (choix de Dylan) ne s’essaie qu’en la nommant')
  assert.equal(all.length, Object.keys(MONACO_V2.gaps).length - 1)
  assert.deepEqual(monacoTrial('?monaco=tours:b,glissiere:b,inconnu,tunnel:z'), ['tours:b', 'glissiere:b', 'tunnel:a'])
  const monaco = loadCircuit('monaco')
  assert.equal(v2(monaco, 'tours'), 'b')
  assert.equal(v2(loadCircuit('suzuka'), 'tours'), null, 'seul Monaco')
  ACTIVE.clear()
  assert.equal(v2(monaco, 'tours'), null)
})

test('même avec tout l’essai actif, les autres circuits ne bougent pas', () => {
  const before = withDecor('singapour', () => getScenery(loadCircuit('singapour')).city.map(rectKey))
  const after = withMonaco('v2,glissiere:b', () => withDecor('singapour', () => getScenery(loadCircuit('singapour')).city.map(rectKey)))
  assert.deepEqual(after, before)
  assert.equal(withMonaco('v2', () => getTunnel(loadCircuit('suzuka'))), null)
})

test('tours : trois immeubles montent (26, 18, 16 étages), aucune emprise ne bouge', () => {
  for (const variant of ['a', 'b']) {
    const city = withMonaco(`tours:${variant}`, () => getScenery(loadCircuit('monaco')).city)
    assert.deepEqual(city.map(rectKey), defaultScenery.city.map(rectKey), 'emprises identiques')
    for (const tower of TOWERS) {
      const found = city.find((building) => building.tower === tower.name)
      assert.ok(found, `${tower.name} posée`)
      assert.equal(found.floors, tower.floors)
      assert.equal(found.side, tower.side)
    }
    const changed = city.filter((building, index) => building.floors !== defaultScenery.city[index].floors)
    assert.ok(city.every((building, index) => building.floors >= defaultScenery.city[index].floors), 'on ne fait que monter')
    if (variant === 'a') assert.equal(changed.length, TOWERS.length)
    else assert.ok(changed.length > 20 && changed.every((building) => building.floors <= 26))
  }
})

for (const variant of ['a', 'b']) {
  test(`tunnel allongé (${variant}) : plus long, entre Portier et la chicane, la ville ne fait que perdre ce qu’il couvre`, () => {
    withMonaco(`tunnel:${variant}`, () => {
      const monaco = loadCircuit('monaco')
      const tunnel = getTunnel(monaco)
      assert.equal(tunnel.from, TUNNEL_V2[variant].from)
      assert.equal(tunnel.to, TUNNEL_V2[variant].to)
      assert.ok(tunnel.to - tunnel.from > TUNNEL.to - TUNNEL.from)
      assert.ok(tunnel.from > 1380 && tunnel.to < 1712, 'après Portier, avant la Nouvelle Chicane')
      assert.equal(layoutTunnel(monaco).from, TUNNEL.from, 'la ville est tirée autour de l’ancien tunnel')
      const scenery = getScenery(monaco)
      const before = new Set(defaultScenery.city.map(rectKey))
      assert.ok(scenery.city.every((building) => before.has(rectKey(building))), 'aucun immeuble ajouté ni déplacé')
      const corners = (r) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => [r.x + (a * r.length * Math.cos(r.rotation) + b * r.depth * Math.sin(r.rotation)) / 2, r.z + (-a * r.length * Math.sin(r.rotation) + b * r.depth * Math.cos(r.rotation)) / 2])
      for (const rect of [...scenery.city.filter((b) => !b.landmark), ...scenery.stands, ...scenery.ads]) {
        for (const [x, z] of corners(rect)) assert.equal(tunnel.covers(x, z), false, 'un élément du décor est sur le tunnel allongé')
      }
      assert.deepEqual(scenery.landmarks.map(rectKey), defaultScenery.landmarks.map(rectKey), 'repères (hôtel du tunnel compris) inchangés')
    })
  })
}

// Un tour du pilote de test sur Monaco en relief. Sans essai, il frôle la glissière de l'épingle (tour non valide, sans
// remise en piste) : on demande la même chose avec l'essai, pas mieux.
function pilotLap(road) {
  const pilot = makePilot(road)
  let state = createDriveState(road, { lights: false })
  let time = 0
  let previous = state.s
  let jumps = 0
  while (state.laps < 1 && time < 300) {
    state = stepDrive(road, state, pilot(state), 1 / 60)
    time += 1 / 60
    const change = Math.abs(state.s - previous)
    if (Math.min(change, road.length - change) > 6) jumps += 1
    previous = state.s
  }
  return { state, time, jumps }
}

test('avec tout l’essai (tunnel allongé compris), le pilote automatique boucle Monaco en relief comme sans l’essai', () => {
  const before = pilotLap(loadCircuit('monaco'))
  const after = withMonaco('v2', () => pilotLap(loadCircuit('monaco')))
  assert.equal(after.state.laps, 1, `pas de tour en ${after.time.toFixed(0)} s`)
  assert.equal(after.state.recoveries, 0)
  assert.equal(after.state.crashes, before.state.crashes)
  assert.equal(after.state.lastLapValid, before.state.lastLapValid)
  assert.equal(after.jumps, 0)
  assert.ok(Math.abs(after.state.lastLap - before.state.lastLap) < 0.5, `tour en ${after.state.lastLap} s contre ${before.state.lastLap} s`)
})

test('avec tout l’essai, un passage piloté dans la voie des stands s’arrête au box et ressort', () => {
  withMonaco('v2', () => {
    const monaco = loadCircuit('monaco')
    const lane = getPitLane(monaco)
    const pilot = makePitPilot(monaco)
    const startRel = lane.entry - 90
    const spot = pointAt(monaco, startRel)
    let state = { ...createDriveState(monaco, { lights: false }), x: spot.x, z: spot.z, heading: spot.heading, s: ((startRel % monaco.length) + monaco.length) % monaco.length, u: 25, gear: 4 }
    let stopped = false
    let rel = relOf(monaco, state.s)
    for (let step = 0; step < 6000 && rel <= lane.exit + 20; step += 1) {
      state = stepDrive(monaco, state, pilot(state), 1 / 120)
      rel = relOf(monaco, state.s)
      if (state.pit.service > 0) stopped = true
    }
    assert.ok(stopped)
    assert.ok(rel > lane.exit)
    assert.equal(state.crashes, 0)
    assert.equal(state.recoveries, 0)
  })
})

test('Rocher : environ 60 m, loin de la piste et du port, sur le côté de la Piscine et de la Rascasse', () => {
  withMonaco('rocher', () => {
    const monaco = loadCircuit('monaco')
    const rocher = getRocher(monaco)
    const nearest = makeNearest(monaco)
    const harbour = getHarbour(monaco)
    let top = 0
    let area = 0
    const { bounds } = rocher
    for (let x = bounds.minX; x <= bounds.maxX; x += 8) {
      for (let z = bounds.minZ; z <= bounds.maxZ; z += 8) {
        const h = rocher.height(x, z)
        if (h <= 0.5) continue
        area += 64
        top = Math.max(top, h)
        assert.equal(nearest(x, z, ROCHER.clear - 1), Infinity, `Rocher à moins de ${ROCHER.clear} m de la piste`)
        assert.equal(harbour.contains(x, z), false, 'Rocher dans le port')
      }
    }
    assert.ok(top > 50 && top <= ROCHER.height, `sommet ${top}`)
    assert.ok(area > 50000, `emprise ${area} m²`)
    // Vu de la Piscine à Noghès : un point haut du Rocher à moins de 450 m.
    for (const s of [2500, 2650, 2800, 2930]) {
      const here = pointAt(monaco, s)
      let close = Infinity
      for (let x = bounds.minX; x <= bounds.maxX; x += 16) for (let z = bounds.minZ; z <= bounds.maxZ; z += 16) if (rocher.height(x, z) > 40) close = Math.min(close, Math.hypot(x - here.x, z - here.z))
      assert.ok(close < 450, `s ${s} : Rocher à ${close.toFixed(0)} m`)
    }
  })
  assert.equal(getRocher(loadCircuit('monaco')), null, 'rien sans l’essai')
})

test('gradins : rien près de la piste, de plus en plus haut loin de la côte, plafonné', () => {
  assert.equal(terraceLift(loadCircuit('monaco')), null)
  withMonaco('gradins', () => {
    const monaco = loadCircuit('monaco')
    const lift = terraceLift(monaco)
    for (const s of [0, 800, 1500, 2600]) {
      const here = pointAt(monaco, s)
      assert.equal(lift(here.x, here.z), 0)
    }
    assert.ok(lift(300, -900) > lift(300, -500))
    assert.ok(lift(0, -3000) <= 120)
  })
})

test('montagnes : hautes au nord (mont Agel, tête de Chien), rien du côté de la mer', () => {
  assert.equal(monacoRidges(loadCircuit('monaco')), null)
  withMonaco('montagnes', () => assert.equal(monacoRidges(loadCircuit('monaco')), MONACO_RIDGES))
  const deg = Math.PI / 180
  const [agel, chien] = MONACO_RIDGES
  assert.equal(agel.shape(142 * deg), 0, 'au sud, la mer')
  assert.equal(chien.shape(142 * deg), 0)
  assert.ok(agel.shape(322 * deg) > 0.95)
  assert.ok(chien.shape(221 * deg) > 0.95)
})

test('arbres et protections : sur le trottoir ou contre la glissière, jamais sur la piste ni dans un immeuble', () => {
  assert.deepEqual(streetTrees(loadCircuit('monaco')), [])
  assert.deepEqual(protections(loadCircuit('monaco')), [])
  withMonaco('arbres,protections', () => {
    const monaco = loadCircuit('monaco')
    const nearest = makeNearest(monaco)
    const edge = monaco.width / 2
    const trees = streetTrees(monaco)
    assert.ok(trees.length > 30)
    for (const kind of ['pin', 'plane', 'cypress']) assert.ok(trees.some((tree) => tree.kind === kind), kind)
    for (const tree of trees) assert.equal(nearest(tree.x, tree.z, edge + 2), Infinity, `arbre sur la piste à s ${tree.s}`)
    const features = getFeatures(monaco)
    const blocks = protections(monaco)
    assert.ok(blocks.length > 100)
    for (const block of blocks) {
      assert.ok(nearest(block.x, block.z, edge + 0.5) === Infinity, `protection sur la piste à s ${block.s}`)
      const index = Math.round(block.s / monaco.spacing) % monaco.points.length
      assert.ok(features.wall[block.side][index] > 0)
    }
    // Épingle (virage à gauche) : protections à droite ; Portier (à droite) : à gauche.
    assert.ok(blocks.filter((b) => b.zone === 'épingle').every((b) => b.side === 'right'))
    assert.ok(blocks.filter((b) => b.zone === 'Portier').every((b) => b.side === 'left'))
  })
})
