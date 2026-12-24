// Tranche 5, étape 1 : `stepCar` (lib/car-physics.js) contre son portage Rust (`pas_voiture`, WASM livré), en boucle
// ouverte : même état et mêmes entrées des deux côtés, un pas, comparaison champ par champ.
// Tolérance écrite avant le code (docs/SPEC-MOTEUR.md, « Tranche 5 ») : |Δ| ≤ 1e-9 · max(1, |valeur|), rapport identique.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { createCarState, stepCar, SURFACES } from '../lib/car-physics.js'

const WASM = new URL('../public/moteur/paddock_noyau_bg.wasm', import.meta.url)
const skip = !existsSync(WASM) && 'WASM absent : npm run moteur'
const CHAMPS = ['x', 'z', 'heading', 'u', 'v', 'r', 'steer', 'gear', 'rpm', 'shift', 'fx', 'side', 'brakePedal']
const ASSISTS = ['high', 'normal', 'off']
export const TOLERANCE = 1e-9

async function noyau() {
  const glue = await import('../lib/moteur/paddock_noyau.js')
  glue.initSync({ module: readFileSync(WASM) })
  return glue
}

// Petit générateur déterministe (mulberry32) : le test est reproductible.
function hasard(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function compare(glue, car, input, surface, dt, ground, stats, label) {
  const js = stepCar(car, input, surface, dt, ground)
  const etat = Float64Array.from(CHAMPS.map((champ) => car[champ] ?? 0))
  const entrees = Float64Array.from([
    input.throttle ?? 0, input.brake ?? 0, input.steer ?? 0, Math.max(0, ASSISTS.indexOf(input.assist)),
    surface.grip, surface.drag, surface.rolling, surface.tyre ?? 1,
    ground?.forward ?? 0, ground?.left ?? 0, ground?.load ?? 1,
  ])
  const rust = glue.pas_voiture(etat, entrees, dt)
  CHAMPS.forEach((champ, index) => {
    const a = js[champ]
    const b = rust[index]
    const ecart = Math.abs(a - b) / Math.max(1, Math.abs(a))
    stats.max = Math.max(stats.max, ecart)
    if (ecart > 0) stats.differents += 1
    stats.champs += 1
    if (champ === 'gear') assert.equal(b, a, `${label} : rapport`)
    assert.ok(ecart <= TOLERANCE, `${label} : ${champ} JS ${a} Rust ${b} (écart relatif ${ecart})`)
  })
  return js
}

test('stepCar : un pas identique en Rust sur 60 000 états tirés au hasard (toutes aides, surfaces, pentes, marche arrière)', { skip }, async () => {
  const glue = await noyau()
  const random = hasard(20261217)
  const stats = { max: 0, differents: 0, champs: 0 }
  const surfaces = Object.values(SURFACES)
  for (let n = 0; n < 60000; n += 1) {
    const speed = random() < 0.1 ? 0 : random() * 95 - (random() < 0.05 ? 8 : 0)
    const car = {
      ...createCarState({ x: random() * 2000 - 1000, z: random() * 2000 - 1000, heading: random() * 8 - 4 }),
      u: speed, v: (random() - 0.5) * 14, r: (random() - 0.5) * 3, steer: random() * 2 - 1,
      gear: 1 + Math.floor(random() * 8), rpm: 5000 + random() * 8000, shift: random() < 0.2 ? random() * 0.08 : 0,
      fx: (random() - 0.5) * 20000, side: (random() - 0.5) * 20000, brakePedal: random(),
    }
    const input = {
      throttle: random() < 0.3 ? 0 : random() < 0.5 ? 1 : random(), brake: random() < 0.6 ? 0 : random(),
      steer: random() < 0.3 ? 0 : random() * 2.4 - 1.2, assist: ASSISTS[Math.floor(random() * 3)],
    }
    const base = surfaces[Math.floor(random() * 4)]
    const surface = { ...base, tyre: random() < 0.2 ? 1 : 0.7 + random() * 0.4 }
    const ground = random() < 0.4 ? undefined : { forward: (random() - 0.5) * 0.2, left: (random() - 0.5) * 0.1, load: 0.55 + random() * 1.15 }
    const dt = random() < 0.5 ? 1 / 240 : (random() * 1) / 120
    compare(glue, car, input, surface, dt, ground, stats, `état ${n}`)
  }
  assert.ok(stats.max <= TOLERANCE)
  console.log(`# stepCar (60 000 pas) : écart relatif max ${stats.max.toExponential(2)}, ${stats.differents} champs sur ${stats.champs} champs qui diffèrent d’un bit`)
})
