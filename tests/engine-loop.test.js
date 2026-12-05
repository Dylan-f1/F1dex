import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOOP_CYCLES, LOOP_LEVEL, LOOP_RPMS, LOOP_SAMPLE_RATE, engineLoop, engineLoops, loopWeights } from '../lib/engine-loop.js'

const RATE = LOOP_SAMPLE_RATE
const loops = LOOP_RPMS.map((rpm) => engineLoop(rpm, RATE))
const level = (samples) => Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)

// Force d'une fréquence dans le signal (algorithme de Goertzel).
function strength(samples, frequency) {
  const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / RATE)
  let a = 0
  let b = 0
  for (const value of samples) [a, b] = [value + coefficient * a - b, a]
  return Math.sqrt(Math.max(0, a * a + b * b - coefficient * a * b)) / samples.length
}

test('chaque boucle contient le même nombre de cycles moteur', () => {
  LOOP_RPMS.forEach((rpm, index) => {
    assert.equal(loops[index].length, Math.round((LOOP_CYCLES * 120 * RATE) / rpm))
  })
})

test('les trois boucles ont le même volume, sans saturer', () => {
  for (const samples of loops) {
    assert.ok(Math.abs(level(samples) - LOOP_LEVEL) < 0.02, String(level(samples)))
    assert.ok(samples.every((value) => Math.abs(value) < 1))
  }
})

test('la note des explosions domine : trois par tour de vilebrequin', () => {
  LOOP_RPMS.forEach((rpm, index) => {
    const firing = (rpm / 60) * 3
    const note = strength(loops[index], firing)
    assert.ok(note > 4 * strength(loops[index], firing * 1.29), `${rpm}`)
  })
})

test('la boucle se raccorde : pas de claquement entre la fin et le début', () => {
  for (const samples of loops) {
    let widest = 0
    for (let i = 1; i < samples.length; i += 1) widest = Math.max(widest, Math.abs(samples[i] - samples[i - 1]))
    assert.ok(Math.abs(samples[0] - samples.at(-1)) <= widest)
  }
})

test('le calcul est toujours le même, et fait une seule fois pour le son', () => {
  assert.deepEqual(engineLoop(LOOP_RPMS[1], RATE), loops[1])
  assert.equal(engineLoops(), engineLoops())
  assert.deepEqual(engineLoops()[2].samples, loops[2])
})

test('le fondu entre boucles est complet et continu', () => {
  assert.deepEqual(loopWeights(5000), [1, 0, 0])
  assert.deepEqual(loopWeights(13000), [0, 0, 1])
  LOOP_RPMS.forEach((rpm, index) => assert.ok(loopWeights(rpm)[index] > 0.999))
  for (let rpm = 5000; rpm < 13000; rpm += 50) {
    const [now, next] = [loopWeights(rpm), loopWeights(rpm + 50)]
    assert.ok(Math.abs(now.reduce((sum, value) => sum + value, 0) - 1) < 1e-9)
    now.forEach((value, index) => assert.ok(Math.abs(next[index] - value) < 0.05, `${rpm}`))
  }
})
