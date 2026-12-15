// Parité du noyau Rust **tel qu'il est livré** (public/moteur/*.wasm + lib/moteur/*.js) avec buildCircuitTrack :
// mêmes nombres de points, même sens, écart ≤ 1e-9 m (tolérance écrite dans docs/SPEC-MOTEUR.md, section 7), même
// relief (calculé par Rust depuis la tranche 2), mêmes refus.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildCircuitTrack } from '../lib/drive-track.js'
import { buildCircuitTrackRust, ecartPistes } from '../lib/moteur-rust.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const WASM = new URL('../public/moteur/paddock_noyau_bg.wasm', import.meta.url)
const TOLERANCE = 1e-9
const present = existsSync(WASM)

async function noyau() {
  const glue = await import('../lib/moteur/paddock_noyau.js')
  glue.initSync({ module: readFileSync(WASM) })
  return glue
}

test('le noyau Rust donne le même tracé que le JS sur les 7 circuits des fixtures', { skip: !present && 'WASM absent : npm run moteur' }, async () => {
  const rust = await noyau()
  for (const [name, raw] of Object.entries(circuits)) {
    const key = String(raw.circuitKey)
    const svg = buildTrack(raw).points
    const options = { key, relief: RELIEF[key] }
    const js = buildCircuitTrack(svg, options)
    const rs = buildCircuitTrackRust(rust, svg, options)
    assert.equal(rs.points.length, js.points.length, `${name} : nombre de points`)
    assert.equal(rs.cumulative.length, js.cumulative.length, `${name} : abscisses`)
    assert.ok(ecartPistes(js, rs) <= TOLERANCE, `${name} : écart ${ecartPistes(js, rs)}`)
    assert.deepEqual(Object.keys(rs), Object.keys(js), `${name} : mêmes champs dans le même ordre`)
    assert.equal(rs.key, js.key)
    assert.equal(rs.width, js.width)
    for (const field of ['minX', 'maxX', 'minZ', 'maxZ', 'radius']) {
      assert.ok(Math.abs(rs.bounds[field] - js.bounds[field]) <= TOLERANCE, `${name} : bounds.${field}`)
    }
    assert.ok(Math.abs(rs.origin.x - js.origin.x) <= TOLERANCE && Math.abs(rs.origin.z - js.origin.z) <= TOLERANCE)
    // Relief calculé par le noyau (tranche 2) : altitudes, pente, courbure verticale, bornes.
    assert.equal(rs.relief === null, js.relief === null, `${name} : relief présent des deux côtés`)
    if (js.relief) {
      const worst = Math.max(
        ...['heights', 'grade', 'bend'].flatMap((field) => js.relief[field].map((value, index) => Math.abs(value - rs.relief[field][index]))),
        Math.abs(js.relief.min - rs.relief.min),
        Math.abs(js.relief.max - rs.relief.max),
      )
      assert.ok(worst <= TOLERANCE, `${name} : relief, écart ${worst}`)
    }
  }
})

test('le noyau Rust refuse les mêmes tracés que le JS', { skip: !present && 'WASM absent : npm run moteur' }, async () => {
  const rust = await noyau()
  assert.equal(buildCircuitTrackRust(rust, [[0, 0], [10, 0], [10, 10]], { key: 1 }), null)
  assert.equal(buildCircuitTrackRust(rust, null, { key: 1 }), null)
  assert.equal(buildCircuitTrackRust(rust, Array.from({ length: 20 }, () => [Number.NaN, 0]), { key: 1 }), null)
  assert.equal(buildCircuitTrackRust(rust, Array.from({ length: 20 }, () => 'x'), { key: 1 }), null)
})
