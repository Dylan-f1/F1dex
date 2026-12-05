import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync } from 'node:fs'
import { ENGINE_SOUND, pickSound } from '../lib/engine-sound.js'
import { REAL_BLEND, REAL_LOOPS, REAL_PITCH, REAL_RATE, pickPitch, realRate, realWeights } from '../lib/real-engine.js'

test('la version 3 se choisit par l’adresse, la version 2 reste celle par défaut', () => {
  assert.equal(pickSound('?son=3'), '3')
  assert.equal(pickSound(''), '2')
})

test('les fichiers de l’essai existent là où le jeu les cherche', () => {
  for (const { url } of REAL_LOOPS) assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), url)
})

test('les deux boucles couvrent tout le régime du jeu sans sortir de la plage de lecture', () => {
  const { idleRpm, revLimit } = ENGINE_SOUND
  for (let rpm = idleRpm; rpm <= revLimit; rpm += 250) {
    const [low, high] = realWeights(rpm)
    // la boucle qui domine joue dans sa plage : pas de timbre déplacé
    const [dominant, ref] = low >= high ? [low, REAL_LOOPS[0].rpm] : [high, REAL_LOOPS[1].rpm]
    assert.ok(dominant >= 0.5)
    const unclamped = rpm / ref
    assert.ok(unclamped >= REAL_RATE.min - 1e-9 && unclamped <= REAL_RATE.max + 1e-9, `${rpm} tr/min : vitesse ${unclamped.toFixed(2)}`)
  }
})

test('le fondu entre les boucles : somme 1, la basse seule en bas, la haute seule en haut', () => {
  assert.ok(REAL_BLEND[0] < REAL_BLEND[1])
  assert.deepEqual(realWeights(ENGINE_SOUND.idleRpm), [1, 0])
  assert.deepEqual(realWeights(ENGINE_SOUND.revLimit), [0, 1])
  for (const rpm of [7000, 7812, 8000, 8200, 8500, 9000]) {
    const [low, high] = realWeights(rpm)
    assert.ok(Math.abs(low + high - 1) < 1e-9)
    assert.ok(low >= 0 && high >= 0)
  }
})

test('la vitesse de lecture suit le régime, bornée, et la hauteur d’ensemble la multiplie', () => {
  assert.equal(realRate(5000, 5000), 1)
  assert.equal(realRate(6000, 5000), 1.2)
  assert.equal(realRate(50000, 5000), REAL_RATE.max)
  assert.equal(realRate(100, 5000), REAL_RATE.min)
  assert.equal(realRate(5000, 5000, 1.5), 1.5)
})

test('la hauteur d’ensemble vient de l’adresse, bornée, sinon neutre', () => {
  assert.equal(pickPitch(''), REAL_PITCH.default)
  assert.equal(pickPitch('?son=3&ton=1.5'), 1.5)
  assert.equal(pickPitch('?ton=99'), REAL_PITCH.max)
  assert.equal(pickPitch('?ton=0.01'), REAL_PITCH.min)
  assert.equal(pickPitch('?ton=abc'), REAL_PITCH.default)
  assert.equal(pickPitch('?ton=-2'), REAL_PITCH.default)
})
