// Aucune bande sans surface entre le bord de l'asphalte et la glissière ou le sol (retour de Dylan du 2026-12-17 :
// « des trous au niveau des vibreurs », à Monaco, où le sol est parfois 30 m sous la piste). Les surfaces viennent de
// lib/road-edge.js, que components/drive-road.js dessine telles quelles ; le vibreur et le gravier sont dessinés
// seulement quand les deux échantillons d'un segment en ont (`kerbDrawn`, `gravelDrawn`).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KERB_WIDTH, getFeatures } from '../lib/circuit-features.js'
import { buildCircuitTrack, buildDriveTrack, offsetPoint } from '../lib/drive-track.js'
import { getPitLane, relOf } from '../lib/pit-lane.js'
import { FICTIVE_RELIEF } from '../lib/relief.js'
import { RELIEF } from '../lib/relief-data.js'
import { deckOn, fillSpan, gravelDrawn, kerbDrawn, oldDeckOn } from '../lib/road-edge.js'
import { getTerrain, pavedEdge } from '../lib/terrain.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const roads = [
  ['fictif', buildDriveTrack({ relief: FICTIVE_RELIEF })],
  ...Object.entries(circuits).map(([name, raw]) => [name, buildCircuitTrack(buildTrack(raw).points, { key: String(raw.circuitKey), relief: RELIEF[raw.circuitKey] })]),
]

const TOLERANCE = 0.25 // m : un trou = une bande sans surface au-dessus d'un sol plus bas que cela
const STEP = 0.05 // m en travers (le bord extrême, glissière ou revêtement, est aussi contrôlé)
const lerp = (a, b, t) => a + (b - a) * t
const sign = (side) => (side === 'right' ? 1 : -1)

// Bandes sans surface (au-dessus d'un sol visiblement plus bas) sur tous les segments de la piste, avec les règles de dalle
// et de raccord données (celles du jeu par défaut ; `{ deck: oldDeckOn, fill: () => null }` pour l'état d'avant la correction).
function holesOf(road, { deck = deckOn, fill: fillOf = fillSpan } = {}) {
  const features = getFeatures(road)
  const terrain = getTerrain(road)
  const lane = getPitLane(road)
  const count = road.points.length
  const half = road.width / 2
  const level = (i) => road.relief?.heights[i % count] ?? 0
  const found = []
  for (const side of ['left', 'right']) {
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count
      const wi = features.wall[side][i]
      const wj = features.wall[side][j]
      const walled = wi > 0 && wj > 0
      const fill = fillOf(road, side, i)
      const rel = (k) => relOf(road, road.cumulative[k])
      // Segment dont un bout est dans la voie des stands : ses surfaces (components/drive-pit.js) vont jusqu'au bord de la voie, qui
      // se resserre sur le bord de piste aux deux bouts (6,53 m puis 6,50 m pour une demi-largeur de 6,50 m : un filet de 3 cm).
      const inLane = (k) => lane?.side === side && rel(k) >= lane.entry && rel(k) <= lane.exit
      const laneAny = inLane(i) || inLane(j)
      for (const t of [0, 0.5, 1]) {
        const cover = [[0, half]]
        if (kerbDrawn(road, side, i)) cover.push([half, half + KERB_WIDTH])
        if (gravelDrawn(road, side, i)) cover.push([half, lerp(half + KERB_WIDTH + features.gravel[side][i], half + KERB_WIDTH + features.gravel[side][j], t)])
        if (deck(road, side, i)) cover.push([lerp(pavedEdge(road, i, side), pavedEdge(road, j, side), t), lerp(wi, wj, t)])
        if (fill) cover.push([lerp(fill.from[0], fill.from[1], t), lerp(fill.to[0], fill.to[1], t)])
        if (laneAny) cover.push([half, lerp(pavedEdge(road, i, side), pavedEdge(road, j, side), t)])
        const limit = walled ? lerp(wi, wj, t) : lerp(pavedEdge(road, i, side), pavedEdge(road, j, side), t)
        const offsets = []
        for (let offset = half; offset < limit; offset += STEP) offsets.push(offset)
        offsets.push(limit)
        for (const offset of offsets) {
          if (cover.some(([from, to]) => offset >= from - 1e-9 && offset <= to + 1e-9)) continue
          const here = offsetPoint(road, i, sign(side) * offset)
          const there = offsetPoint(road, j, sign(side) * offset)
          const x = lerp(here.x, there.x, t)
          const z = lerp(here.z, there.z, t)
          const depth = terrain ? lerp(level(i), level(j), t) - terrain.surface(x, z) : 0
          if (depth > TOLERANCE) {
            found.push({ side, index: i, s: Math.round(road.cumulative[i]), offset: Number(offset.toFixed(1)), depth: Number(depth.toFixed(1)) })
            break
          }
        }
      }
    }
  }
  const seen = new Map()
  for (const hole of found) seen.set(`${hole.side}${hole.index}`, hole)
  return [...seen.values()]
}

for (const [name, road] of roads) {
  test(`${name} : aucune bande sans surface entre l’asphalte et la glissière ou le sol`, () => {
    const holes = holesOf(road)
    assert.equal(holes.length, 0, `${holes.length} segments ouverts, par exemple ${JSON.stringify(holes.slice(0, 5))}`)
  })
}

test('la correction ne change que des segments qui étaient ouverts avant, et ne retire aucune dalle', (t) => {
  for (const [name, road] of roads) {
    const before = new Set(holesOf(road, { deck: oldDeckOn, fill: () => null }).map((hole) => `${hole.side}${hole.index}`))
    let modified = 0
    for (const side of ['left', 'right']) {
      for (let i = 0; i < road.points.length; i += 1) {
        if (oldDeckOn(road, side, i)) assert.ok(deckOn(road, side, i), `${name} ${side} ${i} : dalle retirée`)
        const changed = (deckOn(road, side, i) && !oldDeckOn(road, side, i)) || fillSpan(road, side, i) !== null
        if (changed) modified += 1
        if (changed) assert.ok(before.has(`${side}${i}`), `${name} ${side} ${i} (s ${Math.round(road.cumulative[i])}) : segment modifié qui n'était pas ouvert avant`)
      }
    }
    t.diagnostic(`${name} : ${before.size} segments ouverts avant la correction, ${modified} segments modifiés`)
  }
})

test('la bande ajoutée ne touche que des segments de transition au-dessus d’un sol plus bas que la dalle', () => {
  for (const [name, road] of roads) {
    const terrain = getTerrain(road)
    for (const side of ['left', 'right']) {
      for (let i = 0; i < road.points.length; i += 1) {
        const fill = fillSpan(road, side, i)
        if (!fill) continue
        const j = (i + 1) % road.points.length
        assert.ok(terrain, `${name} : une bande sans relief`)
        assert.ok(!(kerbDrawn(road, side, i) && gravelDrawn(road, side, i) && fill.to[0] === fill.from[0] && fill.to[1] === fill.from[1]), `${name} : bande vide`)
        const depths = [i, j].flatMap((k, at) => (fill.to[at] - fill.from[at] > 0.01 ? [fill.from[at], fill.to[at]] : []).map((offset) => {
          const spot = offsetPoint(road, k, sign(side) * offset)
          return road.relief.heights[k] - terrain.surface(spot.x, spot.z)
        }))
        assert.ok(Math.max(...depths) > 0.25, `${name} ${side} ${i} : sol à moins de 0,25 m sous la piste`)
      }
    }
  }
})
