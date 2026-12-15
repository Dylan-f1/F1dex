'use client'
// PAGE DE CHOIX TEMPORAIRE (2026-12-14) : son du rétrogradage. Hors menu, non indexée, à supprimer après le choix de
// Dylan (noté dans docs/ETAT.md). Elle joue le vrai code du jeu (components/engine-audio.js, lib/engine-sound.js,
// lib/downshift-sound.js, lib/car-physics.js) rendu hors ligne, sans rien changer aux composants de production.
// `window.__retro` garde les fonctions de mesure (saut d'échantillon, aigus) utilisées pour vérifier le clic.

import { useEffect, useRef, useState } from 'react'
import { createEngineVoice } from '@/components/engine-audio'
import { createCarState, stepCar, SURFACES } from '@/lib/car-physics'
import { RETRO_VARIANTS, blipLength, downshiftBlip } from '@/lib/downshift-sound'
import { ENGINE_SOUND, engineSound, shiftOf, soundRevs } from '@/lib/engine-sound'
import { seededRandom } from '@/lib/noise'
import { REAL_LOOPS } from '@/lib/real-engine'

const RATE = 48000
const STORE = 'choix-retrogradage-2026-12-14'
const PREROLL = 0.6 // s : le moteur se met en place avant la scène (et le vrai son de la version 3 prend le relais)

const DESCRIPTIONS = {
  actuel:
    'Le son que tu as entendu, sans le clic : même coup de gaz (+1 900 tr/min, 0,13 s), mêmes trois claquements, mais qui montent en 8 ms au lieu de 3 et sans les aigus qui claquaient. Un peu moins fort qu’avant.',
  A: 'Coup de gaz seul, plus franc : le moteur monte de 2 900 tr/min puis retombe (0,17 s). Aucun claquement, tout vient du moteur.',
  B: 'Petit coup de gaz puis sept pétarades d’échappement graves et rapprochées sur un quart de seconde, avec un coup sourd sous chacune.',
  C: 'Presque fondu dans le moteur : petite montée de 800 tr/min, douce (0,18 s), aucun bruit ajouté.',
}
const SCENES = {
  single: { label: 'Un rétrogradage', detail: '4e → 3e au freinage' },
  sequence: { label: 'Freinage 8 → 3', detail: 'de 306 km/h, cinq rapports' },
}
const ENGINES = [
  { key: '2', label: 'Moteur de synthèse (actuel)' },
  { key: '3', label: 'V6 enregistré (?son=3)' },
]

// Conduite scriptée avec la vraie physique : images à 60 par seconde.
function drive(scene) {
  const dt = 1 / 240
  let car = createCarState()
  car = scene === 'single' ? { ...car, u: 29, gear: 4 } : { ...car, u: 85, gear: 8 }
  const frames = []
  let t = 0
  let steps = 0
  let shifted = false
  const length = scene === 'single' ? 1.3 : 2.4
  while (t < length) {
    let input = { throttle: 0, brake: 0 }
    if (scene === 'single') input = { throttle: 0, brake: !shifted && t > 0.3 ? 1 : 0 }
    else input = t < 0.4 ? { throttle: 1, brake: 0 } : { throttle: 0, brake: car.gear > 3 ? 1 : 0 }
    const before = car.gear
    car = stepCar(car, input, SURFACES.asphalt, dt)
    if (car.gear !== before) shifted = true
    t += dt
    steps += 1
    if (steps % 4 === 0) frames.push({ t: PREROLL + t, rpm: car.rpm, gear: car.gear, speed: car.u, shift: car.shift, throttle: input.throttle })
  }
  return { frames, duration: PREROLL + length + 0.35 }
}

const realBytes = {}
async function realBuffers(context) {
  const list = await Promise.all(
    REAL_LOOPS.map(({ url }) => (realBytes[url] ??= fetch(url).then((response) => response.arrayBuffer()))),
  )
  const buffers = await Promise.all(list.map((bytes) => context.decodeAudioData(bytes.slice(0))))
  return buffers.map((buffer, index) => ({ buffer, rpm: REAL_LOOPS[index].rpm }))
}

// Même enchaînement que components/drive-mode.js, image par image.
async function render({ retro = 'actuel', scene = 'single', son = '2', seed = 7, shifts = true, compressor = true } = {}) {
  const { frames, duration } = drive(scene)
  const context = new OfflineAudioContext(1, Math.ceil(duration * RATE), RATE)
  const master = context.createGain()
  master.gain.value = ENGINE_SOUND.volume
  if (compressor) {
    const limiter = context.createDynamicsCompressor()
    master.connect(limiter)
    limiter.connect(context.destination)
  } else master.connect(context.destination)
  const original = Math.random
  Math.random = seededRandom(seed) // bruit du vent : le même d'un rendu à l'autre, pour comparer
  const voice = createEngineVoice(context, master, { version: son, retro })
  Math.random = original
  if (son === '3') voice.addReal(await realBuffers(context))
  let revs = frames[0].rpm
  let gear = frames[0].gear
  let age = Infinity
  let carry = 0
  const shiftTimes = []
  const dt = 1 / 60
  voice.apply(engineSound({ rpm: revs, throttle: 0, speed: frames[0].speed, retro }), 0)
  for (const frame of frames) {
    revs = soundRevs(revs, { phase: 'race', rpm: frame.rpm, gear: frame.gear, throttle: frame.throttle }, dt)
    const kind = shiftOf(gear, frame.gear, frame.speed)
    gear = frame.gear
    if (kind) {
      shiftTimes.push({ t: frame.t, kind })
      if (shifts) voice.shift(kind, frame.t)
      if (kind === 'down') {
        carry = downshiftBlip(age, retro, carry)
        age = 0
      } else {
        age = Infinity
        carry = 0
      }
    }
    const blip = shifts ? downshiftBlip(age, retro, carry) : 0
    const downshifting = shifts && age < blipLength(retro)
    age += dt
    const values = engineSound({ rpm: revs, throttle: frame.throttle, speed: frame.speed, shifting: frame.shift > 0, downshifting, blip, retro })
    voice.apply(values, frame.t)
  }
  const buffer = await context.startRendering()
  return { buffer, samples: buffer.getChannelData(0), shiftTimes }
}

// Mesures : plus grand saut d'un échantillon au suivant, énergie des aigus (différence seconde), niveau.
function stats(samples, from, to) {
  let jump = 0
  let hf = 0
  let energy = 0
  let peak = 0
  const a = Math.max(2, Math.floor(from * RATE))
  const b = Math.min(samples.length, Math.floor(to * RATE))
  for (let i = a; i < b; i += 1) {
    const d2 = samples[i] - 2 * samples[i - 1] + samples[i - 2]
    jump = Math.max(jump, Math.abs(samples[i] - samples[i - 1]))
    hf += d2 * d2
    energy += samples[i] * samples[i]
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  const n = Math.max(1, b - a)
  return { jump, hfRms: Math.sqrt(hf / n), rms: Math.sqrt(energy / n), peak }
}
async function measure(options) {
  const { samples, shiftTimes } = await render(options)
  return {
    steady: stats(samples, PREROLL + 0.1, PREROLL + 0.3),
    shifts: shiftTimes.map(({ t, kind }) => ({ t, kind, ...stats(samples, t - 0.005, t + 0.4) })),
    whole: stats(samples, PREROLL, samples.length / RATE),
  }
}

// Silhouette du son : crête par tranche, pour l'aperçu.
function outline(samples, bins = 240) {
  const size = Math.floor(samples.length / bins)
  return Array.from({ length: bins }, (_, bin) => {
    let peak = 0
    for (let i = bin * size; i < (bin + 1) * size; i += 1) peak = Math.max(peak, Math.abs(samples[i]))
    return peak
  })
}

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? {}
  } catch {
    return {}
  }
}

const CHOICES = [
  { key: 'Actuel', retro: 'actuel' },
  { key: 'A', retro: 'A' },
  { key: 'B', retro: 'B' },
  { key: 'C', retro: 'C' },
]

export default function RetroChoicePage() {
  const [son, setSon] = useState('2')
  const [answer, setAnswer] = useState({ choice: '', note: '' })
  const [playing, setPlaying] = useState(null)
  const [shapes, setShapes] = useState({})
  const [copied, setCopied] = useState('')
  const audio = useRef({ context: null, source: null, gain: null, cache: new Map() })

  useEffect(() => {
    window.__retro = { render, measure, stats }
    const saved = readStore()
    // Lecture du stockage du navigateur après le premier rendu (rien n'est lu pendant le rendu serveur).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnswer({ choice: saved.choice ?? '', note: saved.note ?? '' })
    if (saved.son) setSon(saved.son)
    const store = audio.current
    return () => {
      store.source?.stop()
      store.context?.close().catch(() => {})
    }
  }, [])

  function save(next) {
    setAnswer(next)
    try {
      localStorage.setItem(STORE, JSON.stringify({ ...next, son }))
    } catch {}
  }

  async function play(retro, scene) {
    const store = audio.current
    const id = `${retro}-${scene}-${son}`
    store.context ??= new AudioContext()
    const { context } = store
    await context.resume()
    // Fin en fondu de ce qui joue déjà : pas de clic en passant d'une écoute à l'autre.
    if (store.source) {
      const { source, gain } = store
      gain.gain.setTargetAtTime(0, context.currentTime, 0.01)
      source.stop(context.currentTime + 0.08)
    }
    setPlaying(id)
    let rendered = store.cache.get(id)
    if (!rendered) {
      rendered = await render({ retro, scene, son })
      store.cache.set(id, rendered)
      setShapes((current) => ({ ...current, [id]: outline(rendered.samples) }))
    }
    const source = context.createBufferSource()
    source.buffer = rendered.buffer
    const gain = context.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(1, context.currentTime, 0.01)
    source.connect(gain)
    gain.connect(context.destination)
    source.onended = () => {
      if (store.source === source) {
        store.source = null
        setPlaying(null)
      }
    }
    store.source = source
    store.gain = gain
    source.start()
  }

  const lines = answer.choice || answer.note ? [`1 — ${answer.choice || '?'} — ${answer.note.trim() || '(sans commentaire)'}`] : []
  async function copy() {
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Copié.')
    } catch {
      setCopied('Copie refusée par le navigateur : sélectionne la ligne ci-dessous.')
    }
  }

  return (
    <main className="mx-auto max-w-[1100px] px-4 pb-20 pt-6 sm:px-8">
      <title>Choix du rétrogradage — SpeedTrack Paddock</title>
      <meta name="robots" content="noindex, nofollow" />

      <p className="font-display text-sm font-bold tracking-widest text-mute uppercase">Page de choix · temporaire</p>
      <h1 className="mt-1 font-display text-4xl leading-none font-extrabold uppercase italic sm:text-5xl">
        Le bruit du rétrogradage
      </h1>
      <div className="mt-4 max-w-[68ch] space-y-2 text-mute">
        <p>
          Le clic venait du claquement d’échappement : il montait du silence au double du moteur en 3 millièmes de seconde,
          et un nouveau rapport pouvait le couper net. C’est corrigé dans les quatre versions ci-dessous.
        </p>
        <p>
          Chaque écoute est rendue avec le code du jeu, la même physique et le même freinage. Claude ne peut pas écouter :
          seules les mesures sont vérifiées, pas le goût.
        </p>
      </div>

      <fieldset className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        <legend className="mb-2 font-display text-sm font-bold tracking-widest text-mute uppercase">Moteur pour l’écoute</legend>
        {ENGINES.map((engine) => (
          <label key={engine.key} className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="moteur"
              value={engine.key}
              checked={son === engine.key}
              onChange={() => setSon(engine.key)}
              className="size-4 accent-fastest"
            />
            {engine.label}
          </label>
        ))}
      </fieldset>

      <section className="mt-10 border-t border-line pt-6" aria-labelledby="point-1">
        <h2 id="point-1" className="flex items-baseline gap-3 font-display text-2xl font-extrabold uppercase">
          <span className="text-fastest tabular-nums">1</span> Son du rétrogradage
        </h2>

        <ol className="mt-5 grid gap-px bg-line sm:grid-cols-2">
          {CHOICES.map(({ key, retro }) => (
            <li key={key} className="flex flex-col gap-3 bg-bg p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-xl font-extrabold uppercase">
                  {key === 'Actuel' ? 'Actuel' : key}
                  <span className="ml-2 font-text text-base font-medium normal-case text-mute">{RETRO_VARIANTS[retro].label}</span>
                </h3>
                <code className="shrink-0 text-xs text-mute">?retro={retro}</code>
              </div>
              <p className="text-sm text-mute">{DESCRIPTIONS[retro]}</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(SCENES).map(([scene, { label, detail }]) => {
                  const id = `${retro}-${scene}-${son}`
                  return (
                    <button
                      key={scene}
                      type="button"
                      onClick={() => play(retro, scene)}
                      aria-pressed={playing === id}
                      className="flex min-h-11 flex-col items-start border border-line px-3 py-1.5 text-left hover:border-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-fastest aria-pressed:border-fastest aria-pressed:bg-panel"
                    >
                      <span className="font-display font-bold uppercase">
                        {playing === id ? '■ ' : '▶ '}
                        {label}
                      </span>
                      <span className="text-xs text-mute">{detail}</span>
                    </button>
                  )
                })}
              </div>
              <Shape values={shapes[`${retro}-sequence-${son}`] ?? shapes[`${retro}-single-${son}`]} />
              <label className="mt-auto flex min-h-11 cursor-pointer items-center gap-2 font-display font-bold uppercase">
                <input
                  type="radio"
                  name="choix-1"
                  value={key}
                  checked={answer.choice === key}
                  onChange={() => save({ ...answer, choice: key })}
                  className="size-4 accent-fastest"
                />
                Je choisis {key === 'Actuel' ? 'l’actuel' : key}
              </label>
            </li>
          ))}
        </ol>

        <label className="mt-6 block">
          <span className="font-display text-sm font-bold tracking-widest text-mute uppercase">Ce que je veux améliorer</span>
          <textarea
            value={answer.note}
            onChange={(event) => save({ ...answer, note: event.target.value })}
            rows={3}
            placeholder="Plus fort, plus court, un mélange de A et B…"
            className="mt-2 block w-full border border-line bg-panel p-3 text-ink placeholder:text-mute focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-fastest"
          />
        </label>
      </section>

      <section className="mt-10 border-t border-line pt-6" aria-labelledby="retours">
        <h2 id="retours" className="font-display text-2xl font-extrabold uppercase">Mes retours</h2>
        <pre className="mt-3 overflow-x-auto bg-track p-3 text-sm whitespace-pre-wrap select-all">
          {lines.length ? lines.join('\n') : 'Rien de choisi pour l’instant.'}
        </pre>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={copy}
            disabled={!lines.length}
            className="min-h-11 bg-ink px-4 font-display font-bold text-bg uppercase disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-fastest"
          >
            Copier mes retours
          </button>
          <button
            type="button"
            onClick={() => save({ choice: '', note: '' })}
            className="min-h-11 px-2 text-mute underline underline-offset-4 hover:text-ink"
          >
            Tout effacer
          </button>
          <span role="status" className="text-sm text-mute">
            {copied}
          </span>
        </div>
        <p className="mt-3 text-sm text-mute">
          Dans le jeu : <code>/garage?retro=A</code> (ou B, C ; sans rien, l’actuel corrigé), combinable avec <code>&amp;son=3</code>.
        </p>
      </section>
    </main>
  )
}

function Shape({ values }) {
  if (!values) return <div className="h-12 border-y border-dashed border-line" aria-hidden="true" />
  const top = Math.max(...values, 0.01)
  const points = values.map((value, index) => `${index},${24 - (value / top) * 22}`).join(' ')
  const lower = values.map((value, index) => `${values.length - 1 - index},${24 + (values[values.length - 1 - index] / top) * 22}`).join(' ')
  return (
    <svg viewBox={`0 0 ${values.length} 48`} preserveAspectRatio="none" className="h-12 w-full" role="img" aria-label="Forme du son de la dernière écoute">
      <polygon points={`${points} ${lower}`} className="fill-mute/60" />
    </svg>
  )
}
