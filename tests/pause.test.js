import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONFIRM_ITEMS, initialPause, isPaused, MENU, PAUSE_ITEMS, PAUSE_POLICY, pauseStep, QUIT_SESSION, raceInProgress } from '../lib/pause.js'

const hud = (race, phase = 'racing') => ({ phase, race: { total: 5, finished: false, ...race } })
const RACING = hud({})
const FREE = hud({ total: 0 })
const apply = (state, action, ctx) => pauseStep(state, action, ctx)

test('au départ : ni pause ni menu', () => {
  const state = initialPause()
  assert.equal(isPaused(state), false)
  assert.equal(state.menu, null)
})

test('P et le bouton pause ouvrent le menu et figent le jeu, puis le referment', () => {
  const opened = apply(initialPause(), { type: 'toggle' }).state
  assert.equal(opened.menu, MENU.pause)
  assert.equal(isPaused(opened), true)
  const closed = apply(opened, { type: 'toggle' }).state
  assert.equal(closed.menu, null)
  assert.equal(isPaused(closed), false)
})

test('la pause est un drapeau à part : la règle seule décide si le menu fige le jeu', () => {
  const live = { freezeOnMenu: false }
  const opened = apply(initialPause(), { type: 'toggle' }, { policy: live }).state
  assert.equal(opened.menu, MENU.pause)
  assert.equal(isPaused(opened), false) // menu ouvert, jeu qui continue (session à plusieurs, plus tard)
  assert.equal(PAUSE_POLICY.freezeOnMenu, true) // en solo, le menu fige
})

test('Échap : ouvre, remonte d\u2019un écran, referme depuis le menu principal', () => {
  let state = apply(initialPause(), { type: 'escape' }).state
  assert.equal(state.menu, MENU.pause)
  state = apply(state, { type: 'pick', item: 'options' }).state
  assert.equal(state.menu, MENU.options)
  assert.equal(isPaused(state), true)
  state = apply(state, { type: 'escape' }).state
  assert.equal(state.menu, MENU.pause)
  state = apply(state, { type: 'escape' }).state
  assert.equal(state.menu, null)
  assert.equal(isPaused(state), false)
})

test('les flèches parcourent Reprendre, Options, Quitter sans boucler', () => {
  let state = apply(initialPause(), { type: 'toggle' }).state
  assert.equal(PAUSE_ITEMS[state.index], 'resume')
  state = apply(state, { type: 'move', delta: -1 }).state
  assert.equal(state.index, 0)
  state = apply(state, { type: 'move', delta: 1 }).state
  state = apply(state, { type: 'move', delta: 1 }).state
  state = apply(state, { type: 'move', delta: 1 }).state
  assert.equal(PAUSE_ITEMS[state.index], 'quit')
})

test('Reprendre referme le menu et relance le jeu', () => {
  const state = apply(initialPause(), { type: 'toggle' }).state
  const result = apply(state, { type: 'pick', item: 'resume' })
  assert.equal(result.state.menu, null)
  assert.equal(isPaused(result.state), false)
  assert.equal(result.effect, null)
})

test('quitter en roulage libre : l\u2019action nommée part tout de suite, sans confirmation', () => {
  const state = apply(initialPause(), { type: 'toggle' }).state
  const result = apply(state, { type: 'pick', item: 'quit' }, { hud: FREE })
  assert.equal(result.effect, QUIT_SESSION)
  assert.equal(result.state.menu, null)
  assert.equal(isPaused(result.state), false)
})

test('quitter pendant une course demande confirmation dans l\u2019interface', () => {
  const state = apply(initialPause(), { type: 'toggle' }).state
  const asked = apply(state, { type: 'pick', item: 'quit' }, { hud: RACING })
  assert.equal(asked.effect, null)
  assert.equal(asked.state.menu, MENU.confirmQuit)
  assert.equal(isPaused(asked.state), true)
  assert.equal(CONFIRM_ITEMS[asked.state.index], 'continue') // choix par défaut : ne pas quitter
  const confirmed = apply(asked.state, { type: 'pick', item: 'quit' }, { hud: RACING })
  assert.equal(confirmed.effect, QUIT_SESSION)
  assert.equal(confirmed.state.menu, null)
})

test('la confirmation : Continuer et Échap ramènent sans quitter', () => {
  const asked = apply(apply(initialPause(), { type: 'toggle' }).state, { type: 'pick', item: 'quit' }, { hud: RACING }).state
  assert.equal(apply(asked, { type: 'pick', item: 'continue' }).state.menu, null)
  const back = apply(asked, { type: 'escape' })
  assert.equal(back.state.menu, MENU.pause)
  assert.equal(back.effect, null)
})

test('un bouton « Quitter » du tableau de bord suit la même règle, menu fermé ou non', () => {
  const asked = apply(initialPause(), { type: 'quit' }, { hud: RACING })
  assert.equal(asked.state.menu, MENU.confirmQuit)
  assert.equal(isPaused(asked.state), true)
  assert.equal(asked.effect, null)
  const direct = apply(initialPause(), { type: 'quit' }, { hud: FREE })
  assert.equal(direct.effect, QUIT_SESSION)
})

test('une course finie, ou qui n\u2019est pas partie, se quitte sans confirmation', () => {
  assert.equal(raceInProgress(hud({ finished: true })), false)
  assert.equal(raceInProgress(hud({}, 'lights')), false)
  assert.equal(raceInProgress(hud({ total: 0 })), false)
  assert.equal(raceInProgress(null), false)
  assert.equal(raceInProgress(RACING), true)
  assert.equal(apply(initialPause(), { type: 'quit' }, { hud: hud({ finished: true }) }).effect, QUIT_SESSION)
})

test('la remise à zéro (la session s\u2019arrête) ferme tout et défige', () => {
  const asked = apply(initialPause(), { type: 'quit' }, { hud: RACING }).state
  const state = apply(asked, { type: 'reset' }).state
  assert.deepEqual(state, initialPause())
})

test('actions ignorées quand le menu est fermé', () => {
  const state = initialPause()
  assert.equal(apply(state, { type: 'move', delta: 1 }).state, state)
  assert.equal(apply(state, { type: 'pick', item: 'quit' }).state, state)
  assert.equal(apply(state, { type: 'back' }).state, state)
})
