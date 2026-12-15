import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_RETRO,
  RETRO_KEYS,
  blipLength,
  crackleBursts,
  downshiftBlip,
  maxStep,
  pickRetro,
  popEnvelope,
  shiftNoise,
  RETRO_VARIANTS,
} from '../lib/downshift-sound.js'
import { seededRandom } from '../lib/noise.js'

const RATE = 48000
const sampled = (f, from, to) => Array.from({ length: Math.round((to - from) * RATE) + 1 }, (_, i) => f(from + i / RATE))

test('la variante se choisit par l’adresse, l’actuelle par défaut', () => {
  assert.equal(pickRetro(''), DEFAULT_RETRO)
  assert.equal(pickRetro('?retro=B'), 'B')
  assert.equal(pickRetro('?retro=Z'), DEFAULT_RETRO)
  assert.equal(pickRetro(undefined), DEFAULT_RETRO)
  assert.deepEqual(RETRO_KEYS, ['actuel', 'A', 'B', 'C'])
})

test('chaque coup de gaz part de 0, finit à 0 et ne fait aucune marche', () => {
  for (const retro of RETRO_KEYS) {
    const curve = sampled((t) => downshiftBlip(t, retro), 0, blipLength(retro) + 0.01)
    assert.equal(curve[0], 0, retro)
    assert.equal(curve.at(-1), 0, retro)
    assert.equal(Math.max(...curve), 1, retro)
    // Montée la plus courte : 12 ms en cosinus, soit au plus ~0,3 % par échantillon.
    assert.ok(maxStep(curve) < 0.003, `${retro} ${maxStep(curve)}`)
    assert.ok(blipLength(retro) < 0.2, `${retro} : plus court que l’écart entre deux rétrogradages (0,17 s au freinage)`)
  }
})

test('deux rétrogradages rapprochés : le coup de gaz ne retombe pas à zéro entre les deux', () => {
  for (const retro of RETRO_KEYS) {
    const at = 0.05 // le second arrive en plein coup de gaz
    const carry = downshiftBlip(at, retro)
    const second = sampled((t) => downshiftBlip(t, retro, carry), 0, 0.05)
    assert.ok(Math.abs(second[0] - carry) < 1e-9, retro)
    assert.ok(Math.min(...second) > 0.2, retro)
    assert.ok(maxStep(second) < 0.003, retro)
  }
})

test('l’enveloppe d’un claquement monte en douceur et finit exactement à 0', () => {
  const curve = sampled((t) => popEnvelope(t, 0.008, 0.042), 0, 0.05)
  assert.equal(curve[0], 0)
  assert.equal(popEnvelope(0.042, 0.008, 0.042), 0)
  assert.ok(Math.abs(popEnvelope(0.008, 0.008, 0.042) - 1) < 1e-9)
  assert.ok(maxStep(curve) < 0.005, 'au plus 0,5 % par échantillon')
})

test('les bruits de rapport partent de 0, finissent à 0 et restent bornés', () => {
  for (const retro of RETRO_KEYS) {
    for (const kind of ['up', 'down']) {
      const samples = shiftNoise(kind, retro, RATE)
      if (!samples) {
        assert.ok(kind === 'down' && !RETRO_VARIANTS[retro].pops && !RETRO_VARIANTS[retro].crackle)
        continue
      }
      assert.equal(samples[0], 0)
      assert.equal(Math.abs(samples.at(-1)), 0)
      assert.ok(samples.every((value) => Number.isFinite(value) && Math.abs(value) < 1), `${retro} ${kind}`)
    }
  }
})

// L'ancien claquement (jusqu'au 2026-12-14) : bruit blanc passe-bande, montée linéaire en 3 ms jusqu'au double.
function oldCrack() {
  const random = seededRandom(1)
  const samples = new Float64Array(Math.ceil(0.2 * RATE))
  for (let i = 0; i < samples.length; i += 1) {
    const t = i / RATE
    let envelope = 0
    for (const [start, level] of [[0.004, 2], [0.05, 1.25], [0.095, 0.85]]) {
      const x = t - start
      if (x >= 0 && x <= 0.042) envelope += x < 0.003 ? (level * x) / 0.003 : level * (0.001 / level) ** ((x - 0.003) / 0.039)
    }
    samples[i] = (random() * 2 - 1) * envelope
  }
  const omega = (2 * Math.PI * 1500) / RATE
  const alpha = Math.sin(omega) / 1.4
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  for (let i = 0; i < samples.length; i += 1) {
    const x = samples[i]
    const y = (alpha * x - alpha * x2 + 2 * Math.cos(omega) * y1 - (1 - alpha) * y2) / (1 + alpha)
    ;[x2, x1, y2, y1] = [x1, x, y1, y]
    samples[i] = y
  }
  return samples
}

test('aucun bruit de rétrogradage n’a le saut d’échantillon de l’ancien claquement', () => {
  const old = maxStep(oldCrack())
  for (const retro of RETRO_KEYS) {
    for (let take = 0; take < 4; take += 1) {
      const samples = shiftNoise('down', retro, RATE, take)
      if (samples) assert.ok(maxStep(samples) < 0.4 * old, `${retro} ${take} : ${maxStep(samples)} contre ${old}`)
    }
  }
})

test('les pétarades sont tirées dans leur fenêtre, du plus fort au plus faible', () => {
  const { crackle } = RETRO_VARIANTS.B
  const bursts = crackleBursts(crackle, 0)
  assert.equal(bursts.length, crackle.count)
  for (const [start] of bursts) assert.ok(start >= crackle.from && start <= crackle.to)
  assert.deepEqual(crackleBursts(crackle, 0), bursts, 'même tirage, même son')
  assert.notDeepEqual(crackleBursts(crackle, 1), bursts)
})
