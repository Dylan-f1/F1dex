// Relief propre au circuit (lib/terrain.js) : la distance passée à `lift` est toujours celle du point de la piste le plus
// proche, plafonnée à TERRAIN.blend. Avant le 2026-12-17, une boucle sur les points grossiers la recalculait pour les
// mailles lointaines, puis la ramenait à TERRAIN.blend au moins : elle redonnait toujours cette même valeur. Ce test
// refait l'ancien calcul et le compare à la distance, maille par maille, sur la grille de Bakou (seul circuit à `relief`).
import test from 'node:test'
import assert from 'node:assert/strict'
import { TERRAIN, getTerrain } from '../lib/terrain.js'
import { circuitOptions } from '../lib/circuit-setting.js'
import { loadCircuit, withDecor } from './helpers/circuit.js'

const COARSE_STEP = 16

test('relief du circuit : l’ancienne boucle sur les points grossiers redonnait toujours la distance', () => {
  withDecor('bakou', () => {
    const track = loadCircuit('bakou')
    assert.ok(circuitOptions(track)?.relief, 'Bakou déclare un relief')
    const terrain = getTerrain(track)
    const { points } = track
    const coarse = points.filter((_, index) => index % COARSE_STEP === 0)
    const blend2 = TERRAIN.blend ** 2
    let far = 0
    let checked = 0
    for (let row = 0; row < terrain.rows; row += 3) {
      for (let column = 0; column < terrain.columns; column += 3) {
        const x = terrain.minX + column * terrain.cell
        const z = terrain.minZ + row * terrain.cell
        let squared = blend2
        let nearest = -1
        points.forEach((point, index) => {
          const dx = point.x - x
          const dz = point.z - z
          const value = dx * dx + dz * dz
          if (value < squared) {
            squared = value
            nearest = index
          }
        })
        const distance = Math.sqrt(squared)
        // L'ancien calcul, tel qu'il était écrit.
        let reach = distance
        if (nearest < 0) for (const spot of coarse) reach = Math.min(reach, Math.hypot(spot.x - x, spot.z - z))
        const before = nearest < 0 ? Math.max(reach, TERRAIN.blend) : distance
        assert.equal(before, distance, `maille ${column},${row}`)
        if (nearest < 0) far += 1
        checked += 1
      }
    }
    assert.ok(far > 1000, `assez de mailles lointaines contrôlées (${far})`)
    assert.ok(checked > far, 'des mailles proches aussi')
  })
})

test('relief du circuit : une cuvette (bowl) n’agit pas, comme avant le retrait de la boucle', () => {
  // La distance passée à `lift` ne dépasse jamais TERRAIN.blend (100 m) alors que la cuvette ne monte qu'à partir de
  // TERRAIN.flat (140 m) : elle vaut 0 partout. Constat laissé à Dylan (rapport du chantier perf), non corrigé ici.
  assert.ok(TERRAIN.blend < TERRAIN.flat)
})
