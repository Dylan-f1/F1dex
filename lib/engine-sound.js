// Réglages du son moteur (module pur, testé avec `node --test`) : de l'état de la voiture aux fréquences et volumes
// joués par components/engine-audio.js. Son synthétisé, aucun enregistrement. Le timbre se règle dans
// lib/engine-loop.js (version 2) et dans la liste des voix de engine-audio.js (version 1).

export const ENGINE_SOUND = {
  cylinders: 6, // V6 quatre temps : trois explosions par tour de vilebrequin
  idleRpm: 5000,
  revLimit: 13000,
  gridRpm: 11500, // plein gaz à l'arrêt, pendant les feux
  launchRpm: 9500, // plein gaz en 1re : le moteur monte avant la voiture (patinage d'embrayage)
  shiftCut: 0.35, // volume restant pendant un passage au rapport supérieur
  volume: 0.22, // volume général (1 = maximum sans saturation)
}

// Rétrogradage : le coup de gaz que donne la boîte pour recoller le régime, entendu par-dessus la physique.
export const DOWNSHIFT = {
  hold: 0.03, // s au plus fort
  length: 0.13, // s en tout : plus court que l’écart entre deux passages au freinage
  overrev: 1900, // tr/min ajoutés au régime entendu
  load: 0.9, // ouverture des gaz simulée
}
const SHIFT_MIN_SPEED = 5 // m/s : en dessous (remise en piste, arrêt), un changement de rapport ne s'entend pas

// Version du son, choisie par l'adresse (?son=1 ancien, ?son=2, ?son=3 essai avec un vrai enregistrement, voir
// lib/real-engine.js) pour les comparer à l'oreille.
export const SOUND_VERSIONS = ['1', '2', '3']
export const DEFAULT_SOUND = '2'
export function pickSound(search) {
  const wanted = new URLSearchParams(search ?? '').get('son')
  return SOUND_VERSIONS.includes(wanted) ? wanted : DEFAULT_SOUND
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Changement d'un rapport entre deux images : 'up', 'down' ou null (un saut de plusieurs rapports est une remise à zéro).
export function shiftOf(previousGear, gear, speed) {
  if (Math.abs(speed) < SHIFT_MIN_SPEED || Math.abs(gear - previousGear) !== 1) return null
  return gear > previousGear ? 'up' : 'down'
}

// Force du coup de gaz (0 à 1), `age` secondes après un rétrogradage.
export function downshiftBlip(age) {
  const { hold, length } = DOWNSHIFT
  if (!(age >= 0) || age >= length) return 0
  return age <= hold ? 1 : 1 - (age - hold) / (length - hold)
}

// Régime entendu : celui de la physique, sauf à l'arrêt sous les feux (le pilote peut donner des coups de gaz) et
// au démarrage en 1re. `previous` : régime entendu à l'image précédente.
export function soundRevs(previous, { phase, rpm, gear, throttle }, dt) {
  const { idleRpm, gridRpm, launchRpm } = ENGINE_SOUND
  const load = clamp(throttle, 0, 1)
  let target = rpm
  if (phase === 'lights') target = idleRpm + load * (gridRpm - idleRpm)
  else if (gear === 1) target = Math.max(rpm, idleRpm + load * (launchRpm - idleRpm))
  else return rpm
  const rate = target > previous ? 9 : 5 // par seconde : le moteur monte plus vite qu'il ne redescend
  return previous + (target - previous) * (1 - Math.exp(-rate * Math.max(0, dt)))
}

// `speed` en m/s ; `shifting` pendant la coupure d'un changement de rapport ; `blip` : coup de gaz du rétrogradage
// (downshiftBlip), qui remplace la coupure.
export function engineSound({ rpm, throttle, speed, shifting = false, blip = 0 }) {
  const { cylinders, idleRpm, revLimit, shiftCut } = ENGINE_SOUND
  const heard = clamp(rpm + blip * DOWNSHIFT.overrev, idleRpm, revLimit)
  const revs = (heard - idleRpm) / (revLimit - idleRpm)
  const load = Math.max(clamp(throttle, 0, 1), blip * DOWNSHIFT.load)
  const pace = clamp(Math.abs(speed) / 90, 0, 1)
  return {
    rpm: heard,
    frequency: (heard / 60) * (cylinders / 2), // Hz
    gain: (0.4 + 0.6 * load) * (0.75 + 0.25 * revs) * (shifting && blip === 0 ? shiftCut : 1),
    cutoff: 700 + 1300 * revs + 3200 * load, // Hz : le son s'ouvre quand on accélère
    turboFrequency: 1800 + 3400 * revs,
    turboGain: 0.05 * load * revs,
    windGain: 0.3 * pace ** 2,
    // Sifflement de la boîte à pignons droits : il suit la vitesse, pas le régime.
    whineFrequency: 140 + 28 * Math.abs(speed),
    whineGain: 0.025 * pace,
  }
}
