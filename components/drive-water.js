// Plans d'eau d'un circuit hors Monaco (réglage `water`, lib/water.js) : une bande d'eau plate le long de la piste, sous
// le niveau du sol aux berges (le sol, creusé dans le bassin, la cache ailleurs). Sans `water`, rien n'est créé.

import { getWaters } from '@/lib/water'
import { waterTexture } from './drive-textures'

const WATER_TILE = 30 // m par répétition de la texture, comme le port de Monaco

export function buildWaters(THREE, road, resources) {
  const group = new THREE.Group()
  const waters = getWaters(road)
  if (waters.length === 0) return { group }
  const texture = waterTexture(THREE)
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.2, metalness: 0.05 })
  resources.push(texture, material)
  for (const water of waters) {
    const positions = []
    const uvs = []
    const indices = []
    water.strip.forEach(([near, far], index) => {
      for (const [x, z] of [near, far]) {
        positions.push(x, water.level, z)
        uvs.push(x / WATER_TILE, z / WATER_TILE)
      }
      if (index === 0) return
      const a = (index - 1) * 2
      const b = index * 2
      // Deux triangles par tranche, tournés vers le ciel quel que soit le côté de la piste.
      const cross = (positions[b * 3 + 2] - positions[a * 3 + 2]) * (positions[(a + 1) * 3] - positions[a * 3]) - (positions[b * 3] - positions[a * 3]) * (positions[(a + 1) * 3 + 2] - positions[a * 3 + 2])
      if (cross >= 0) indices.push(a, b, a + 1, a + 1, b, b + 1)
      else indices.push(a, a + 1, b, a + 1, b + 1, b)
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    resources.push(geometry)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return { group }
}
