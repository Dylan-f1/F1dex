// Pas de simulation de la conduite dans le noyau Rust (tranche 5 de docs/SPEC-MOTEUR.md) : même résultat que `stepDrive`
// de lib/car-drive.js, l'état de course restant dans le WASM (`ConduiteNoyau`, engine/noyau/src/conduite.rs).
//
// Une conduite résidente par piste, créée au premier pas : les tables de la piste (points, relief, équipements, voie des
// stands, réglages) passent **une fois** dans la mémoire du WASM. Chaque image : un appel `avancer`, puis la lecture d'un
// tampon plat recopié dans l'objet état habituel. Quand l'état JS n'est plus celui rendu à l'image précédente (nouvelle
// course, remise en piste du menu, choix du train, téléportation d'un test), l'état entier est repoussé dans le WASM
// avant le pas. `hitsScenery` reste en JS : quand le noyau demande si un point touche le décor, on répond puis on reprend.
//
// Sans noyau branché (le défaut), `pasConduite` rend simplement `stepDrive` : le JS reste le chemin par défaut.

import { DRIVE, stepDrive } from './car-drive.js'
import { KERB_WIDTH, getFeatures } from './circuit-features.js'
import { hitsScenery } from './circuit-scenery.js'
import { glueNoyau } from './noyau.js'
import { getPitLane } from './pit-lane.js'
import { PIT_RULES } from './pit-stop.js'
import { COMPOUNDS, COMPOUND_IDS, OFF_TRACK_WEAR, TYRE_WEAR } from './tyres.js'

const SURFACES = ['asphalt', 'grass', 'kerb', 'gravel']
const AIDES = { high: 0, normal: 1, off: 2 }
const ENTETE = 59 // cases de tête du tampon d'état (Course::ecrire)

const nul = (value) => (Number.isNaN(value) ? null : value)
const nan = (value) => (value === null || value === undefined ? NaN : value)

function reglages() {
  return Float64Array.from([
    DRIVE.subStep, DRIVE.maxStep, DRIVE.lapMinProgress, DRIVE.lightsCount, DRIVE.lightsInterval, DRIVE.trackLimitMargin,
    DRIVE.recoverDistance, DRIVE.carHalf, DRIVE.jumpDistance, DRIVE.profileBin, DRIVE.sectors,
    PIT_RULES.limit, PIT_RULES.limiterDecel, PIT_RULES.boxDecel, PIT_RULES.creep, PIT_RULES.boxHalf, PIT_RULES.stopped,
    PIT_RULES.service, PIT_RULES.entryMargin, PIT_RULES.wallTurn, PIT_RULES.wallFriction,
    KERB_WIDTH,
    ...COMPOUND_IDS.flatMap((id) => [COMPOUNDS[id].grip, COMPOUNDS[id].life]),
    TYRE_WEAR.freeLaps, TYRE_WEAR.minDistance, TYRE_WEAR.fade, TYRE_WEAR.cliffFrom, TYRE_WEAR.cliff,
    OFF_TRACK_WEAR.grass, OFF_TRACK_WEAR.gravel,
  ])
}

function creer(glue, track) {
  const count = track.points.length
  const points = new Float64Array(count * 2)
  track.points.forEach((point, index) => {
    points[2 * index] = point.x
    points[2 * index + 1] = point.z
  })
  const features = getFeatures(track)
  const equipements = new Float64Array(1 + 6 * count)
  equipements[0] = features.street ? 1 : 0
  ;[features.kerb.left, features.kerb.right, features.gravel.left, features.gravel.right, features.wall.left, features.wall.right].forEach((table, k) =>
    equipements.set(table, 1 + k * count),
  )
  const lane = getPitLane(track)
  const voie = lane
    ? Float64Array.from([
        lane.entry, lane.exit, lane.wallStart, lane.wallEnd, lane.box, lane.sign,
        lane.dims.wall, lane.dims.wallEase, lane.dims.wallHalf, lane.dims.endZone ?? 0, lane.dims.width,
        lane.building ? 1 : 0, lane.building?.from ?? 0, lane.building?.to ?? 0, lane.profile ? 1 : 0,
      ])
    : new Float64Array(0)
  return new glue.ConduiteNoyau(
    points,
    Float64Array.from(track.cumulative),
    track.length,
    track.width,
    track.spacing,
    Float64Array.from(track.relief?.grade ?? []),
    Float64Array.from(track.relief?.bend ?? []),
    equipements,
    voie,
    Float64Array.from((lane?.profile ?? []).flat()),
    reglages(),
  )
}

// Objet état → tampon plat (même disposition que `Course::ecrire`).
export function encoderEtat(state) {
  const profile = state.profile
  const best = state.bestProfile
  const out = new Float64Array(ENTETE + profile.length + (best?.length ?? 0) + 3 * state.stints.length)
  const head = [
    state.x, state.z, state.heading, state.u, state.v, state.r, state.steer, state.gear, state.rpm, state.shift, state.fx, state.side, state.brakePedal ?? 0,
    state.speed, state.distance, state.onTrack ? 1 : 0, state.offset, Math.max(0, SURFACES.indexOf(state.surface)), state.crashes, state.s, state.travelled,
    state.phase === 'racing' ? 1 : 0, state.t, state.hold, state.lightsLit, state.lapTime, state.running ? 1 : 0, state.lapValid ? 1 : 0, state.sector,
    ...state.sectors.map(nan), state.lastSectors ? 1 : 0, ...(state.lastSectors ?? [null, null, null]).map(nan), ...state.bestSectors.map(nan),
    nan(state.delta), state.laps, nan(state.lastLap), state.lastLapValid ? 1 : 0, nan(state.bestLap), state.bestSerial, state.recoveries, nan(state.raceLaps),
    state.finished ? 1 : 0, state.raceTime, COMPOUND_IDS.indexOf(state.tyre.compound), state.tyre.wear, COMPOUND_IDS.indexOf(state.nextCompound),
    state.pit.inLane ? 1 : 0, state.pit.served ? 1 : 0, state.pit.service, best ? 1 : 0, state.stints.length, profile.length, best?.length ?? 0,
  ]
  out.set(head, 0)
  out.set(profile.map(nan), ENTETE)
  if (best) out.set(best.map(nan), ENTETE + profile.length)
  state.stints.forEach((stint, index) => out.set([COMPOUND_IDS.indexOf(stint.compound), stint.from, stint.lap], ENTETE + profile.length + (best?.length ?? 0) + 3 * index))
  return out
}

// Tampon plat → objet état (mêmes champs que `createDriveState`).
export function decoderEtat(a) {
  const profileLength = a[57]
  const bestLength = a[58]
  const profile = Array.from(a.subarray(ENTETE, ENTETE + profileLength), nul)
  const base = ENTETE + profileLength + bestLength
  return {
    x: a[0], z: a[1], heading: a[2], u: a[3], v: a[4], r: a[5], steer: a[6], gear: a[7], rpm: a[8], shift: a[9], fx: a[10], side: a[11], brakePedal: a[12],
    speed: a[13],
    distance: a[14],
    onTrack: a[15] !== 0,
    offset: a[16],
    surface: SURFACES[a[17]],
    crashes: a[18],
    s: a[19],
    travelled: a[20],
    phase: a[21] !== 0 ? 'racing' : 'lights',
    t: a[22],
    hold: a[23],
    lightsLit: a[24],
    lapTime: a[25],
    running: a[26] !== 0,
    lapValid: a[27] !== 0,
    sector: a[28],
    sectors: [nul(a[29]), nul(a[30]), nul(a[31])],
    lastSectors: a[32] !== 0 ? [nul(a[33]), nul(a[34]), nul(a[35])] : null,
    bestSectors: [nul(a[36]), nul(a[37]), nul(a[38])],
    profile,
    bestProfile: a[55] !== 0 ? Array.from(a.subarray(ENTETE + profileLength, base), nul) : null,
    delta: nul(a[39]),
    laps: a[40],
    lastLap: nul(a[41]),
    lastLapValid: a[42] !== 0,
    bestLap: nul(a[43]),
    bestSerial: a[44],
    recoveries: a[45],
    raceLaps: nul(a[46]),
    finished: a[47] !== 0,
    raceTime: a[48],
    tyre: { compound: COMPOUND_IDS[a[49]], wear: a[50] },
    nextCompound: COMPOUND_IDS[a[51]],
    stints: Array.from({ length: a[56] }, (_, i) => ({ compound: COMPOUND_IDS[a[base + 3 * i]], from: a[base + 3 * i + 1], lap: a[base + 3 * i + 2] })),
    pit: { inLane: a[52] !== 0, served: a[53] !== 0, service: a[54] },
  }
}

// `stepDrive(track, state, input, dt)` avec le noyau : un appel par image dans le cas courant. `last` : le dernier état
// rendu, pour savoir si l'état reçu vient d'ailleurs.
export function pasConduite(track) {
  const glue = glueNoyau()
  if (!glue?.ConduiteNoyau) return (state, input, dt) => stepDrive(track, state, input, dt)
  let conduite = null
  let last = null
  let repli = false
  // Compteurs de contrôle (pas des durées), lus dans la console : `__moteurPaddock.conduite`.
  const compteurs = { images: 0, etatsRepousses: 0, questions: 0, repli: false }
  if (globalThis.__moteurPaddock) globalThis.__moteurPaddock.conduite = compteurs
  return (state, input, dt) => {
    if (repli) return stepDrive(track, state, input, dt)
    try {
      conduite ??= creer(glue, track)
      if (state !== last) {
        conduite.poser_etat(encoderEtat(state))
        compteurs.etatsRepousses += 1
      }
      let statut = conduite.avancer(dt, input.throttle ?? 0, input.brake ?? 0, input.steer ?? 0, AIDES[input.assist] ?? 0, Boolean(input.reset))
      while (statut === 1) {
        compteurs.questions += 1
        statut = conduite.reprendre(hitsScenery(track, conduite.question_x(), conduite.question_z()))
      }
      compteurs.images += 1
      last = { ...decoderEtat(conduite.etat()) }
      return last
    } catch (error) {
      console.warn('[moteur] conduite Rust indisponible, repli sur le JavaScript :', error)
      repli = true
      compteurs.repli = true
      return stepDrive(track, state, input, dt)
    }
  }
}
