// Casino de Monaco (2026-12-16, option C de Dylan) : le Casino est entièrement en code. Plus d'essai `?casino=`, plus
// aucun .glb pour lui (seule la Piscine garde le sien), et ce que le dessin ajoute (horloge, balustrade, trois baies,
// pierre) reste dans l'emprise : les voitures garées devant (FORECOURT) ne bougent pas et ne touchent rien de neuf.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import '../helpers/alias-loader.js'
import * as THREE from 'three'
import { createBatch } from '../../components/drive-batch.js'
import { FORECOURT } from '../../lib/circuits/monaco.js'
import { getScenery } from '../../lib/circuit-scenery.js'
import { loadCircuit } from '../helpers/circuit.js'

const source = readFileSync(new URL('../../components/circuits/monaco.js', import.meta.url), 'utf8')

test('le Casino ne charge aucun .glb : plus d’essai ?casino=, un seul modèle (la Piscine)', () => {
  assert.equal(/casino-[A-Za-z0-9]+\.glb|\/models\/casino/i.test(source), false, 'chemin de modèle du Casino')
  assert.equal(/casinoChoice|casinoModel|URLSearchParams|window\.location/.test(source), false, 'réglage d’essai ?casino=')
  const calls = [...source.matchAll(/swappable\(([^)]*)\)/g)].map((match) => match[1])
  assert.equal(calls.length, 1, 'un seul appel à swappable')
  assert.match(calls[0], /POOL_MODEL_URL/)
  assert.match(source, /const POOL_MODEL_URL = '\/models\/piscine-monaco\.glb'/)
  assert.deepEqual(readdirSync(new URL('../../public/models/', import.meta.url)).filter((name) => /casino/i.test(name)), [], 'public/models')
})

// Faux canevas : assez pour exécuter le dessin des textures (le vrai rendu est vérifié dans le navigateur).
const context = new Proxy(function () {}, {
  get: (target, name) => (/^create(Linear|Radial)Gradient$/.test(String(name)) ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
})
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) }

const road = loadCircuit('monaco')
const landmark = getScenery(road).landmarks.find((entry) => entry.kind === 'casino')

// Dessine le Casino avec un kit minimal et relève chaque pièce (matière, boîte dans le repère du Casino, tirages de random).
async function drawCasino() {
  const { default: builders } = await import('../../components/circuits/monaco.js')
  const parts = []
  const models = []
  let draws = 0
  const random = () => {
    draws += 1
    return 0.5
  }
  const colour = new THREE.Color()
  const record = {
    box: (name, origin, part) => parts.push({ name, ...extent(part, part.w, part.h, part.d) }),
    add: (name, geometry, origin, part) => {
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox
      parts.push({ name, ...extent(part, max.x - min.x, max.y - min.y, max.z - min.z, (min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2) })
    },
    strut() {},
  }
  const kit = {
    THREE,
    road,
    resources: [],
    batch: record,
    tone: (hex) => {
      random()
      return colour.set(hex).clone()
    },
    footing: () => ({ low: 0, high: 0 }),
    body: (origin, { floors, high }) => {
      random()
      return high + 5.4 + (floors - 1) * 4.2 + 0.6
    },
    random,
    groundY: () => 0,
    detail() {}, // matières de détail des autres repères (monaco-matieres) : sans objet pour le Casino, et elles fausseraient la liste des matières
    swappable: (url) => {
      models.push(url)
      return { batch: createBatch(THREE), site: null }
    },
    material: (settings) => new THREE.MeshStandardMaterial(settings),
    materials: {},
    shapes: {
      pyramid: (T, width, depth, height) => new THREE.BoxGeometry(width, height, depth),
      dome: (T, radius) => new THREE.SphereGeometry(radius),
      gable: (T, length, depth, rise) => new THREE.BoxGeometry(length, rise, depth),
    },
    BAY: 4.2,
    FOUNDATION: 0.6,
  }
  const built = builders(kit)
  const before = draws
  built.casino({ ...landmark, cars: [] })
  return { parts, models, draws: draws - before, materials: kit.materials }
}

// Boîte d'une pièce dans le repère du Casino (les inclinaisons des aiguilles de l'horloge sont comptées en diagonale).
function extent(part, w, h, d, cx = 0, cy = 0, cz = 0) {
  const tilt = part.tiltX || part.tiltY || part.tiltZ ? Math.hypot(w, h, d) : null
  const [hw, hh, hd] = tilt ? [tilt / 2, tilt / 2, tilt / 2] : [w / 2, h / 2, d / 2]
  const x = (part.x ?? 0) + cx
  const y = (part.y ?? 0) + cy
  const z = (part.z ?? 0) + cz
  return { x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh, z0: z - hd, z1: z + hd, cx: x, cy: y, cz: z }
}

test('le Casino : un seul modèle déclaré (la Piscine), 24 tirages de random comme avant, ses matières de pierre', async () => {
  const { models, draws, materials, parts } = await drawCasino()
  assert.deepEqual(models, ['/models/piscine-monaco.glb'])
  assert.equal(draws, 24, 'tirages de random du Casino (les voitures, le Café et les jardins en dépendent)')
  assert.deepEqual(Object.keys(materials).sort(), ['casinoMur', 'casinoPierre', 'casinoRez'])
  const used = new Set(parts.map((part) => part.name))
  for (const name of used) assert.ok(['paint', 'roof', 'cloth', 'carglass', 'casinoMur', 'casinoPierre', 'casinoRez'].includes(name), `matière inattendue : ${name}`)
  for (const name of ['casinoMur', 'casinoPierre', 'casinoRez', 'cloth', 'carglass']) assert.ok(used.has(name), `${name} jamais utilisée`)
  assert.ok(parts.length > 150 && parts.length < 500, `nombre de pièces : ${parts.length}`)
})

test('le Casino : rien ne dépasse de l’emprise, et devant les ailes (là où se garent les voitures) rien de neuf', async () => {
  const { parts } = await drawCasino()
  const front = -landmark.depth / 2
  const porch = (landmark.length * FORECOURT.porch) / 2 // demi-largeur de l’avant-corps
  const wings = porch + FORECOURT.tower // début des ailes
  for (const part of parts) {
    const where = `${part.name} x ${part.x0.toFixed(1)}…${part.x1.toFixed(1)} z ${part.z0.toFixed(1)}…${part.z1.toFixed(1)}`
    assert.ok(part.x0 >= -landmark.length / 2 - 0.6 && part.x1 <= landmark.length / 2 + 0.6, `hors de l’emprise en x : ${where}`)
    assert.ok(part.z0 >= front - 7.1 && part.z1 <= landmark.depth / 2 + 0.6, `hors de l’emprise en z : ${where}`)
    // Plus de 1 m devant la façade : seulement dans la largeur de la marquise (avant-corps + 1,6 m de chaque côté).
    if (part.z0 < front - 1) assert.ok(part.x0 >= -(porch + 1.7) && part.x1 <= porch + 1.7, `avance devant une aile : ${where}`)
    // Devant une aile, au niveau des voitures : au plus 0,6 m de saillie (bandeau, pilier d’angle).
    if (Math.abs((part.x0 + part.x1) / 2) > wings + 0.5 && part.y0 < 2) assert.ok(part.z0 >= front - 0.6, `saillie au niveau des voitures : ${where}`)
  }
  // Une voiture garée (milieu à FORECOURT.fromFacade de la façade, 1,9 m de large) commence à plus de 2 m d’elle : la saillie
  // de 0,6 m ci-dessus ne la touche pas.
  assert.ok((landmark.cars ?? []).length > 0, 'des voitures garées')
  assert.ok(FORECOURT.fromFacade - FORECOURT.car.width / 2 > 0.6)
})

test('le Casino : horloge, trois baies et balustrade sur le toit', async () => {
  const { parts } = await drawCasino()
  const face = -landmark.depth / 2 - 5.6
  const roofTop = 5.4 + 2 * 4.2 + 0.6 // haut des murs (floors 3)
  // Horloge : cadran blanc cassé en saillie sur le devant de l’avant-corps, centré, à 16,3 m.
  const dial = parts.filter((part) => part.name === 'paint' && Math.abs(part.z0 + 0.6 - face) < 0.06 && Math.abs((part.x0 + part.x1) / 2) < 0.01 && Math.abs((part.y0 + part.y1) / 2 - 16.3) < 0.01)
  assert.ok(dial.length >= 1, 'cadran de l’horloge')
  assert.equal(parts.filter((part) => part.name === 'paint' && part.cz < face - 0.6 && part.cz > face - 0.75 && Math.abs(part.cy - 16.3) < 2 && Math.abs(part.cx) < 2).length, 15, 'douze repères, deux aiguilles et le pivot')
  // Trois baies : trois vitres bleu-gris à plus de 5,9 m du sol, à gauche, au milieu et à droite.
  const glass = parts.filter((part) => part.name === 'carglass' && part.y0 > 5.5 && Math.abs(part.z0 - (face - 0.1)) < 0.05)
  assert.equal(glass.length, 3, 'trois baies vitrées')
  assert.deepEqual(glass.map((part) => Math.round((part.x0 + part.x1) / 2 * 10) / 10).sort((a, b) => a - b), [-6.7, 0, 6.7])
  // Balustrade du toit : des balustres à la hauteur du haut des murs, devant les deux ailes.
  const roofline = parts.filter((part) => part.name === 'paint' && part.y0 > roofTop - 0.01 && part.y1 < roofTop + 1.05 && part.x1 - part.x0 < 0.3 && part.z1 - part.z0 < 0.3)
  assert.ok(roofline.length > 60, `balustres du toit : ${roofline.length}`)
  assert.ok(roofline.some((part) => part.x0 > 25) && roofline.some((part) => part.x1 < -25), 'balustrade devant les deux ailes')
})

test('seule la Piscine a encore un fichier de modèle', () => {
  assert.ok(existsSync(new URL('../../public/models/piscine-monaco.glb', import.meta.url)))
})
