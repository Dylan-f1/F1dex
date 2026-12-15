// Son du moteur avec l'API audio du navigateur (Web Audio). Le contexte audio n'est créé qu'au premier `start`,
// appelé depuis le clic sur « Conduire » : les navigateurs refusent tout son avant un geste. Sans Web Audio, tout
// reste muet sans erreur. Les valeurs jouées viennent de lib/engine-sound.js, les boucles de lib/engine-loop.js.

import { engineLoops, loopWeights } from '@/lib/engine-loop'
import { DEFAULT_RETRO, shiftNoise } from '@/lib/downshift-sound'
import { DEFAULT_SOUND, ENGINE_SOUND, engineSound } from '@/lib/engine-sound'
import { REAL_LOOPS, REAL_PITCH, realRate, realWeights } from '@/lib/real-engine'

// Version 1 : voix du moteur (forme d'onde, multiple de la fréquence d'explosion, désaccord en centièmes de demi-ton,
// volume).
const VOICES = [
  { type: 'sawtooth', ratio: 1, detune: 0, gain: 0.45 },
  { type: 'sawtooth', ratio: 0.5, detune: 7, gain: 0.35 }, // le grondement
  { type: 'square', ratio: 2, detune: -9, gain: 0.1 },
]
const LOOP_GAIN = 2.1 // volume des boucles de la version 2, réglé pour égaler la version 1 à plein gaz
// Bruits d'échappement des changements de rapport : échantillons calculés par lib/downshift-sound.js (plusieurs tirages,
// joués à tour de rôle), chacun sur sa propre source, programmés un peu en avance pour ne jamais tomber dans le passé.
const SHIFT_TAKES = 4
const SHIFT_LEAD = 0.01 // s
const SMOOTH = 0.03 // s : constante de temps des variations, assez courte pour entendre les passages de rapport
const FADE = 0.05 // s : ouverture et fermeture du volume général
const START_DELAY = 0.02 // s : les boucles partent ensemble, à un instant encore à venir
const HANDOVER = 0.15 // s : constante de temps du passage du son synthétisé au vrai son (version 3)

// Construit les sources dans `context` et les relie à `destination`. Utilisable avec un contexte hors ligne (tests).
// `pitch` : hauteur d'ensemble des boucles réelles (version 3, voir lib/real-engine.js) ; `retro` : variante du
// rétrogradage (lib/downshift-sound.js).
export function createEngineVoice(
  context,
  destination,
  { version = DEFAULT_SOUND, pitch = REAL_PITCH.default, retro = DEFAULT_RETRO } = {},
) {
  const sources = []
  const start = (node, when) => {
    node.start(when)
    sources.push(node)
    return node
  }
  const gainNode = (value, target) => {
    const node = context.createGain()
    node.gain.value = value
    node.connect(target)
    return node
  }
  const filterNode = (type, frequency, q, target) => {
    const node = context.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    node.connect(target)
    return node
  }
  const oscillator = (type, target) => {
    const node = context.createOscillator()
    node.type = type
    node.connect(target)
    return start(node)
  }

  const engine = gainNode(0, destination)
  const filter = filterNode('lowpass', 2000, 0.9, engine)

  // Le moteur : `tone` applique le régime à ses sources. Version 3 : `realTone` s'ajoute quand les enregistrements
  // sont décodés (`addReal`) ; d'ici là, le son synthétisé de la version 2 joue.
  let tone
  let realTone = null
  let synthLevel = null
  let realLevel = null
  if (version === '1') {
    // Écrêtage doux : un peu de grain, comme un échappement.
    const shaper = context.createWaveShaper()
    shaper.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(2.2 * (i / 511.5 - 1)))
    shaper.connect(filter)
    const voices = VOICES.map((voice) => {
      const node = oscillator(voice.type, gainNode(voice.gain, shaper))
      node.detune.value = voice.detune
      return { node, ratio: voice.ratio }
    })
    tone = (values, time) => {
      for (const { node, ratio } of voices) glide(node.frequency, values.frequency * ratio, time)
    }
  } else {
    const level = gainNode(LOOP_GAIN, filter)
    synthLevel = level
    if (version === '3') realLevel = gainNode(0, filter)
    const when = context.currentTime + START_DELAY
    const loops = engineLoops().map(({ rpm, samples, sampleRate }, index) => {
      const buffer = context.createBuffer(1, samples.length, sampleRate)
      buffer.getChannelData(0).set(samples)
      const share = gainNode(index === 0 ? 1 : 0, level)
      const node = context.createBufferSource()
      node.buffer = buffer
      node.loop = true
      node.connect(share)
      start(node, when)
      return { node, share, rpm }
    })
    tone = (values, time) => {
      const weights = loopWeights(values.rpm)
      loops.forEach(({ node, share, rpm }, index) => {
        glide(node.playbackRate, values.rpm / rpm, time)
        glide(share.gain, weights[index], time)
      })
      realTone?.(values, time)
    }
  }

  const turboGain = gainNode(0, destination)
  const turbo = oscillator('sine', turboGain)
  const whineGain = gainNode(0, destination)
  const whine = oscillator('triangle', whineGain)

  // Bruit blanc en boucle : filtré, il fait le vent et le roulement.
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
  const hiss = context.createBufferSource()
  hiss.buffer = noise
  hiss.loop = true
  const windGain = gainNode(0, destination)
  hiss.connect(filterNode('bandpass', 600, 0.6, windGain))
  start(hiss)

  // Tirages des bruits de changement de rapport (5 à 15 ms de calcul chacun) : préparés un par un en tâche de fond dès
  // la création, pour ne pas faire sauter une image au premier passage de rapport ; calculé sur place s'il manque.
  const shiftBuffers = { up: [], down: [] }
  let shiftTake = 0
  function makeShiftBuffer(kind, take) {
    const samples = shiftNoise(kind, retro, context.sampleRate, take)
    let buffer = null
    if (samples) {
      buffer = context.createBuffer(1, samples.length, context.sampleRate)
      buffer.getChannelData(0).set(samples)
    }
    shiftBuffers[kind][take] = buffer
    return buffer
  }
  function shiftBuffer(kind) {
    shiftTake = (shiftTake + 1) % SHIFT_TAKES
    const ready = shiftBuffers[kind][shiftTake]
    return ready === undefined ? makeShiftBuffer(kind, shiftTake) : ready
  }
  const pending = ['up', 'down'].flatMap((kind) => Array.from({ length: SHIFT_TAKES }, (_, take) => [kind, take]))
  let prepareTimer = 0
  function prepareNext() {
    const next = pending.shift()
    if (!next) return
    const [kind, take] = next
    if (shiftBuffers[kind][take] === undefined) makeShiftBuffer(kind, take)
    prepareTimer = setTimeout(prepareNext, 0)
  }
  prepareTimer = setTimeout(prepareNext, 0)

  function glide(param, value, time) {
    param.setTargetAtTime(value, time, SMOOTH)
  }

  return {
    // Version 3 : `buffers` = [{ buffer, rpm }] dans l'ordre de REAL_LOOPS. Les boucles partent tout de suite, puis le
    // son synthétisé s'efface. Sans effet dans les autres versions ou si c'est déjà fait.
    addReal(buffers) {
      if (!realLevel || realTone) return
      const when = context.currentTime + START_DELAY
      const parts = buffers.map(({ buffer, rpm }) => {
        const share = gainNode(0, realLevel)
        const node = context.createBufferSource()
        node.buffer = buffer
        node.loop = true
        node.connect(share)
        start(node, when)
        return { node, share, rpm }
      })
      realTone = (values, time) => {
        const weights = realWeights(values.rpm)
        parts.forEach(({ node, share, rpm }, index) => {
          glide(node.playbackRate, realRate(values.rpm, rpm, pitch), time)
          glide(share.gain, weights[index], time)
        })
      }
      const now = context.currentTime
      realLevel.gain.setTargetAtTime(LOOP_GAIN, now, HANDOVER)
      synthLevel.gain.setTargetAtTime(0, now, HANDOVER)
    },
    apply(values, time = context.currentTime) {
      tone(values, time)
      glide(engine.gain, values.gain, time)
      glide(filter.frequency, values.cutoff, time)
      glide(turbo.frequency, values.turboFrequency, time)
      glide(turboGain.gain, values.turboGain, time)
      glide(whine.frequency, values.whineFrequency, time)
      glide(whineGain.gain, values.whineGain, time)
      glide(windGain.gain, values.windGain, time)
    },
    // `kind` : 'up' ou 'down'.
    // Rien n'est coupé ni remis à zéro : un nouveau bruit s'ajoute à celui qui finit peut-être encore.
    shift(kind, time = context.currentTime) {
      const buffer = shiftBuffer(kind)
      if (!buffer) return
      const node = context.createBufferSource()
      node.buffer = buffer
      node.connect(destination)
      node.onended = () => node.disconnect()
      node.start(Math.max(time, context.currentTime + SHIFT_LEAD))
    },
    stop() {
      clearTimeout(prepareTimer)
      for (const source of sources) source.stop()
    },
  }
}

// Version 3 : les fichiers sont téléchargés dès la création (aucun geste requis), décodés une fois le contexte audio
// ouvert. Un échec (réseau, format) laisse simplement le son synthétisé.
const fetchRealLoops = () =>
  Promise.all(REAL_LOOPS.map(({ url }) => fetch(url).then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(url))))))

export function createEngineAudio(version = DEFAULT_SOUND, { pitch = REAL_PITCH.default, retro = DEFAULT_RETRO } = {}) {
  const realBytes = version === '3' ? fetchRealLoops() : null
  realBytes?.catch(() => {})
  let context = null
  let master = null
  let voice = null
  let running = false // la conduite est en cours
  let paused = false // onglet caché ou scène hors écran : la simulation est arrêtée
  let muted = false
  let suspendTimer = 0

  const audible = () => running && !paused && !muted

  // Ouvre ou ferme le volume selon l'état, et suspend le contexte une fois le silence atteint.
  function sync() {
    if (!context) return
    clearTimeout(suspendTimer)
    master.gain.setTargetAtTime(audible() ? ENGINE_SOUND.volume : 0, context.currentTime, FADE)
    if (audible()) {
      context.resume().catch(() => {}) // refusé sans geste : on reste muet
    } else {
      suspendTimer = setTimeout(() => context?.suspend().catch(() => {}), FADE * 6000)
    }
  }

  function create() {
    const Context = window.AudioContext ?? window.webkitAudioContext
    if (!Context) return
    try {
      context = new Context()
      master = context.createGain()
      master.gain.value = 0
      // Limiteur : la somme des voix ne sature jamais.
      const limiter = context.createDynamicsCompressor()
      master.connect(limiter)
      limiter.connect(context.destination)
      voice = createEngineVoice(context, master, { version, pitch, retro })
      voice.apply(engineSound({ rpm: ENGINE_SOUND.idleRpm, throttle: 0, speed: 0 }))
      const opened = context
      realBytes
        ?.then((list) => Promise.all(list.map((bytes) => opened.decodeAudioData(bytes.slice(0)))))
        .then((buffers) => {
          if (context === opened && voice) voice.addReal(buffers.map((buffer, index) => ({ buffer, rpm: REAL_LOOPS[index].rpm })))
        })
        .catch(() => {})
    } catch {
      context?.close().catch(() => {})
      context = master = voice = null
    }
  }

  return {
    // À appeler pendant un geste de la personne (clic, touche).
    start() {
      if (!context) create()
      running = true
      sync()
    },
    stop() {
      running = false
      sync()
    },
    // Appelé à chaque image par la boucle d'affichage : sans changement, on ne touche à rien (sinon la suspension
    // programmée serait repoussée sans fin).
    setPaused(next) {
      if (next === paused) return
      paused = next
      sync()
    },
    setMuted(next) {
      if (next === muted) return
      muted = next
      sync()
    },
    update(values) {
      if (context && audible()) voice.apply(values)
    },
    shift(kind) {
      if (context && audible()) voice.shift(kind)
    },
    dispose() {
      clearTimeout(suspendTimer)
      if (!context) return
      voice.stop()
      context.close().catch(() => {})
      context = master = voice = null
    },
  }
}
