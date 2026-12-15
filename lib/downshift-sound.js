// Son des changements de rapport (module pur, testé avec `node --test`) : coup de gaz du rétrogradage et bruits
// d'échappement, calculés en code. components/engine-audio.js joue les échantillons, components/drive-mode.js le coup
// de gaz. Aucun enregistrement.
//
// Pourquoi des échantillons calculés d'avance (2026-12-14, « il y a un clic ») : l'ancien claquement montait du
// silence au double du moteur en 3 ms sur un bruit presque sans filtre (le clic), et un nouveau changement de rapport
// remettait à zéro d'un coup le claquement encore en cours. Ici chaque bruit est un tampon qui part de 0 et finit à 0
// (montée en cosinus, bruit adouci par un passe-bas), joué par sa propre source : deux bruits qui se chevauchent
// s'additionnent, rien n'est coupé.

import { seededRandom } from './noise.js'

// Variantes du rétrogradage, choisies par l'adresse (?retro=A) en attendant le choix de Dylan.
// `blip` : coup de gaz (montée, palier, descente en s ; tr/min ajoutés au régime entendu ; gaz simulés).
// `pops` : claquements [retard en s, volume] dans un bruit passe-bande, avec montée et durée (s).
// `crackle` : pétarades tirées au hasard (graine fixe) entre `from` et `to` s, plus un coup sourd (`thump`).
export const RETRO_VARIANTS = {
  actuel: {
    label: 'Sans le clic',
    blip: { rise: 0.012, hold: 0.02, fall: 0.1, overrev: 1900, load: 0.9 },
    pops: { list: [[0.004, 2], [0.05, 1.25], [0.095, 0.85]], band: 1500, q: 0.7, lowpass: 2000, attack: 0.008, length: 0.042 },
  },
  A: {
    label: 'Coup de gaz',
    blip: { rise: 0.03, hold: 0.025, fall: 0.11, overrev: 2900, load: 1 },
    pops: null,
  },
  B: {
    label: 'Pétarades',
    blip: { rise: 0.012, hold: 0.015, fall: 0.09, overrev: 1500, load: 0.8 },
    pops: null,
    crackle: {
      count: 7,
      from: 0.05,
      to: 0.3,
      level: [1.4, 0.45], // du premier au dernier
      band: 850,
      q: 0.9,
      lowpass: 2400,
      attack: 0.0025,
      length: 0.022,
      thump: { frequency: 95, level: 0.35 },
    },
  },
  C: {
    label: 'Discret',
    blip: { rise: 0.04, hold: 0, fall: 0.14, overrev: 800, load: 0.45 },
    pops: null,
  },
}
export const RETRO_KEYS = Object.keys(RETRO_VARIANTS)
export const DEFAULT_RETRO = 'actuel'

export function pickRetro(search) {
  const wanted = new URLSearchParams(search ?? '').get('retro')
  return RETRO_KEYS.includes(wanted) ? wanted : DEFAULT_RETRO
}

const variantOf = (retro) => RETRO_VARIANTS[retro] ?? RETRO_VARIANTS[DEFAULT_RETRO]

// Claquement à la montée d'un rapport, le même pour toutes les variantes (seul le rétrogradage est en question).
export const UPSHIFT_POPS = { list: [[0, 0.7]], band: 1500, q: 0.7, lowpass: 2000, attack: 0.008, length: 0.042 }

// Durée d'un coup de gaz (s).
export const blipLength = (retro) => {
  const { rise, hold, fall } = variantOf(retro).blip
  return rise + hold + fall
}

const rise01 = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))

// Force du coup de gaz (0 à 1), `age` s après un rétrogradage. Montée et descente en cosinus : aucune marche.
// `carry` : force du coup de gaz précédent au moment de ce rétrogradage ; elle s'efface pendant la montée du nouveau,
// ainsi deux rétrogradages rapprochés ne font pas retomber le son à zéro entre les deux.
export function downshiftBlip(age, retro = DEFAULT_RETRO, carry = 0) {
  if (!(age >= 0)) return 0
  const { rise, hold, fall } = variantOf(retro).blip
  let level = 0
  if (age < rise) level = rise01(age / rise)
  else if (age < rise + hold) level = 1
  else if (age < rise + hold + fall) level = 1 - rise01((age - rise - hold) / fall)
  const fading = carry * (1 - rise01(age / Math.max(rise, 0.01)))
  return Math.max(level, fading)
}

// Régime ajouté et gaz simulés pour une force de coup de gaz donnée.
export function blipEffect(blip, retro = DEFAULT_RETRO) {
  const { overrev, load } = variantOf(retro).blip
  return { overrev: blip * overrev, load: blip * load }
}

// Enveloppe d'un claquement à `t` s de son début : montée en cosinus, puis descente qui finit exactement à 0.
export function popEnvelope(t, attack, length) {
  if (!(t > 0) || t >= length) return 0
  if (t < attack) return rise01(t / attack)
  const x = (t - attack) / (length - attack)
  const k = 5
  return (Math.exp(-k * x) - Math.exp(-k)) / (1 - Math.exp(-k))
}

// Filtre biquad (formules de R. Bristow-Johnson), appliqué en place.
function biquad(samples, type, frequency, q, sampleRate) {
  const omega = (2 * Math.PI * frequency) / sampleRate
  const alpha = Math.sin(omega) / (2 * q)
  const cos = Math.cos(omega)
  const a0 = 1 + alpha
  const [b0, b1, b2] =
    type === 'bandpass' ? [alpha, 0, -alpha] : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
  const a1 = -2 * cos
  const a2 = 1 - alpha
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < samples.length; i += 1) {
    const x = samples[i]
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    samples[i] = y
  }
}

const TAIL = 0.03 // s laissés au filtre pour s'éteindre
const FADE_OUT = 0.006 // s : fondu final, la dernière valeur est exactement 0

// Somme des enveloppes de claquements, calculée seulement sur la durée de chacun.
function burstEnvelope(bursts, attack, length, size, sampleRate) {
  const envelope = new Float64Array(size)
  for (const [start, level] of bursts) {
    const first = Math.max(0, Math.floor(start * sampleRate))
    const last = Math.min(size, Math.ceil((start + length) * sampleRate))
    for (let i = first; i < last; i += 1) envelope[i] += level * popEnvelope(i / sampleRate - start, attack, length)
  }
  return envelope
}

// Bruit filtré mis en forme par une liste de claquements [début en s, volume].
function noiseBursts(bursts, { band, q, lowpass, attack, length }, sampleRate, random) {
  const end = Math.max(...bursts.map(([start]) => start)) + length + TAIL
  const samples = new Float64Array(Math.ceil(end * sampleRate))
  const envelope = burstEnvelope(bursts, attack, length, samples.length, sampleRate)
  for (let i = 0; i < samples.length; i += 1) samples[i] = (random() * 2 - 1) * envelope[i]
  biquad(samples, 'bandpass', band, q, sampleRate)
  biquad(samples, 'lowpass', lowpass, Math.SQRT1_2, sampleRate)
  biquad(samples, 'lowpass', lowpass, Math.SQRT1_2, sampleRate)
  return samples
}

// Instants et volumes des pétarades (graine fixe : le même rétrogradage sonne pareil d'une partie à l'autre, mais
// chaque `take` est un tirage différent, pour ne pas répéter exactement le même bruit à chaque rapport).
export function crackleBursts(crackle, take = 0) {
  const random = seededRandom(`pétarades-${take}`)
  const { count, from, to, level } = crackle
  return Array.from({ length: count }, (_, index) => {
    const share = count > 1 ? index / (count - 1) : 0
    const start = from + (to - from) * Math.min(1, Math.max(0, share + (random() - 0.5) * 0.12))
    const volume = (level[0] + (level[1] - level[0]) * share) * (0.75 + 0.5 * random())
    return [start, volume]
  }).sort((a, b) => a[0] - b[0])
}

// Échantillons du bruit d'un changement de rapport (`kind` : 'up' ou 'down'), ou null s'il n'y en a pas. Ils partent
// de 0 et finissent à 0. `take` : numéro de tirage (pour varier le bruit).
export function shiftNoise(kind, retro, sampleRate, take = 0) {
  const variant = variantOf(retro)
  const random = seededRandom(`rapport-${kind}-${retro}-${take}`)
  let samples = null
  if (kind === 'up') samples = noiseBursts(UPSHIFT_POPS.list, UPSHIFT_POPS, sampleRate, random)
  else if (variant.pops) samples = noiseBursts(variant.pops.list, variant.pops, sampleRate, random)
  else if (variant.crackle) {
    const { crackle } = variant
    const bursts = crackleBursts(crackle, take)
    samples = noiseBursts(bursts, crackle, sampleRate, random)
    const { frequency, level } = crackle.thump
    const envelope = burstEnvelope(bursts, 0.004, 0.06, samples.length, sampleRate)
    for (let i = 0; i < samples.length; i += 1) samples[i] += level * envelope[i] * Math.sin((2 * Math.PI * frequency * i) / sampleRate)
  }
  if (!samples) return null
  const fade = Math.round(FADE_OUT * sampleRate)
  for (let i = 0; i < fade; i += 1) samples[samples.length - 1 - i] *= rise01(i / fade)
  samples[0] = 0
  return Float32Array.from(samples, (value) => Math.min(1, Math.max(-1, value)))
}

// Plus grand écart entre deux échantillons voisins : un clic est un écart bien plus grand que dans le reste du son.
export function maxStep(samples) {
  let step = 0
  for (let i = 1; i < samples.length; i += 1) step = Math.max(step, Math.abs(samples[i] - samples[i - 1]))
  return step
}
