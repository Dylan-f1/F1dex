// Dessin propre à Las Vegas : une fonction par `kind` de repère de lib/circuits/las-vegas.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Volumes nus : aucune enseigne, aucun écran allumé, aucun nom. Repère local : x le long de la piste, z vers l'extérieur
// (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/las-vegas'
import { createLedScreen } from '../drive-led-screen'
import { placeMany, poseMatrix } from '../drive-models'
import { lightWindows } from '../drive-night'
import { ATLAS_SIZE, towerAtlasTexture } from '../drive-textures'

// Essai de choix, à retirer après le choix de Dylan : `/garage?decor=las-vegas&sculta=1` ajoute à la Sphere un treillis et une
// base faits avec Sculta, `&sculta=2` la base seule (boule lisse). Sans réglage : le dessin en code, inchangé. Source
// scripts/models/las-vegas-sphere.sculta.
const SPHERE_MODEL_URL = '/models/las-vegas-sphere.glb'
const SCULTA = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('sculta')
const LATTICE = SCULTA === '1'
const SCREEN_RADIUS = 77.6 // m : la boule sous le treillis, dont l'extérieur est à 78,5 m

const STOREY = 3.2 // m : hauteur d'un étage de la texture de mur-rideau (comme les immeubles de la ville)
const PODIUM = 9 // m : socle bas des casinos (salles de jeu, galeries) au pied des tours, jugement de Claude
const WING = 24 // m : épaisseur d'une aile de tour d'hôtel (jugement de Claude, ordre de grandeur des contours OSM)
// Verre doré (Wikipédia en « The Signature at MGM Grand ») et bronze (jugement d'après photos Commons).
const TINTS = { gold: '#c9a35a', bronze: '#8a6a45' }

export default function builders(kit) {
  const { THREE, road, resources, batch, tone, footing, random, animate, swappable, material, materials, BAY, FOUNDATION } = kit
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  // Mur-rideau vitré : la même image de 4 × 4 travées toutes différentes que les tours génériques de la ville
  // (components/drive-textures.js, 2026-12-15) ; chaque aile en montre une autre partie (`shift`) et ses fenêtres
  // s'allument de nuit comme celles de la ville (lightWindows).
  const glass = towerAtlasTexture(THREE)
  resources.push(glass)
  materials.lvGlass = { material: material({ map: glass, roughness: 0.55 }), cast: true }
  lightWindows(THREE, road, materials.lvGlass.material, 'tower', resources)
  const cell = () => [Math.floor(random() * ATLAS_SIZE), Math.floor(random() * ATLAS_SIZE)]
  materials.lvWater = { material: material({ name: 'lisse', roughness: 1, metalness: 0 }), cast: false }
  materials.lvPalm = { material: material({ roughness: 0.9, side: THREE.DoubleSide }), cast: false }
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.26, 1, 6)
  resources.push(trunkGeometry)

  // Palmier (Washingtonia, l'essence du Strip) : fût fin et un peu penché, couronne de palmes retombantes. Taille et
  // teintes : jugement de Claude d'après les photos Commons citées dans `sources` ; aucun repère de marque.
  function palm(origin, x, z, y, size = 1) {
    const height = (5.5 + random() * 3.5) * size
    const lean = (random() - 0.5) * 0.16
    batch.add('paint', trunkGeometry.clone().scale(size, height, size), origin, { x: x + Math.sin(lean) * height * 0.5, z, y: y + height / 2, tiltZ: -lean }, tone('#8a7358', 0.12))
    const topX = x + Math.sin(lean) * height
    const green = tone('#4f6a3a', 0.2)
    for (let frond = 0; frond < 9; frond += 1) {
      const yaw = (frond / 9) * Math.PI * 2 + random() * 0.3
      const length = (3.2 + random() * 0.8) * size
      batch.box('lvPalm', origin, { w: length, h: 0.06, d: 0.55 * size, x: topX + Math.cos(yaw) * length * 0.42, z: z - Math.sin(yaw) * length * 0.42, y: y + height - 0.25 - length * 0.12, tiltY: yaw, tiltZ: -0.42 }, green)
    }
  }

  // Tronc de pyramide entre deux carrés horizontaux : centre `from` (demi-côté `a`) et centre `to` (demi-côté `b`), en
  // repère local. Sert aux pieds du treillis et au toit du campanile.
  function frustum(from, to, a, b) {
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    const position = geometry.attributes.position
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const top = position.getY(vertex) > 0
      const centre = top ? to : from
      const half = top ? b : a
      position.setXYZ(vertex, centre.x + Math.sign(position.getX(vertex)) * half, centre.y, centre.z + Math.sign(position.getZ(vertex)) * half)
    }
    geometry.computeVertexNormals()
    resources.push(geometry)
    return geometry
  }

  // Sphere de Las Vegas (Wikipédia : 157 m de large, 112 m de haut) : la boule posée sur un socle, au milieu de sa place
  // (l'emprise). Écran LED animé sur toute la surface (retour de Dylan 6.2 du 2026-12-15, « elle doit afficher des
  // trucs » ; exception voulue à la règle « pas d'écran allumé » de docs/CIRCUITS.md) : scènes abstraites, planète, lune,
  // feux d'artifice, sans logo ni texte (components/drive-led-screen.js). La matière est lumineuse la nuit et se voit le
  // jour. Socle : jugement de Claude (inchangé depuis le 2026-12-06).
  // La Sphere est propre à Las Vegas : `sphere` n'existe que dans ce fichier, et les dessins d'un circuit ne servent qu'à
  // lui (components/circuits/index.js).
  function sphere(landmark) {
    const { x, z, rotation } = landmark
    const { radius, height, z: offset } = specs.get(landmark.id).ball
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const centre = { x: x + offset * sin, z: z + offset * cos }
    const { low, high } = footing({ ...centre, rotation, length: 60, depth: 60 })
    const origin = { ...centre, y: 0, rotation }
    const screen = createLedScreen(THREE, resources, { x: centre.x, y: high + height - radius, z: centre.z })
    materials.lvScreen = { material: screen.material, cast: false }
    animate(screen.update)
    const ball = new THREE.SphereGeometry(radius, 64, 40)
    resources.push(ball)
    const trial = LATTICE || SCULTA === '2' ? sphereModel(screen.material, { ...centre, rotation, y: high }, high + height - radius, ball) : null
    const into = trial?.batch ?? batch
    into.add('lvScreen', ball, origin, { y: high + height - radius })
    const plinth = new THREE.CylinderGeometry(radius * 0.62, radius * 0.66, high - low + FOUNDATION + 4, 40)
    resources.push(plinth)
    into.add('paint', plinth, origin, { y: (low - FOUNDATION + high + 4) / 2 }, tone('#cfc9bd'))
  }

  // Essai `?sculta=` : la boule et son écran animé restent en code, le modèle apporte le treillis et la base.
  function sphereModel(screen, site, middle, ball) {
    const model = swappable(SPHERE_MODEL_URL, null, {
      far: true, // silhouette : gardée jusqu'au bout de la brume, comme la boule en code
      build(parts) {
        const group = new THREE.Group()
        const pose = [poseMatrix(THREE, site)]
        const add = (names, surface, cast) => {
          for (const name of names) {
            const mesh = placeMany(THREE, parts[name].geometry, surface, pose, { cast })
            resources.push(mesh)
            group.add(mesh)
          }
        }
        const sphere = LATTICE ? new THREE.SphereGeometry(SCREEN_RADIUS, 64, 40) : ball
        if (LATTICE) resources.push(sphere)
        const globe = new THREE.Mesh(sphere, screen)
        globe.position.set(site.x, middle, site.z)
        globe.rotation.y = site.rotation
        group.add(globe)
        add(['base', 'meneaux'], materials.paint.material, true)
        add(['galerie'], materials.carglass.material, false)
        const glow = new THREE.MeshBasicMaterial({ vertexColors: true })
        resources.push(glow)
        add(['rampe'], glow, false)
        if (LATTICE) add(['treillis-a', 'treillis-b', 'cercles'], materials.paint.material, false)
        return group
      },
    })
    model.site = { ...site, radius: 157 / 2 }
    return model
  }

  // Tour d'hôtel-casino : socle bas sur toute l'emprise, puis la tour à sa hauteur réelle (`height`, OSM ou Wikipédia).
  // Plans : `slab` (barre), `y` (trois ailes), `u` (trois barres), `curve` (barre courbe). Teinte : `tint` du repère,
  // sinon une des teintes hautes de la palette.
  function tower(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const tall = circuit.palette.tall
    const colour = tone(TINTS[spec.tint] ?? tall[Math.floor(random() * tall.length)], 0.12)
    const stone = tone('#d8cbb0', 0.08)
    const top = high + spec.height
    // Parvis (emprises profondes, hors plan en Y) : une bande de 5 m devant le socle, avec palmiers et jardinières, comme les
    // allées plantées du Strip (photos Commons). Le socle recule d'autant.
    const forecourt = depth >= 60 && spec.plan !== 'y' ? 6 : 0
    const podiumDepth = depth - 2 - forecourt
    const podiumZ = forecourt / 2
    // Socle, en retrait de 1 m sur l'emprise : vitrines au rez-de-chaussée (texture des boutiques du jeu), pas de mur aveugle.
    const podiumBottom = low - FOUNDATION
    batch.box('shop', origin, { w: length - 2, h: high + PODIUM - podiumBottom, d: podiumDepth, z: podiumZ, y: (podiumBottom + high + PODIUM) / 2 }, stone, BAY)
    // Corniche et acrotère du socle, auvent d'entrée au milieu de la façade (porte-cochère), piliers.
    batch.box('paint', origin, { w: length - 1, h: 0.9, d: podiumDepth + 1, z: podiumZ, y: high + PODIUM + 0.45 }, tone('#c9bfa8', 0.05))
    if (length > 30) {
      const canopy = Math.min(40, length * 0.4)
      batch.box('paint', origin, { w: canopy, h: 0.7, d: 7, x: 0, z: -depth / 2 + forecourt + 3.7, y: high + 6.4 }, tone('#d9d2c2'))
      for (const edge of [-1, 1]) batch.box('paint', origin, { w: 0.9, h: 6.4, d: 0.9, x: edge * (canopy / 2 - 1), z: -depth / 2 + forecourt + 0.7, y: high + 3.2 }, tone('#cfc7b4'))
    }
    if (forecourt) {
      const frontZ = -depth / 2 + 3.3
      batch.box('ground', origin, { w: length - 2, h: 0.3, d: 5.4, z: -depth / 2 + 3, y: high + 0.1 }, tone('#b8ae98', 0.06))
      for (let at = -length / 2 + 7; at < length / 2 - 5; at += 13 + random() * 5) {
        batch.box('paint', origin, { w: 1.6, h: 0.5, d: 1.6, x: at, z: frontZ, y: high + 0.4 }, tone('#cfc6b3'))
        palm(origin, at, frontZ, high + 0.5, 0.9 + random() * 0.3)
      }
    }
    const from = high + PODIUM
    const wing = (part, height = top - from, crowned = true) => {
      batch.box('lvGlass', origin, { ...part, h: height, y: from + height / 2 }, colour, STOREY, cell())
      batch.box('paint', origin, { ...part, w: part.w + 0.6, d: part.d + 0.6, h: 1.4, y: from + height + 0.7 }, stone) // couronnement
      // Couronnement technique : étage en retrait, local des machines, mât. Hauteurs de l'ordre de ceux du Strip.
      const crown = Math.min(3 * STOREY, height * 0.12)
      if (crowned && part.w > 14 && part.d > 14 && height > 25) {
        batch.box('lvGlass', origin, { ...part, w: part.w * 0.72, d: part.d * 0.72, h: crown, y: from + height + 1.4 + crown / 2 }, colour, STOREY, cell())
        batch.box('paint', origin, { ...part, w: part.w * 0.5, d: part.d * 0.4, h: 2.6, y: from + height + 1.4 + crown + 1.3 }, tone('#9a9a98', 0.05))
        batch.box('paint', origin, { w: 0.35, h: 6 + (spec.height % 7), d: 0.35, x: part.x ?? 0, z: part.z ?? 0, y: from + height + 1.4 + crown + 2.6 + 3 }, tone('#7b7f82'))
      }
    }
    const short = Math.min(length, depth)
    if (spec.plan === 'y') {
      // Trois ailes à 120°, l'une tournée vers la rue, et un noyau. Le bout des ailes reste dans l'emprise.
      const reach = short / 2 - 2
      const width = Math.min(WING, reach * 0.5)
      for (const angle of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3]) {
        // Aile du centre jusqu'à `reach`, dans la direction `angle` (0 : +x ; π/2 : -z, vers la rue).
        const along = (reach - width / 2) / 2
        wing({ w: reach + width / 2, d: width, x: Math.cos(angle) * along, z: -Math.sin(angle) * along, tiltY: angle }, (top - from) * 0.94, false)
      }
      wing({ w: width * 1.3, d: width * 1.3 })
    } else if (spec.plan === 'u') {
      // Barre du fond et deux ailes vers la rue (U ouvert vers la piste).
      const thick = Math.min(WING, short / 3)
      wing({ w: length - 4, d: thick, z: depth / 2 - 2 - thick / 2 })
      for (const side of [-1, 1]) wing({ w: thick, d: depth * 0.7, x: side * (length / 2 - 2 - thick / 2), z: depth / 2 - 2 - depth * 0.35 }, (top - from) * 0.9)
    } else if (spec.plan === 'curve') {
      // Barre courbe, creux tourné vers la rue : corde le long du grand côté, flèche dans le petit.
      const alongX = length >= depth
      const chord = (alongX ? length : depth) - 20 // marge : les bouts tournés de la courbe restent sur le socle
      const thick = Math.min(WING, short / 3)
      const sag = Math.max(4, Math.min(short - thick - 6, chord * 0.18))
      const radius = (chord * chord) / 4 / (2 * sag) + sag / 2
      const spread = Math.asin(chord / 2 / radius)
      const pieces = 9
      const w = ((2 * spread * radius) / pieces) * 1.04
      for (let piece = 0; piece < pieces; piece += 1) {
        const angle = -spread + ((piece + 0.5) / pieces) * 2 * spread
        const u = Math.sin(angle) * radius // le long de la corde
        const v = Math.cos(angle) * radius - (radius - sag) - sag / 2 // vers le fond, centré sur l'emprise
        if (alongX) wing({ w, d: thick, x: u, z: v, tiltY: angle }, undefined, piece === 4)
        else wing({ w: thick, d: w, x: v, z: u, tiltY: -angle }, undefined, piece === 4)
      }
    } else {
      // Barre : le grand côté de l'emprise, épaisseur plafonnée à une aile et demie.
      const w = length >= depth ? length - 4 : Math.min(WING + 4, length - 4)
      const d = length >= depth ? Math.min(WING + 4, depth - 4) : depth - 4
      wing({ w, d })
    }
  }

  // Bâtiment du paddock (OSM : 4 niveaux, 19,5 m), derrière le bâtiment générique des stands : bloc blanc à bandeaux
  // vitrés côté piste, acrotère. Teintes et bandeaux : jugement de Claude, photos [À FOURNIR].
  function paddock(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const white = tone('#e6e4de', 0.04)
    const top = high + spec.height
    batch.box('paint', origin, { w: length, h: top - (low - FOUNDATION), d: depth, y: (low - FOUNDATION + top) / 2 }, white)
    const level = spec.height / 4
    // Bandeaux vitrés, meneaux tous les 3 m, allèges et acrotère : une façade de bureaux, pas une boîte lisse.
    for (let floor = 0; floor < 4; floor += 1) {
      batch.box('lvGlass', origin, { w: length - 4, h: level * 0.55, d: 0.6, z: -depth / 2 + 0.25, y: high + floor * level + level * 0.5 }, tone('#4c5a66'), STOREY, cell())
      batch.box('paint', origin, { w: length, h: 0.5, d: 0.9, z: -depth / 2 + 0.2, y: high + (floor + 1) * level - 0.25 }, tone('#cfccc3', 0.04))
    }
    for (let at = -length / 2 + 3; at < length / 2 - 2; at += 3.1) {
      batch.box('paint', origin, { w: 0.22, h: top - high - 1, d: 0.75, x: at, z: -depth / 2 + 0.3, y: (high + top) / 2 }, tone('#d9d7cf', 0.03))
    }
    // Rez-de-chaussée : une rangée de portes sombres (accès au paddock) et un auvent.
    for (let at = -length / 2 + 8; at < length / 2 - 8; at += 14) {
      batch.box('paint', origin, { w: 5, h: 3.2, d: 0.5, x: at, z: -depth / 2 - 0.05, y: high + 1.6 }, tone('#2b2f33'))
      batch.box('paint', origin, { w: 7.5, h: 0.4, d: 2.2, x: at, z: -depth / 2 + 0.9, y: high + 3.5 }, tone('#c9c6bd'))
    }
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.5, z: -depth / 2 + 0.25, y: top + 0.6 }, white)
    for (let at = -length / 2 + 20; at < length / 2 - 20; at += 38) batch.box('paint', origin, { w: 4 + random() * 3, h: 2, d: 3.5, x: at, z: depth * 0.1, y: top + 1 }, tone('#9d9d9a'))
  }

  // Lac (OSM ; 8,5 acres d'après Wikipédia) : eau calme au niveau du trottoir, balustrade de pierre. Sans jets (ils ne
  // jaillissent qu'aux heures de spectacle). Teintes : jugement de Claude.
  function lake(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const stone = tone('#ddd3bf')
    batch.box('paint', origin, { w: length, h: high - low + FOUNDATION, d: depth, y: (low - FOUNDATION + high) / 2 }, stone)
    // Eau sombre et un peu rugueuse : la matière `water` du jeu (lisse) y faisait un disque de reflet blanc vu d'en haut.
    batch.box('lvWater', origin, { w: length - 3, h: 0.3, d: depth - 3, y: high + 0.05 }, tone('#2f5a6e', 0.03))
    for (const edge of [-1, 1]) {
      batch.box('paint', origin, { w: length, h: 1.1, d: 0.6, z: edge * (depth / 2 - 0.3), y: high + 0.55 }, stone)
      batch.box('paint', origin, { w: 0.6, h: 1.1, d: depth, x: edge * (length / 2 - 0.3), y: high + 0.55 }, stone)
      // Piliers de balustrade tous les 6 m, et bordure plus sombre au pied.
      for (let at = -length / 2 + 3; at < length / 2; at += 6) batch.box('paint', origin, { w: 0.9, h: 1.5, d: 0.9, x: at, z: edge * (depth / 2 - 0.45), y: high + 0.75 }, tone('#cfc5af'))
      batch.box('paint', origin, { w: length - 1, h: 0.25, d: 0.5, z: edge * (depth / 2 - 1.8), y: high + 0.15 }, tone('#a89f8b'))
    }
    // Palmiers sur le trottoir, côté rue (le bord de l'emprise le plus proche de la piste), tous les 22 m environ.
    for (let at = -length / 2 + 8; at < length / 2 - 6; at += 20 + random() * 6) palm(origin, at, -depth / 2 + 3.4, high + 0.1, 1 + random() * 0.2)
  }

  // Réplique au demi d'une tour en treillis (OSM : 165 m) : quatre pieds qui se rejoignent, trois niveaux de poutres en croix
  // sur chaque face, deux plateformes, fût et flèche. Le treillis est fait de vraies barres (photo des tours à croisillons)
  // et non plus de volumes pleins. Teinte brun-bronze : jugement de Claude.
  function lattice(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const iron = tone('#7d5a3c', 0.08)
    const scale = spec.height / 165
    const foot = length / 2 - 4
    const at = (y) => high + y * scale
    // Barre entre deux points du repère local.
    const bar = (a, b, thickness) => {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dz = b.z - a.z
      batch.box('paint', origin, { w: Math.hypot(dx, dy, dz), h: thickness, d: thickness, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, tiltY: Math.atan2(-dz, dx), tiltZ: Math.atan2(dy, Math.hypot(dx, dz)) }, iron)
    }
    // Niveaux : demi-côté (m) à la hauteur (m) : pieds écartés au sol, rétrécissent vers le sommet.
    const levels = [[foot, 0], [foot * 0.62, 29], [foot * 0.32, 58], [foot * 0.15, 100], [foot * 0.04, 150]]
    for (let tier = 0; tier < levels.length - 1; tier += 1) {
      const lower = levels[tier]
      const upper = levels[tier + 1]
      const yLow = tier === 0 ? low - FOUNDATION : at(lower[1])  // le pied s'enfonce jusqu'au point bas de l'emprise
      const yHigh = at(upper[1])
      const thick = Math.max(0.5, 1.6 * (1 - tier * 0.22))
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      corners.forEach(([a, b], index) => {
        const from = { x: a * lower[0], y: yLow, z: b * lower[0] }
        const to = { x: a * upper[0], y: yHigh, z: b * upper[0] }
        bar(from, to, thick)
        // Croix sur chaque face : entre ce pied et le suivant.
        const [na, nb] = corners[(index + 1) % 4]
        const nextFrom = { x: na * lower[0], y: yLow, z: nb * lower[0] }
        const nextTo = { x: na * upper[0], y: yHigh, z: nb * upper[0] }
        bar(from, nextTo, thick * 0.45)
        bar(nextFrom, to, thick * 0.45)
        bar(to, nextTo, thick * 0.6) // poutre horizontale du niveau
      })
    }
    batch.box('paint', origin, { w: foot * 0.7, h: 2, d: foot * 0.7, y: at(29) }, iron)
    batch.box('paint', origin, { w: foot * 0.4, h: 1.6, d: foot * 0.4, y: at(58) }, iron)
    batch.box('paint', origin, { w: 1.2, h: 16 * scale, d: 1.2, y: at(150) + 8 * scale }, iron) // flèche
  }

  // Campanile (OSM : 96 m, 17 m de côté) : fût de brique, loggia claire, toit en pointe. Teintes : jugement de Claude.
  function campanile(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const shaft = high + spec.height * 0.72
    const loggia = high + spec.height * 0.82
    batch.box('paint', origin, { w: length - 5, h: shaft - (low - FOUNDATION), d: length - 5, y: (low - FOUNDATION + shaft) / 2 }, tone('#a65a3e'))
    batch.box('paint', origin, { w: length - 4, h: loggia - shaft, d: length - 4, y: (shaft + loggia) / 2 }, tone('#e8dcc4'))
    batch.add('paint', frustum({ x: 0, y: loggia, z: 0 }, { x: 0, y: high + spec.height, z: 0 }, (length - 5) / 2, 0.3), origin, {}, tone('#5d7f73'))
  }

  // Grande roue (Wikipédia : 167,6 m, roue de 158,5 m, 28 cabines) : jante double, rayons, cabines, deux pieds, dans le
  // plan du grand côté de l'emprise ; orientation réelle [À FOURNIR]. Comme le Singapore Flyer (components/circuits/
  // singapour.js), cabines ramenées à l'intérieur de la jante pour ne pas dépasser de l'emprise.
  function wheel(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const steel = tone('#e4e7e8')
    const radius = 158.5 / 2
    const hub = high + spec.height - radius
    batch.box('paint', origin, { w: length * 0.3, h: high - low + FOUNDATION + 6, d: depth, y: (low - FOUNDATION + high + 6) / 2 }, tone('#d9dcdc'))
    const rim = new THREE.TorusGeometry(radius, 1.1, 8, 96)
    resources.push(rim)
    for (const side of [-1.6, 1.6]) batch.add('paint', rim, origin, { y: hub, z: side }, steel)
    for (let spoke = 0; spoke < 28; spoke += 1) {
      const angle = (spoke / 28) * Math.PI * 2
      batch.box('paint', origin, { w: radius, h: 0.35, d: 0.35, x: (Math.cos(angle) * radius) / 2, y: hub + (Math.sin(angle) * radius) / 2, tiltZ: angle }, steel)
      batch.box('water', origin, { w: 5, h: 4, d: 5, x: Math.cos(angle) * (radius - 4), y: hub + Math.sin(angle) * (radius - 4) }, tone('#9fb3bf'))
    }
    for (const lean of [-1, 1]) {
      const footX = lean * 30
      const span = Math.hypot(footX, hub - high - 6)
      batch.box('paint', origin, { w: 2.4, h: span, d: 2.4, x: footX / 2, z: 6, y: (high + 6 + hub) / 2, tiltZ: Math.atan2(footX, hub - high - 6) }, steel)
    }
  }

  return { sphere, tower, paddock, lake, lattice, campanile, wheel }
}
