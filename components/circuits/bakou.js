// Dessin propre à Bakou : une fonction par `kind` de repère de lib/circuits/bakou.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Les emprises viennent de lib/circuits/bakou.js (posées par lib/landmarks.js) ; ici on ne dessine que la forme, sans
// jamais sortir de l'emprise (façade côté -z local, vers la piste). Rien ne bouge, aucune marque, aucun écran allumé.
//
// Refait le 2026-12-17 d'après des photos (Wikimedia Commons, lues seulement, listées dans `sources` de
// lib/circuits/bakou.js et dans le rapport) :
//  - pierre : vraie texture de calcaire à assises irrégulières (dessinée ici sur un canevas, aucun fichier) ;
//  - remparts : mur à merlons pointus ou arrondis, meurtrières en rangée, tours rondes à corbeaux (mâchicoulis), porte à
//    arc brisé, et au passage étroit un mur de soutènement bas devant le grand mur (photo « Walls of the fortress… 3 ») ;
//  - tour de la Vierge : pierre sombre à assises fines, contrefort clair en pierre de taille (photo « Baku Maiden Tower ») ;
//  - maison du gouvernement : trois tours carrées à loggias en arc, créneaux et clochetons, deux ailes à arcades ;
//  - boulevard : parc de platanes en allées, cônes de conifères taillés, grande esplanade pavée et balustrade blanche.
// Silhouettes et tailles non mesurées : jugement de Claude, à valider par Dylan.

import bakou from '@/lib/circuits/bakou'
import { seededRandom } from '@/lib/noise'
import { layTexture, placeMany, poseMatrix } from '../drive-models'

const SPEC = Object.fromEntries(bakou.landmarks.map((landmark) => [landmark.id, landmark]))

// Les Flame Towers gardent leurs deux formes d'essai (`/garage?decor=bakou&bakou=B`) : Dylan n'a pas répondu à ce point
// (1 et 3 sans réponse, 2026-12-15) ; la forme A (flèche) reste par défaut. Les couleurs de la pierre ne dépendent plus de ce
// réglage : le choix 4 B de Dylan (pierre miel et crème) est appliqué en dur ci-dessous.
const FLAME_CHOICE = typeof window === 'undefined' ? 'A' : (new URLSearchParams(window.location.search).get('bakou') ?? 'A').toUpperCase()

// Modules des remparts crénelés (choix 4 A de Dylan, 2026-12-24), source scripts/models/bakou-remparts.sculta. Régénérer :
// npx -y sculta-3d@0.4.7 eval --strict --scene --out public/models/bakou-remparts.glb scripts/models/bakou-remparts.sculta
const RAMPART_MODEL_URL = '/models/bakou-remparts.glb'

// Calcaire des remparts, choix 4 B de Dylan : miel plus clair relevé au soleil (photo « Walls of the fortress… 3 » : ocre
// sable ; photo « Baku Old City Wall Section » éclairée : miel). La texture module la clarté bloc par bloc.
const LIMESTONE = ['#f0d9a6', '#e6cf98', '#f5e3b8']
const LIMESTONE_DARK = '#4a3f2e' // creux des meurtrières
const MAIDEN = ['#b3a283', '#bfae90'] // tour de la Vierge : calcaire gris-brun sombre à assises fines (photo Commons)
const MAIDEN_SPUR = '#e0d2b2' // contrefort : pierre de taille plus claire
const HOUSE = ['#d9c7a1', '#cfb98f', '#e2d3b2'] // maisons de la vieille ville
const LAWN = '#79935a'
const PAVING = '#d4cdbf' // pavés gris-beige de l'esplanade (photo « Baku Seaside Bulevard »)
const LEAF = ['#6f8f3d', '#648238', '#7b9a45'] // platanes au soleil (photo « Promenade, Baku »)
const CONIFER = ['#3f5f35', '#35552f', '#47683b']
const TRUNK = '#6b5a47'
const LAMP = '#2f3338'
const GOVERNMENT = '#f2d79e' // calcaire sable-ocre de la maison du gouvernement (photos Commons : chaud, plus foncé que la crème)
const GOVERNMENT_DARK = '#4b3d2c'
const GLASS = '#6f8798' // Flame Towers : verre bleu-gris, écrans éteints (jugement de Claude)

const WALL = { height: 9, thickness: 3, step: 6, footing: 1.5 } // m (photos : 9 à 10 m au grand mur)
const TOWER = { radius: 4.3, top: 3.9, height: 12.6, every: 36 } // tours rondes du rempart : s'affinent vers le haut
const MERLON = { width: 1.3, height: 1.15, every: 2.3 }
const TILE = 4 // m : la texture de pierre se répète tous les 4 m

// Canevas de pierre : assises de hauteurs irrégulières, blocs de longueurs inégales, joints sombres, grain, cavités.
// Le canevas est clair (la teinte vient de la couleur de chaque pièce, multipliée) ; il se raccorde sans couture.
function stoneCanvas(name, { courses, blocks, mortar, contrast }) {
  const random = seededRandom(`bakou:${name}`)
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context.fillStyle = mortar
  context.fillRect(0, 0, size, size)
  const block = (x, y, w, h) => {
    const tint = (random() - 0.5) * 0.1
    const value = 0.86 + random() * 0.14 * contrast
    const r = Math.min(255, 255 * value * (1.03 + tint))
    const g = Math.min(255, 255 * value)
    const b = Math.min(255, 255 * value * (1 - tint * 1.6))
    const joint = 1.6 + random() * 1.4
    const bx = x + joint / 2
    const by = y + joint / 2
    const bw = w - joint
    const bh = h - joint
    context.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`
    context.fillRect(bx, by, bw, bh)
    // Ombre en bas et à droite, éclat en haut : un bloc taillé, pas une tuile plate.
    context.fillStyle = 'rgba(0,0,0,0.16)'
    context.fillRect(bx, by + bh - 2.2, bw, 2.2)
    context.fillRect(bx + bw - 1.6, by, 1.6, bh)
    context.fillStyle = 'rgba(255,255,255,0.18)'
    context.fillRect(bx, by, bw, 1.4)
    // Grain, cavités de coquillages, fissures.
    for (let k = 0; k < (bw * bh) / 55; k += 1) {
      context.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)'
      context.fillRect(bx + random() * bw, by + random() * bh, 1 + random() * 2, 1 + random())
    }
    if (random() < 0.5 * contrast) {
      context.fillStyle = 'rgba(40,28,10,0.42)'
      context.beginPath()
      context.ellipse(bx + random() * bw, by + random() * bh, 1.5 + random() * 3.5, 1 + random() * 2, random() * 3, 0, Math.PI * 2)
      context.fill()
    }
    if (random() < 0.12) {
      context.strokeStyle = 'rgba(30,20,8,0.45)'
      context.lineWidth = 0.8
      context.beginPath()
      context.moveTo(bx + random() * bw, by)
      context.lineTo(bx + random() * bw, by + bh)
      context.stroke()
    }
  }
  let y = 0
  while (y < size - 4) {
    const height = Math.min(size - y, courses[0] + random() * (courses[1] - courses[0]))
    const rowHeight = size - y - height < courses[0] * 0.6 ? size - y : height
    let x = -random() * blocks[1]
    while (x < size) {
      const width = blocks[0] + random() * (blocks[1] - blocks[0])
      block(x, y, width, rowHeight)
      if (x + width > size) block(x - size, y, width, rowHeight) // le bloc qui déborde revient de l'autre côté
      x += width
    }
    y += rowHeight
  }
  // Coulées sombres sous les saillies et plages claires (chaux, sel) : le motif ne revient pas régulièrement.
  for (let k = 0; k < 16; k += 1) {
    const x = random() * size
    const gradient = context.createLinearGradient(0, 0, 0, size)
    gradient.addColorStop(0, 'rgba(0,0,0,0)')
    gradient.addColorStop(1, `rgba(20,14,4,${0.06 + random() * 0.08})`)
    context.fillStyle = gradient
    context.fillRect(x, 0, 3 + random() * 7, size)
  }
  return canvas
}

// Pavés rectangulaires en appareil à joints décalés (esplanade du boulevard, trottoir du passage). 2 m par tuile.
function paverCanvas() {
  const random = seededRandom('bakou:paves')
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context.fillStyle = '#6b665c'
  context.fillRect(0, 0, size, size)
  const w = 32
  const h = 16
  for (let row = 0; row < size / h; row += 1) {
    const offset = (row % 2) * (w / 2)
    for (let x = -w; x < size + w; x += w) {
      const value = 0.8 + random() * 0.2
      context.fillStyle = `rgb(${(255 * value) | 0},${(252 * value) | 0},${(244 * value) | 0})`
      context.fillRect(x + offset + 1, row * h + 1, w - 2, h - 2)
      if (random() < 0.2) {
        context.fillStyle = 'rgba(0,0,0,0.08)'
        context.fillRect(x + offset + 1, row * h + 1, w - 2, h - 2)
      }
    }
  }
  return canvas
}

export default function builders(kit) {
  const { THREE, resources, batch: common, tone, footing, body, random, groundY, swappable, material, materials, shapes, FOUNDATION } = kit

  // Lot où l'on dessine : le lot commun, ou celui du modèle des remparts, qui remplace ce dessin une fois chargé.
  let batch = common
  const textured = (canvas, repeat = true) => {
    const texture = new THREE.CanvasTexture(canvas)
    if (repeat) {
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
    }
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    resources.push(texture)
    return texture
  }
  materials.bakouGlass = { material: material({ roughness: 0.22, metalness: 0.25 }), cast: true }
  // Grandes assises irrégulières (remparts, maisons, contrefort) et assises fines (tour de la Vierge).
  materials.bakouStone = { material: material({ map: textured(stoneCanvas('rempart', { courses: [34, 62], blocks: [54, 128], mortar: '#5d5443', contrast: 1 })), roughness: 0.97 }), cast: true }
  materials.bakouFine = { material: material({ map: textured(stoneCanvas('vierge', { courses: [10, 17], blocks: [36, 92], mortar: '#4e463a', contrast: 0.8 })), roughness: 0.97 }), cast: true }
  materials.bakouPaver = { material: material({ map: textured(paverCanvas()), roughness: 0.95 }), cast: false }
  materials.bakouLeaf = { material: material({ name: 'feuillage', roughness: 1, side: THREE.DoubleSide }), cast: true }

  // Point du repère local (x le long de la piste, z vers l'extérieur) en coordonnées du monde.
  const worldOf = (landmark, lx, lz) => {
    const cos = Math.cos(landmark.rotation)
    const sin = Math.sin(landmark.rotation)
    return { x: landmark.x + lx * cos + lz * sin, z: landmark.z - lx * sin + lz * cos }
  }
  const groundAt = (landmark, lx, lz) => {
    const point = worldOf(landmark, lx, lz)
    return groundY(point.x, point.z)
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const made = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  // Pierre : une boîte texturée, décalée au hasard pour que deux pans voisins ne montrent pas le même motif.
  const stone = (origin, part, colour, material = 'bakouStone', tile = TILE) => batch.box(material, origin, part, colour, tile, [random(), random()])
  // Réécrit les coordonnées de texture d'un cylindre en mètres (une répétition tous les `tile` m) : sans cela, l'image
  // serait étirée une seule fois autour du cylindre.
  const retile = (geometry, radius, height, tile) => {
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * radius) / tile, (uv.getY(i) * height) / tile)
    return made(geometry)
  }

  // Géométries partagées (ajoutées au lot à chaque usage, pas d'objet de plus).
  const merlonCap = made(new THREE.CylinderGeometry(MERLON.width / 2, MERLON.width / 2, 0.9, 10).rotateX(Math.PI / 2))
  const merlonGable = shapes.gable(THREE, 0.3, 0.7, 0.62, resources).clone().rotateY(Math.PI / 2) // faîtage vers la piste : pointe vue de face
  const towerHeight = TOWER.height + WALL.footing
  const towerBody = retile(new THREE.CylinderGeometry(TOWER.top, TOWER.radius, towerHeight, 24, 1, true), TOWER.radius, towerHeight, TILE)
  const towerCorbel = made(new THREE.CylinderGeometry(TOWER.top + 0.55, TOWER.top, 0.8, 24))
  const archHead = made(new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2)) // demi-disque haut (rayon 1, épaisseur 1 en z) : à mettre à l'échelle (r, r, épaisseur)
  const crownBlob = made(new THREE.IcosahedronGeometry(1, 1))
  const trunk = made(new THREE.CylinderGeometry(0.2, 0.3, 1, 7))
  const cone = made(new THREE.ConeGeometry(1, 1, 9))
  const globe = made(new THREE.SphereGeometry(0.32, 10, 8))
  const spire = made(new THREE.ConeGeometry(0.5, 1, 4).rotateY(Math.PI / 4))

  // Platane : fût haut, houppier de trois masses aplaties (photo « Promenade, Baku » : couronne ouverte, haute).
  function plane(origin, lx, lz, y, size) {
    const height = (6.5 + random() * 2.5) * size
    batch.add('paint', trunk.clone().scale(size, height, size), origin, { x: lx, z: lz, y: y + height / 2 }, tone(TRUNK, 0.14))
    const leaf = tone(pick(LEAF), 0.16)
    for (const [dx, dz, up, r] of [[0, 0, 0.5, 4.3], [2.4, 1.2, -0.4, 3.3], [-2.2, -1.4, 0.0, 3.5]]) {
      const radius = r * size
      batch.add('bakouLeaf', crownBlob.clone().scale(radius, radius * 0.72, radius), origin, { x: lx + dx * size, z: lz + dz * size, y: y + height + up * size + 1.4 }, leaf)
    }
  }
  // Conifère taillé en cône (cyprès, thuya) : photo « Promenade, Baku », au pied des platanes.
  function conifer(origin, lx, lz, y, size) {
    const height = (3.4 + random() * 2.2) * size
    batch.add('bakouLeaf', cone.clone().scale(1.25 * size, height, 1.25 * size), origin, { x: lx, z: lz, y: y + height / 2 + 0.2 }, tone(pick(CONIFER), 0.12))
  }
  // Pin parasol de la côte : fût penché et plateau de verdure large et plat (photo « Governement house - panoramio »).
  function pine(origin, lx, lz, y, size) {
    const height = (6 + random() * 2) * size
    batch.add('paint', trunk.clone().scale(1.2 * size, height, 1.2 * size), origin, { x: lx, z: lz, y: y + height / 2 }, tone(TRUNK, 0.1))
    batch.add('bakouLeaf', crownBlob.clone().scale(4.6 * size, 1.5 * size, 4.6 * size), origin, { x: lx, z: lz, y: y + height + 0.6 }, tone('#3d5a35', 0.1))
  }
  // Réverbère à deux globes (photos « Hilton Hotel and Government House » et « Baku Seaside Bulevard » : fût sombre ouvragé).
  function lamp(origin, lx, lz, y) {
    batch.box('paint', origin, { w: 0.22, h: 4.8, d: 0.22, x: lx, z: lz, y: y + 2.4 }, tone(LAMP))
    batch.box('paint', origin, { w: 0.5, h: 0.5, d: 0.5, x: lx, z: lz, y: y + 0.25 }, tone(LAMP))
    batch.box('paint', origin, { w: 1.5, h: 0.12, d: 0.12, x: lx, z: lz, y: y + 4.75 }, tone(LAMP))
    for (const side of [-1, 1]) batch.add('paint', globe, origin, { x: lx + side * 0.72, z: lz, y: y + 4.98 }, tone('#ece8dc'))
  }

  // Merlons le long d'un mur (de `from` à `to` en x local), posés sur `top`, face à `face` (z local). `kind` : `gable`
  // (pointe, photo « Baku Old City Wall Section ») ou `round` (dos rond, photo « Walls of the fortress… 3 »).
  function merlons(origin, from, to, face, top, colour, kind) {
    for (let x = from + MERLON.every / 2; x < to; x += MERLON.every) {
      const base = MERLON.height - MERLON.width / 2
      batch.box('paint', origin, { w: MERLON.width, h: base, d: 0.9, x, z: face + 0.45, y: top + base / 2 }, colour)
      if (kind === 'gable') batch.add('paint', merlonGable, origin, { x, z: face + 0.45, y: top + base }, colour)
      else batch.add('paint', merlonCap, origin, { x, z: face + 0.45, y: top + base }, colour)
    }
  }
  // Meurtrière : fente sombre dans un cadre de pierre plus clair.
  function slit(origin, x, z, y) {
    batch.box('paint', origin, { w: 0.42, h: 1.15, d: 0.3, x, z, y }, tone(LIMESTONE_DARK))
    batch.box('paint', origin, { w: 0.7, h: 0.16, d: 0.34, x, z: z - 0.01, y: y + 0.66 }, tone(LIMESTONE[2], 0.04))
  }

  // Tour ronde du rempart : fût qui s'affine vers le haut, bande de corbeaux (mâchicoulis) et couronne de merlons ronds.
  function tower(origin, x, z, y) {
    const colour = tone(pick(LIMESTONE), 0.07)
    const bottom = y - WALL.footing
    batch.add('bakouStone', towerBody, origin, { x, z, y: bottom + towerHeight / 2 }, colour)
    const top = y + TOWER.height
    batch.add('paint', towerCorbel, origin, { x, z, y: top - 0.4 }, tone(LIMESTONE[1], 0.05))
    // Corbeaux : petites pierres en saillie sous la couronne, avec des fentes entre elles (photo « Baku Old City Wall Tower »).
    for (let k = 0; k < 16; k += 1) {
      const angle = (k / 16) * Math.PI * 2
      const r = TOWER.top + 0.35
      batch.box('paint', origin, { w: 0.55, h: 0.75, d: 0.5, x: x + Math.sin(angle) * r, z: z + Math.cos(angle) * r, y: top - 1.3, tiltY: angle }, tone(LIMESTONE[2], 0.1))
    }
    for (let k = 0; k < 12; k += 1) {
      const angle = (k / 12) * Math.PI * 2
      const r = TOWER.top + 0.4
      batch.box('paint', origin, { w: 1.2, h: 1.0, d: 0.8, x: x + Math.sin(angle) * r, z: z + Math.cos(angle) * r, y: top + 0.5, tiltY: angle }, colour)
      batch.add('paint', merlonCap, origin, { x: x + Math.sin(angle) * r, z: z + Math.cos(angle) * r, y: top + 1.0, tiltY: angle }, colour)
    }
    // Fenêtre en arc vers la piste, et meurtrières.
    batch.box('paint', origin, { w: 1.1, h: 1.7, d: 0.3, x, z: z - TOWER.radius * 0.93, y: y + 7.4 }, tone(LIMESTONE_DARK))
    batch.add('paint', archHead.clone().scale(0.55, 0.55, 0.3), origin, { x, z: z - TOWER.radius * 0.93, y: y + 8.25 }, tone(LIMESTONE_DARK))
    for (const lift of [4.6, 5.8]) batch.box('paint', origin, { w: 0.34, h: 1.0, d: 0.3, x: x + (lift - 5.2) * 2.5, z: z - TOWER.radius * 0.9, y: y + lift }, tone(LIMESTONE_DARK))
  }

  // Porte de la vieille ville entre deux tours : arc brisé sombre, encadrement de claveaux, mâchicoulis au-dessus
  // (photo « Gosha Gala Gapi » : deux portes en arc dans un mur crénelé entre deux tours rondes).
  function gate(origin, x, face, y) {
    batch.box('paint', origin, { w: 4.2, h: 5.2, d: 0.5, x, z: face - 0.05, y: y + 2.6 }, tone(GOVERNMENT_DARK))
    batch.add('paint', archHead.clone().scale(2.1, 2.1, 0.5), origin, { x, z: face - 0.05, y: y + 5.2 }, tone(GOVERNMENT_DARK))
    batch.box('paint', origin, { w: 5.6, h: 0.5, d: 0.7, x, z: face - 0.1, y: y + 7.6 }, tone(LIMESTONE[2], 0.04))
    for (let k = -4; k <= 4; k += 1) batch.box('paint', origin, { w: 0.55, h: 0.7, d: 0.6, x: x + k * 0.62, z: face - 0.2, y: y + 7.1 }, tone(LIMESTONE[1], 0.1))
  }

  // Vieille ville : jardin devant, rempart crénelé à tours rondes, maisons basses derrière, et la tour de la Vierge
  // quand l'emprise la porte. Le rempart suit la pente par tronçons de 6 m (la piste monte de 8 m le long du passage).
  function rampart(landmark) {
    const spec = SPEC[landmark.id] ?? {}
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const front = -depth / 2
    const back = depth / 2
    const half = length / 2
    const face = front + (spec.wall ?? 0)
    // `low` : côté avenue Neftchilar, pas de rempart crénelé (le pan côté mer a été démoli en 1865, Wikipédia en « Old
    // City (Baku) » ; photo « Baku Walled City.jpg » : jardin, mur de soutènement bas, la tour au-dessus).
    const low = Boolean(spec.low)
    // `lower` : passage étroit, mur de soutènement bas devant le grand mur (photo « Walls of the fortress… 3 »).
    const lower = Boolean(spec.lower)
    const retaining = lower ? 1.5 : 0
    const middle = face + retaining + WALL.thickness / 2
    const keepOut = spec.tower ? { z: front + spec.tower, r: 14 } : null
    const kind = spec.merlon ?? 'round'

    // Jardin entre la rue et le rempart : pelouse, bordure de pierre basse, quelques arbres.
    if (face - front > 4) {
      for (let x = -half; x < half; x += 8) {
        const w = Math.min(8, half - x)
        const y = groundAt(landmark, x + w / 2, (front + face) / 2)
        batch.box('ground', origin, { w, h: 0.4, d: face - front - 1, x: x + w / 2, z: (front + face) / 2 - 0.5, y: y - 0.12 }, tone(LAWN, 0.08))
        stone(origin, { w, h: 0.7, d: 0.5, x: x + w / 2, z: front + 0.3, y: y + 0.1 }, tone(LIMESTONE[1], 0.05))
      }
      for (let x = -half + 6; x < half - 4; x += 9 + random() * 8) {
        const lz = front + 3 + random() * Math.max(0.5, face - front - 7)
        if (random() < 0.5) plane(origin, x, lz, groundAt(landmark, x, lz), 0.6 + random() * 0.3)
        else conifer(origin, x, lz, groundAt(landmark, x, lz), 0.8 + random() * 0.4)
      }
    } else if (face - front > 1.5) {
      // Trottoir étroit au pied du mur : pavés (photo : chaussée pavée, lignes peintes en bord).
      for (let x = -half; x < half; x += 10) {
        const w = Math.min(10, half - x)
        const y = groundAt(landmark, x + w / 2, (front + face) / 2)
        batch.box('bakouPaver', origin, { w, h: 0.3, d: face - front, x: x + w / 2, z: (front + face) / 2, y: y - 0.08 }, tone('#c9c1ae', 0.05), 2)
      }
    }

    // Rempart crénelé : le dessin en code ci-dessous reste montré tant que les modules ne sont pas chargés, ou s'ils ne chargent pas.
    const modules = low ? null : rampartModel(landmark, { middle, lower, kind, gate: Boolean(spec.gate) })
    if (modules) batch = modules.model.batch
    // Rempart : tronçons de 6 m posés chacun sur son sol.
    const ends = half - TOWER.radius - 0.3
    for (let x = -half; low && x < half; x += WALL.step) {
      // Mur de soutènement bas (côté avenue) : assises rugueuses, couronnement.
      const w = Math.min(WALL.step, half - x)
      const y = groundAt(landmark, x + w / 2, middle)
      stone(origin, { w: w + 0.05, h: 2.8, d: 1.3, x: x + w / 2, z: face + 0.65, y: y - 1 + 1.4 }, tone(pick(LIMESTONE), 0.06))
      batch.box('paint', origin, { w: w + 0.1, h: 0.28, d: 1.6, x: x + w / 2, z: face + 0.65, y: y + 1.9 }, tone(LIMESTONE[2], 0.03))
    }
    const gateAt = spec.gate ? 0 : null
    for (let x = -half; !low && x < half; x += WALL.step) {
      const w = Math.min(WALL.step, half - x)
      const centre = x + w / 2
      const y = groundAt(landmark, centre, middle)
      const colour = tone(pick(LIMESTONE), 0.06)
      // Mur de soutènement bas devant (passage étroit) : 3,4 m, plus rugueux, battu (légèrement plus épais au pied).
      if (lower) {
        stone(origin, { w: w + 0.05, h: 3.4 + 1, d: 1.5, x: centre, z: face + 0.75, y: y - 1 + (3.4 + 1) / 2 }, tone(pick(LIMESTONE), 0.1))
        batch.box('paint', origin, { w: w + 0.1, h: 0.3, d: 1.8, x: centre, z: face + 0.75, y: y + 3.5 }, tone(LIMESTONE[2], 0.03))
      }
      // Grand mur : pied plus large (fruit), puis le corps, puis un bandeau au-dessous des créneaux.
      stone(origin, { w: w + 0.05, h: WALL.height + WALL.footing, d: WALL.thickness, x: centre, z: middle, y: y - WALL.footing + (WALL.height + WALL.footing) / 2 }, colour)
      batch.box('paint', origin, { w: w + 0.05, h: 1.1, d: WALL.thickness + 0.5, x: centre, z: middle - 0.12, y: y + 0.55 }, tone(LIMESTONE[0], 0.12).multiplyScalar(0.82))
      batch.box('paint', origin, { w: w + 0.05, h: 0.3, d: WALL.thickness + 0.3, x: centre, z: middle - 0.1, y: y + WALL.height - 0.15 }, tone(LIMESTONE[2], 0.05))
      merlons(origin, x, x + w, face + retaining, y + WALL.height, colour, kind)
      // Meurtrières : une rangée sous les créneaux, une par merlon sur deux.
      for (let at = x + MERLON.every; at < x + w - 0.5; at += MERLON.every * 2) slit(origin, at, face + retaining - 0.05, y + WALL.height - 2.4)
    }
    if (gateAt !== null && !low) gate(origin, gateAt, face + retaining, groundAt(landmark, gateAt, middle))
    // Tours : aux deux bouts et tous les 36 m environ, en saillie vers la piste quand l'emprise le permet ; deux de part et
    // d'autre de la porte.
    const count = Math.max(1, Math.round((2 * ends) / TOWER.every))
    const towerZ = Math.max(face + retaining + 0.6, front + TOWER.radius + 0.2)
    const towerAt = []
    for (let k = 0; !low && k <= count; k += 1) towerAt.push(-ends + (2 * ends * k) / count)
    if (spec.gate) for (const x of [-6.2, 6.2]) if (!towerAt.some((other) => Math.abs(other - x) < 12)) towerAt.push(x)
    for (const x of towerAt) tower(origin, x, towerZ, groundAt(landmark, x, towerZ))
    if (modules) modules.towers.push(...towerAt.map((x) => ({ x, z: towerZ })))
    batch = common

    // Maisons basses derrière le rempart (1 à `floors` étages, toits plats à parapet), en pierre comme le reste.
    const rear = middle + WALL.thickness / 2 + 2
    for (let z = rear; z < back - 5; ) {
      const d = Math.min(back - 0.5 - z, 7 + random() * 6)
      for (let x = -half + 1; x < half - 4; ) {
        const w = Math.min(half - 1 - x, 6 + random() * 9)
        const cx = x + w / 2
        const cz = z + d / 2
        const hidden = keepOut && Math.hypot(cx, cz - keepOut.z) < keepOut.r + Math.max(w, d) / 2
        if (!hidden && w > 3) {
          const y = groundAt(landmark, cx, cz)
          const floors = 1 + Math.floor(random() * Math.max(1, landmark.floors))
          const h = floors * 3.4
          const colour = tone(pick(HOUSE), 0.08)
          stone(origin, { w: w - 0.6, h: h + 1, d: d - 0.6, x: cx, z: cz, y: y - 1 + (h + 1) / 2 }, colour)
          batch.box('paint', origin, { w: w - 0.4, h: 0.5, d: d - 0.4, x: cx, z: cz, y: y + h + 0.25 }, tone(LIMESTONE[0], 0.08))
          if (random() < 0.4) batch.box('paint', origin, { w: 1.5, h: 1.2, d: 1.2, x: cx + (random() - 0.5) * (w - 3), z: cz, y: y + h + 1.1 }, tone('#b9b2a2', 0.1)) // citerne ou local technique
        }
        x += w + 0.6
      }
      z += d + 2.5 // ruelle
    }

    if (keepOut) maidenTower(landmark, origin, keepOut.z)
  }

  // Mur, tours et porte en modules, chacun posé à l'altitude de son sol (la pente est suivie comme en code).
  // La longueur est partagée en tronçons égaux de 6 m environ. Pierre du jeu, projetée en mètres (enroulée sur les tours).
  function rampartModel(landmark, { middle, lower, kind, gate: withGate }) {
    const towers = []
    const model = swappable(RAMPART_MODEL_URL, null, {
      build(parts) {
        const group = new THREE.Group()
        const pick2 = seededRandom(`rempart-sculta:${landmark.id}`) // ne touche pas au tirage commun
        const shade = () => new THREE.Color(LIMESTONE[Math.floor(pick2() * LIMESTONE.length)]).multiplyScalar(0.95 + pick2() * 0.08)
        const at = (lx, lz, stretch = 1) => poseMatrix(THREE, { ...worldOf(landmark, lx, lz), y: groundAt(landmark, lx, lz), rotation: landmark.rotation }, stretch)
        const place = (name, matrices, tints, round) => {
          if (!matrices.length) return
          const geometry = tints ? layTexture(THREE, parts[name].geometry, TILE, round) : parts[name].geometry
          const mesh = placeMany(THREE, geometry, tints ? materials.bakouStone.material : materials.paint.material, matrices, { cast: Boolean(tints), tints })
          resources.push(mesh)
          group.add(mesh)
        }
        const count = Math.round(landmark.length / WALL.step)
        const step = landmark.length / count
        const walls = Array.from({ length: count }, (_, i) => ({ matrix: at(-landmark.length / 2 + (i + 0.5) * step, middle, step / WALL.step), tint: shade(), twin: pick2() < 0.5 }))
        for (const [name, twin] of [['mur-a', false], ['mur-b', true]]) {
          const own = walls.filter((wall) => wall.twin === twin)
          place(name, own.map((wall) => wall.matrix), own.map((wall) => wall.tint))
        }
        const every = walls.map((wall) => wall.matrix)
        const tints = walls.map((wall) => wall.tint)
        place(kind === 'gable' ? 'merlon-pointu' : 'merlon-rond', every, tints)
        place('fond', every)
        if (lower) place('soutenement', every, walls.map(shade))
        const keeps = towers.map(({ x, z }) => at(x, z))
        const colours = towers.map(shade)
        place('tour', keeps, colours, { radius: TOWER.radius })
        place('couronne', keeps, colours)
        if (withGate) {
          place('porte', [at(0, middle)], [shade()])
          place('vide', [at(0, middle)])
        }
        return group
      },
    })
    model.site = { ...worldOf(landmark, 0, 0), y: groundAt(landmark, 0, 0), radius: landmark.length / 2 }
    return { model, towers }
  }

  // Tour de la Vierge : cylindre de 16,5 m de diamètre et 29,5 m de haut (Wikidata Q842822, Wikipédia), pierre sombre à
  // assises fines et teintes variées, contrefort plein en pierre de taille claire (photo Commons « Baku Maiden Tower » :
  // le contrefort est un grand éperon, sa face avant tournée vers la piste [direction réelle À FOURNIR]), un bâtiment bas à
  // droite du pied. Le fût s'affine un peu vers le haut et se termine par un parapet.
  function maidenTower(landmark, origin, z) {
    const y = groundAt(landmark, 0, z)
    const radius = 16.5 / 2
    const height = 29.5
    const band = 4.2
    const bottom = y - FOUNDATION - 1
    batch.add('bakouFine', retile(new THREE.CylinderGeometry(radius, radius, y - bottom, 28, 1, true), radius, y - bottom, 6), origin, { z, y: (bottom + y) / 2 }, tone(MAIDEN[0]))
    for (let level = 0, k = 0; level < height; level += band, k += 1) {
      const h = Math.min(band, height - level)
      const rBottom = radius - (level / height) * 0.5
      const rTop = radius - ((level + h) / height) * 0.5 // léger fruit
      batch.add('bakouFine', retile(new THREE.CylinderGeometry(rTop - 0.02, rBottom, h, 28, 1, true), rBottom, h, 6), origin, { z, y: y + level + h / 2 }, tone(MAIDEN[k % 2], 0.1))
    }
    // Contrefort : un éperon plein en pierre de taille, un peu moins haut que la tour, face avant vers la piste.
    const spur = { w: 8, d: 6, h: height - 1.2 }
    const spurZ = z - radius - spur.d / 2 + 1
    stone(origin, { w: spur.w, h: spur.h + 1, d: spur.d + 2, x: 0, z: spurZ, y: y - 1 + (spur.h + 1) / 2 }, tone(MAIDEN_SPUR, 0.04), 'bakouStone', 5)
    batch.box('paint', origin, { w: spur.w + 0.4, h: 0.5, d: spur.d + 2.4, x: 0, z: spurZ, y: y + spur.h + 0.25 }, tone(MAIDEN[1]))
    // Parapet du sommet, fenêtres étroites et grande fenêtre en arc (photo : deux fentes, une fenêtre voûtée au tiers).
    batch.add('paint', made(new THREE.CylinderGeometry(radius - 0.2, radius - 0.5, 1.2, 28, 1, true)), origin, { z, y: y + height + 0.6 }, tone(MAIDEN[1]))
    for (const level of [9, 14, 19, 24]) batch.box('paint', origin, { w: 0.5, h: 1.4, d: 0.3, x: radius * 0.7, z: z - radius * 0.7, y: y + level, tiltY: Math.PI / 4 }, tone(LIMESTONE_DARK))
    batch.box('paint', origin, { w: 1.1, h: 2.2, d: 0.3, x: -radius * 0.55, z: z - radius * 0.84, y: y + 16, tiltY: -0.6 }, tone(LIMESTONE_DARK))
    // Bâtiment bas accolé au pied, à droite : parallélépipède en pierre de taille (photo), toit plat.
    stone(origin, { w: 12, h: 11, d: 9, x: radius + 6.5, z: z - 7, y: y + 4.5 }, tone(MAIDEN_SPUR, 0.06), 'bakouStone', 5)
    batch.box('paint', origin, { w: 12.5, h: 0.5, d: 9.5, x: radius + 6.5, z: z - 7, y: y + 10.25 }, tone(MAIDEN[1]))
  }

  // Boulevard du bord de mer (OSM : parc de s 4170 à 5690, mer à 150 m de l'axe), d'après les photos « Promenade, Baku » et
  // « Baku Seaside Bulevard » : trottoir de pavés le long de la rue, parc de platanes en allées de part et d'autre d'une
  // large allée pavée, cônes de conifères taillés au pied des arbres, quelques pins parasols, bancs, réverbères à globes ;
  // puis, jusqu'à la mer, une grande esplanade de pavés gris-beige fermée par une balustrade blanche à piliers.
  function boulevard(landmark) {
    const { length, depth } = landmark
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const front = -depth / 2
    const half = length / 2
    const parkEnd = Math.min(60, depth * 0.46) // fin des pelouses (le reste est l'esplanade)
    const alley = { from: front + 26, to: front + 40 } // 14 m entre les deux rangées de platanes
    for (let x = -half; x < half; x += 10) {
      const w = Math.min(10, half - x)
      const y = groundAt(landmark, x + w / 2, front + parkEnd / 2)
      // Pelouse, trottoir de la rue, allée centrale, esplanade jusqu'au bord de l'eau.
      batch.box('ground', origin, { w, h: 0.4, d: parkEnd, x: x + w / 2, z: front + parkEnd / 2, y: y - 0.14 }, tone(LAWN, 0.08))
      batch.box('bakouPaver', origin, { w, h: 0.4, d: 5, x: x + w / 2, z: front + 2.5, y: y - 0.1 }, tone(PAVING, 0.04), 2)
      batch.box('bakouPaver', origin, { w, h: 0.4, d: alley.to - alley.from, x: x + w / 2, z: (alley.from + alley.to) / 2, y: y - 0.1 }, tone(PAVING, 0.04), 2)
      const plazaDepth = depth - parkEnd - 1.5
      batch.box('bakouPaver', origin, { w, h: 0.4, d: plazaDepth, x: x + w / 2, z: front + parkEnd + plazaDepth / 2, y: groundAt(landmark, x + w / 2, front + parkEnd + plazaDepth / 2) - 0.1 }, tone(PAVING, 0.05), 2)
    }
    // Balustrade blanche au bord de l'eau : lisse basse, piliers tous les 3 m, chapeaux.
    const railZ = depth / 2 - 0.9
    for (let x = -half; x < half; x += 3) {
      const y = groundAt(landmark, x, railZ)
      batch.box('paint', origin, { w: 3.02, h: 0.34, d: 0.34, x: x + 1.5, z: railZ, y: y + 0.28 }, tone('#ece8de', 0.02))
      batch.box('paint', origin, { w: 3.02, h: 0.2, d: 0.4, x: x + 1.5, z: railZ, y: y + 0.95 }, tone('#ece8de', 0.02))
      for (let at = 0.3; at < 3; at += 0.45) batch.box('paint', origin, { w: 0.12, h: 0.62, d: 0.14, x: x + at, z: railZ, y: y + 0.6 }, tone('#e6e2d6', 0.02))
      batch.box('paint', origin, { w: 0.5, h: 1.15, d: 0.5, x, z: railZ, y: y + 0.58 }, tone('#f0ece2', 0.02))
      batch.box('paint', origin, { w: 0.62, h: 0.14, d: 0.62, x, z: railZ, y: y + 1.2 }, tone('#f4f0e6', 0.02))
    }
    // Réverbères le long de la rue, le long de l'allée et sur l'esplanade.
    for (let x = -half + 4; x < half; x += 20) {
      lamp(origin, x, front + 1.2, groundAt(landmark, x, front + 1.2))
      lamp(origin, x + 10, front + parkEnd + 6, groundAt(landmark, x + 10, front + parkEnd + 6))
    }
    // Platanes en deux rangées droites de part et d'autre de l'allée, cônes taillés entre eux, bancs côté allée.
    for (let x = -half + 5; x < half - 3; x += 8.5) {
      for (const lz of [alley.from - 1.5, alley.to + 1.5]) plane(origin, x + (random() - 0.5) * 1.2, lz, groundAt(landmark, x, lz), 0.9 + random() * 0.25)
    }
    for (let x = -half + 9; x < half - 3; x += 17) {
      const lz = alley.from - 6 - random() * 8
      conifer(origin, x, lz, groundAt(landmark, x, lz), 0.8 + random() * 0.4)
      const bz = alley.to + 6 + random() * 8
      conifer(origin, x + 8, bz, groundAt(landmark, x + 8, bz), 0.8 + random() * 0.4)
    }
    for (let x = -half + 14; x < half - 6; x += 40) pine(origin, x, front + 12 + random() * 6, groundAt(landmark, x, front + 12), 1)
    for (let x = -half + 12; x < half - 6; x += 24) {
      const y = groundAt(landmark, x, alley.from + 0.8)
      batch.box('paint', origin, { w: 1.8, h: 0.12, d: 0.5, x, z: alley.from + 0.8, y: y + 0.5 }, tone('#6b5a47'))
      batch.box('paint', origin, { w: 1.8, h: 0.5, d: 0.08, x, z: alley.from + 0.55, y: y + 0.75 }, tone('#6b5a47'))
      for (const side of [-0.8, 0.8]) batch.box('paint', origin, { w: 0.1, h: 0.5, d: 0.4, x: x + side, z: alley.from + 0.8, y: y + 0.25 }, tone(LAMP))
    }
    // Arbres de la rangée sur l'esplanade : platanes isolés dans des fosses carrées.
    for (let x = -half + 18; x < half - 8; x += 34) {
      const lz = front + parkEnd + 14
      plane(origin, x, lz, groundAt(landmark, x, lz), 0.8)
      batch.box('paint', origin, { w: 2.6, h: 0.3, d: 2.6, x, z: lz, y: groundAt(landmark, x, lz) + 0.1 }, tone('#9b9482'))
    }
  }

  // Maison du gouvernement (photos Commons « Governement house - panoramio » et « Hilton Hotel and Government House,
  // Baku ») : calcaire sable-ocre ; trois tours carrées (celle du milieu plus haute) à loggias en arc brisé superposées,
  // couronnées de créneaux fins et de clochetons aux quatre angles ; deux ailes de sept étages au rez-de-chaussée à arcades ;
  // petits corps intermédiaires plus bas à créneaux. Emprise de l'ordre de grandeur OSM (≈ 112 × 72 m), 10 niveaux OSM.
  // Proportions et nombre d'arcades : jugement de Claude d'après les photos ; relevé exact [À FOURNIR].
  function government(landmark) {
    const { length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const base = low - FOUNDATION
    const wall = tone(GOVERNMENT, 0.03)
    const wingFloors = floors - 3
    const frontWing = -depth / 2 + 6 // face avant des ailes
    const frontTower = -depth / 2 + 2 // face avant des tours (4 m en saillie)
    const dark = tone(GOVERNMENT_DARK)
    const light = tone('#ecd9b0', 0.03)

    // Ailes (façade en pierre : fenêtres hautes, sans volets) et petits corps intermédiaires plus hauts.
    const wingTop = body(origin, { length: length - 6, depth: depth - 6, floors: wingFloors, base, high, wall, offsetZ: 3, stone: true })
    for (const side of [-1, 1]) body(origin, { length: 12, depth: depth - 4, floors: wingFloors + 1, base, high, wall, offsetX: side * 22, offsetZ: 2, stone: true })

    // Arcades du rez-de-chaussée des ailes : arcs en plein cintre sombres entre des piles claires, tous les 6 m.
    for (let x = -length / 2 + 8; x < length / 2 - 6; x += 6) {
      if (Math.abs(x) < 14 || Math.abs(Math.abs(x) - 42) < 14) continue // les tours ont leur propre rez-de-chaussée
      batch.box('paint', origin, { w: 3.4, h: 4.6, d: 0.4, x, z: frontWing - 0.05, y: high + 2.3 }, dark)
      batch.add('paint', archHead.clone().scale(1.7, 1.7, 0.4), origin, { x, z: frontWing - 0.05, y: high + 4.6 }, dark)
      batch.box('paint', origin, { w: 0.8, h: 5.8, d: 0.5, x: x + 3, z: frontWing - 0.1, y: high + 2.9 }, light)
    }
    batch.box('paint', origin, { w: length - 6, h: 0.4, d: 0.8, z: frontWing - 0.3, y: high + 5.8 }, light) // corniche du rez-de-chaussée
    // Corniche d'attique, frise de créneaux fins sur les ailes.
    batch.box('paint', origin, { w: length - 5, h: 0.7, d: depth - 4.5, z: 3, y: wingTop + 0.1 }, tone('#cdb98c'))
    for (let x = -length / 2 + 5; x < length / 2 - 4; x += 1.8) batch.box('paint', origin, { w: 0.9, h: 0.8, d: 0.5, x, z: frontWing - 0.1, y: wingTop + 0.9 }, wall)

    // Tours : centre plus haute (`floors`), côtés `floors - 1`, plan carré 24 m, saillie de 4 m sur les ailes.
    for (const [x, tall] of [[0, floors], [-length / 2 + 14, floors - 1], [length / 2 - 14, floors - 1]]) {
      const top = body(origin, { length: 24, depth: depth - 2, floors: tall, base, high, wall, offsetX: x, offsetZ: 1, stone: true })
      // Loggias : deux colonnes de deux arcs brisés superposés sur la face avant, dans le tiers haut.
      const storey = kit.BAY
      for (const column of [-6.5, 6.5]) {
        for (const row of [1, 2]) {
          const y = top - row * storey * 2.4
          batch.box('paint', origin, { w: 3.3, h: 5.4, d: 0.4, x: x + column, z: frontTower - 0.05, y }, dark)
          batch.add('paint', archHead.clone().scale(1.65, 1.65, 0.4), origin, { x: x + column, z: frontTower - 0.05, y: y + 2.7 }, dark)
          batch.box('paint', origin, { w: 0.7, h: 5.6, d: 0.55, x: x + column + 2.2, z: frontTower - 0.1, y }, light)
          batch.box('paint', origin, { w: 0.7, h: 5.6, d: 0.55, x: x + column - 2.2, z: frontTower - 0.1, y }, light)
        }
      }
      // Rez-de-chaussée de la tour : grand portail en arc.
      batch.box('paint', origin, { w: 5, h: 5.6, d: 0.4, x, z: frontTower - 0.05, y: high + 2.8 }, dark)
      batch.add('paint', archHead.clone().scale(2.5, 2.5, 0.4), origin, { x, z: frontTower - 0.05, y: high + 5.6 }, dark)
      // Couronne : corniche saillante, créneaux fins sur le pourtour, clocheton à chaque angle.
      batch.box('paint', origin, { w: 25.2, h: 0.9, d: depth - 0.4, x, z: 1, y: top + 0.1 }, tone('#cdb98c'))
      for (let k = -11; k <= 11; k += 1.6) {
        for (const faceZ of [frontTower, depth / 2 - 0.3]) batch.box('paint', origin, { w: 0.8, h: 0.85, d: 0.5, x: x + k, z: faceZ - 0.15, y: top + 1 }, wall)
      }
      for (const corner of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const sx = x + corner[0] * 11.8
        const sz = corner[1] < 0 ? frontTower + 0.6 : depth / 2 - 0.6
        batch.box('paint', origin, { w: 1.0, h: 2.4, d: 1.0, x: sx, z: sz, y: top + 1.7 }, wall)
        batch.add('paint', spire.clone().scale(1, 4.2, 1), origin, { x: sx, z: sz, y: top + 2.9 + 2.1 }, tone('#c2ab7c'))
      }
    }
  }

  // Flame Towers : trois tours en flamme (plan en goutte, qui s'amincit et penche vers sa pointe). Hauteurs de
  // Wikipédia (182, 165, 161 m) ; plan, pente et teinte : jugement de Claude. Écrans éteints. Chaque tour reste dans
  // l'emprise (150 × 130 m) quelle que soit son orientation : centre à 32 m au plus du milieu, 42 m de rayon utile.
  function flameGeometry(radius, height, lean) {
    const around = 24
    const levels = 16
    const positions = []
    const indices = []
    for (let j = 0; j <= levels; j += 1) {
      const t = j / levels
      // A : se referme en pointe aux deux tiers (flèche) ; B : reste large plus haut, pointe courte et penchée (flamme).
      const scale = Math.max(0.02, FLAME_CHOICE === 'B' ? 1 - t ** 5 : 1 - t ** 3.2)
      const shift = lean * radius * t ** 1.8
      for (let i = 0; i < around; i += 1) {
        const a = (i / around) * Math.PI * 2
        const r = radius * scale * (0.62 + 0.38 * Math.cos(a)) // goutte : arrondie côté +x, effilée côté -x
        positions.push(Math.cos(a) * r + shift, t * height, Math.sin(a) * r * 0.8)
      }
    }
    const apex = positions.length / 3
    positions.push(lean * radius * 1.05, height * 1.02, 0)
    for (let j = 0; j < levels; j += 1) {
      for (let i = 0; i < around; i += 1) {
        const a = j * around + i
        const b = j * around + ((i + 1) % around)
        indices.push(a, a + around, b, b, a + around, b + around)
      }
    }
    for (let i = 0; i < around; i += 1) indices.push(levels * around + i, apex, levels * around + ((i + 1) % around))
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((positions.length / 3) * 2).fill(0), 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return made(geometry.toNonIndexed())
  }

  function flames(landmark) {
    const { low } = footing(landmark)
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation: landmark.rotation }
    const base = low - FOUNDATION
    const towers = [
      { x: -32, z: 20, height: 182, radius: 27, turn: 0.3 },
      { x: 4, z: -22, height: 165, radius: 25, turn: 2.4 },
      { x: 32, z: 22, height: 161, radius: 25, turn: 4.4 },
    ]
    for (const spot of towers) {
      batch.add('bakouGlass', flameGeometry(spot.radius * (FLAME_CHOICE === 'B' ? 1.15 : 1), spot.height, FLAME_CHOICE === 'B' ? 0.9 : 0.55), origin, { x: spot.x, z: spot.z, y: base, tiltY: spot.turn }, tone(GLASS, 0.05))
    }
    batch.box('paint', origin, { w: landmark.length - 4, h: 3, d: landmark.depth - 4, y: base + 1.5 }, tone('#9a958a'))
  }

  return { rampart, boulevard, government, flames }
}
