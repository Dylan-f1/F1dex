// Entourage de Monaco au-delà des immeubles de la rue (choix de Dylan, 2026-12-01) : la mer au sud, puis des pâtés
// d'immeubles en gradins. Positions et formes : lib/monaco-surroundings.js. Rien hors de Monaco. Tout est loin de la
// piste : pas d'ombre portée, peu d'objets (pièces instanciées).

import { cityPalette } from '@/lib/circuit-setting'
import { CITY } from '@/lib/city-layout'
import { SURROUNDINGS, farBlocks, getSurroundings } from '@/lib/monaco-surroundings'
import { getRocher, terraceLift } from '@/lib/monaco-v2-relief'
import { seededRandom } from '@/lib/noise'
import { getTerrain } from '@/lib/terrain'
import { facadeAtlasTexture, waterTexture } from './drive-textures'

const WATER_TILE = 30 // m par répétition de la texture de l'eau (comme le port)
const SEA_EDGE = 3600 // m : la mer s'étend jusque-là, sous la brume
const ROOF_UV = [0.12, 0.5] // en travées : un point d'enduit uni de l'image des façades (à gauche des volets, ni descente d'eau ni balcon) : le dessus des pâtés n'a pas de fenêtres

// Ce que le sol doit savoir de l'entourage (pour components/drive-terrain.js) : la mer, ou null hors de Monaco.
export function surroundingsGround(road) {
  const around = getSurroundings(road)
  return around ? { sea: around.seaShare, bed: around.bed } : null
}

export function buildSurroundings(THREE, road, resources) {
  const group = new THREE.Group()
  const around = getSurroundings(road)
  if (!around) return { group, update() {} }
  const terrain = getTerrain(road)
  const groundY = (x, z) => terrain?.surface(x, z) ?? 0
  const keep = (made) => {
    resources.push(made)
    return made
  }

  // --- La mer : la côte, puis jusqu'au bout du sol, au sud.
  const water = keep(waterTexture(THREE))
  const coast = SURROUNDINGS.coast
  const outline = [...coast.map(([x, z]) => new THREE.Vector2(x, z)), new THREE.Vector2(SEA_EDGE, SEA_EDGE), new THREE.Vector2(-SEA_EDGE, SEA_EDGE)]
  const faces = THREE.ShapeUtils.triangulateShape(outline, [])
  const surface = keep(new THREE.BufferGeometry())
  const level = around.waterLevel - 0.08
  surface.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap((point) => [point.x, level, point.y]), 3))
  surface.setAttribute('normal', new THREE.Float32BufferAttribute(outline.flatMap(() => [0, 1, 0]), 3))
  surface.setAttribute('uv', new THREE.Float32BufferAttribute(outline.flatMap((point) => [point.x / WATER_TILE, point.y / WATER_TILE]), 2))
  // Chaque triangle regarde le ciel (la triangulation ne garantit pas le sens) : sinon, vu de dessus, il est éclairé
  // par en dessous et paraît noir.
  surface.setIndex(faces.flatMap(([a, b, c]) => {
    const up = (outline[b].y - outline[a].y) * (outline[c].x - outline[a].x) - (outline[b].x - outline[a].x) * (outline[c].y - outline[a].y)
    return up >= 0 ? [a, b, c] : [a, c, b]
  }))
  const sea = new THREE.Mesh(surface, keep(new THREE.MeshStandardMaterial({ map: water, roughness: 0.2, metalness: 0.05 })))
  sea.receiveShadow = true
  group.add(sea)

  const matrix = new THREE.Matrix4()
  const rotation = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const place = new THREE.Vector3()
  const scale = new THREE.Vector3(1, 1, 1)
  const colour = new THREE.Color()
  const random = seededRandom(`entourage:${road.key}:a`) // même graine que la variante a choisie : mêmes teintes

  // Pâtés en gradins : une boîte instanciée par taille et par nombre d'étages, façades à fenêtres, dessus uni.
  // Image de 4 × 4 travées toutes différentes (2026-12-16) ; chaque famille de pâtés en montre une autre partie.
  const facade = keep(facadeAtlasTexture(THREE))
  const material = keep(new THREE.MeshStandardMaterial({ map: facade, roughness: 0.92 }))
  const palette = cityPalette(road)
  // Monaco v2 (?monaco=gradins, ?monaco=rocher ; lib/monaco-v2-relief.js) : chaque pâté monte sur un socle de pierre
  // (ville en gradins), ou sur le Rocher (vieille ville : 3 à 5 étages). Sans l'essai, `lift` vaut 0 partout.
  const terrace = terraceLift(road)
  const rocher = getRocher(road)
  const corners = (block) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => [block.x + (a * block.length * Math.cos(block.rotation) + b * block.depth * Math.sin(block.rotation)) / 2, block.z + (-a * block.length * Math.sin(block.rotation) + b * block.depth * Math.cos(block.rotation)) / 2])
  const plinths = []
  const blocks = []
  for (const block of farBlocks(road)) {
    let lift = 0
    let floors = block.floors
    if (rocher) {
      const on = corners(block).map(([x, z]) => rocher.height(x, z))
      if (Math.max(...on) > 1) {
        if (Math.max(...on) - Math.min(...on) > 6) continue // au bord de la falaise : retiré
        lift = Math.min(...on)
        floors = 3 + (block.seed % 3)
      }
    }
    if (!lift && terrace) lift = terrace(block.x, block.z)
    if (lift > 2 && !(rocher && floors !== block.floors)) plinths.push({ ...block, lift })
    blocks.push({ ...block, floors, lift })
  }
  const families = new Map()
  for (const block of blocks) {
    const key = `${block.length}|${block.depth}|${block.floors}`
    if (!families.has(key)) families.set(key, [])
    families.get(key).push(block)
  }
  for (const members of families.values()) {
    const { length, depth, floors } = members[0]
    const height = floors * CITY.bay + 1
    // Décalage entier de travées, tiré de la taille (stable d'un tour à l'autre) : une instance partage la géométrie de sa famille.
    const shift = [Math.floor(length + depth) % 4, (floors * 3 + Math.floor(length)) % 4]
    const geometry = keep(new THREE.BoxGeometry(length, height, depth))
    const { uv, normal } = geometry.attributes
    for (let vertex = 0; vertex < uv.count; vertex += 1) {
      if (Math.abs(normal.getY(vertex)) > 0.5) uv.setXY(vertex, ...ROOF_UV)
      else {
        const across = Math.abs(normal.getX(vertex)) > 0.5 ? depth : length
        uv.setXY(vertex, (uv.getX(vertex) * across) / CITY.bay + shift[0], (uv.getY(vertex) * height) / CITY.bay + shift[1])
      }
    }
    const mesh = new THREE.InstancedMesh(geometry, material, members.length)
    members.forEach((block, index) => {
      // Posé sur le point le plus bas de son emprise, enfoncé de 2 m : jamais de vide sous la façade.
      const low = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => groundY(block.x + (a * block.length) / 2, block.z + (b * block.depth) / 2)))
      matrix.compose(place.set(block.x, low - 2 + (block.lift ?? 0) + height / 2, block.z), rotation.setFromAxisAngle(up, block.rotation), scale)
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, colour.set(palette.tall[block.seed % palette.tall.length]).lerp(colour.clone().set(palette.walls[(block.seed >> 3) % palette.walls.length]), 0.5).multiplyScalar(0.94 + random() * 0.1))
    })
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    keep(mesh)
    group.add(mesh)
  }

  // Socles des gradins : murs de pierre du sol jusqu'au pied du pâté, un peu plus larges (jugement de Claude).
  if (plinths.length) {
    const unit = keep(new THREE.BoxGeometry(1, 1, 1))
    const stone = keep(new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 1 }))
    const mesh = new THREE.InstancedMesh(unit, stone, plinths.length)
    plinths.forEach((block, index) => {
      const low = Math.min(...corners(block).map(([x, z]) => groundY(x, z)))
      matrix.compose(place.set(block.x, low - 2 + block.lift / 2, block.z), rotation.setFromAxisAngle(up, block.rotation), scale.set(block.length + 6, block.lift + 0.5, block.depth + 6))
      mesh.setMatrixAt(index, matrix)
    })
    scale.set(1, 1, 1)
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    keep(mesh)
    group.add(mesh)
  }

  return {
    group,
    update(_view, time = performance.now() / 1000) {
      water.offset.set(time * 0.006, time * 0.004)
    },
  }
}
