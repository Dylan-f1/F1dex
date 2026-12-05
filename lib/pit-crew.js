// Équipe de l'arrêt aux stands : qui fait quoi, où, et à quel instant de l'arrêt. Module pur, testé avec
// `node --test` ; le dessin est dans components/drive-crew.js. Postes inspirés d'un arrêt de F1 : trois mécaniciens
// par roue (pistolet, ancienne roue, nouvelle roue), un cric à l'avant et un à l'arrière, un homme sur chaque flanc,
// deux à l'aileron avant, un chef de l'arrêt.
// Repère voiture : x vers l'avant, z vers la droite (m). Cap d'un mécanicien : 0 = vers l'avant de la voiture,
// +π/2 = vers la gauche (même sens que `heading`). `garage` : +1 si les garages sont à droite, −1 à gauche.

import { PIT_RULES } from './pit-stop.js'

// Instants (s) depuis l'immobilisation ; tout tient dans PIT_RULES.service.
export const STOP_TIMES = {
  liftUp: [0.15, 0.45],
  guns: [
    [0.2, 0.7],
    [1.65, 2.15],
  ],
  wheelsOff: 0.7, // les roues quittent les moyeux
  oldOut: [0.7, 1.15],
  newIn: [1.15, 1.65],
  wheelsOn: 1.65,
  gunsDone: 2.15, // les pistolets lèvent la main
  liftDown: [2.3, 2.55],
  clear: 2.55, // les crics s'écartent : la voiture peut partir
}
export const LIFT = 0.12 // m : hauteur de la voiture sur les crics
export const CREW = {
  approach: 90, // m avant le box : l'équipe sort
  hold: 1.1, // s sur place après le départ de la voiture
  jackReady: 3, // m avant le box : les crics se présentent
}
// Roues de la voiture quand le modèle n'en donne pas : { x, z, front }.
export const WHEEL_SPOTS = [
  { x: 1.8, z: -0.82, front: true },
  { x: 1.8, z: 0.82, front: true },
  { x: -1.8, z: -0.82, front: false },
  { x: -1.8, z: 0.82, front: false },
]

// Une pose, en radians : penché du buste, puis bras (épaule, coude) et jambes (hanche, genou), gauche puis droite.
// Épaule et hanche : angle depuis la verticale, positif vers l'avant ; coude et genou : pliure.
const pose = (lean, armL, elbowL, armR, elbowR, legL, kneeL, legR, kneeR) =>
  Object.freeze([lean, armL, elbowL, armR, elbowR, legL, kneeL, legR, kneeR])
export const POSES = {
  stand: pose(0.02, 0.08, 0.2, 0.08, 0.2, 0.02, 0, -0.02, 0),
  ready: pose(0.45, 0.55, 0.85, 0.55, 0.85, 0.75, 1.3, 0.35, 0.95),
  kneel: pose(0.4, 1.1, 0.35, 1.1, 0.35, 1.5, 1.5, -0.1, 1.65),
  carry: pose(0.2, 0.7, 0.8, 0.7, 0.8, 0.4, 0.6, -0.1, 0.35),
  lever: pose(0.65, 0.95, 0.15, 0.95, 0.15, 0.85, 0.95, -0.35, 0.25),
  brace: pose(0.35, 1.3, 0.25, 1.3, 0.25, 0.35, 0.55, -0.2, 0.2),
  raise: pose(0, 0.1, 0.2, 2.9, 0.15, 0.02, 0, -0.02, 0),
}
export const mixPoses = (from, to, share) => from.map((value, index) => value + (to[index] - value) * share)

export const BODY = { thigh: 0.43, shin: 0.43, knee: 0.08, sole: 0.05 } // m

// Hauteur des hanches pour que le point le plus bas des jambes (genou à terre ou semelle) touche le sol.
export function hipHeight(values) {
  let lowest = 0
  for (const [hip, bend] of [
    [values[5], values[6]],
    [values[7], values[8]],
  ]) {
    const knee = -BODY.thigh * Math.cos(hip)
    const foot = knee - BODY.shin * Math.cos(hip - bend)
    lowest = Math.min(lowest, knee - BODY.knee, foot - BODY.sole)
  }
  return -lowest
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smooth = (value) => value * value * (3 - 2 * value) // départ et arrivée en douceur
const ramp = (t, [from, to]) => smooth(clamp((t - from) / (to - from), 0, 1))

// L'état de la voiture et des roues à l'instant `t` de l'arrêt.
export function stopFrame(t) {
  const { liftUp, liftDown, wheelsOff, wheelsOn, oldOut, newIn, guns } = STOP_TIMES
  return {
    lift: LIFT * (ramp(t, liftUp) - ramp(t, liftDown)),
    mounted: t < wheelsOff || t >= wheelsOn,
    fresh: t >= wheelsOn, // les roues posées sont les neuves
    oldOut: ramp(t, oldOut), // ancienne roue : 0 sur le moyeu, 1 dans les mains
    newIn: ramp(t, newIn), // nouvelle roue : 0 dans les mains, 1 sur le moyeu
    gun: guns.some(([from, to]) => t >= from && t < to),
  }
}

// Ce que fait l'équipe : 'idle' (au garage), 'ready' (autour de l'emplacement, la voiture arrive), 'service', ou
// 'release' (la voiture vient de partir). `sinceRelease` : secondes depuis la fin du dernier arrêt.
export function crewMode(pit, toBox, sinceRelease) {
  if (pit.service > 0) return 'service'
  if (sinceRelease < CREW.hold) return 'release'
  if (pit.inLane && !pit.served && toBox < CREW.approach && toBox > -PIT_RULES.boxHalf) return 'ready'
  return 'idle'
}

export const facing = (x, z, towardsX, towardsZ) => Math.atan2(-(towardsZ - z), towardsX - x)

// Places autour de la voiture, dans son repère : [{ x, z, face, pose, quick }], toujours dans le même ordre (pour
// chaque roue : pistolet, ancienne roue, nouvelle roue ; puis cric avant, cric arrière, flancs, aileron, chef).
// `wheels` : les deux roues avant d'abord. `toBox` : mètres qui restent avant l'emplacement.
export function crewTargets(wheels, mode, t, garage, toBox = Infinity) {
  const working = mode === 'service'
  const done = mode === 'release'
  const wide = working ? 1 : mode === 'ready' ? 1.2 : 1.35 // on s'écarte tant que la voiture roule
  const frame = stopFrame(working ? t : done ? PIT_RULES.service : 0)
  const spot = (x, z, towardsX, towardsZ, name, quick = false) => ({ x, z, face: facing(x, z, towardsX, towardsZ), pose: POSES[name], quick })
  const targets = []
  for (const wheel of wheels) {
    const side = Math.sign(wheel.z) || 1
    const out = wheel.front ? 1 : -1 // vers le bout de la voiture le plus proche
    const gunZ = wheel.z + side * 0.78 * wide
    const signal = working && t >= STOP_TIMES.gunsDone
    targets.push(spot(wheel.x, gunZ, wheel.x, wheel.z, signal ? 'raise' : working ? 'kneel' : done ? 'stand' : 'ready'))
    const carried = done || (working && t >= STOP_TIMES.wheelsOff - 0.15)
    const away = working || done ? frame.oldOut : 0
    const offX = wheel.x + out * (0.72 + 0.25 * away)
    const offZ = wheel.z + side * (0.72 * wide + 0.35 * away)
    targets.push(spot(offX, offZ, wheel.x, wheel.z, carried ? 'carry' : 'ready'))
    const near = working ? frame.newIn : 0
    const onX = wheel.x - out * (0.72 - 0.2 * near)
    const onZ = wheel.z + side * (0.95 * wide - 0.25 * near)
    const holding = mode === 'ready' || (working && t < STOP_TIMES.wheelsOn)
    targets.push(spot(onX, onZ, wheel.x, wheel.z, holding ? 'carry' : done ? 'stand' : 'ready'))
  }
  const front = wheels[0].x
  const rear = wheels[wheels.length - 1].x
  const jacking = working && t < STOP_TIMES.clear
  const waiting = working || done ? 'stand' : 'ready'
  // Le cric avant se présente quand la voiture arrive ; celui de l'arrière attend qu'elle soit passée.
  for (const [x, side, early] of [
    [front + 1.9, garage, mode === 'ready' && toBox < CREW.jackReady],
    [rear - 1.9, -garage, false],
  ]) {
    const inPlace = jacking || early
    const z = inPlace ? 0 : side * 2
    targets.push(spot(x, z, 0, z, inPlace ? 'lever' : waiting, true))
  }
  for (const side of [-1, 1]) {
    const bracing = working && t < STOP_TIMES.clear
    targets.push(spot(0.15, side * 1.35 * wide, 0.15, 0, bracing ? 'brace' : waiting))
  }
  for (const side of [-1, 1]) {
    const z = side * 1.2 * wide
    targets.push(spot(front + 1.35, z, front + 0.6, 0, done ? 'stand' : 'ready'))
  }
  targets.push(spot(front + 1.6, garage * 2.7, 0, 0, working && t < STOP_TIMES.clear ? 'raise' : 'stand'))
  return targets
}

export const CREW_SIZE = crewTargets(WHEEL_SPOTS, 'service', 0, 1).length

// En attente dans le garage, sur deux rangs face à la voie. Repère de l'emplacement : x le long de la voie, `q` vers
// les garages (z = garage × q). `facade` : distance à la façade ; `centre` : milieu de l'ouverture, en x.
export function idleTargets(facade, centre, garage) {
  const first = Math.ceil(CREW_SIZE / 2)
  return Array.from({ length: CREW_SIZE }, (_, index) => {
    const back = index >= first
    const column = back ? index - first : index
    const inRow = back ? CREW_SIZE - first : first
    // Un peu de désordre, toujours le même : des gens qui attendent, pas une rangée de quilles.
    const jitter = (seed) => Math.sin((index + 1) * seed)
    const x = centre + (column - (inRow - 1) / 2) * 0.82 + jitter(12.9) * 0.14
    const z = garage * (facade + (back ? 2.2 : 1.1) + jitter(78.2) * 0.2)
    return { x, z, face: facing(x, z, x, 0) + jitter(37.7) * 0.45, pose: POSES.stand, quick: false }
  })
}
