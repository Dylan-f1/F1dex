// Dessin propre à Spa-Francorchamps : une fonction par `kind` de repère de lib/circuits/spa.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, positions) : sources dans lib/circuits/spa.js. Tout le reste (profils, teintes, hauteurs,
// essences, densité des bois) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune enseigne,
// aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers la piste) ; rien
// ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/spa'
import { createStandKit } from '../drive-stand-kit'

// Choix de Dylan à faire (page de choix design/2026-12-14/vague2/spa/choix.html), un réglage par point, 'A' par défaut.
// `?spa=B` dans l'adresse essaie les trois en B sans rien changer (comme `?silverstone=B`), à retirer après le choix.
// 1. Bois. A : épicéas sombres et serrés (plantations de résineux) ; B : forêt mêlée, épicéas et feuillus (hêtres,
//    chênes), plus claire et plus aérée.
export const WOODS = 'A'
// 2. Toits des tribunes. A : toit seulement là où l'onboard en montre un (tribune F1, La Source) ; B : toutes couvertes.
export const STAND_ROOFS = 'A'
// 3. Bâtiment des stands F1. A : garages puis deux niveaux vitrés, toit plat ; B : garages, un niveau vitré, terrasse
//    sous un grand auvent blanc porté par des mâts.
export const PITS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('spa') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const WHITE = '#e9ebe8'
const GLASS = '#3c4955'
const CONCRETE = '#b5b3ac'
const STEEL = '#737b84'
const SEATS = '#7f868e' // gradins gris (sièges réels : [À FOURNIR])
const DOOR = '#585f67'
const CLADDING = '#8b928c'
const STONE = '#7b7468' // moellons de schiste et de grès des fermes ardennaises (type régional, jugement)
const SLATE = '#3e444b' // ardoise
const RENDER = '#d8d3c7'
const SPRUCE = ['#1d3125', '#22392a', '#192c21', '#28402f']
const BROADLEAF = ['#45602f', '#52703a', '#5c7a3e', '#3e592c']
const BARK = '#4a3b2e'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const all = trial()
  const woods = all ? 'B' : WOODS
  const standRoofs = all ? 'B' : STAND_ROOFS
  const pits = all ? 'B' : PITS
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const standKit = createStandKit(THREE, batch, { seat: 'paint', metal: 'paint', dark: 'paint', concrete: 'paint', lamp: 'paint' })
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Bâtiment des stands F1 : rez-de-chaussée des garages (portes sombres vers la piste), puis la variante 3.
  function pitBuilding(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 6
    const height = specs.get(landmark.id).height ?? 15
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.6, h: 4.4, d: 0.3, x: along + 1.5, z: front + 0.15, y: high + 2.2 }, tone(DOOR, 0.05))
    }
    if (pits === 'B') {
      // B : un niveau vitré en retrait, terrasse, auvent blanc sur mâts qui couvre toute la profondeur.
      const glass = garages + 4.5
      batch.box('paint', origin, { w: length - 2, h: glass - garages, d: depth - 8, z: 3, y: (garages + glass) / 2 }, tone(GLASS))
      batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: garages + 0.25 }, tone(WHITE))
      for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 3) {
        batch.box('paint', origin, { w: 0.08, h: 1.1, d: 0.08, x: along, z: front + 0.4, y: garages + 1.05 }, tone(STEEL))
      }
      batch.box('paint', origin, { w: length, h: 0.08, d: 0.08, z: front + 0.4, y: garages + 1.6 }, tone(STEEL))
      for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 16) {
        batch.box('paint', origin, { w: 0.6, h: high + height - garages, d: 0.6, x: along, z: depth / 2 - 2, y: (garages + high + height) / 2 }, tone(STEEL))
      }
      batch.box('roof', origin, { w: length, h: 0.7, d: depth, y: high + height - 0.6, tiltX: 0.06 }, tone(WHITE))
      return
    }
    // A : deux niveaux vitrés, dalles claires, toit plat débordant de peu.
    const top = high + height - 1
    batch.box('paint', origin, { w: length - 2, h: top - garages, d: depth - 3, z: 1, y: (garages + top) / 2 }, tone(GLASS))
    for (const level of [garages, garages + 4, top - 0.6]) {
      batch.box('paint', origin, { w: length, h: 0.6, d: depth - 0.5, z: 0.25, y: level + 0.3 }, tone(WHITE))
    }
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - garages, d: 0.4, x: along, z: front + 1.6, y: (garages + top) / 2 }, tone(WHITE))
    }
    batch.box('roof', origin, { w: length, h: 1, d: depth, y: top + 0.5 }, tone(CONCRETE, 0.02))
  }

  // Tribune : gradins qui montent vers l'arrière, mur du fond, joues, muret et grillage devant ; toit en appentis selon
  // la variante 2. Hauteur : 0,45 m par mètre de profondeur (jugement).
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2 + 1
    const rise = depth * 0.45
    const steps = Math.max(5, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    plinth(origin, landmark, low, high + 0.3, tone(CONCRETE, 0.03))
    // Gradins de béton, une rangée de sièges par marche (2026-12-15), escaliers tous les 12 m avec main courante.
    const riser = rise / steps
    const aisles = []
    for (let at = -length / 2 + 6; at < length / 2 - 3; at += 12) aisles.push(at)
    const skip = aisles.map((at) => [at - 0.7, at + 0.7])
    const seatColour = tone(SEATS)
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1.2 + riser * (step + 1)
      const z = front + run * (step + 0.5)
      batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z, y: (high + y) / 2 }, tone(CONCRETE, 0.03))
      standKit.seats(origin, { y: y + 0.42, z: z + run * 0.1, from: -length / 2 + 0.5, to: length / 2 - 0.5, lift: 0.42, skip, colour: seatColour, random })
      for (const at of aisles) batch.box('paint', origin, { w: 1.2, h: riser / 2, d: run / 2, x: at, z: z - run / 4, y: y + riser / 4 }, tone(CONCRETE, 0.03))
    }
    for (const at of aisles) {
      standKit.rail(origin, { x: at, from: [high + 1.2 + riser, front + run * 0.5], to: [high + 1.2 + rise, front + run * (steps - 0.5)], colour: tone(STEEL), posts: Math.max(2, Math.round(steps / 2)) })
    }
    const back = high + 1.2 + rise
    standKit.backFrame(origin, { from: -length / 2, to: length / 2, z: depth / 2, bottom: high, top: back + 1.4, colour: tone(CONCRETE, 0.03) })
    batch.box('paint', origin, { w: length, h: back + 1.4 - high, d: 0.5, z: depth / 2 - 0.25, y: (high + back + 1.4) / 2 }, tone(CONCRETE))
    for (const end of [-1, 1]) batch.box('paint', origin, { w: 0.5, h: back - high, d: depth - 1, x: end * (length / 2 - 0.25), z: 0.5, y: (high + back) / 2 }, tone(CONCRETE))
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: high + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: high + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: high + 4 }, tone(STEEL))
    const covered = specs.get(landmark.id).roof === 'cover' || standRoofs === 'B'
    if (!covered) return
    // Toit en appentis : poteaux au fond, pan qui remonte vers la piste, jusqu'au bord avant de l'emprise.
    const roofBack = back + 4
    const roofFront = back + 6
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: roofBack - back, d: 0.6, x: along, z: depth / 2 - 0.6, y: (back + roofBack) / 2 }, tone(STEEL))
    }
    const span = Math.hypot(depth, roofFront - roofBack)
    batch.box('roof', origin, { w: length, h: 0.5, d: span, y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofFront - roofBack, depth) }, tone(WHITE))
    standKit.roofFittings(origin, { from: -length / 2, to: length / 2, y: roofFront - 0.6, z: -depth / 2 + 1.5, every: 8, steel: tone(STEEL), lamp: tone('#fff4d6'), dark: tone(DOOR) })
  }

  // Stands de l'Endurance : rangée basse de garages, portes vers la piste, toit plat (6 m : jugement).
  function garages(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const top = high + 6
    plinth(origin, landmark, low, top, tone(CONCRETE, 0.04))
    for (let along = -length / 2 + 2.5; along < length / 2 - 2; along += 5) {
      batch.box('paint', origin, { w: 4, h: 3.8, d: 0.2, x: along + 0.5, z: -depth / 2 + 0.1, y: high + 1.9 }, tone(DOOR, 0.06))
    }
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: top + 0.25 }, tone(WHITE))
  }

  // Hall (salons de l'Eau Rouge, Campus) : bardage, bandeau vitré, toit plat. Hauteur : `height` du repère (jugement).
  function hall(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 8
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.05), 0.4)
    batch.box('paint', origin, { w: length - 2, h: 2.2, d: 0.3, z: -depth / 2 + 0.3, y: high + height * 0.62 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.7, d: depth, y: high + height + 0.35 }, tone(CONCRETE))
  }

  // Maison ou ferme ardennaise : murs de moellons (ou enduit clair pour l'hôtel), toit d'ardoise à deux pans, faîtage le
  // long de la grande dimension. 3 m par niveau (`levels`).
  function farm(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const levels = specs.get(landmark.id).levels ?? 2
    const top = high + levels * 3
    const along = length >= depth
    const wall = landmark.id === 'hotel-source' ? RENDER : STONE
    plinth(origin, landmark, low, top, tone(wall, 0.06), 0.6)
    const span = along ? depth : length
    const ridge = Math.max(3, span * 0.42) // pente forte, autour de 40° (jugement)
    const roof = kit.shapes.gable(THREE, (along ? length : depth) - 1.2, span - 1.2, ridge, resources)
    batch.add('roof', roof, { ...origin, rotation: rotation + (along ? 0 : Math.PI / 2) }, { y: top }, tone(SLATE, 0.05))
    // Fenêtres sombres sur la face vers la piste, une par travée de 4 m.
    for (let at = -length / 2 + 3; at <= length / 2 - 3; at += 4) {
      for (let level = 0; level < levels; level += 1) {
        batch.box('paint', origin, { w: 1.1, h: 1.4, d: 0.2, x: at, z: -depth / 2 + 0.25, y: high + level * 3 + 1.6 }, tone(GLASS))
      }
    }
  }

  // Bois : épicéas faits de deux cônes à six pans (géométries en cache, par taille arrondie), feuillus en boule pour la
  // variante B. Chaque arbre est posé sur le sol réel (`groundY`) : un bloc de 280 m traverse des dizaines de mètres de
  // relief. Lisière serrée sur les côtés (ce qu'on voit de la piste), cœur plus lâche à grandes couronnes (vu d'en haut).
  const cones = new Map()
  const coneOf = (radius, height) => {
    const key = `${radius}:${height}`
    if (!cones.has(key)) cones.set(key, own(new THREE.ConeGeometry(radius, height, 6, 1).translate(0, height / 2, 0)))
    return cones.get(key)
  }
  const spheres = new Map()
  const sphereOf = (radius) => {
    if (!spheres.has(radius)) spheres.set(radius, own(new THREE.SphereGeometry(1, 7, 5).scale(radius, radius * 0.85, radius)))
    return spheres.get(radius)
  }
  const flat = { y: 0, rotation: 0 }

  function spruce(wx, wz, size, edge) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const colour = tone(SPRUCE[Math.floor(random() * SPRUCE.length)], 0.16)
    const radius = edge ? 3 + Math.round(size * 2) : 5 + Math.round(size * 2)
    const height = 16 + Math.round(size * 2) * 4
    const foot = edge ? 1 : 4
    batch.add('leaf', coneOf(radius, Math.round(height * 0.62)), origin, { y: y + foot }, colour)
    batch.add('leaf', coneOf(Math.max(2, radius - 2), Math.round(height * 0.5)), origin, { y: y + foot + height * 0.42 }, colour)
    if (edge) batch.box('paint', origin, { w: 0.6, h: foot + 1, d: 0.6, y: y + (foot + 1) / 2 - 0.5 }, tone(BARK, 0.1))
  }

  function broadleaf(wx, wz, size, edge) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const radius = edge ? 4 + Math.round(size) : 5 + Math.round(size * 3) // en lisière, au plus 5 m : dans l'emprise
    const trunk = radius * 1.1
    batch.box('paint', origin, { w: 0.7, h: trunk, d: 0.7, y: y + trunk / 2 }, tone(BARK, 0.1))
    batch.add('leaf', sphereOf(radius), origin, { y: y + trunk + radius * 0.55 }, tone(BROADLEAF[Math.floor(random() * BROADLEAF.length)], 0.14))
  }

  function woodland(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const mixed = woods === 'B'
    // Fond du bloc irrégulier (ondulation de 0 à 30 m, propre à chaque bloc) : vu d'en haut, un bois réel n'est pas un
    // rectangle. Le côté piste reste droit (les lisières le long du circuit sont dégagées en ligne).
    const phase = random() * Math.PI * 2
    const back = (lx) => depth / 2 - 15 * (1 + Math.sin(lx / 37 + phase) * 0.6 + Math.sin(lx / 13 + phase * 2) * 0.4)
    const plant = (lx, lz, edge) => {
      const margin = 5 // ≥ rayon de la plus grande couronne de lisière ; au cœur, le fond ondulé laisse de la marge
      const cx = Math.max(-length / 2 + margin, Math.min(length / 2 - margin, lx))
      const cz = Math.max(-depth / 2 + margin, Math.min(Math.min(depth / 2 - 7, back(cx)), lz))
      const wx = x + cx * cos + cz * sin
      const wz = z - cx * sin + cz * cos
      const size = random()
      const rim = edge || Math.abs(cx) > length / 2 - 8
      if (mixed && random() < 0.45) broadleaf(wx, wz, Math.min(size, 0.6), rim)
      else spruce(wx, wz, size, rim)
    }
    // Lisière face à la piste, deux rangs serrés et décalés ; les côtés, un rang (le bloc voisin continue le bois).
    const step = mixed ? 9 : 6.5
    for (const inset of [5, 10]) {
      for (let lx = -length / 2 + inset; lx <= length / 2 - inset; lx += step * (0.75 + random() * 0.5)) {
        plant(lx, -depth / 2 + inset + (random() - 0.5) * 3, true)
      }
    }
    for (let lz = -depth / 2 + 14; lz <= depth / 2 - 10; lz += step * 1.4 * (0.75 + random() * 0.5)) {
      for (const end of [-1, 1]) if (lz < back(end * length / 2)) plant(end * (length / 2 - 5), lz, true)
    }
    // Cœur : grille tirée au hasard, couronnes larges, jusqu'au fond ondulé.
    const core = mixed ? 17 : 13
    for (let lx = -length / 2 + 16; lx < length / 2 - 12; lx += core) {
      for (let lz = -depth / 2 + 18; lz < back(lx) - 4; lz += core) plant(lx + (random() - 0.5) * core, lz + (random() - 0.5) * core * 0.8, false)
    }
  }

  return { pits: pitBuilding, stand, garages, hall, farm, wood: woodland }
}
