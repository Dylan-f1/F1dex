// Boucles de moteur calculées au démarrage du son (module pur, testé), aucun enregistrement : chaque explosion envoie
// une onde dans un échappement qui résonne à des fréquences fixes. Les trois boucles couvrent chacune une plage de
// régime ; elles comptent le même nombre de cycles et partent ensemble, accélérées selon le régime : leurs explosions
// restent superposées et on passe de l'une à l'autre sans battement.

import { seededRandom } from './noise.js'

export const LOOP_RPMS = [6000, 9000, 12000] // tr/min auxquels les boucles sont calculées
export const LOOP_CYCLES = 60 // cycles moteur (deux tours de vilebrequin chacun) : assez long pour ne pas sonner répété
export const LOOP_LEVEL = 0.28 // niveau efficace commun aux trois boucles
// Échantillonnage des boucles, indépendant de celui de l'appareil : assez pour un son qui ne dépasse pas 6 kHz.
export const LOOP_SAMPLE_RATE = 24000
const FIRINGS = 6 // V6 quatre temps : six explosions par cycle
const SEED = 2025

// Chaque cylindre souffle un peu différemment : c'est ce déséquilibre qui donne le grondement sous la note.
const CYLINDERS = [1, 0.74, 0.93, 0.68, 0.88, 0.8]
const JITTER = { level: 0.14, time: 0.025 } // variation d'une explosion à l'autre : volume, instant (part de l'écart)
const NOISE = 0.55 // part de souffle dans chaque onde
// Résonances de l'échappement : fréquence (Hz), finesse, volume. Elles ne bougent pas quand le régime change.
const EXHAUST = [
  { frequency: 240, q: 2.2, gain: 1.5 },
  { frequency: 640, q: 3.5, gain: 2.1 },
  { frequency: 1380, q: 4.5, gain: 1.7 },
  { frequency: 2900, q: 3.5, gain: 0.9 },
]
const DIRECT = 0.35 // part de l'onde entendue sans résonance

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Suite des ondes d'explosion, périodique : ce qui dépasse la fin revient au début.
function excitation(length, interval, random) {
  const wave = new Float64Array(length)
  const reach = Math.ceil(interval * 1.6)
  for (let firing = 0; firing < LOOP_CYCLES * FIRINGS; firing += 1) {
    const level = CYLINDERS[firing % FIRINGS] * (1 + (random() - 0.5) * 2 * JITTER.level)
    const from = (firing + (random() - 0.5) * 2 * JITTER.time) * interval
    const first = Math.ceil(from)
    for (let sample = first; sample < from + reach; sample += 1) {
      const x = (sample - from) / interval // 1 = écart entre deux explosions
      const push = Math.exp(-6 * x) * (1 - Math.exp(-45 * x))
      const hiss = (random() * 2 - 1) * Math.exp(-4 * x) * NOISE
      wave[((sample % length) + length) % length] += level * (push + hiss * (1 - Math.exp(-45 * x)))
    }
  }
  return wave
}

// Filtre passe-bande (formules de R. Bristow-Johnson, gain 1 au centre), ajouté à `out`. Deux tours de la boucle :
// le premier met le filtre en régime, le second est gardé, ainsi la fin se raccorde au début.
function resonate(wave, out, { frequency, q, gain }, sampleRate) {
  const omega = (2 * Math.PI * frequency) / sampleRate
  const alpha = Math.sin(omega) / (2 * q)
  const a0 = 1 + alpha
  const b0 = alpha / a0
  const a1 = (-2 * Math.cos(omega)) / a0
  const a2 = (1 - alpha) / a0
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let pass = 0; pass < 2; pass += 1) {
    for (let sample = 0; sample < wave.length; sample += 1) {
      const x = wave[sample]
      const y = b0 * (x - x2) - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      if (pass === 1) out[sample] += gain * y
    }
  }
}

// Échantillons d'une boucle au régime `rpm` : lue à la vitesse rpm / LOOP_RPMS, elle sonne à ce régime.
export function engineLoop(rpm, sampleRate) {
  const length = Math.round((LOOP_CYCLES * 120 * sampleRate) / rpm)
  const interval = length / (LOOP_CYCLES * FIRINGS)
  const wave = excitation(length, interval, seededRandom(SEED))
  const out = Float64Array.from(wave, (value) => value * DIRECT)
  for (const resonance of EXHAUST) resonate(wave, out, resonance, sampleRate)

  const mean = out.reduce((sum, value) => sum + value, 0) / length
  const spread = Math.sqrt(out.reduce((sum, value) => sum + (value - mean) ** 2, 0) / length) || 1
  // Écrêtage doux (grain d'échappement), puis mise au niveau commun.
  const shaped = Float64Array.from(out, (value) => Math.tanh((value - mean) / (2 * spread)))
  const level = Math.sqrt(shaped.reduce((sum, value) => sum + value * value, 0) / length) || 1
  return Float32Array.from(shaped, (value) => clamp((value * LOOP_LEVEL) / level, -1, 1))
}

let prepared = null

// Les trois boucles, calculées une seule fois (pendant le temps libre avant la conduite, sinon au premier son).
export function engineLoops() {
  prepared ??= LOOP_RPMS.map((rpm) => ({ rpm, sampleRate: LOOP_SAMPLE_RATE, samples: engineLoop(rpm, LOOP_SAMPLE_RATE) }))
  return prepared
}

// Part de chaque boucle au régime `rpm` (somme 1) : fondu entre les deux voisines, sur une échelle de hauteurs.
export function loopWeights(rpm) {
  const weights = LOOP_RPMS.map(() => 0)
  const last = LOOP_RPMS.length - 1
  if (rpm <= LOOP_RPMS[0]) weights[0] = 1
  else if (rpm >= LOOP_RPMS[last]) weights[last] = 1
  else {
    const upper = LOOP_RPMS.findIndex((reference) => reference >= rpm)
    const share = Math.log(rpm / LOOP_RPMS[upper - 1]) / Math.log(LOOP_RPMS[upper] / LOOP_RPMS[upper - 1])
    weights[upper - 1] = 1 - share
    weights[upper] = share
  }
  return weights
}
