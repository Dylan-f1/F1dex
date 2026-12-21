// Dessin propre à Spa-Francorchamps : une fonction par `kind` de repère de lib/circuits/spa.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, positions) : sources dans lib/circuits/spa.js. Tout le reste (profils, teintes, hauteurs,
// essences, densité des bois) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune enseigne,
// aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers la piste) ; rien
// ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/spa'
import { createStandKit } from '../drive-stand-kit'

// Choix de Dylan (retours du 2026-12-15 sur la page de choix de Spa, DECISIONS) : bois A (épicéas sombres et serrés, points 1
// et 2), tribunes B (toutes couvertes, points 3 et 4), stands F1 B (terrasse sous un grand auvent blanc, points 5 et 6). Les
// variantes écartées (forêt mêlée, tribunes ouvertes, stands à deux niveaux vitrés) et l'essai `?spa=B` sont retirés. Les
// constantes restent exportées : tests/circuits/spa.test.js les fige.
export const WOODS = 'A'
export const STAND_ROOFS = 'B'
export const PITS = 'B'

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
const NEEDLES = '#2b3322' // sol de sapinière : aiguilles et mousse sombres (jugement, onboard t 22 à 34)
const BARK = '#4a3b2e'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, groundY, FOUNDATION } = kit
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  const standKit = createStandKit(THREE, batch, { seat: 'paint', metal: 'paint', dark: 'paint', concrete: 'paint', lamp: 'paint' })
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Bâtiment des stands F1, choix de Dylan « B » : garages (volets roulants à lames vers la piste), un niveau vitré en retrait
  // à meneaux, terrasse à garde-corps, grand auvent blanc mince sur mâts qui couvre toute la profondeur. Détails ajoutés le
  // 2026-12-16 (« trop lisse ») : pilastres entre les baies, bandeau et rampe d'éclairage au-dessus des portes, lames des
  // volets, soubassement sali, grilles d'aération, meneaux, sous-face et rive de l'auvent. Photos de la façade [À FOURNIR] :
  // c'est la silhouette des onboards (t 2, t 102) et des photos de Commons lues seulement, pas un relevé.
  function pitBuilding(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 6
    const height = specs.get(landmark.id).height ?? 15
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    // Soubassement sali : bande basse plus sombre le long du mur des garages.
    batch.box('paint', origin, { w: length, h: 0.9, d: 0.35, z: front + 0.1, y: high + 0.45 }, tone('#7c7a74', 0.04))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      const door = along + 1.5
      batch.box('paint', origin, { w: 4.6, h: 4.4, d: 0.3, x: door, z: front + 0.15, y: high + 2.2 }, tone(DOOR, 0.05))
      // Lames du volet roulant : une lame plus claire sur deux, hauteur du volet partielle (certains sont à demi relevés).
      const shutter = 4.4 - (random() < 0.3 ? 1.6 : 0)
      for (let lath = 0.35; lath < shutter; lath += 0.55) {
        batch.box('paint', origin, { w: 4.5, h: 0.07, d: 0.12, x: door, z: front - 0.02, y: high + lath }, tone('#6b727a', 0.03))
      }
      // Pilastre de béton entre deux baies, linteau, rampe d'éclairage.
      batch.box('paint', origin, { w: 0.5, h: 5.2, d: 0.5, x: along - 1.5, z: front + 0.1, y: high + 2.6 }, tone(CONCRETE, 0.03))
      batch.box('paint', origin, { w: 5.4, h: 0.5, d: 0.4, x: door, z: front + 0.05, y: high + 4.75 }, tone(WHITE, 0.02))
      batch.box('paint', origin, { w: 3.2, h: 0.12, d: 0.15, x: door, z: front - 0.1, y: high + 4.3 }, tone('#fff4d6'))
      // Grille d'aération au-dessus de la porte, une baie sur deux.
      if (Math.round((along + length / 2) / 6) % 2 === 0) batch.box('paint', origin, { w: 1.4, h: 0.5, d: 0.1, x: door, z: front - 0.03, y: high + 5.25 }, tone('#4c525a'))
    }
    // Niveau vitré en retrait, meneaux tous les 3 m et allège sombre.
    const glass = garages + 4.5
    batch.box('paint', origin, { w: length - 2, h: glass - garages, d: depth - 8, z: 3, y: (garages + glass) / 2 }, tone(GLASS))
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 3) {
      batch.box('paint', origin, { w: 0.12, h: glass - garages, d: 0.2, x: along, z: front + 4 - 0.15, y: (garages + glass) / 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length - 2, h: 0.9, d: 0.25, z: front + 3.95, y: garages + 0.5 }, tone('#2c353d'))
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: garages + 0.25 }, tone(WHITE))
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 3) {
      batch.box('paint', origin, { w: 0.08, h: 1.1, d: 0.08, x: along, z: front + 0.4, y: garages + 1.05 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.08, d: 0.08, z: front + 0.4, y: garages + 1.6 }, tone(STEEL))
    batch.box('paint', origin, { w: length, h: 0.06, d: 0.06, z: front + 0.4, y: garages + 1.1 }, tone(STEEL))
    // Mâts de l'auvent, avec une jambe de force vers l'avant.
    for (let along = -length / 2 + 4; along <= length / 2 - 4; along += 16) {
      batch.box('paint', origin, { w: 0.6, h: high + height - garages, d: 0.6, x: along, z: depth / 2 - 2, y: (garages + high + height) / 2 }, tone(STEEL))
      batch.box('paint', origin, { w: 0.25, h: 0.25, d: depth / 2 - 2, x: along, z: depth / 4 - 1, y: high + height - 1.2, tiltX: -0.12 }, tone(STEEL))
    }
    batch.box('roof', origin, { w: length, h: 0.7, d: depth, y: high + height - 0.6, tiltX: 0.06 }, tone(WHITE))
    // Rive de l'auvent (bord avant plus épais, sombre dessous) et sous-face des projecteurs.
    batch.box('paint', origin, { w: length, h: 0.35, d: 0.3, z: front + 0.1, y: high + height - 1.1 }, tone('#c9ccc8'))
    for (let along = -length / 2 + 6; along <= length / 2 - 6; along += 12) {
      batch.box('paint', origin, { w: 0.7, h: 0.25, d: 0.5, x: along, z: front + 1.2, y: high + height - 1.1 }, tone('#fff4d6'))
    }
  }

  // Tribune : gradins qui montent vers l'arrière, mur du fond, joues, muret et grillage devant ; toit en appentis sur toutes les tribunes
  // (choix de Dylan, point 4 B). Hauteur : 0,45 m par mètre de profondeur (jugement).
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

  // Stands de l'Endurance : rangée basse de garages, portes vers la piste, toit plat (6 m : jugement). Détails du 2026-12-16 :
  // volets à lames (certains à demi relevés), pilastres, soubassement sali, rive de toit.
  function garages(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const top = high + 6
    plinth(origin, landmark, low, top, tone(CONCRETE, 0.04))
    batch.box('paint', origin, { w: length, h: 0.7, d: 0.3, z: -depth / 2 + 0.1, y: high + 0.35 }, tone('#7c7a74', 0.04))
    for (let along = -length / 2 + 2.5; along < length / 2 - 2; along += 5) {
      const door = along + 0.5
      batch.box('paint', origin, { w: 4, h: 3.8, d: 0.2, x: door, z: -depth / 2 + 0.1, y: high + 1.9 }, tone(DOOR, 0.06))
      const shutter = 3.8 - (random() < 0.3 ? 1.3 : 0)
      for (let lath = 0.3; lath < shutter; lath += 0.5) {
        batch.box('paint', origin, { w: 3.9, h: 0.06, d: 0.1, x: door, z: -depth / 2 - 0.02, y: high + lath }, tone('#6b727a', 0.03))
      }
      batch.box('paint', origin, { w: 0.4, h: 4.6, d: 0.4, x: along - 2, z: -depth / 2 + 0.05, y: high + 2.3 }, tone(CONCRETE, 0.03))
    }
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: top + 0.25 }, tone(WHITE))
    batch.box('paint', origin, { w: length, h: 0.3, d: 0.3, z: -depth / 2 + 0.1, y: top - 0.2 }, tone('#c9ccc8'))
  }

  // Hall (salons de l'Eau Rouge, Campus) : bardage à nervures, bandeau vitré à meneaux, porte, toit plat avec acrotère et
  // groupes de ventilation. Hauteur : `height` du repère (jugement).
  function hall(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 8
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.05), 0.4)
    for (let along = -length / 2 + 1.2; along < length / 2 - 1; along += 2.4) {
      batch.box('paint', origin, { w: 0.14, h: height - 0.6, d: 0.12, x: along, z: -depth / 2 + 0.05, y: high + height / 2 }, tone(CLADDING, 0.07))
    }
    batch.box('paint', origin, { w: length - 2, h: 2.2, d: 0.3, z: -depth / 2 + 0.3, y: high + height * 0.62 }, tone(GLASS))
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 2.5) {
      batch.box('paint', origin, { w: 0.1, h: 2.2, d: 0.14, x: along, z: -depth / 2 + 0.12, y: high + height * 0.62 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: 3, h: 3, d: 0.3, x: -length / 4, z: -depth / 2 + 0.3, y: high + 1.5 }, tone(DOOR))
    batch.box('paint', origin, { w: length, h: 0.7, d: depth, y: high + height + 0.35 }, tone(CONCRETE))
    batch.box('paint', origin, { w: length, h: 0.5, d: 0.3, z: -depth / 2 + 0.15, y: high + height + 0.95 }, tone(CLADDING, 0.03))
    for (let along = -length / 4; along <= length / 4; along += length / 4) {
      batch.box('paint', origin, { w: 2.4, h: 1.2, d: 2, x: along, z: depth / 5, y: high + height + 1.3 }, tone(STEEL, 0.05))
    }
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
    // Fenêtres sombres sur la face vers la piste, une par travée de 4 m, avec appui de pierre claire, volets (une fenêtre
    // sur deux) et linteau ; porte au rez-de-chaussée ; soubassement de pierre plus sombre.
    batch.box('paint', origin, { w: length - 0.6, h: 0.9, d: 0.2, z: -depth / 2 + 0.2, y: high + 0.45 }, tone('#5f594f', 0.05))
    let bay = 0
    for (let at = -length / 2 + 3; at <= length / 2 - 3; at += 4) {
      for (let level = 0; level < levels; level += 1) {
        const y = high + level * 3 + 1.6
        if (level === 0 && bay === 0 && levels > 1) {
          batch.box('paint', origin, { w: 1.2, h: 2.2, d: 0.2, x: at, z: -depth / 2 + 0.25, y: high + 1.1 }, tone(BARK, 0.08))
          continue
        }
        batch.box('paint', origin, { w: 1.1, h: 1.4, d: 0.2, x: at, z: -depth / 2 + 0.25, y }, tone(GLASS))
        batch.box('paint', origin, { w: 1.5, h: 0.15, d: 0.3, x: at, z: -depth / 2 + 0.28, y: y - 0.8 }, tone('#c9c3b4', 0.03))
        batch.box('paint', origin, { w: 1.4, h: 0.18, d: 0.25, x: at, z: -depth / 2 + 0.27, y: y + 0.8 }, tone('#9a9487', 0.04))
        if (bay % 2 === 0) {
          for (const side of [-1, 1]) batch.box('paint', origin, { w: 0.5, h: 1.4, d: 0.1, x: at + side * 0.85, z: -depth / 2 + 0.27, y }, tone(side > 0 ? '#3d5a4a' : '#5a3d34', 0.05))
        }
      }
      bay += 1
    }
    // Cheminée de pierre sur le faîtage.
    batch.box('paint', origin, { w: 0.9, h: 2.6, d: 0.9, x: length / 3, z: 0, y: top + ridge * 0.9 }, tone(STONE, 0.05))
  }

  // Bois de sapins (choix A de Dylan : épicéas sombres et serrés). Un épicéa = trois étages de cônes à six pans (géométries en
  // cache, par taille arrondie), le plus bas en jupe tombante, une flèche plus claire au sommet, un tronc visible sous la
  // jupe en lisière. Chaque arbre est posé sur le sol réel (`groundY`) : un bloc de 280 m traverse des dizaines de mètres de
  // relief. Lisière serrée sur les côtés (ce qu'on voit de la piste), cœur plus lâche à grandes couronnes (vu d'en haut).
  // Un sol d'aiguilles sombres suit le relief sous chaque bloc (matière `ground`), pour que le bois ne pose pas sur l'herbe
  // vive du circuit (onboard t 22 à 34 : sous-bois presque noir). Essences, hauteurs et teintes : jugement, photos [À FOURNIR].
  const cones = new Map()
  const coneOf = (radius, height) => {
    const key = `${radius}:${height}`
    if (!cones.has(key)) cones.set(key, own(new THREE.ConeGeometry(radius, height, 6, 1).translate(0, height / 2, 0)))
    return cones.get(key)
  }
  const flat = { y: 0, rotation: 0 }

  function spruce(wx, wz, size, edge) {
    const y = groundY(wx, wz)
    const origin = { ...flat, x: wx, z: wz }
    const colour = tone(SPRUCE[Math.floor(random() * SPRUCE.length)], 0.16)
    const radius = edge ? 3 + Math.round(size * 2) : 5 + Math.round(size * 2)
    const height = 14 + Math.round(random() * 7) * 2 + Math.round(size * 2) * 3 // 14 à 29 m, par pas de 2 (géométries en cache)
    const foot = edge ? 1 : 4
    // Jupe basse large, étage du milieu, étage haut, flèche plus claire (pousses de printemps, teinte relevée à l'œil).
    batch.add('leaf', coneOf(radius, Math.round(height * 0.5)), origin, { y: y + foot }, tone(colour, 0.03))
    batch.add('leaf', coneOf(Math.max(2, radius - 1), Math.round(height * 0.5)), origin, { y: y + foot + height * 0.28 }, colour)
    batch.add('leaf', coneOf(Math.max(2, radius - 3), Math.round(height * 0.4)), origin, { y: y + foot + height * 0.55 }, tone(colour, 0.05))
    batch.add('leaf', coneOf(1, 3), origin, { y: y + foot + height * 0.88 }, tone('#3a5a3a', 0.1))
    if (edge) batch.box('paint', origin, { w: 0.6, h: foot + 1, d: 0.6, y: y + (foot + 1) / 2 - 0.5 }, tone(BARK, 0.1))
  }

  // Sol d'aiguilles : une nappe qui épouse le relief, un sommet tous les 14 m, 0,1 m au-dessus du sol, sur le cœur du bloc
  // (pas sur la lisière face à la piste, où l'herbe du circuit continue).
  function floor(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const w = length - 12
    const d = depth - 12
    const nx = Math.max(1, Math.round(w / 14))
    const nz = Math.max(1, Math.round(d / 14))
    const sheet = own(new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2))
    const position = sheet.attributes.position
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const lx = position.getX(vertex)
      const lz = position.getZ(vertex) + 3
      const wx = x + lx * cos + lz * sin
      const wz = z - lx * sin + lz * cos
      position.setXYZ(vertex, wx, groundY(wx, wz) + 0.1, wz)
    }
    sheet.computeVertexNormals()
    batch.add('ground', sheet, { x: 0, y: 0, z: 0, rotation: 0 }, {}, tone(NEEDLES, 0.04))
  }

  function woodland(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    floor(landmark)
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
      spruce(wx, wz, size, rim)
    }
    // Lisière face à la piste, deux rangs serrés et décalés ; les côtés, un rang (le bloc voisin continue le bois).
    const step = 6.5
    for (const inset of [5, 10]) {
      for (let lx = -length / 2 + inset; lx <= length / 2 - inset; lx += step * (0.75 + random() * 0.5)) {
        plant(lx, -depth / 2 + inset + (random() - 0.5) * 3, true)
      }
    }
    for (let lz = -depth / 2 + 14; lz <= depth / 2 - 10; lz += step * 1.4 * (0.75 + random() * 0.5)) {
      for (const end of [-1, 1]) if (lz < back(end * length / 2)) plant(end * (length / 2 - 5), lz, true)
    }
    // Cœur : grille tirée au hasard, couronnes larges, jusqu'au fond ondulé.
    const core = 13
    for (let lx = -length / 2 + 16; lx < length / 2 - 12; lx += core) {
      for (let lz = -depth / 2 + 18; lz < back(lx) - 4; lz += core) plant(lx + (random() - 0.5) * core, lz + (random() - 0.5) * core * 0.8, false)
    }
  }

  return { pits: pitBuilding, stand, garages, hall, farm, wood: woodland }
}
