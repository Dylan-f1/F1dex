// Dessin propre à Austin : une fonction par `kind` de repère de lib/circuits/austin.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (positions, tailles, hauteur de la tour, 18 tubes, trois niveaux de la tribune principale) : sources
// dans lib/circuits/austin.js. Tout le reste (profils, teintes, nombre de pièces) est un jugement de Claude, photos et
// coupes [À FOURNIR]. Volumes nus : aucune enseigne, aucun nom, aucun écran. Repère local d'une emprise : x le long de
// la piste, z vers l'extérieur (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/austin'

// Choix de Dylan à faire (page de choix design/2026-12-15/vague3/austin/choix.html), un réglage par point, 'A' par
// défaut. `?austin=B` dans l'adresse essaie tout en B sans rien changer (comme `?silverstone=B`), à retirer après le choix.
// 1. Voile de la tour. A : 18 tubes fins serrés (le nombre réel) ; B : 9 tubes épais, plus lisibles de loin.
export const VEIL = 'A'
// 2. Toit de la tribune principale. A : une rangée de voiles en pointe sur mâts ; B : une seule toile continue, plate.
export const MAIN_ROOF = 'A'
// 3. Tribunes des virages 12 et 15. A : couvertes d'un auvent blanc plat (onboard t 70) ; B : découvertes.
export const TURN_ROOFS = 'A'
// 4. Parkings. A : vides, marquage au sol seulement ; B : remplis aux deux tiers de voitures (jour de course).
export const PARKING = 'A'
// 5. Chênes. A : clairsemés, couronnes larges et basses (savane) ; B : bosquet serré.
export const OAKS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('austin') === 'B'

// Teintes : jugement de Claude (photos Commons et onboard lus seulement, à confirmer par Dylan).
const RED = '#c8202f' // tubes du voile (« bright red », Wikipédia)
const WHITE = '#eeeeea' // fût de la tour, auvent, toiles
const CONCRETE = '#c9c4b8'
const STEEL = '#80868d'
const GLASS = '#41505c'
const SEATS = '#5d6670' // sièges : couleur réelle [À FOURNIR]
const DOOR = '#5a6066'
const ASPHALT = '#57585a'
const LINE = '#e8e6df'
const SKIRT = '#2f3338' // bâches sombres sous les tribunes d'échafaudage (photo Commons)
const OAK = { A: ['#55683a', '#617043', '#4b5e33'], B: ['#3f4a2a', '#4b5631', '#55603a'] }
const BARK = '#4d4236'
const CARS = ['#d8d8d4', '#2f3236', '#8c9196', '#6e2a2a', '#2e3f57', '#b9b2a2', '#4a4d50']

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const pick = (value) => (all ? 'B' : value)
  const veil = pick(VEIL)
  const mainRoof = pick(MAIN_ROOF)
  const turnRoofs = pick(TURN_ROOFS)
  const parking = pick(PARKING)
  const oaks = pick(OAKS)
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const originOf = ({ x, z, rotation }) => ({ x, y: 0, z, rotation })
  // Point du monde à (lx, lz) dans le repère local d'une emprise.
  const worldOf = (rect, lx, lz) => {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    return { x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c }
  }
  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, w, d, low, top, colour, x = 0, z = 0) =>
    batch.box('paint', origin, { w, h: top - (low - FOUNDATION), d, x, z, y: (low - FOUNDATION + top) / 2 }, colour)
  // Barre entre deux points (u, y) d'un plan vertical local, à la profondeur `z` : pour les tubes et les poteaux en V.
  const bar = (material, origin, from, to, z, thickness, colour) => {
    const du = to[0] - from[0]
    const dy = to[1] - from[1]
    batch.box(material, origin, { w: Math.hypot(du, dy) + thickness * 0.6, h: thickness, d: thickness, x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, z, tiltZ: Math.atan2(dy, du) }, colour)
  }

  // --- Tour d'observation, voile rouge et scène (OSM, Wikipédia, photos Commons lues) ---
  // Repère propre à la tour : origine au centre du fût, x vers la scène. Fût en treillis blanc (poteaux d'angle, planchers
  // tous les 4,2 m, croix sur les grandes faces, cage pleine au centre), plate-forme à 70 m, puis le voile : il coiffe la
  // plate-forme, descend le long de la face tournée vers la scène et se couche en auvent à 15 m sur des poteaux en V.
  function tower(landmark) {
    const spec = specs.get(landmark.id)
    const { tower: core, base, stage } = spec
    const toward = { x: stage.x - core.x, z: stage.z - core.z }
    const reach = Math.hypot(toward.x, toward.z)
    const rotation = Math.atan2(-toward.z, toward.x)
    const ground = groundY(core.x, core.z)
    const origin = { x: core.x, y: 0, z: core.z, rotation }
    const half = { u: core.w / 2, z: core.d / 2 }
    const deck = ground + spec.deck

    // Socle (OSM way 998801550) : volume bas de 6 m, enduit clair.
    const baseRect = { x: base.x, z: base.z, rotation, length: base.w, depth: base.d }
    const baseFoot = footing(baseRect)
    plinth(originOf(baseRect), base.w, base.d, baseFoot.low, baseFoot.high + 6, tone(CONCRETE, 0.03))

    // Fût.
    batch.box('paint', origin, { w: core.w - 3, h: spec.deck, d: core.d - 3, y: ground + spec.deck / 2 }, tone('#dcdcd6'))
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      batch.box('paint', origin, { w: 0.9, h: spec.deck, d: 0.9, x: a * half.u, z: b * half.z, y: ground + spec.deck / 2 }, tone(WHITE))
    }
    for (let level = 4.2; level < spec.deck - 1; level += 4.2) {
      batch.box('paint', origin, { w: core.w + 0.6, h: 0.45, d: core.d + 0.6, y: ground + level }, tone(WHITE))
    }
    // Croix sur les deux grandes faces (plan y-z, à x = ±u) : une par étage, alternées.
    for (let level = 0, n = 0; level < spec.deck - 4.2; level += 4.2, n += 1) {
      for (const a of [-1, 1]) {
        const y0 = ground + level
        const y1 = ground + level + 4.2
        const from = n % 2 ? [y0, -half.z] : [y0, half.z]
        const to = n % 2 ? [y1, half.z] : [y1, -half.z]
        batch.strut('paint', origin, a * (half.u + 0.2), from, to, 0.35, tone(WHITE))
      }
    }
    // Plate-forme : dalle débordante, garde-corps vitré (teinte claire, transparence non dessinée).
    batch.box('paint', origin, { w: core.w + 6, h: 1.4, d: core.d + 5, y: deck - 0.7 }, tone(WHITE))
    batch.box('paint', origin, { w: core.w + 6, h: 1.1, d: 0.15, z: (core.d + 5) / 2, y: deck + 0.55 }, tone('#9fb3bf'))
    batch.box('paint', origin, { w: core.w + 6, h: 1.1, d: 0.15, z: -(core.d + 5) / 2, y: deck + 0.55 }, tone('#9fb3bf'))
    for (const a of [-1, 1]) batch.box('paint', origin, { w: 0.15, h: 1.1, d: core.d + 5, x: a * (core.w + 6) / 2, y: deck + 0.55 }, tone('#9fb3bf'))

    // Le voile : chemin dans le plan (u, y) puis tubes répartis en travers (z).
    const front = half.u + 2.5 // face du voile, devant le fût côté scène
    const canopy = ground + 15
    const end = Math.max(front + 20, reach - stage.w / 2 - 3) // l'auvent s'arrête avant la scène
    const path = []
    // Capot au-dessus de la plate-forme : demi-ellipse de l'arrière (u = -half.u - 3) à l'avant (u = front).
    const back = -half.u - 3
    const top = spec.height - spec.deck - 1 // le haut du capot à 77 m
    const cu = (back + front) / 2
    const au = (front - back) / 2
    for (let k = 0; k <= 10; k += 1) {
      const t = Math.PI - (k / 10) * Math.PI
      path.push([cu + au * Math.cos(t), deck + 3 + (top - 3) * Math.sin(t)])
    }
    // Descente le long de la face, jusqu'au départ de la courbe (rayon 9 m).
    const radius = 9
    path.push([front, canopy + radius])
    for (let k = 1; k <= 6; k += 1) {
      const t = Math.PI - (k / 6) * (Math.PI / 2)
      path.push([front + radius + radius * Math.cos(t), canopy + radius - radius * Math.sin(t)])
    }
    path.push([end, canopy])
    const count = veil === 'B' ? 9 : 18
    const thickness = veil === 'B' ? 0.9 : 0.45
    const spread = core.d - 2
    for (let tube = 0; tube < count; tube += 1) {
      const z = -spread / 2 + (spread * tube) / (count - 1)
      const colour = tone(RED, 0.04)
      for (let k = 0; k + 1 < path.length; k += 1) bar('paint', origin, path[k], path[k + 1], z, thickness, colour)
    }
    // Bras blancs du fût au voile, tous les 8,4 m.
    for (let level = 8.4; level < spec.deck - 4; level += 8.4) {
      batch.box('paint', origin, { w: front - half.u, h: 0.3, d: spread, x: (front + half.u) / 2, y: ground + level }, tone(WHITE))
    }
    // Auvent : bandeau blanc sous les tubes, poteaux en V blancs (deux rangées), du bas de la courbe au bout.
    batch.box('roof', origin, { w: end - front - radius, h: 0.5, d: spread + 1, x: (front + radius + end) / 2, y: canopy - 0.6 }, tone(WHITE))
    for (let u = front + radius + 4; u < end - 2; u += 11) {
      for (const z of [-spread / 2 + 1, spread / 2 - 1]) {
        const foot = groundY(core.x + Math.cos(rotation) * u + Math.sin(rotation) * z, core.z - Math.sin(rotation) * u + Math.cos(rotation) * z)
        bar('paint', origin, [u, foot], [u - 3, canopy - 0.8], z, 0.5, tone(WHITE))
        bar('paint', origin, [u, foot], [u + 3, canopy - 0.8], z, 0.5, tone(WHITE))
      }
    }

    // Scène (OSM way 847781223, englobant de 35 × 35 m mesuré le long de la piste) : posée dans l'axe de l'emprise, cage de
    // 11 m, ouverture sombre sur la face tournée vers les gradins de l'amphithéâtre.
    const stageRect = { x: stage.x, z: stage.z, rotation: landmark.rotation, length: stage.w, depth: stage.d }
    const stageFoot = footing(stageRect)
    const stageOrigin = originOf(stageRect)
    plinth(stageOrigin, stage.w, stage.d, stageFoot.low, stageFoot.high + 11, tone(CONCRETE, 0.03))
    const seats = specs.get('amphi-gradins')?.seats ?? { x: -464, z: -10 }
    const { along, out } = (() => {
      const c = Math.cos(landmark.rotation)
      const s = Math.sin(landmark.rotation)
      return { along: (seats.x - stage.x) * c - (seats.z - stage.z) * s, out: (seats.x - stage.x) * s + (seats.z - stage.z) * c }
    })()
    const opening = Math.abs(along) > Math.abs(out)
      ? { w: 0.4, d: stage.d - 8, x: Math.sign(along) * (stage.w / 2 + 0.05), z: 0 }
      : { w: stage.w - 8, d: 0.4, x: 0, z: Math.sign(out) * (stage.d / 2 + 0.05) }
    batch.box('paint', stageOrigin, { ...opening, h: 7, y: stageFoot.high + 4.5 }, tone('#2b2e31'))
    batch.box('paint', stageOrigin, { w: stage.w + 1, h: 0.8, d: stage.d + 1, y: stageFoot.high + 11.4 }, tone(WHITE))
  }

  // Gradins de l'amphithéâtre : découverts, tournés vers la scène (dans l'emprise : carré de 30 × 28 m tourné).
  function bowl(landmark) {
    const stage = specs.get('tour').stage
    const facing = Math.atan2(-(stage.z - landmark.z), stage.x - landmark.x)
    // Repère local des gradins : -z vers la scène.
    const rotation = facing - Math.PI / 2
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation }
    const { low, high } = footing({ ...landmark, rotation, length: 30, depth: 28 })
    const rows = 14
    const run = 28 / rows
    for (let row = 0; row < rows; row += 1) {
      const y = high + 0.5 + row * 0.55
      batch.box('paint', origin, { w: 30 - row * 0.4, h: y - (low - FOUNDATION), d: run, z: -14 + run * (row + 0.5), y: (low - FOUNDATION + y) / 2 }, tone(row % 2 ? SEATS : CONCRETE, 0.03))
    }
  }

  // Tribune principale : trois niveaux (Wikipédia), 20 m. Gradins bas, niveau club vitré, gradins hauts, mur du fond, toit
  // de toile (variante 2) sur des mâts au fond. Profondeur réelle 39 m, ici 31 m (recul) : proportions resserrées.
  function grandstand(landmark) {
    const spec = specs.get(landmark.id)
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const { low, high } = footing(landmark)
    const front = -depth / 2
    plinth(origin, length, depth, low, high + 0.3, tone(CONCRETE, 0.03))
    // Gradins bas : de 1,5 m à 7 m, sur la moitié avant.
    const steps = 10
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1.5 + (5.5 * (step + 1)) / steps
      const run = (depth * 0.45) / steps
      batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z: front + run * (step + 0.5), y: (high + y) / 2 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
    }
    // Niveau club : bandeau vitré entre 7 et 10,5 m, en retrait.
    const mid = front + depth * 0.45
    batch.box('paint', origin, { w: length - 1, h: 3.5, d: 2, z: mid + 1, y: high + 8.75 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.5, d: depth * 0.55, z: mid + (depth * 0.55) / 2, y: high + 7 }, tone(WHITE))
    // Gradins hauts : de 10,5 m à 18 m, sur l'arrière.
    for (let step = 0; step < steps; step += 1) {
      const y = high + 10.5 + (7.5 * (step + 1)) / steps
      const run = (depth * 0.5) / steps
      const z = mid + 2 + run * (step + 0.5)
      batch.box('paint', origin, { w: length - 1, h: y - (high + 10.5) + 0.6, d: run, z, y: (high + 10.2 + y) / 2 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
    }
    // Poteaux sous les gradins hauts, mur du fond, joues.
    for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 12) {
      batch.box('paint', origin, { w: 0.8, h: 10.5, d: 0.8, x: along, z: mid + 3, y: high + 5.25 }, tone(CONCRETE))
    }
    const backTop = high + spec.height - 1
    batch.box('paint', origin, { w: length, h: backTop - high, d: 0.6, z: depth / 2 - 0.3, y: (high + backTop) / 2 }, tone(CONCRETE))
    for (const end of [-1, 1]) batch.box('paint', origin, { w: 0.6, h: backTop - high, d: depth - 1, x: end * (length / 2 - 0.3), z: 0.5, y: (high + backTop) / 2 }, tone(CONCRETE))
    // Mâts au fond, tous les 26 m.
    const bay = 26
    const bays = Math.floor(length / bay)
    const start = -(bays * bay) / 2
    for (let k = 0; k <= bays; k += 1) {
      batch.box('paint', origin, { w: 0.7, h: 9, d: 0.7, x: start + k * bay, z: depth / 2 - 1, y: backTop + 4.5 }, tone(STEEL))
    }
    if (mainRoof === 'B') {
      // B : une toile continue, presque plate, du haut des mâts au bord avant des gradins hauts.
      const from = { z: depth / 2 - 1, y: backTop + 5 }
      const to = { z: mid - 1, y: backTop + 2 }
      batch.box('roof', origin, { w: length - 2, h: 0.35, d: Math.hypot(from.z - to.z, from.y - to.y), z: (from.z + to.z) / 2, y: (from.y + to.y) / 2, tiltX: Math.atan2(from.y - to.y, from.z - to.z) }, tone(WHITE))
      return
    }
    // A : une voile en pointe par travée (pyramide basse), sommet tiré vers le mât.
    const sail = kit.shapes.pyramid(THREE, bay - 1, depth * 0.62, 5, resources)
    for (let k = 0; k < bays; k += 1) {
      batch.add('roof', sail, origin, { x: start + bay * (k + 0.5), z: mid + depth * 0.2, y: backTop + 1.5 }, tone(WHITE, 0.03))
    }
  }

  // Bâtiment des stands : garages au rez-de-chaussée (portes vers la voie), deux niveaux en terrasses, auvent blanc
  // débordant. Hauteur 16 m (jugement).
  function pits(landmark) {
    const spec = specs.get(landmark.id)
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const { low, high } = footing(landmark)
    const front = -depth / 2
    plinth(origin, length, depth, low, high + 5.5, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.8, h: 4.2, d: 0.3, x: along + 1.5, z: front + 0.1, y: high + 2.1 }, tone(DOOR, 0.05))
    }
    // Deux niveaux en retrait, vitrés, garde-corps clairs.
    for (const [level, inset] of [[5.5, 2.5], [10.5, 5]]) {
      batch.box('paint', origin, { w: length - 2, h: 4.4, d: depth - inset, z: inset / 2, y: high + level + 2.2 }, tone(GLASS))
      batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: high + level + 0.25 }, tone(WHITE))
      batch.box('paint', origin, { w: length, h: 1.1, d: 0.15, z: front + 0.1, y: high + level + 1.05 }, tone('#c9d3d8'))
    }
    const top = high + spec.height
    batch.box('paint', origin, { w: length, h: 0.6, d: depth, y: top - 0.3 }, tone(WHITE))
    for (let along = -length / 2 + 6; along <= length / 2 - 6; along += 18) {
      batch.box('paint', origin, { w: 0.5, h: top - high - 5.5, d: 0.5, x: along, z: front + 1, y: (high + 5.5 + top) / 2 }, tone(WHITE))
    }
  }

  // Tribune des virages : gradins sur poteaux (ou échafaudage et bâche sombre), muret et grillage devant, auvent plat
  // selon la variante 3 pour les virages 12 et 15. 0,45 m de hauteur par mètre de profondeur (jugement).
  function stand(landmark) {
    const spec = specs.get(landmark.id)
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const { low, high } = footing(landmark)
    const front = -depth / 2 + 1
    const rise = Math.min(16, depth * 0.45)
    const steps = Math.max(6, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    const scaffold = spec.frame === 'scaffold'
    if (!scaffold) plinth(origin, length, depth, low, high + 0.3, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1.2 + (rise * (step + 1)) / steps
      if (scaffold) {
        batch.box('paint', origin, { w: length - 1, h: 0.5, d: run + 0.05, z: front + run * (step + 0.5), y: y - 0.25 }, tone(step % 2 ? SEATS : '#d9d9d6', 0.02))
      } else {
        batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z: front + run * (step + 0.5), y: (high + y) / 2 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
      }
    }
    const back = high + 1.2 + rise
    if (scaffold) {
      // Échafaudage : poteaux tous les 5 m, bâche sombre au fond et sur les côtés, rien sous les gradins.
      for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 5) {
        for (let k = 1; k <= 4; k += 1) {
          const z = front + ((depth - 2) * k) / 4
          const h = 1.2 + (rise * k) / 4 + (high - low) + FOUNDATION
          batch.box('paint', origin, { w: 0.2, h, d: 0.2, x: along, z: z - 0.3, y: low - FOUNDATION + h / 2 }, tone(STEEL))
        }
      }
      batch.box('cloth', origin, { w: length, h: back - (low - FOUNDATION), d: 0.2, z: depth / 2 - 0.4, y: (low - FOUNDATION + back) / 2 }, tone(SKIRT))
      for (const end of [-1, 1]) batch.box('cloth', origin, { w: 0.2, h: back - high, d: depth - 1.5, x: end * (length / 2 - 0.2), z: 0.6, y: (high + back) / 2 }, tone(SKIRT))
    } else {
      batch.box('paint', origin, { w: length, h: back + 1.4 - high, d: 0.5, z: depth / 2 - 0.25, y: (high + back + 1.4) / 2 }, tone(CONCRETE))
      for (const end of [-1, 1]) batch.box('paint', origin, { w: 0.5, h: back - high, d: depth - 1, x: end * (length / 2 - 0.25), z: 0.5, y: (high + back) / 2 }, tone(CONCRETE))
    }
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: high + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: high + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: high + 4 }, tone(STEEL))
    if (spec.roof !== 'variant' || turnRoofs === 'B') return
    // Auvent plat blanc sur poteaux au fond, porte-à-faux jusqu'au bord avant (onboard t 70).
    const roofY = back + 5
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 12) {
      batch.box('paint', origin, { w: 0.7, h: roofY - back, d: 0.7, x: along, z: depth / 2 - 0.8, y: (back + roofY) / 2 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length, h: 0.8, d: depth - 0.4, y: roofY + 0.4 }, tone(WHITE))
    batch.box('paint', origin, { w: length, h: 1.6, d: 0.3, z: -depth / 2 + 0.4, y: roofY }, tone(WHITE))
  }

  // Pavillon bas : enduit clair, bandeau vitré par niveau, toit plat débordant.
  function hall(landmark) {
    const spec = specs.get(landmark.id)
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const { low, high } = footing(landmark)
    const height = spec.height ?? 9
    plinth(origin, length - 1, depth - 1, low, high + height, tone(CONCRETE, 0.04))
    for (let level = 0; level < (spec.floors ?? 2); level += 1) {
      batch.box('paint', origin, { w: length - 2, h: 2, d: depth - 0.8, y: high + 1.6 + level * (height / (spec.floors ?? 2)) }, tone(GLASS))
    }
    batch.box('paint', origin, { w: length, h: 0.6, d: depth, y: high + height + 0.3 }, tone(WHITE))
  }

  // Parking : dalles d'asphalte de 40 m qui suivent le sol, marquage de places (2,6 × 5,5 m, allées de 7 m), voitures
  // selon la variante 4. Lampadaires tous les 40 m.
  function park(landmark) {
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const tiles = Math.max(1, Math.round(length / 40))
    const tile = length / tiles
    const band = 18 // deux rangées de places et une allée
    const rows = Math.floor((depth - 2) / band)
    const car = own(new THREE.BoxGeometry(1.8, 1.4, 4.4))
    for (let t = 0; t < tiles; t += 1) {
      const lx = -length / 2 + tile * (t + 0.5)
      const centre = worldOf(landmark, lx, 0)
      const { low, high } = footing({ x: centre.x, z: centre.z, rotation: landmark.rotation, length: tile, depth })
      plinth(origin, tile + 0.05, depth, low, high + 0.12, tone(ASPHALT, 0.03), lx)
      for (let row = 0; row < rows; row += 1) {
        const z0 = -depth / 2 + 1 + row * band
        for (const [stallZ, facing] of [[z0 + 2.75, 1], [z0 + band - 2.75, -1]]) {
          batch.box('paint', origin, { w: tile - 1, h: 0.04, d: 0.15, x: lx, z: stallZ - facing * 2.75, y: high + 0.14 }, tone(LINE))
          for (let along = -tile / 2 + 1.3; along < tile / 2 - 1; along += 2.6) {
            batch.box('paint', origin, { w: 0.12, h: 0.04, d: 5.5, x: lx + along, z: stallZ, y: high + 0.14 }, tone(LINE))
            if (parking === 'B' && random() < 0.66) {
              batch.add('gloss', car, origin, { x: lx + along + 1.3, z: stallZ, y: high + 0.82 }, tone(CARS[Math.floor(random() * CARS.length)], 0.08))
            }
          }
        }
      }
      batch.box('paint', origin, { w: 0.3, h: 10, d: 0.3, x: lx, z: 0, y: high + 5 }, tone(STEEL))
    }
  }

  // Chênes : couronnes larges et aplaties (deux ou trois lobes), tronc court. Clairsemés (A) ou en bosquet serré (B).
  const crowns = new Map()
  const crownOf = (r) => {
    const key = Math.round(r)
    if (!crowns.has(key)) crowns.set(key, own(new THREE.SphereGeometry(1, 10, 6).scale(key, key * 0.5, key)))
    return crowns.get(key)
  }
  function oakTree(origin, lx, lz, y, r, palette) {
    const trunk = 2.4 + random() * 1.4
    batch.box('paint', origin, { w: 0.9, h: trunk + 1, d: 0.9, x: lx, z: lz, y: y + (trunk + 1) / 2 - 0.5 }, tone(BARK, 0.1))
    batch.add('leaf', crownOf(r), origin, { x: lx, z: lz, y: y + trunk + r * 0.35 }, tone(palette[Math.floor(random() * palette.length)], 0.12))
    for (let lobe = 0; lobe < 2; lobe += 1) {
      const angle = random() * Math.PI * 2
      const small = r * (0.55 + random() * 0.2)
      batch.add('leaf', crownOf(small), origin, { x: lx + Math.cos(angle) * r * 0.55, z: lz + Math.sin(angle) * r * 0.55, y: y + trunk + small * 0.2 }, tone(palette[Math.floor(random() * palette.length)], 0.12))
    }
  }
  function oakWood(landmark) {
    const { length, depth } = landmark
    const origin = originOf(landmark)
    const palette = OAK[oaks]
    const dense = oaks === 'B'
    const step = dense ? 13 : 24
    for (let lx = -length / 2 + step / 2; lx < length / 2; lx += step) {
      for (let lz = -depth / 2 + step / 2; lz < depth / 2; lz += step) {
        if (!dense && random() < 0.35) continue
        const r = dense ? 5 + random() * 3 : 6 + random() * 4
        const x = Math.max(-length / 2 + r * 1.3, Math.min(length / 2 - r * 1.3, lx + (random() - 0.5) * step * 0.8))
        const z = Math.max(-depth / 2 + r * 1.3, Math.min(depth / 2 - r * 1.3, lz + (random() - 0.5) * step * 0.8))
        const at = worldOf(landmark, x, z)
        oakTree(origin, x, z, groundY(at.x, at.z), r, palette)
      }
    }
  }

  return { tower, bowl, grandstand, pits, stand, hall, parking: park, oaks: oakWood }
}
