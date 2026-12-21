import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DIAL, deltaView, dialTicks, hasSeasonChoice, loadingPhase, progressSegments, SEASONS, sectorBar, speedFraction, wearSegments } from '../lib/dashboard.js'
import { SEASON_YEAR } from '../lib/constants.js'
import { TYRE_WEAR } from '../lib/tyres.js'

test('le cadran suit la vitesse et ne dépasse jamais l’arc', () => {
  assert.equal(speedFraction(0), 0)
  assert.equal(speedFraction(DIAL.max / 2), 0.5)
  assert.equal(speedFraction(DIAL.max), 1)
  assert.equal(speedFraction(500), 1)
  assert.equal(speedFraction(-20), 0)
  assert.equal(speedFraction(Number.NaN), 0)
})

test('huit graduations de 0 à 350 km/h, la première au début de l’arc et la dernière à la fin', () => {
  const ticks = dialTicks()
  assert.equal(ticks.length, 8)
  assert.equal(ticks[0], 0)
  assert.equal(ticks.at(-1), 1)
})

test('l’usure s’affiche sur dix segments, le jaune commence au seuil d’effondrement des pneus', () => {
  assert.deepEqual(wearSegments(0.04), { total: 10, on: 0, hotFrom: 7 })
  assert.equal(wearSegments(0.78).on, 8)
  assert.equal(wearSegments(1).on, 10)
  assert.equal(wearSegments(2).on, 10)
  assert.equal(wearSegments(-1).on, 0)
  assert.equal(wearSegments(Number.NaN).on, 0)
  assert.equal(wearSegments(0).hotFrom / 10, TYRE_WEAR.cliffFrom)
})

test('la barre d’avancement d’un arrêt n’a jamais de segment jaune', () => {
  const half = progressSegments(0.45)
  assert.equal(half.on, 9)
  assert.ok(half.hotFrom >= half.total)
  assert.equal(progressSegments(3).on, 20)
})

test('une barre de secteur est violette seulement si c’est le meilleur secteur', () => {
  assert.equal(sectorBar({ time: null, fresh: false, best: false }), 'empty')
  assert.equal(sectorBar({ time: 24.1, fresh: true, best: true }), 'best')
  assert.equal(sectorBar({ time: 31, fresh: true, best: false }), 'done')
  assert.equal(sectorBar({ time: 31, fresh: false, best: false }), 'last')
})

test('l’écart est violet seulement quand il est négatif (plus vite que le meilleur tour)', () => {
  assert.deepEqual(deltaView(-0.214), { tone: 'best', arrow: '▼', text: '0.214' })
  assert.deepEqual(deltaView(0.412), { tone: 'plain', arrow: '▲', text: '+0.412' })
  assert.equal(deltaView(null).text, '–')
  assert.equal(deltaView(null).tone, 'none')
  assert.equal(deltaView(Number.NaN).tone, 'none')
})

test('une seule saison est proposée tant que les données d’une autre ne sont pas branchées', () => {
  assert.deepEqual(SEASONS, [SEASON_YEAR])
  assert.equal(hasSeasonChoice(), false)
  assert.equal(hasSeasonChoice([2024, 2025]), true)
})

test('le feu vert n\u2019apparait que apres une attente, jamais pour une erreur', () => {
  assert.equal(loadingPhase('none', 'loading'), 'wait')
  assert.equal(loadingPhase('wait', 'ready'), 'go')
  assert.equal(loadingPhase('wait', 'unavailable'), 'none')
  assert.equal(loadingPhase('none', 'ready'), 'none')
  assert.equal(loadingPhase('go', 'loading'), 'wait')
})
