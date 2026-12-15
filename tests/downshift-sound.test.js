import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BLIP_LENGTH,
  TURBO_SHIFTS,
  createLiftDetector,
  crackleBursts,
  downshiftBlip,
  maxStep,
  popEnvelope,
  shiftNoise,
} from '../lib/downshift-sound.js'
import { seededRandom } from '../lib/noise.js'

const RATE = 48000
const sampled = (f, from, to) => Array.from({ length: Math.round((to - from) * RATE) + 1 }, (_, i) => f(from + i / RATE))

test('le coup de gaz part de 0, finit à 0 et ne fait aucune marche', () => {
  const curve = sampled((t) => downshiftBlip(t), 0, BLIP_LENGTH + 0.01)
  assert.equal(curve[0], 0)
  assert.equal(curve.at(-1), 0)
  assert.equal(Math.max(...curve), 1)
  // Montée en cosinus sur 30 ms : au plus ~0,3 % par échantillon.
  assert.ok(maxStep(curve) < 0.003, `${maxStep(curve)}`)
  assert.ok(BLIP_LENGTH < 0.2, 'plus court que l’écart entre deux rétrogradages (0,17 s au freinage)')
})

test('deux rétrogradages rapprochés : le coup de gaz ne retombe pas à zéro entre les deux', () => {
  const at = 0.05 // le second arrive en plein coup de gaz
  const carry = downshiftBlip(at)
  const second = sampled((t) => downshiftBlip(t, carry), 0, 0.05)
  assert.ok(Math.abs(second[0] - carry) < 1e-9)
  assert.ok(Math.min(...second) > 0.2)
  assert.ok(maxStep(second) < 0.003)
})

test('l’enveloppe d’un claquement monte en douceur et finit exactement à 0', () => {
  const curve = sampled((t) => popEnvelope(t, 0.008, 0.042), 0, 0.05)
  assert.equal(curve[0], 0)
  assert.equal(popEnvelope(0.042, 0.008, 0.042), 0)
  assert.ok(Math.abs(popEnvelope(0.008, 0.008, 0.042) - 1) < 1e-9)
  assert.ok(maxStep(curve) < 0.005, 'au plus 0,5 % par échantillon')
})

test('les bruits de rapport partent de 0, finissent à 0 et restent bornés', () => {
  for (const kind of ['up', 'down', 'lift']) {
    const samples = shiftNoise(kind, RATE)
    assert.ok(samples, kind)
    assert.equal(samples[0], 0)
    assert.equal(Math.abs(samples.at(-1)), 0)
    assert.ok(samples.every((value) => Number.isFinite(value) && Math.abs(value) < 1), kind)
  }
  assert.equal(shiftNoise('inconnu', RATE), null)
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
  for (let take = 0; take < 4; take += 1) {
    const samples = shiftNoise('down', RATE, take)
    assert.ok(maxStep(samples) < 0.4 * old, `${take} : ${maxStep(samples)} contre ${old}`)
  }
})

test('le rétrogradage et le lever de pied ont leur bruit de turbo, non vide', () => {
  for (const kind of ['down', 'lift']) assert.ok(shiftNoise(kind, RATE).length > 0.2 * RATE, kind)
})

test('le sifflement du turbo dure 0,3 s (rétrogradage) et 0,5 s (lever de pied), et retombe à 0 sans marche', () => {
  for (const [kind, length] of [['down', 0.3], ['lift', 0.5]]) {
    const samples = shiftNoise(kind, RATE)
    assert.ok(samples.length / RATE >= length && samples.length / RATE < length + 0.1, `${kind} : ${samples.length / RATE} s`)
    assert.equal(Math.abs(samples[0]), 0)
    assert.equal(Math.abs(samples.at(-1)), 0)
    // Les dernières millisecondes sont du silence : aucun bruit coupé net.
    assert.ok(Math.max(...samples.subarray(samples.length - 48).map(Math.abs)) < 0.01, kind)
    assert.ok(Math.max(...samples.map(Math.abs)) < 0.5, 'discret : bien en dessous du moteur')
  }
})

test('pas plus de saut d’échantillon que 1,5 fois le bruit de la montée de rapport, chaque tirage', () => {
  const up = maxStep(shiftNoise('up', RATE))
  for (const kind of ['down', 'lift']) {
    for (let take = 0; take < 4; take += 1) {
      const step = maxStep(shiftNoise(kind, RATE, take))
      assert.ok(step < 1.5 * up, `${kind} ${take} : ${step} contre ${up}`)
    }
  }
})

test('le tirage varie d’un rapport à l’autre mais reste le même d’une partie à l’autre', () => {
  const first = shiftNoise('down', RATE, 0)
  assert.deepEqual(shiftNoise('down', RATE, 0), first)
  assert.notDeepEqual(shiftNoise('down', RATE, 1), first)
})

test('les claquements sont dans leur fenêtre, graves et courts, du plus fort au plus faible', () => {
  for (const kind of ['down', 'lift']) {
    const { crackle } = TURBO_SHIFTS[kind]
    const bursts = crackleBursts(crackle, 0, kind)
    assert.equal(bursts.length, crackle.count)
    for (const [start] of bursts) assert.ok(start >= crackle.from - 0.01 && start <= crackle.to + 0.01)
    assert.deepEqual(crackleBursts(crackle, 0, kind), bursts, 'même tirage, même son')
    assert.notDeepEqual(crackleBursts(crackle, 1, kind), bursts)
    assert.ok(crackle.band <= 700 && crackle.length <= 0.02 && crackle.count <= 3, 'plus graves et plus courts que des pétarades de V8')
    assert.ok(crackle.attack >= 0.008, 'montée d’au moins 8 ms comme le claquement corrigé : 3 ms était la cause du clic')
  }
})

test('le lever de pied se détecte une seule fois, seulement après des gaz tenus, en roulant, sans rafale', () => {
  const dt = 1 / 60
  const hold = (lift, throttle, seconds, speed = 60) => {
    let fired = 0
    for (let i = 0; i < Math.round(seconds / dt); i += 1) if (lift(throttle, speed, dt)) fired += 1
    return fired
  }
  const lift = createLiftDetector()
  assert.equal(hold(lift, 0, 2), 0, 'jamais de gaz ouverts : rien à lever')
  assert.equal(hold(lift, 1, 0.6), 0)
  assert.equal(hold(lift, 0.5, 0.1), 0, 'gaz à demi levés : pas encore')
  assert.equal(lift(0.1, 60, dt), true, 'gaz tenus 0,6 s puis presque fermés')
  assert.equal(hold(lift, 0, 1), 0, 'une seule fois')

  // Petits appuis au clavier (gaz tout ou rien) en virage : aucun sifflement.
  const tap = createLiftDetector()
  let fired = 0
  for (let i = 0; i < 10; i += 1) fired += hold(tap, 1, 0.2) + hold(tap, 0, 0.3)
  assert.equal(fired, 0, 'appuis de 0,2 s : le turbo n’a pas eu le temps de monter')

  // Appuis longs mais rapprochés : pas plus d'un sifflement par 0,6 s.
  const close = createLiftDetector()
  fired = hold(close, 1, 0.5) + hold(close, 0, 0.2)
  assert.equal(fired, 1)
  fired = hold(close, 1, 0.36) + hold(close, 0, 0.1)
  assert.equal(fired, 0, 'moins de 0,6 s depuis le dernier')
  assert.equal(hold(close, 1, 0.5) + hold(close, 0, 0.2), 1, 'plus de 0,6 s : de nouveau possible')

  // À l'arrêt ou presque, aucun sifflement.
  const slow = createLiftDetector()
  assert.equal(hold(slow, 1, 1, 2) + hold(slow, 0, 1, 2), 0)
})
