// Voie des stands, déduite de la ligne centrale : un couloir le long de la piste, autour de la ligne de départ, avec
// une route d'entrée, une partie séparée de la piste par un muret, l'emplacement du box et une route de sortie.
// MultiViewer ne donne que l'axe du circuit : ce n'est pas la vraie voie des stands. Module pur, testé avec
// `node --test`. Ne dépend que de lib/drive-track.js (et du noyau Rust facultatif, lib/noyau.js) : les équipements et le décor s'adaptent à elle.
//
// `rel` : abscisse comptée depuis la ligne de départ, négative avant la ligne. `p` : écart à l'axe de la piste,
// positif du côté des stands.

import { indexAt, offsetPoint } from './drive-track.js'
import { pisteNoyau, zoneNoyau } from './noyau.js'

export const PIT_LANE = {
  wall: 2.2, // m au-delà du bord de piste : axe du muret
  wallHalf: 0.25, // m : demi-épaisseur du muret
  wallHeight: 1,
  wallEase: 8, // m : le muret prend sa pleine emprise sur cette longueur, pas d'un coup
  width: 11.5, // m au-delà du bord : bord extérieur de la voie
  box: 7.4, // m au-delà du bord : axe de l'emplacement du box
  buildingGap: 1.2, // m entre le bord de la voie et le bâtiment des stands
  taper: { min: 40, max: 70, share: 0.22 }, // longueur des routes d'entrée et de sortie
  reach: { behind: 220, ahead: 300 }, // m de part et d'autre de la ligne de départ
  minLength: 150,
  gentle: 1 / 110, // courbure maximale que la voie peut suivre
  straight: 1 / 300, // courbure maximale devant le bâtiment des stands
  minBuilding: 30,
  maxBuilding: 220,
}

// Mesures en travers (m au-delà du bord de piste), propres à chaque voie : `lane.dims`. Modèle générique : piste,
// muret, voie (allée rapide puis emplacements), bâtiment des stands au-delà de la voie.
export const GENERIC_DIMS = {
  garages: 'outside', // le bâtiment est au-delà de la voie
  wall: PIT_LANE.wall,
  wallHalf: PIT_LANE.wallHalf,
  wallEase: PIT_LANE.wallEase,
  width: PIT_LANE.width,
  box: PIT_LANE.box,
  apron: PIT_LANE.wall + PIT_LANE.wallHalf, // fin du dégagement en béton, début de l'enrobé de la voie
  boxLine: 5.2, // ligne entre l'allée rapide et les emplacements
  gantryLeg: PIT_LANE.wall, // pied du portique de départ, quand la voie passe sous lui
}

// Monaco (docs/SPEC-MONACO-STANDS.md, étape 3, choix « A » de Dylan le 2026-12-13, construit le 2026-12-14 dans la
// variante « repère de la piste », À CONFIRMER par Dylan) : piste, dalle, garages, voie. Les garages font office de
// muret (un bloc de 10 m que la voiture ne traverse pas), la voie passe derrière eux, côté port. Entrée juste après le
// virage 19 (s 2931), sortie avant le virage 1 (s 194) ; les rel sont comptés depuis la ligne de départ.
const MONACO_BAY = 5 // m par garage (comme BAY de lib/pit-garage.js)

export const MONACO_PIT = {
  circuit: '22',
  side: 'right',
  entry: -300,
  wallStart: -150, // début des garages
  wallEnd: 60, // fin des garages
  exit: 165,
  blocks: 13, // blocs de 3 garages (FIA 2024 : 13 blocs de 3 baies)
  baysPerBlock: 3,
  blockGap: 1, // m entre deux blocs
  // Coupe : 18,7 m au total, comme avant : barrière et clôture (jusqu'à 1,2 m), espace libre, garages (face arrière à
  // 3,5 m, façade à 10,2 m), voie de 8,5 m. Avec 10 m de garages et 9 m de voie (20,2 m), la Piscine (46 × 36 m, posée
  // entre la voie et la route de la Piscine) ne tenait plus qu'à 40 m de long : mesuré le 2026-12-14, voir DECISIONS.
  // 2026-12-15 (retour de Dylan 1.5 : « il y a un espace entre ») : les photos montrent une barrière, un grillage et un
  // espace libre entre la piste et le dos des garages ; la barrière est la même qu'avant pour la conduite (le bloc
  // pleine largeur, de 1,2 à 10,2 m, arrête la voiture), seule la face arrière des garages recule, de 1,2 à 3,5 m.
  dims: {
    garages: 'between', // piste | barrière et espace libre | garages | voie
    barrier: 1.2, // face de la barrière (côté piste) : la voiture glisse contre elle
    slab: 3.5, // face arrière des garages
    garageDepth: 6.7, // de 3,5 à 10,2 m
    rear: 2, // m : partie pleine à l'arrière des garages (le reste est le garage ouvert sur la voie)
    wall: 1.2 + 9 / 2, // axe de la zone pleine (barrière, espace libre, garages) qui arrête la voiture comme un muret
    wallHalf: 9 / 2,
    wallEase: 1,
    width: 18.7, // jusqu'à la façade des garages (10,2 m) puis 8,5 m de voie
    laneWidth: 8.5,
    apron: 10.2, // façade des garages : début de la voie
    box: 14.3, // même écart à la façade que le modèle générique (4,1 m)
    boxLine: 16.2, // ligne entre les emplacements et l'allée rapide (côté port)
    gantryLeg: 0.6, // pied du portique de départ, sur la dalle devant la barrière
    endZone: 3, // m aux deux bouts des garages où le bloc n'écarte pas la voiture : de face, il est solide (hitsScenery)
  },
}

// Variante A (choix de Dylan du 2026-12-13, montrée le 2026-12-15 derrière `?stands=A`) : la voie a sa propre polyligne,
// de l'entrée à la sortie, au lieu du modèle « écart à l'axe avec rampes aux deux bouts du bloc ». Points [rel, largeur
// de la voie au-delà du bord de piste (m)], reliés en douceur. La voiture reste repérée sur la piste (`car-drive` ne
// change pas) : la polyligne est décrite par la largeur de l'emprise à chaque abscisse.
//  - entrée : plan FIA 2024 (design/2026-12-09/references/fia-monaco-2024-voie-des-stands.png) : la voie quitte la piste
//    AVANT le dernier virage (Anthony Noghès, virage 19 de MultiViewer, rel −327), sur la partie droite qui le précède
//    (les notes d'avant disaient « après le virage 18 » de FIA, mais plaçaient l'entrée après le virage 19 de
//    MultiViewer : c'était une erreur de numérotation). Ici : elle part à rel −372 (après le virage 18, Rascasse), se
//    glisse à l'intérieur du virage 19 en restant contre le bord de piste (8,5 m de large : l'écart reste sous le rayon
//    de 25 m, la voie ne se replie pas), puis s'écarte de la piste de 10,2 m (la place des garages) et court en
//    parallèle ;
//  - garages de −150 à +60, voie à pleine largeur 40 m après le dernier ;
//  - sortie : rampe de 40 m vers la piste, puis une bande de 5,2 m le long du bord de piste (ligne jaune, comme sur
//    la photo FIA « Pit Lane Ends »), qui se referme à rel 178 : avant le virage 1 (apex rel 194), pour qu'une voiture
//    qui n'est jamais passée par la voie ne puisse pas couper son intérieur sans sortir de la piste.
// Non fait : un vrai second repère pour la voiture (la voie coupant l'intérieur du virage sur une corde droite, hors du
// bord de piste) ; il toucherait car-drive et le pilote des tests.
export const MONACO_PIT_A = {
  entry: -372,
  exit: 178,
  profile: [
    [-372, 0],
    [-350, 8.5],
    [-312, 8.5],
    [-262, 18.7],
    [100, 18.7],
    [140, 5.2],
    [160, 5.2],
    [178, 0],
  ],
}

// Réglage d'adresse `?stands=A` (lu une fois par components/drive-mode.js avant tout calcul du décor : les calculs sont
// gardés par piste). Sans lui, la variante « repère de la piste » (actuelle) reste le défaut.
export const PIT_SETTING = { variant: 'current' }
export function pitTrial(search) {
  const wanted = new URLSearchParams(search).get('stands')
  PIT_SETTING.variant = wanted && wanted.trim().toUpperCase() === 'A' ? 'A' : 'current'
  return PIT_SETTING.variant
}
export function withPitVariant(variant, run) {
  const before = PIT_SETTING.variant
  PIT_SETTING.variant = variant
  try {
    return run()
  } finally {
    PIT_SETTING.variant = before
  }
}
const CAR_HALF_WIDTH = 1 // m
const LINE_MARGIN = 8 // m : la ligne de départ reste au moins à cette distance des deux bouts du muret
const BOX_FROM_START = 30 // m : le box n'est pas collé au début du muret (il faut la place de s'arrêter)
const BOX_FROM_END = 20
const BOX_WINDOW = 25 // m de part et d'autre du box où la piste doit être la plus droite possible
const OTHER_MARGIN = 3 // m au-delà du bord d'un autre tronçon
const CHECK_STEP = 3 // échantillons entre deux contrôles de place

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smoothstep = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

// Abscisse comptée depuis la ligne de départ, dans [−longueur/2, longueur/2].
export function relOf(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length
  return wrapped > track.length / 2 ? wrapped - track.length : wrapped
}

const bendAt = (track, rel) => Math.abs(track.curvature[indexAt(track, rel)])

// Longueur sur laquelle la piste reste assez droite, vers l'arrière (−1) ou l'avant (+1) de la ligne.
function reach(track, direction, most) {
  let length = 0
  while (length < most && bendAt(track, direction * length) < PIT_LANE.gentle) length += track.spacing
  return length
}

const taperFor = (length) => clamp(length * PIT_LANE.taper.share, PIT_LANE.taper.min, PIT_LANE.taper.max)

// Début et fin de la voie. La ligne de départ est soit entre les deux bouts du muret, soit hors de la voie : jamais sur
// une route d'entrée ou de sortie, où un poteau du portique barrerait le passage.
function extent(track) {
  let entry = -reach(track, -1, PIT_LANE.reach.behind)
  let exit = reach(track, 1, PIT_LANE.reach.ahead)
  const taper = taperFor(exit - entry)
  if (-entry < taper + LINE_MARGIN) entry = LINE_MARGIN + 2
  else if (exit < taper + LINE_MARGIN) exit = -(LINE_MARGIN + 2)
  const length = exit - entry
  if (length < PIT_LANE.minLength || length > track.length / 2) return null
  return { entry, exit, taper: taperFor(length) }
}

// Largeur de la voie (m au-delà du bord de piste) d'une polyligne `profile` ([rel, largeur]) à `rel` : les points sont
// reliés par des segments adoucis à chaque bout (smoothstep), pas de cassure.
function profileAt(profile, rel) {
  if (rel <= profile[0][0]) return profile[0][1]
  for (let at = 1; at < profile.length; at += 1) {
    const [to, widthTo] = profile[at]
    if (rel > to) continue
    const [from, widthFrom] = profile[at - 1]
    return widthFrom + (widthTo - widthFrom) * smoothstep(from, to, rel)
  }
  return profile[profile.length - 1][1]
}

// Écart à l'axe (m) du bord extérieur de la voie à `rel` : il part du bord de piste, s'ouvre, puis s'y referme.
export function laneOuter(track, lane, rel) {
  if (lane.profile) return track.width / 2 + profileAt(lane.profile, rel)
  const share = smoothstep(lane.entry, lane.wallStart, rel) * (1 - smoothstep(lane.wallEnd, lane.exit, rel))
  return track.width / 2 + lane.dims.width * share
}

// Écart à l'axe (m) du bord intérieur de l'enrobé de la voie à `rel` (entre le bord de piste et lui : béton). Modèle
// générique : le dégagement le long du muret. Monaco : la voie garde sa largeur et s'écarte de la piste.
export function laneInner(track, lane, rel) {
  const edge = track.width / 2
  const outer = laneOuter(track, lane, rel)
  if (lane.dims.garages === 'between') return Math.max(edge, outer - lane.dims.laneWidth)
  return Math.min(outer, edge + lane.dims.apron)
}

// La voie passerait-elle sur un autre tronçon du circuit de ce côté ?
function blocked(track, shape, sign) {
  const edge = track.width / 2
  const need = edge + OTHER_MARGIN
  // Avec `?moteur=rust` : la boucle sur les autres tronçons dans le noyau Rust (piste.rs, `voie_bloquee`).
  const rust = pisteNoyau(track)
  for (let rel = shape.entry; rel <= shape.exit; rel += track.spacing * CHECK_STEP) {
    const index = indexAt(track, rel)
    for (const p of [edge + shape.dims.wall, edge + 7, laneOuter(track, shape, rel) + 1.5]) {
      if (rust) {
        if (rust.voie_bloquee(index, sign, p, need)) return true
        continue
      }
      const spot = offsetPoint(track, index, sign * p)
      for (let other = 0; other < track.points.length; other += 1) {
        const gap = Math.abs(track.cumulative[other] - track.cumulative[index])
        if (Math.min(gap, track.length - gap) <= p + 60) continue
        if (Math.hypot(track.points[other].x - spot.x, track.points[other].z - spot.z) < need) return true
      }
    }
  }
  return false
}

// Le box : là où la piste est la plus droite, au plus près du milieu du muret.
function boxPosition(track, shape) {
  const from = shape.wallStart + BOX_FROM_START
  const to = shape.wallEnd - BOX_FROM_END
  const middle = (from + to) / 2
  let best = null
  for (let rel = from; rel <= to; rel += track.spacing) {
    let peak = PIT_LANE.straight
    for (let aside = -BOX_WINDOW; aside <= BOX_WINDOW; aside += track.spacing) peak = Math.max(peak, bendAt(track, rel + aside))
    const distance = Math.abs(rel - middle)
    if (!best || peak < best.peak - 1e-6 || (peak < best.peak + 1e-6 && distance < best.distance)) best = { rel, peak, distance }
  }
  return best?.rel ?? null
}

// Portion droite autour du box, le long du muret, pour le bâtiment des stands ; null s'il n'y en a pas assez.
function buildingSpan(track, shape, box) {
  const straight = (rel) => bendAt(track, rel) < PIT_LANE.straight
  let from = box
  let to = box
  while (from - track.spacing >= shape.wallStart && straight(from - track.spacing)) from -= track.spacing
  while (to + track.spacing <= shape.wallEnd && straight(to + track.spacing)) to += track.spacing
  if (to - from < PIT_LANE.minBuilding) return null
  const length = Math.min(PIT_LANE.maxBuilding, to - from)
  const centre = clamp(box, from + length / 2, to - length / 2)
  return { from: centre - length / 2, to: centre + length / 2 }
}

// Abscisses (rel) du milieu des blocs de garages de Monaco, centrés sur la portion des garages. Longueur d'un bloc :
// `blockLength`.
export function monacoBlocks() {
  const { blocks, baysPerBlock, blockGap, wallStart, wallEnd } = MONACO_PIT
  const blockLength = baysPerBlock * MONACO_BAY
  const total = blocks * blockLength + (blocks - 1) * blockGap
  const first = (wallStart + wallEnd - total) / 2 + blockLength / 2
  return { blockLength, total, rels: Array.from({ length: blocks }, (_, index) => first + index * (blockLength + blockGap)) }
}

// Voie de Monaco : bornes et mesures fixées (voir MONACO_PIT), le reste du calcul est le même. L'emplacement est
// recalé devant deux garages voisins d'un même bloc (milieu à ±2,5 m du milieu du bloc).
function buildMonaco(track, variant = 'current') {
  const { wallStart, wallEnd, side, dims } = MONACO_PIT
  const own = variant === 'A' ? MONACO_PIT_A : null
  const entry = own?.entry ?? MONACO_PIT.entry
  const exit = own?.exit ?? MONACO_PIT.exit
  const shape = { entry, exit, taper: wallStart - entry, wallStart, wallEnd, dims, ...(own ? { profile: own.profile, variant } : {}) }
  if (blocked(track, shape, side === 'right' ? 1 : -1)) return null
  const straightest = boxPosition(track, shape)
  if (straightest === null) return null
  const pairs = monacoBlocks().rels.flatMap((rel) => [rel - MONACO_BAY / 2, rel + MONACO_BAY / 2])
  const box = pairs.reduce((best, rel) => (Math.abs(rel - straightest) < Math.abs(best - straightest) ? rel : best))
  return { ...shape, side, sign: side === 'right' ? 1 : -1, box, building: { from: wallStart, to: wallEnd } }
}

export const isMonacoPit = (track) => String(track.key) === MONACO_PIT.circuit

// `generic` : la voie du modèle générique, même à Monaco (voir legacyPitLane).
function build(track, generic = false) {
  let lane
  if (isMonacoPit(track) && !generic) lane = buildMonaco(track, PIT_SETTING.variant)
  else {
    const shape = extent(track)
    if (!shape) return null
    shape.wallStart = shape.entry + shape.taper
    shape.wallEnd = shape.exit - shape.taper
    shape.dims = GENERIC_DIMS
    // À l'intérieur de la boucle de préférence, comme sur la plupart des circuits.
    const inside = track.clockwise ? 'right' : 'left'
    const side = [inside, inside === 'right' ? 'left' : 'right'].find((name) => !blocked(track, shape, name === 'right' ? 1 : -1))
    if (!side) return null
    const box = boxPosition(track, shape)
    if (box === null) return null
    lane = { ...shape, side, sign: side === 'right' ? 1 : -1, box, building: buildingSpan(track, shape, box) }
  }
  if (!lane) return null
  // Points de repère le long de la voie : pour savoir si un équipement du décor empiète sur elle.
  const samples = []
  const edge = track.width / 2
  for (let rel = lane.entry; rel <= lane.exit; rel += track.spacing) {
    const outer = laneOuter(track, lane, rel)
    const spot = offsetPoint(track, indexAt(track, rel), (lane.sign * (edge + outer)) / 2)
    samples.push({ x: spot.x, z: spot.z, half: (outer - edge) / 2 })
  }
  return { ...lane, samples }
}

// Une mémoire par variante (le réglage ne change pas pendant une page ; les essais le changent).
const caches = { current: new WeakMap(), A: new WeakMap() }
const legacyCache = new WeakMap()

// Voie des stands de `track` (calculée une fois par piste), ou null si elle ne tient nulle part près de la ligne.
export function getPitLane(track) {
  const cache = caches[PIT_SETTING.variant] ?? caches.current
  if (!cache.has(track)) cache.set(track, build(track))
  return cache.get(track)
}

// Voie d'avant la voie propre à Monaco (modèle générique), ailleurs la même que getPitLane. Sert seulement à tirer le
// décor de Monaco comme avant (la ville est tirée en séquence : une place refusée change tout), avant d'en retirer ce
// que touche la nouvelle voie (lib/circuit-scenery.js).
export function legacyPitLane(track) {
  if (!isMonacoPit(track)) return getPitLane(track)
  if (!legacyCache.has(track)) legacyCache.set(track, build(track, true))
  return legacyCache.get(track)
}

// (x, z) est-il à moins de `margin` mètres du revêtement de la voie `lane` (au-delà du bord de piste) ?
// Boîte englobante de la voie (élargie de la plus grande demi-largeur) : un point loin de la boîte est écarté sans
// parcourir les échantillons (2026-12-15 : le placement du décor pose cette question des centaines de milliers de fois).
// Même réponse qu'avant, plus vite.
const laneBoxes = new WeakMap()
function laneBox(lane) {
  if (!laneBoxes.has(lane)) {
    let half = 0
    const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
    for (const sample of lane.samples) {
      half = Math.max(half, sample.half)
      box.minX = Math.min(box.minX, sample.x)
      box.maxX = Math.max(box.maxX, sample.x)
      box.minZ = Math.min(box.minZ, sample.z)
      box.maxZ = Math.max(box.maxZ, sample.z)
    }
    laneBoxes.set(lane, { ...box, half })
  }
  return laneBoxes.get(lane)
}

export function nearLane(lane, x, z, margin = 0) {
  if (!lane?.samples.length) return false
  const rust = zoneNoyau(lane) // `?moteur=rust` : même test dans le noyau (engine/noyau/src/geometrie.rs)
  if (rust) return rust.proche(x, z, margin)
  const box = laneBox(lane)
  const reach = box.half + margin
  if (x < box.minX - reach || x > box.maxX + reach || z < box.minZ - reach || z > box.maxZ + reach) return false
  return lane.samples.some((sample) => Math.hypot(sample.x - x, sample.z - z) < sample.half + margin)
}

// Même question pour la voie des stands de `track`.
export const nearPitLane = (track, x, z, margin = 0) => nearLane(getPitLane(track), x, z, margin)

// La voiture, à l'abscisse `s` et à l'écart signé `offset`, est-elle sur le revêtement de la voie (entrée, voie ou
// sortie) ? Le bord de piste en fait partie.
export function onPitSurface(track, s, offset) {
  const lane = getPitLane(track)
  if (!lane) return false
  const rel = relOf(track, s)
  const p = offset * lane.sign
  return rel >= lane.entry && rel <= lane.exit && p > track.width / 2 - 1 && p <= laneOuter(track, lane, rel) + 0.4
}

// Contact avec le muret ou la façade des stands pendant un pas : renvoie l'écart `p` auquel ramener la voiture, ou
// null. `from` et `p` : écart côté stands avant et après le pas. On ne ramène que ce qui arrive d'à côté.
export function pitContact(track, lane, rel, from, p) {
  const edge = track.width / 2
  const { dims } = lane
  const endOn = dims.endZone && (rel - lane.wallStart < dims.endZone || lane.wallEnd - rel < dims.endZone)
  if (rel >= lane.wallStart && rel <= lane.wallEnd && !endOn) {
    const axis = edge + dims.wall
    const ease = clamp(Math.min(rel - lane.wallStart, lane.wallEnd - rel) / dims.wallEase, 0, 1)
    const half = (dims.wallHalf + CAR_HALF_WIDTH) * ease
    if (p > axis - half && p < axis + half) return from < axis ? axis - half : axis + half
  }
  const { building } = lane
  const limit = edge + dims.width + 0.15
  if (building && rel >= building.from && rel <= building.to && from <= limit + 0.2 && p > limit && p < limit + 1.5) return limit
  return null
}
