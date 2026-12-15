// Ville lointaine d'un circuit « semi-ville » (lib/skyline.js) : des pâtés d'immeubles bas, très loin de la piste, vus en
// silhouette. Une seule géométrie instanciée pour tout le circuit (boîtes), teintes tirées de la palette du circuit et
// ternies : la brume du jeu fait le reste. Pas d'ombre portée, rien d'autre à mettre à jour. Rien hors du cadre `semiville`.

import { cityPalette } from '@/lib/circuit-setting'
import { skylineBlocks } from '@/lib/skyline'
import { seededRandom } from '@/lib/noise'
import { getTerrain } from '@/lib/terrain'

const MUTE = 0.78 // les teintes de la palette, un peu plus sombres : de loin, la ville ne doit pas être plus claire que le ciel

export function buildSkyline(THREE, road, resources) {
  const group = new THREE.Group()
  const blocks = skylineBlocks(road)
  if (blocks.length === 0) return { group }
  const terrain = getTerrain(road)
  const palette = cityPalette(road)
  const random = seededRandom(`ville-loin-teintes:${road.key}`)
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  resources.push(unit, material)
  const mesh = new THREE.InstancedMesh(unit, material, blocks.length)
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const place = new THREE.Vector3()
  const size = new THREE.Vector3()
  const colour = new THREE.Color()
  blocks.forEach((block, at) => {
    // Le pied au point le plus bas du sol sous le pâté, enfoncé de 2 m : aucun vide sous un immeuble sur une pente.
    const ground = terrain?.surface(block.x, block.z) ?? 0
    matrix.compose(place.set(block.x, ground - 2, block.z), turn.setFromAxisAngle(up, block.rotation), size.set(block.w, block.h + 2, block.d))
    mesh.setMatrixAt(at, matrix)
    const list = block.h > 40 ? palette.tall : palette.walls
    colour.set(list[block.seed % list.length]).multiplyScalar(MUTE * (0.88 + random() * 0.24))
    mesh.setColorAt(at, colour)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate = true
  mesh.frustumCulled = false // la boîte englobante d'un lot qui entoure tout le circuit ne servirait à rien
  resources.push(mesh)
  group.add(mesh)
  return { group }
}
