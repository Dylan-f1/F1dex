// Côté piste des garages de Monaco (retour de Dylan du 2026-12-15, point 1.5 : « mur nu au dos des garages »). Ce que
// montrent les photos (Wikimedia Commons, voir design/2026-12-15/retours/monaco-stands/RAPPORT.md) : entre la piste et le
// dos du bâtiment, une barrière de béton à éléments rouges et blancs, un grillage de chantier sur pieds, puis un espace
// libre où des gens se tiennent, puis le mur gris du bâtiment, volets roulants et bandeau de bâches rouge, blanc et
// damier. Ici : barrière et grillage le long des garages, mur dessiné sur un canevas (panneaux, volets roulants, usure),
// quelques pièces en relief. Aucune marque, aucun texte : seulement des formes et des couleurs.
// La géométrie vient de lib/pit-lane.js (`dims.barrier`, `dims.slab`) ; la barrière est celle que la voiture touche
// (pitContact), le grillage et le mur sont derrière elle.

import { offsetPoint, indexAt, pointAt } from '@/lib/drive-track'
import { getScenery } from '@/lib/circuit-scenery'
import { seededRandom } from '@/lib/noise'
import { heightAt } from '@/lib/relief'
import { createBatch } from './drive-batch'

const SILL = 0.09 // m : comme lib/pit-garage.js, les garages sont posés sous la route
const FACADE_HEIGHT = 8.02 // m : de la dalle au bord du toit (rez 4,5 + étage 3,2 + acrotère 0,32)
const FACADE_VARIANTS = 3
const BARRIER_HEIGHT = 0.95 // m : barrière rouge et blanche
const FENCE_TOP = 3.1 // m : haut du grillage
const POST_EVERY = 2.5 // m

const drawings = new Map()

function canvasOf(name, width, height, draw) {
  if (!drawings.has(name)) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    draw(canvas.getContext('2d'), width, height)
    drawings.set(name, canvas)
  }
  return drawings.get(name)
}

function textureOf(THREE, canvas, { repeat = false, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas)
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
  }
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}

// Barrière : éléments rouges et blancs de 1,5 m, un bandeau de réflecteurs, un peu de crasse. Se répète tous les 3 m.
function barrierCanvas() {
  return canvasOf('stands-barriere', 256, 128, (context, width, height) => {
    const random = seededRandom('stands-barriere')
    context.fillStyle = '#c4281f'
    context.fillRect(0, 0, width / 2, height)
    context.fillStyle = '#e8e6e0'
    context.fillRect(width / 2, 0, width / 2, height)
    // Joints entre éléments, moulures horizontales.
    context.fillStyle = 'rgba(20,20,20,0.55)'
    context.fillRect(0, 0, 3, height)
    context.fillRect(width / 2 - 1, 0, 3, height)
    context.fillRect(0, height * 0.34, width, 3)
    context.fillRect(0, height * 0.66, width, 3)
    // Usure : traces de pneus, éclats.
    for (let at = 0; at < 90; at += 1) {
      context.fillStyle = `rgba(30,26,22,${0.05 + random() * 0.14})`
      context.fillRect(random() * width, random() * height, 2 + random() * 22, 1 + random() * 3)
    }
    context.fillStyle = 'rgba(30,26,22,0.35)'
    context.fillRect(0, height - 10, width, 10)
  })
}

// Grillage de chantier : maille losange sur fond transparent. Se répète tous les 0,5 m.
function meshCanvas() {
  return canvasOf('stands-grillage', 64, 64, (context, width, height) => {
    context.clearRect(0, 0, width, height)
    context.strokeStyle = 'rgba(176,182,188,0.95)'
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(0, 0)
    context.lineTo(width, height)
    context.moveTo(width, 0)
    context.lineTo(0, height)
    context.stroke()
  })
}

// Face arrière d'un groupe de trois garages (15 m × 8 m, 100 px par 1,5 m : 68 px par mètre en largeur). Trois garages
// de 5 m : un volet roulant par garage, des panneaux préfabriqués, un bandeau de bâches en haut, de l'usure.
function facadeCanvas(variant) {
  const width = 1024
  const height = 544
  return canvasOf(`stands-dos-${variant}`, width, height, (context) => {
    const random = seededRandom(`stands-dos-${variant}`)
    const px = width / 15 // px par mètre
    const at = (metres) => metres * px
    // Fond : panneaux préfabriqués gris clair, légèrement différents l'un de l'autre.
    context.fillStyle = '#b9bcbd'
    context.fillRect(0, 0, width, height)
    const rows = [0.35, 1.2, 2.6, 4.2, 5.8, 7.4, 8.02]
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        const shade = 176 + Math.floor(random() * 22)
        context.fillStyle = `rgb(${shade},${shade + 1},${shade + 1})`
        context.fillRect(at(column * 2.5) + 1, at(rows[row]) + 1, at(2.5) - 2, at(rows[row + 1] - rows[row]) - 2)
      }
    }
    // Joints.
    context.fillStyle = 'rgba(40,42,44,0.5)'
    for (const row of rows) context.fillRect(0, at(row) - 1, width, 2)
    for (let column = 1; column < 6; column += 1) context.fillRect(at(column * 2.5) - 1, at(0.35), 2, height)
    // Acrotère, ligne rouge.
    context.fillStyle = '#d8dadb'
    context.fillRect(0, 0, width, at(0.35))
    context.fillStyle = '#c4281f'
    context.fillRect(0, at(0.35) - 5, width, 5)
    // Bandeau de bâches en haut du premier niveau : champ sombre, deux liserés rouge et blanc, damier dessus et dessous,
    // sans texte ni logo. Le motif change d'une variante à l'autre.
    const bandTop = at(0.75)
    const bandHeight = at(1.55)
    context.fillStyle = variant === 1 ? '#a9231b' : '#23262b'
    context.fillRect(at(0.25), bandTop, width - at(0.5), bandHeight)
    for (const edge of [bandTop, bandTop + bandHeight - at(0.2)]) {
      const cell = at(0.2)
      for (let x = at(0.25); x < width - at(0.25) - 1; x += cell) {
        for (let row = 0; row < 1; row += 1) {
          context.fillStyle = Math.round(x / cell) % 2 === 0 ? '#111' : '#f1f1ee'
          context.fillRect(x, edge + row * cell, Math.min(cell, width - at(0.25) - x), cell)
        }
      }
    }
    context.fillStyle = variant === 1 ? '#f1f1ee' : '#c4281f'
    for (let band = 0; band < 3; band += 1) {
      const x = at(0.9 + band * 5)
      context.beginPath()
      context.moveTo(x, bandTop + at(0.25))
      context.lineTo(x + at(2.6), bandTop + at(0.25))
      context.lineTo(x + at(3.2), bandTop + bandHeight - at(0.25))
      context.lineTo(x + at(0.6), bandTop + bandHeight - at(0.25))
      context.closePath()
      context.fill()
    }
    // Plis de la bâche : verticaux, très légers.
    context.fillStyle = 'rgba(255,255,255,0.05)'
    for (let x = at(0.4); x < width - at(0.4); x += at(0.35)) context.fillRect(x, bandTop, 2, bandHeight)
    // Rez-de-chaussée : un volet roulant par garage (5 m), 3 m × 2,7 m, avec linteau, lampe et marquage de sol.
    const floor = height - 1
    for (let bay = 0; bay < 3; bay += 1) {
      const centre = at(2.5 + bay * 5)
      const doorWidth = at(3)
      const doorHeight = at(2.7)
      const left = centre - doorWidth / 2
      const top = floor - doorHeight
      // Ébrasement et cadre.
      context.fillStyle = '#474b50'
      context.fillRect(left - at(0.14), top - at(0.34), doorWidth + at(0.28), doorHeight + at(0.34))
      // Lames du rideau.
      const grey = 122 + Math.floor(random() * 26)
      context.fillStyle = `rgb(${grey},${grey + 4},${grey + 8})`
      context.fillRect(left, top, doorWidth, doorHeight)
      for (let y = top; y < floor; y += 4) {
        context.fillStyle = y % 8 === top % 8 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.20)'
        context.fillRect(left, y, doorWidth, 2)
      }
      // Rideau relevé de quelques centimètres sur un garage sur trois : on voit l'ombre dessous.
      if ((bay + variant) % 3 === 0) {
        context.fillStyle = '#15161a'
        context.fillRect(left, floor - at(0.18), doorWidth, at(0.18))
      }
      // Caisson du rideau, poignée, serrure.
      context.fillStyle = '#5a5f66'
      context.fillRect(left - at(0.08), top - at(0.3), doorWidth + at(0.16), at(0.3))
      context.fillStyle = '#c9ccce'
      context.fillRect(centre - at(0.18), floor - at(0.7), at(0.36), at(0.06))
      // Poteaux de protection jaune et noir de chaque côté du volet.
      for (const side of [left - at(0.45), left + doorWidth + at(0.3)]) {
        for (let band = 0; band < 8; band += 1) {
          context.fillStyle = band % 2 === 0 ? '#d9b21c' : '#1b1b1b'
          context.fillRect(side, floor - at(1.1) + band * at(0.1375), at(0.15), at(0.1375))
        }
      }
      // Lampe étanche au-dessus du volet.
      context.fillStyle = '#e9ecee'
      context.fillRect(centre - at(0.22), top - at(0.62), at(0.44), at(0.16))
      context.fillStyle = 'rgba(255,248,210,0.9)'
      context.fillRect(centre - at(0.16), top - at(0.58), at(0.32), at(0.07))
    }
    // Entre les volets : coffret électrique gris sur un garage sur deux, descente d'eau aux bouts du bloc.
    for (const x of [at(5), at(10)]) {
      if (random() < 0.7) {
        context.fillStyle = '#7a8087'
        context.fillRect(x - at(0.3), floor - at(1.9), at(0.6), at(0.9))
        context.fillStyle = '#3c4046'
        context.fillRect(x - at(0.3), floor - at(1.9), at(0.6), 3)
        context.fillRect(x - 1, floor - at(1.0), 2, at(1.0))
      }
    }
    context.fillStyle = '#6d7379'
    context.fillRect(at(0.18), at(0.5), at(0.14), height)
    context.fillRect(width - at(0.32), at(0.5), at(0.14), height)
    // Gaines de ventilation au premier niveau : grilles rectangulaires.
    for (const centre of [5, 10]) {
      const x = at(centre - 0.55)
      const y = at(3.85 + random() * 0.2)
      context.fillStyle = '#56595e'
      context.fillRect(x, y, at(1.1), at(0.55))
      context.fillStyle = 'rgba(190,195,200,0.55)'
      for (let line = 0; line < 6; line += 1) context.fillRect(x + 3, y + 4 + line * (at(0.55) - 6) / 6, at(1.1) - 6, 2)
    }
    // Usure : coulures sous les joints, pied sali, éclaboussures de pneus, traces d'huile devant les volets.
    for (let streak = 0; streak < 70; streak += 1) {
      const x = random() * width
      const y = at(0.4) + random() * height * 0.7
      const gradient = context.createLinearGradient(0, y, 0, y + at(0.8 + random() * 1.8))
      gradient.addColorStop(0, `rgba(48,44,40,${0.05 + random() * 0.1})`)
      gradient.addColorStop(1, 'rgba(48,44,40,0)')
      context.fillStyle = gradient
      context.fillRect(x, y, 2 + random() * 5, at(0.8 + random() * 1.8))
    }
    const foot = context.createLinearGradient(0, floor - at(0.9), 0, floor)
    foot.addColorStop(0, 'rgba(36,32,28,0)')
    foot.addColorStop(1, 'rgba(36,32,28,0.55)')
    context.fillStyle = foot
    context.fillRect(0, floor - at(0.9), width, at(0.9))
    for (let spot = 0; spot < 60; spot += 1) {
      context.fillStyle = `rgba(20,18,16,${0.05 + random() * 0.12})`
      context.beginPath()
      context.ellipse(random() * width, floor - random() * at(0.8), 2 + random() * 9, 1 + random() * 4, 0, 0, Math.PI * 2)
      context.fill()
    }
  })
}

// Dessine, pour les garages de Monaco : barrière, grillage, dos des garages. `group` : celui de la voie des stands.
export function buildPitBack(THREE, road, lane, group, resources) {
  const pit = getScenery(road).pit
  if (!pit?.blocks || lane.dims.garages !== 'between') return
  const keep = (thing) => {
    resources.push(thing)
    return thing
  }
  const { dims } = lane
  const edge = road.width / 2
  const level = (index) => road.relief?.heights[index] ?? 0
  const sign = lane.sign

  // ------------------------------------------------------------ Barrière et grillage, le long des garages
  const barrierTexture = keep(textureOf(THREE, barrierCanvas(), { repeat: true }))
  const meshTexture = keep(textureOf(THREE, meshCanvas(), { repeat: true }))
  const barrierMaterial = keep(new THREE.MeshStandardMaterial({ map: barrierTexture, roughness: 0.8, side: THREE.DoubleSide }))
  const topMaterial = keep(new THREE.MeshStandardMaterial({ color: '#8d9094', roughness: 0.9, side: THREE.DoubleSide }))
  const meshMaterial = keep(new THREE.MeshStandardMaterial({ map: meshTexture, roughness: 0.6, metalness: 0.3, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }))
  const first = indexAt(road, lane.wallStart)
  const count = road.points.length
  const length = (indexAt(road, lane.wallEnd) - first + count) % count
  const rows = Array.from({ length: length + 1 }, (_, step) => (first + step) % count)

  // Les écarts `p` sont comptés depuis le bord de piste (`edge`), comme `dims` de lib/pit-lane.js ; offsetPoint, lui,
  // compte depuis l'axe (corrigé le 2026-12-15 : la barrière était dessinée sur la piste).
  // Bande verticale à l'écart `p` de la piste, de `from` à `to` m au-dessus d'elle ; `tile` : m par répétition de la texture.
  function band(p, from, to, tile, material, tileUp) {
    const positions = []
    const uvs = []
    const indices = []
    rows.forEach((index, row) => {
      const spot = offsetPoint(road, index, sign * (edge + p))
      positions.push(spot.x, level(index) + from, spot.z, spot.x, level(index) + to, spot.z)
      const u = road.cumulative[index] / tile
      uvs.push(u, 0, u, (to - from) / tileUp)
      if (row === 0) return
      const a = (row - 1) * 2
      const c = row * 2
      indices.push(a, a + 1, c, a + 1, c + 1, c)
    })
    const geometry = keep(new THREE.BufferGeometry())
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  // Dessus de la barrière : une bande plate de 0,5 m.
  function cap(from, to, height, material) {
    const positions = []
    const indices = []
    rows.forEach((index, row) => {
      for (const p of [from, to]) {
        const spot = offsetPoint(road, index, sign * (edge + p))
        positions.push(spot.x, level(index) + height, spot.z)
      }
      if (row === 0) return
      const a = (row - 1) * 2
      const c = row * 2
      indices.push(a, a + 1, c, a + 1, c + 1, c)
    })
    const geometry = keep(new THREE.BufferGeometry())
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    group.add(new THREE.Mesh(geometry, material))
  }
  const face = dims.barrier // face côté piste de la barrière (la voiture glisse contre elle)
  const depth = 0.55
  // Face côté piste, face côté garages, dessus. Le grillage est en retrait de 0,1 m.
  band(face, 0, BARRIER_HEIGHT, 3, barrierMaterial, 1)
  band(face + depth, 0, BARRIER_HEIGHT, 3, barrierMaterial, 1)
  cap(face, face + depth, BARRIER_HEIGHT, topMaterial)
  const fenceAt = face + depth - 0.12
  band(fenceAt, BARRIER_HEIGHT, FENCE_TOP, 0.5, meshMaterial, 0.5)

  // Pieds du grillage et lisse du haut, en pièces assemblées.
  const batch = createBatch(THREE)
  const steel = new THREE.Color('#7b8086')
  const at = (rel, p) => {
    const spot = offsetPoint(road, indexAt(road, rel), sign * (edge + p))
    return { x: spot.x, y: heightAt(road, rel), z: spot.z, rotation: pointAt(road, rel).heading }
  }
  for (let rel = lane.wallStart; rel <= lane.wallEnd; rel += POST_EVERY) {
    const origin = at(rel, fenceAt)
    batch.box('steel', origin, { w: 0.07, h: FENCE_TOP - 0.2, d: 0.07, y: (FENCE_TOP + 0.2) / 2 }, steel)
    batch.box('steel', origin, { w: 0.2, h: 0.05, d: 0.45, y: 0.95, z: 0 }, steel)
  }
  for (let rel = lane.wallStart; rel < lane.wallEnd; rel += POST_EVERY * 2) {
    const origin = at(rel + POST_EVERY, fenceAt)
    batch.box('steel', origin, { w: POST_EVERY * 2, h: 0.05, d: 0.05, y: FENCE_TOP - 0.03 }, steel)
  }

  // ------------------------------------------------------------ Dos des garages
  const facades = Array.from({ length: FACADE_VARIANTS }, (_, variant) => keep(textureOf(THREE, facadeCanvas(variant))))
  const facadeMaterials = facades.map((map) => keep(new THREE.MeshStandardMaterial({ map, roughness: 0.88 })))
  const dark = new THREE.Color('#2a2e33')
  const concrete = new THREE.Color('#a3a6a8')
  const yellow = new THREE.Color('#d9b21c')
  const random = seededRandom('stands-dos-details')
  pit.blocks.forEach((block) => {
    const origin = { x: block.x, y: heightAt(road, block.rel) - SILL, z: block.z, rotation: block.rotation }
    const back = block.depth / 2 + 0.025
    const variant = Math.floor(random() * FACADE_VARIANTS)
    const name = `dos${variant}`
    const sheet = new THREE.PlaneGeometry(block.length, FACADE_HEIGHT)
    resources.push(sheet)
    batch.add(name, sheet, origin, { y: FACADE_HEIGHT / 2, z: back })
    // Pièces en relief : auvent de chaque volet roulant, bavette au pied, gaines, une bouteille de gaz parfois.
    for (let bay = 0; bay < 3; bay += 1) {
      const x = -block.length / 2 + 2.5 + bay * 5
      batch.box('steel', origin, { w: 3.5, h: 0.14, d: 0.5, x, y: 2.95, z: back + 0.25 }, dark)
      batch.box('concrete', origin, { w: 3.5, h: 0.1, d: 0.5, x, y: 0.05, z: back + 0.25 }, concrete)
      if (random() < 0.4) batch.box('steel', origin, { w: 0.22, h: 1.2, d: 0.22, x: x + 2.0, y: 0.6, z: back + 0.3 }, new THREE.Color('#9a2b24'))
    }
    // Chemin de câbles en haut du rez-de-chaussée, tuyau de descente.
    batch.box('steel', origin, { w: block.length - 0.6, h: 0.12, d: 0.2, y: 4.3, z: back + 0.12 }, dark)
    batch.box('steel', origin, { w: 0.16, h: 5.4, d: 0.16, x: -block.length / 2 + 0.28, y: 2.4, z: back + 0.1 }, yellow.clone().multiplyScalar(0.35))
  })
  const materials = { steel: { material: keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 })), cast: true }, concrete: { material: keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })) } }
  facadeMaterials.forEach((material, variant) => {
    materials[`dos${variant}`] = { material, receive: true }
  })
  batch.build(group, materials, resources)
}
