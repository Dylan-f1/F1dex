// Nuit d'un circuit (`night: true`, lib/night.js) : mâts de projecteurs le long de la piste et fenêtres allumées.
// Aucune vraie source de lumière en plus (chacune coûte à chaque pixel et recompile les matières) : les têtes des mâts et
// les fenêtres sont des matières lumineuses ; la piste est éclairée par la lumière « projecteurs » de NIGHT
// (lib/ambiance.js). Sans nuit, rien n'est créé.

import { seededRandom } from '@/lib/noise'
import { floodlights, isNight } from '@/lib/night'

const LIT_SHARE = { facade: 0.38, tower: 0.46 } // part des fenêtres allumées (jugement de Claude)
const CELLS = 4 // cases par côté de l'image des fenêtres : le motif se répète tous les 4 travées, pas à chaque travée
const TILE = 256 // px d'une travée, comme les dessins de façade (components/drive-textures.js)
const WARM = ['#ffd59a', '#ffe7c2', '#fff4e0', '#cfe0ff'] // lampes chaudes, quelques bureaux froids

// Fenêtres d'une travée, en px du dessin de la travée (mêmes places que facade() et tower() de drive-textures.js).
const PANES = {
  facade: [[88, 46, 80, 144]],
  tower: [[4, 0, 120, 204], [130, 0, 120, 204]],
  shop: [[60, 120, 136, 136]],
}

// Image des fenêtres allumées (`emissiveMap`) : CELLS × CELLS travées, chacune avec ses fenêtres allumées ou non.
function glowTexture(THREE, kind, share) {
  const random = seededRandom(`fenetres:${kind}`)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TILE * CELLS
  const context = canvas.getContext('2d')
  context.fillStyle = '#000000'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (let row = 0; row < CELLS; row += 1) {
    for (let column = 0; column < CELLS; column += 1) {
      for (const [x, y, w, h] of PANES[kind]) {
        if (random() > share) continue
        context.globalAlpha = 0.55 + random() * 0.45
        context.fillStyle = WARM[Math.floor(random() * WARM.length)]
        context.fillRect(column * TILE + x, row * TILE + y, w, h)
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1 / CELLS, 1 / CELLS)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

// Allume les fenêtres d'une matière de façade (`kind` : facade, tower ou shop). Ne fait rien hors nuit.
export function lightWindows(THREE, road, material, kind, resources) {
  if (!isNight(road) || !material) return
  const texture = glowTexture(THREE, kind, LIT_SHARE[kind] ?? 0.5)
  resources.push(texture)
  material.emissive = new THREE.Color('#ffffff')
  material.emissiveMap = texture
  material.emissiveIntensity = 0.9
  material.needsUpdate = true
}

// Mâts : poteau, bras vers la piste, tête lumineuse. Trois lots instanciés pour tout le circuit.
export function buildNight(THREE, road, groundY, resources) {
  const group = new THREE.Group()
  const masts = floodlights(road)
  if (masts.length === 0) return { group }
  const track = (made) => {
    resources.push(made)
    return made
  }
  const steel = track(new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.6, metalness: 0.3 }))
  const lamp = track(new THREE.MeshBasicMaterial({ color: '#f4f7ff' }))
  const pole = track(new THREE.CylinderGeometry(0.16, 0.24, 1, 8).translate(0, 0.5, 0))
  const arm = track(new THREE.BoxGeometry(1, 0.16, 0.16).translate(0.5, 0, 0))
  const head = track(new THREE.BoxGeometry(0.9, 0.35, 1.6))
  const meshes = [pole, arm, head].map((geometry, index) => {
    const mesh = new THREE.InstancedMesh(geometry, index === 2 ? lamp : steel, masts.length)
    mesh.castShadow = index === 0
    group.add(mesh)
    resources.push(mesh)
    return mesh
  })
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const place = new THREE.Vector3()
  const size = new THREE.Vector3()
  masts.forEach((mast, at) => {
    const base = groundY(mast.x, mast.z)
    // Le bras pointe vers la piste : à droite de la piste, vers la gauche du mât, et inversement.
    const inward = mast.heading + (mast.side === 'right' ? Math.PI / 2 : -Math.PI / 2)
    const dx = Math.cos(inward)
    const dz = -Math.sin(inward)
    meshes[0].setMatrixAt(at, matrix.compose(place.set(mast.x, base, mast.z), turn.identity(), size.set(1, mast.height, 1)))
    turn.setFromAxisAngle(up, inward)
    meshes[1].setMatrixAt(at, matrix.compose(place.set(mast.x, base + mast.height, mast.z), turn, size.set(mast.arm, 1, 1)))
    meshes[2].setMatrixAt(at, matrix.compose(place.set(mast.x + dx * mast.arm, base + mast.height - 0.2, mast.z + dz * mast.arm), turn, size.set(1, 1, 1)))
  })
  for (const mesh of meshes) mesh.computeBoundingSphere()
  return { group }
}
