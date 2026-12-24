// Réglages d'essai de performance (lib/perf.js) et plafond de résolution adaptatif (lib/pixel-budget.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { PERF_DEFAULT, PERF_FLAGS, perfFlags } from '../lib/perf.js'
import { PIXEL_BUDGET, createPixelBudget, pixelSteps } from '../lib/pixel-budget.js'

test('perf : sans paramètre, les réglages par défaut', () => {
  assert.deepEqual([...perfFlags('')], PERF_DEFAULT)
  assert.deepEqual([...perfFlags('?decor=bakou')], PERF_DEFAULT)
  assert.deepEqual([...perfFlags('', ['compile'])], ['compile'])
})

test('perf : ?perf=none éteint tout, une liste allume exactement ce qu’elle nomme, le reste est ignoré', () => {
  assert.equal(perfFlags('?perf=none').size, 0)
  assert.equal(perfFlags('?perf=').size, 0)
  assert.deepEqual([...perfFlags('?perf=compile,pixels')].sort(), ['compile', 'pixels'])
  assert.deepEqual([...perfFlags('?perf=compile,inconnu')], ['compile'])
  for (const name of PERF_FLAGS) assert.ok(perfFlags(`?perf=${name}`).has(name))
})

test('pixels : crans utilisables selon l’écran', () => {
  assert.deepEqual(pixelSteps(3), [2, 1.5, 1.25, 1])
  assert.deepEqual(pixelSteps(2), [2, 1.5, 1.25, 1])
  assert.deepEqual(pixelSteps(1.5), [1.5, 1.25, 1])
  assert.deepEqual(pixelSteps(1), [1])
})

test('pixels : descend d’un cran par fenêtre trop lente, jamais plus bas que le dernier, ne remonte pas', () => {
  const budget = createPixelBudget(3)
  assert.equal(budget.ratio, 2)
  const window = (dt) => {
    let change = null
    for (let i = 0; i < PIXEL_BUDGET.frames; i += 1) change = budget.push(dt) ?? change
    return change
  }
  assert.equal(window(16), null, 'sous le budget : rien ne change')
  assert.equal(window(30), 1.5)
  assert.equal(window(30), 1.25)
  assert.equal(window(30), 1)
  assert.equal(window(30), null, 'dernier cran atteint')
  assert.equal(budget.ratio, 1)
  assert.equal(window(5), null, 'ne remonte pas')
  assert.equal(budget.ratio, 1)
})

test('pixels : une image très longue (onglet caché) n’est pas une mesure', () => {
  const budget = createPixelBudget(3)
  let change = null
  for (let i = 0; i < PIXEL_BUDGET.frames * 3; i += 1) change = budget.push(i % 10 === 0 ? 5000 : 16) ?? change
  assert.equal(change, null)
  assert.equal(budget.ratio, 2)
})

test('pixels : un écran à rapport 1 n’a qu’un cran (rien à baisser)', () => {
  const budget = createPixelBudget(1)
  let change = null
  for (let i = 0; i < PIXEL_BUDGET.frames * 2; i += 1) change = budget.push(40) ?? change
  assert.equal(change, null)
})
