// Tranche 5 : la conduite entière (`stepDrive` de lib/car-drive.js) contre son portage Rust (`ConduiteNoyau`, par
// lib/conduite-rust.js), avec le `.wasm` livré. Tolérances écrites avant le code : docs/SPEC-MOTEUR.md, « Tranche 5 ».
//
// - Niveau 0, boucle ouverte : à chaque image, le Rust part du **même** état JS (état repoussé dans le WASM) et fait le
//   même pas ; tous les champs numériques à ≤ 1e-9 en relatif, tous les champs discrets identiques.
// - Niveau 1, boucle fermée : le pilote automatique conduit en JS et, de son côté, en Rust (chacun avec son état) ;
//   mêmes tours, mêmes sorties et remises en piste, temps au tour ≤ 5 ms, trajectoire ≤ 0,05 m à chaque image.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildCircuitTrack, buildDriveTrack, createDriveState, stepDrive } from '../lib/car-drive.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { pasConduite } from '../lib/conduite-rust.js'
import { brancherNoyau } from '../lib/noyau.js'
import { getPitLane, relOf } from '../lib/pit-lane.js'
import { FICTIVE_RELIEF } from '../lib/relief.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'
import { followCentreLine, makePitPilot, STEP } from './pit-pilot.js'
import { makePilot } from './pilot.js'

const WASM = new URL('../public/moteur/paddock_noyau_bg.wasm', import.meta.url)
const skip = !existsSync(WASM) && 'WASM absent : npm run moteur'
const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const circuit = (name) => {
  const key = String(circuits[name].circuitKey)
  return buildCircuitTrack(buildTrack(circuits[name]).points, { key, relief: RELIEF[key] })
}

export const TOLERANCE = { relatif: 1e-9, temps: 0.005, trajectoire: 0.05 }

async function glue() {
  const noyau = await import('../lib/moteur/paddock_noyau.js')
  noyau.initSync({ module: readFileSync(WASM) })
  return noyau
}

// Écart relatif maximal entre deux états ; les champs discrets (texte, booléen, nombre entier d'un compteur) doivent
// être identiques. Rend { max, ou } (le pire champ).
function ecart(a, b, chemin = '', pire = { max: 0, ou: '' }) {
  if (a === null || b === null || typeof a !== 'object') {
    if (typeof a === 'number' && typeof b === 'number' && !(Number.isNaN(a) && Number.isNaN(b))) {
      const relatif = Math.abs(a - b) / Math.max(1, Math.abs(a))
      if (relatif > pire.max) Object.assign(pire, { max: relatif, ou: chemin })
    } else if (a !== b && !(Number.isNaN(a) && Number.isNaN(b))) {
      Object.assign(pire, { max: Infinity, ou: `${chemin} : ${a} contre ${b}` })
    }
    return pire
  }
  if (Array.isArray(a) !== Array.isArray(b) || Object.keys(a).length !== Object.keys(b).length) {
    Object.assign(pire, { max: Infinity, ou: `${chemin} : forme différente` })
    return pire
  }
  for (const key of Object.keys(a)) ecart(a[key], b[key], `${chemin}.${key}`, pire)
  return pire
}

// Les compteurs et indicateurs discrets doivent rester identiques à chaque image, quel que soit l'écart numérique.
// Les 10 premières secondes : sur un pilote « fou » (chocs, remises en piste, glissades), la boucle fermée est chaotique
// (un écart d'un bit grandit à chaque choc) : elle n'est exigée que sur ce début ; la boucle ouverte l'est sur tout.
const DEBUT = 600
const DISCRETS = ['gear', 'phase', 'sector', 'laps', 'lapValid', 'lastLapValid', 'surface', 'crashes', 'recoveries', 'finished', 'onTrack', 'bestSerial', 'lightsLit', 'running']

function rejouer(name, road, depart, [pilotJs, pilotRust], { max, arret }, stepJs, stepRust, stepOuvert) {
  let js = depart
  let rust = depart
  const stats = { images: 0, ouvert: 0, trajectoire: 0, discretsDifferents: 0, ouvertPire: '', tours: [] }
  for (let image = 0; image < max; image += 1) {
    const inputJs = pilotJs(js)
    const suivantJs = stepJs(road, js, inputJs, STEP)
    // Niveau 0 : le Rust repart du même état que le JS et fait le même pas.
    const ouvert = stepOuvert(js, inputJs, STEP)
    const pire = ecart(suivantJs, ouvert)
    if (pire.max > stats.ouvert) Object.assign(stats, { ouvert: pire.max, ouvertPire: `image ${image} ${pire.ou}` })
    // Niveau 1 : chaque côté conduit avec son propre état.
    const suivantRust = stepRust(rust, pilotRust(rust), STEP)
    const gap = Math.hypot(suivantJs.x - suivantRust.x, suivantJs.z - suivantRust.z)
    stats.trajectoire = Math.max(stats.trajectoire, gap)
    if (image < DEBUT) stats.trajectoireDebut = Math.max(stats.trajectoireDebut ?? 0, gap)
    const different = DISCRETS.find((k) => suivantJs[k] !== suivantRust[k])
    if (different) {
      stats.discretsDifferents += 1
      if (image < DEBUT) stats.discretsDebut = (stats.discretsDebut ?? 0) + 1
      stats.premier ??= `image ${image} : ${different} JS ${suivantJs[different]} Rust ${suivantRust[different]}, écart de position ${Math.hypot(suivantJs.x - suivantRust.x, suivantJs.z - suivantRust.z).toExponential(2)} m avant ce pas ${Math.hypot(js.x - rust.x, js.z - rust.z).toExponential(2)}`
    }
    if (suivantJs.laps > js.laps && suivantRust.laps > rust.laps) stats.tours.push([suivantJs.lastLap, suivantRust.lastLap])
    js = suivantJs
    rust = suivantRust
    stats.images = image + 1
    if (arret?.(js, rust)) break
  }
  stats.js = js
  stats.rust = rust
  return stats
}

function verifier(name, stats, { chaotique = false } = {}) {
  const nombres = `${name} : ${stats.images} images, boucle ouverte écart relatif max ${stats.ouvert.toExponential(2)} (${stats.ouvertPire}), boucle fermée trajectoire max ${stats.trajectoire.toExponential(2)} m, images aux indicateurs discrets différents ${stats.discretsDifferents}${stats.premier ? ` (premier : ${stats.premier})` : ''}, tours ${stats.tours.length}`
  console.log(`# ${nombres}`)
  assert.ok(stats.ouvert <= TOLERANCE.relatif, `niveau 0 : ${nombres}`)
  const discrets = chaotique ? (stats.discretsDebut ?? 0) : stats.discretsDifferents
  const trajectoire = chaotique ? (stats.trajectoireDebut ?? 0) : stats.trajectoire
  assert.equal(discrets, 0, `niveau 1 : indicateurs discrets : ${nombres}`)
  assert.ok(trajectoire <= TOLERANCE.trajectoire, `niveau 1 : trajectoire : ${nombres}`)
  if (chaotique) return
  for (const [a, b] of stats.tours) assert.ok(Math.abs(a - b) <= TOLERANCE.temps, `niveau 1 : temps au tour JS ${a} Rust ${b}`)
  for (const key of ['laps', 'crashes', 'recoveries']) assert.equal(stats.rust[key], stats.js[key], `${name} : ${key}`)
}

export const avertissements = []

async function montrer(name, road, fabriquerDepart, pilotFor, options) {
  getScenery(road) // décor calculé en JS d'abord (même objet piste des deux côtés), le noyau est branché ensuite
  getPitLane(road)
  const noyau = await glue()
  brancherNoyau(noyau)
  const warn = console.warn
  console.warn = (...args) => avertissements.push(args.join(' '))
  try {
    const stepRust = pasConduite(road)
    const stepOuvert = pasConduite(road)
    const depart = fabriquerDepart(road)
    const stats = rejouer(name, road, depart, [pilotFor(road), pilotFor(road)], options, stepDrive, stepRust, (state, input, dt) => stepOuvert(state, input, dt))
    verifier(name, stats, options)
    assert.deepEqual(avertissements, [], `${name} : le noyau a basculé sur le JS`)
    return stats
  } finally {
    console.warn = warn
    brancherNoyau(null)
  }
}

const unTour = { max: 60 * 300, arret: (js) => js.laps >= 1 && js.phase === 'racing' }

test('pilote automatique, fictif : un tour, JS contre Rust (feux de départ compris)', { skip }, async () => {
  const road = buildDriveTrack({ relief: FICTIVE_RELIEF })
  await montrer('fictif', road, (r) => createDriveState(r, { hold: 1, raceLaps: 3 }), (r) => makePilot(r), unTour)
})

test('course de 2 tours, fictif : meilleur tour, écart au meilleur (Écart), drapeau à damier, JS contre Rust', { skip }, async () => {
  const road = buildDriveTrack({ relief: FICTIVE_RELIEF })
  let apres = 0
  const stats = await montrer('damier fictif', road, (r) => createDriveState(r, { hold: 1, raceLaps: 2 }), (r) => makePilot(r), {
    max: 60 * 200,
    arret: (js) => js.finished && (apres += 1) > 120, // 2 s de plus après le damier : chrono, tours et usure doivent rester figés
  })
  assert.equal(stats.js.finished, true, 'le damier tombe en JS')
  assert.equal(stats.rust.finished, true, 'le damier tombe en Rust')
  assert.equal(stats.tours.length, 2, 'deux tours bouclés des deux côtés (le deuxième est comparé au meilleur du premier)')
  assert.equal(stats.js.running, false)
  assert.equal(stats.rust.bestSerial, stats.js.bestSerial, 'même nombre de nouveaux meilleurs tours')
  assert.ok(Math.abs(stats.js.bestLap - stats.rust.bestLap) <= TOLERANCE.temps)
  assert.ok(Math.abs(stats.rust.tyre.wear - stats.js.tyre.wear) <= TOLERANCE.relatif, 'même usure à la fin (figée après le damier : la boucle ouverte compare chaque image)')
})

test('pilote automatique, Suzuka : un tour, JS contre Rust', { skip }, async () => {
  const road = circuit('suzuka')
  await montrer('suzuka', road, (r) => createDriveState(r, { lights: false }), (r) => makePilot(r), unTour)
})

test('pilote automatique, Monaco (glissières de rue, voie des stands, décor) : un tour, JS contre Rust', { skip }, async () => {
  const road = circuit('monaco')
  await montrer('monaco', road, (r) => createDriveState(r, { lights: false }), (r) => makePilot(r), unTour)
})

// Passage piloté par la voie des stands (limiteur, arrêt au box, changement de train, sortie), comme tests/pit-lane.test.js.
for (const name of ['fictif', 'monaco', 'suzuka']) {
  test(`voie des stands, ${name} : arrêt au box, JS contre Rust`, { skip }, async () => {
    const road = name === 'fictif' ? buildDriveTrack({ relief: FICTIVE_RELIEF }) : circuit(name)
    const lane = getPitLane(road)
    const stats = await montrer(
      `stands ${name}`,
      road,
      (r) => {
        const lane = getPitLane(r)
        let state = followCentreLine(r, createDriveState(r, { lights: false }), 4, r.length + lane.entry - 90)
        return { ...state, u: 20, gear: 2, lapValid: true }
      },
      (r) => makePitPilot(r),
      { max: 60 * 60, arret: (js) => js.stints.length > 1 && relOf(road, js.s) > lane.exit + 15 },
    )
    assert.ok(stats.js.stints.length >= 2, `${name} : un arrêt aux stands en JS`)
    assert.equal(stats.rust.stints.length, stats.js.stints.length, `${name} : mêmes relais en Rust`)
  })
}

// Pilote « fou » : un pilote automatique perturbé par des rafales de volant, de gaz et de frein tirées au hasard, des
// marches arrière et des touches de remise en piste. Il sort de la piste, touche glissières, tribunes et immeubles
// (la question `hitsScenery`), roule sur l'herbe, le gravier et les vibreurs : tous les chemins hors du tour propre.
function piloteFou(seed) {
  return (road) => piloteFouPour(seed, road)
}

function piloteFouPour(seed, road) {
  let a = seed >>> 0
  const random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  {
    const propre = makePilot(road)
    let reste = 0
    let rafale = null
    return (state) => {
      if (reste <= 0) {
        reste = 20 + Math.floor(random() * 90)
        rafale = random() < 0.5 ? null : { throttle: random() < 0.5 ? 1 : 0, brake: random() < 0.3 ? random() : 0, steer: random() * 2 - 1, reset: random() < 0.03, assist: ['high', 'normal', 'off'][Math.floor(random() * 3)] }
      }
      reste -= 1
      return rafale ? { ...rafale, reset: rafale.reset && reste === 0 } : propre(state)
    }
  }
}

for (const name of ['fictif', 'suzuka', 'monaco']) {
  for (const seed of [1, 2]) {
    test(`pilote fou (sorties, glissières, décor, remises en piste), ${name}, graine ${seed} : JS contre Rust`, { skip }, async () => {
      const road = name === 'fictif' ? buildDriveTrack({ relief: FICTIVE_RELIEF }) : circuit(name)
      const stats = await montrer(`fou ${name} ${seed}`, road, (r) => createDriveState(r, { lights: false, raceLaps: 3 }), piloteFou(seed * 7919), { max: 60 * 120, chaotique: true })
      console.log(`#   couverture : ${stats.js.crashes} chocs, ${stats.js.recoveries} remises en piste, tours ${stats.js.laps}`)
    })
  }
}
