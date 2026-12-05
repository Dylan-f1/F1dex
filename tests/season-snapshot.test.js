import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RELIEF } from '../lib/relief-data.js'
import { SEASON_SNAPSHOT } from '../lib/season-snapshot.js'

const { calendar, teams } = SEASON_SNAPSHOT

test('la copie de secours contient les 24 Grands Prix, dans l’ordre', () => {
  assert.equal(calendar.length, 24)
  assert.equal(new Set(calendar.map((race) => race.sessionKey)).size, 24)
  calendar.forEach((race, index) => {
    assert.ok(race.circuit && race.country && race.date.startsWith(String(SEASON_SNAPSHOT.year)), race.circuit)
    if (index > 0) assert.ok(race.date > calendar[index - 1].date)
  })
})

test('chaque circuit de la copie a son relief : la conduite y reste complète', () => {
  for (const race of calendar) assert.ok(RELIEF[race.circuitKey], race.circuit)
})

test('la copie de secours contient les dix écuries et leurs pilotes', () => {
  assert.equal(teams.length, 10)
  for (const team of teams) {
    assert.match(team.colour, /^#[0-9a-f]{6}$/i, team.name)
    assert.ok(team.drivers.length >= 2, team.name)
    for (const driver of team.drivers) assert.ok(driver.code && driver.lastName && driver.number > 0, team.name)
  }
})
