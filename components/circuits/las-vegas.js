// Dessin propre à Las Vegas : une fonction par `kind` de repère de lib/circuits/las-vegas.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Volumes nus : aucune enseigne, aucun écran allumé, aucun nom. Repère local : x le long de la piste, z vers l'extérieur
// (façade côté -z, vers la piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/las-vegas'
import { createLedScreen } from '../drive-led-screen'
import { towerTexture } from '../drive-textures'

const STOREY = 3.2 // m : hauteur d'un étage de la texture de mur-rideau (comme les immeubles de la ville)
const PODIUM = 9 // m : socle bas des casinos (salles de jeu, galeries) au pied des tours, jugement de Claude
const WING = 24 // m : épaisseur d'une aile de tour d'hôtel (jugement de Claude, ordre de grandeur des contours OSM)
// Verre doré (Wikipédia en « The Signature at MGM Grand ») et bronze (jugement d'après photos Commons).
const TINTS = { gold: '#c9a35a', bronze: '#8a6a45' }

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, animate, material, materials, BAY, FOUNDATION } = kit
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))
  // Mur-rideau vitré : la même texture que les tours génériques de la ville (components/drive-textures.js).
  const glass = towerTexture(THREE)
  resources.push(glass)
  materials.lvGlass = { material: material({ map: glass, roughness: 0.6 }), cast: true }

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
    batch.add('lvScreen', ball, origin, { y: high + height - radius })
    const plinth = new THREE.CylinderGeometry(radius * 0.62, radius * 0.66, high - low + FOUNDATION + 4, 40)
    resources.push(plinth)
    batch.add('paint', plinth, origin, { y: (low - FOUNDATION + high + 4) / 2 }, tone('#cfc9bd'))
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
    // Socle, en retrait de 1 m sur l'emprise : vitrines au rez-de-chaussée (texture des boutiques du jeu), pas de mur aveugle.
    batch.box('shop', origin, { w: length - 2, h: high + PODIUM - (low - FOUNDATION), d: depth - 2, y: (low - FOUNDATION + high + PODIUM) / 2 }, stone, BAY)
    const from = high + PODIUM
    const wing = (part, height = top - from) => {
      batch.box('lvGlass', origin, { ...part, h: height, y: from + height / 2 }, colour, STOREY)
      batch.box('paint', origin, { ...part, w: part.w + 0.6, d: part.d + 0.6, h: 1.4, y: from + height + 0.7 }, stone) // couronnement
    }
    const short = Math.min(length, depth)
    if (spec.plan === 'y') {
      // Trois ailes à 120°, l'une tournée vers la rue, et un noyau. Le bout des ailes reste dans l'emprise.
      const reach = short / 2 - 2
      const width = Math.min(WING, reach * 0.5)
      for (const angle of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3]) {
        // Aile du centre jusqu'à `reach`, dans la direction `angle` (0 : +x ; π/2 : -z, vers la rue).
        const along = (reach - width / 2) / 2
        wing({ w: reach + width / 2, d: width, x: Math.cos(angle) * along, z: -Math.sin(angle) * along, tiltY: angle }, (top - from) * 0.94)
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
        if (alongX) wing({ w, d: thick, x: u, z: v, tiltY: angle })
        else wing({ w: thick, d: w, x: v, z: u, tiltY: -angle })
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
    for (let floor = 0; floor < 4; floor += 1) {
      batch.box('lvGlass', origin, { w: length - 4, h: level * 0.55, d: 0.6, z: -depth / 2 + 0.25, y: high + floor * level + level * 0.5 }, tone('#4c5a66'), STOREY)
    }
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.5, z: -depth / 2 + 0.25, y: top + 0.6 }, white)
  }

  // Lac (OSM ; 8,5 acres d'après Wikipédia) : eau calme au niveau du trottoir, balustrade de pierre. Sans jets (ils ne
  // jaillissent qu'aux heures de spectacle). Teintes : jugement de Claude.
  function lake(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const stone = tone('#ddd3bf')
    batch.box('paint', origin, { w: length, h: high - low + FOUNDATION, d: depth, y: (low - FOUNDATION + high) / 2 }, stone)
    batch.box('water', origin, { w: length - 3, h: 0.3, d: depth - 3, y: high + 0.05 }, tone('#3f6f86'))
    for (const edge of [-1, 1]) {
      batch.box('paint', origin, { w: length, h: 1.1, d: 0.6, z: edge * (depth / 2 - 0.3), y: high + 0.55 }, stone)
      batch.box('paint', origin, { w: 0.6, h: 1.1, d: depth, x: edge * (length / 2 - 0.3), y: high + 0.55 }, stone)
    }
  }

  // Réplique au demi d'une tour en treillis (OSM : 165 m) : quatre pieds, deux plateformes, fût et flèche, pleins (le
  // treillis se devine à distance). Teinte brun-bronze : jugement de Claude.
  function lattice(landmark) {
    const spec = specs.get(landmark.id)
    const { x, z, rotation, length } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const iron = tone('#7d5a3c')
    const scale = spec.height / 165
    const foot = length / 2 - 4
    const at = (y) => high + y * scale
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      batch.add('paint', frustum({ x: a * foot, y: low - FOUNDATION, z: b * foot }, { x: a * foot * 0.55, y: at(29), z: b * foot * 0.55 }, 4, 3), origin, {}, iron)
    }
    batch.box('paint', origin, { w: foot * 1.5, h: 2.5, d: foot * 1.5, y: at(29) }, iron)
    batch.add('paint', frustum({ x: 0, y: at(29), z: 0 }, { x: 0, y: at(58), z: 0 }, foot * 0.55, foot * 0.3), origin, {}, iron)
    batch.box('paint', origin, { w: foot * 0.75, h: 2, d: foot * 0.75, y: at(58) }, iron)
    batch.add('paint', frustum({ x: 0, y: at(58), z: 0 }, { x: 0, y: at(150), z: 0 }, foot * 0.3, 1.6), origin, {}, iron)
    batch.add('paint', frustum({ x: 0, y: at(150), z: 0 }, { x: 0, y: at(165), z: 0 }, 1.6, 0.3), origin, {}, iron)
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
