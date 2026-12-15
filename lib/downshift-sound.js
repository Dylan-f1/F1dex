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

// Son du rétrogradage choisi par Dylan (2026-12-15, « R ») : un coup de gaz, plus une touche de V6 turbo Renault
// (2014 et après).
// `BLIP` : coup de gaz (montée, palier, descente en s ; tr/min ajoutés au régime entendu ; gaz simulés).
// `TURBO_SHIFTS` : bruits ajoutés au rétrogradage (`down`) et au lever de pied (`lift`) : `whistle` = sifflement du turbo
// qui retombe (fréquence de `from` à `to` Hz sur `length` s, volume `level`), `crackle` = claquements secs d'échappement
// tirés au hasard (graine fixe) entre `from` et `to` s, dans un bruit passe-bande, avec montée et durée (s), et un petit
// coup sourd (`thump`). Le turbo se déleste : sifflement aigu qui retombe, deux ou trois claquements graves et courts
// (pas des pétarades de V8). Plus de claquements et un sifflement plus long au lever de pied, où le turbo tourne vite.
const BLIP = { rise: 0.03, hold: 0.025, fall: 0.11, overrev: 2900, load: 1 }
export const TURBO_SHIFTS = {
  down: {
    whistle: { from: 3300, to: 1500, length: 0.3, level: 0.08 },
    crackle: { count: 3, from: 0.04, to: 0.16, level: [0.8, 0.45], band: 600, q: 0.9, lowpass: 1400, attack: 0.008, length: 0.018, thump: { frequency: 75, level: 0.1 } },
  },
  lift: {
    whistle: { from: 4200, to: 1700, length: 0.5, level: 0.08 },
    crackle: { count: 2, from: 0.08, to: 0.3, level: [0.6, 0.35], band: 600, q: 0.9, lowpass: 1400, attack: 0.008, length: 0.018, thump: { frequency: 75, level: 0.08 } },
  },
}

// Claquement à la montée d'un rapport.
export const UPSHIFT_POPS = { list: [[0, 0.7]], band: 1500, q: 0.7, lowpass: 2000, attack: 0.008, length: 0.042 }

// Durée d'un coup de gaz (s).
export const BLIP_LENGTH = BLIP.rise + BLIP.hold + BLIP.fall

const rise01 = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))

// Force du coup de gaz (0 à 1), `age` s après un rétrogradage. Montée et descente en cosinus : aucune marche.
// `carry` : force du coup de gaz précédent au moment de ce rétrogradage ; elle s'efface pendant la montée du nouveau,
// ainsi deux rétrogradages rapprochés ne font pas retomber le son à zéro entre les deux.
export function downshiftBlip(age, carry = 0) {
  if (!(age >= 0)) return 0
  const { rise, hold, fall } = BLIP
  let level = 0
  if (age < rise) level = rise01(age / rise)
  else if (age < rise + hold) level = 1
  else if (age < rise + hold + fall) level = 1 - rise01((age - rise - hold) / fall)
  const fading = carry * (1 - rise01(age / Math.max(rise, 0.01)))
  return Math.max(level, fading)
}

// Régime ajouté et gaz simulés pour une force de coup de gaz donnée.
export function blipEffect(blip) {
  const { overrev, load } = BLIP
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
export function crackleBursts(crackle, take = 0, kind = '') {
  const random = seededRandom(`pétarades-${kind}-${take}`)
  const { count, from, to, level } = crackle
  return Array.from({ length: count }, (_, index) => {
    const share = count > 1 ? index / (count - 1) : 0
    const start = from + (to - from) * Math.min(1, Math.max(0, share + (random() - 0.5) * 0.12))
    const volume = (level[0] + (level[1] - level[0]) * share) * (0.75 + 0.5 * random())
    return [start, volume]
  }).sort((a, b) => a[0] - b[0])
}

// Sifflement du turbo qui retombe : une sinusoïde dont la fréquence descend vite puis lentement, avec un léger
// battement (le turbo « flotte »). Montée en cosinus de 30 ms, descente exponentielle, fondu final ; part de 0, finit à 0.
export function turboWhistle({ from, to, length, level }, sampleRate) {
  const size = Math.ceil(length * sampleRate)
  const samples = new Float64Array(size)
  const attack = 0.03
  const fade = 0.08
  let phase = 0
  for (let i = 0; i < size; i += 1) {
    const t = i / sampleRate
    const x = t / length
    phase += (2 * Math.PI * (to + (from - to) * Math.exp(-3 * x))) / sampleRate
    const flutter = 0.88 + 0.12 * Math.sin(2 * Math.PI * 17 * t)
    const envelope = rise01(t / attack) * Math.exp(-2.2 * x) * (t > length - fade ? rise01((length - t) / fade) : 1)
    samples[i] = level * flutter * envelope * Math.sin(phase)
  }
  return samples
}

// Bruit de turbo et d'échappement d'un événement (`down` ou `lift`) : sifflement et claquements secs.
function turboShift({ whistle, crackle }, kind, sampleRate, random, take) {
  const hiss = whistle ? turboWhistle(whistle, sampleRate) : new Float64Array(0)
  let pops = new Float64Array(0)
  if (crackle) {
    const bursts = crackleBursts(crackle, take, kind)
    pops = noiseBursts(bursts, crackle, sampleRate, random)
    const { frequency, level } = crackle.thump
    const envelope = burstEnvelope(bursts, 0.004, 0.05, pops.length, sampleRate)
    for (let i = 0; i < pops.length; i += 1) pops[i] += level * envelope[i] * Math.sin((2 * Math.PI * frequency * i) / sampleRate)
  }
  const samples = new Float64Array(Math.max(hiss.length, pops.length))
  for (let i = 0; i < hiss.length; i += 1) samples[i] += hiss[i]
  for (let i = 0; i < pops.length; i += 1) samples[i] += pops[i]
  return samples
}

// Échantillons du bruit d'un changement de rapport (`kind` : 'up', 'down', ou 'lift' pour le lever de pied), ou null
// si `kind` est inconnu. Ils partent de 0 et finissent à 0. `take` : numéro de tirage (pour varier le bruit).
export function shiftNoise(kind, sampleRate, take = 0) {
  const random = seededRandom(`rapport-${kind}-R-${take}`)
  let samples = null
  if (kind === 'up') samples = noiseBursts(UPSHIFT_POPS.list, UPSHIFT_POPS, sampleRate, random)
  else if (TURBO_SHIFTS[kind]) samples = turboShift(TURBO_SHIFTS[kind], kind, sampleRate, random, take)
  if (!samples) return null
  const fade = Math.round(FADE_OUT * sampleRate)
  for (let i = 0; i < fade; i += 1) samples[samples.length - 1 - i] *= rise01(i / fade)
  samples[0] = 0
  return Float32Array.from(samples, (value) => Math.min(1, Math.max(-1, value)))
}

// Détecteur de lever de pied (le turbo se déleste) : vrai une seule fois quand les gaz passent de grands ouverts
// (`high`, depuis au moins `minHold` s : sans cela le turbo n'a pas eu le temps de monter en pression, et au clavier,
// où les gaz sont tout ou rien, chaque petit appui en virage ferait siffler) à presque fermés (`low`), au-dessus de
// `minSpeed` m/s, et pas plus d'une fois par `minGap` s. À appeler à chaque image avec `dt` en s.
export function createLiftDetector({ high = 0.8, low = 0.2, minSpeed = 5, minHold = 0.35, minGap = 0.6 } = {}) {
  let held = 0 // s de gaz grands ouverts de suite
  let sinceLast = Infinity
  return (throttle, speed, dt) => {
    sinceLast += Math.max(0, dt)
    if (Math.abs(speed) < minSpeed) {
      held = 0
      return false
    }
    if (throttle >= high) {
      held += Math.max(0, dt)
      return false
    }
    if (throttle > low) return false // gaz à moitié levés : la durée de maintien continue de compter
    const boosted = held >= minHold
    held = 0
    if (!boosted || sinceLast < minGap) return false
    sinceLast = 0
    return true
  }
}

// Plus grand écart entre deux échantillons voisins : un clic est un écart bien plus grand que dans le reste du son.
export function maxStep(samples) {
  let step = 0
  for (let i = 1; i < samples.length; i += 1) step = Math.max(step, Math.abs(samples[i] - samples[i - 1]))
  return step
}
