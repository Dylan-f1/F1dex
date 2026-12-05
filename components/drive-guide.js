// Trajectoire montrée au pilote : de petites flèches posées sur l'asphalte devant la voiture, affichées à la demande
// (bouton ou touche T). Leur place et leur direction sont calculées dans lib/racing-line.js.

import { GUIDE_ARROWS, guideArrows } from '@/lib/racing-line'
import { gradeAt } from '@/lib/relief'
import { floorAt } from '@/lib/terrain'

// Violet du « meilleur temps » des écrans de chronométrage (jeton --color-fastest de la direction artistique).
const ARROW = { colour: '#b138dd', lift: 0.07, opacity: 0.9 }
// Chevron vu de dessus, pointe vers +x (cap zéro) : [avant, côté], en mètres. Allongé, car la caméra, basse, écrase
// la longueur : un chevron court n'aurait plus l'air d'une flèche.
const CHEVRON = [[1.5, 0], [-0.3, 0.75], [-1.5, 0.75], [0.3, 0], [-1.5, -0.75], [-0.3, -0.75]]
const FACES = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]

export function buildGuide(THREE, road, resources) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(CHEVRON.flatMap(([x, z]) => [x, 0, z]), 3))
  geometry.setIndex(FACES)
  const material = new THREE.MeshBasicMaterial({
    color: ARROW.colour,
    transparent: true,
    opacity: ARROW.opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -7,
    polygonOffsetUnits: -7,
  })
  const capacity = Math.ceil((GUIDE_ARROWS.to - GUIDE_ARROWS.from) / GUIDE_ARROWS.spacing) + 2
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  resources.push(geometry, material, mesh)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false // les flèches se déplacent avec la voiture : la sphère englobante serait périmée
  mesh.renderOrder = -1 // l'ombre de contact de la voiture passe par-dessus
  mesh.visible = false
  mesh.count = 0

  const spot = new THREE.Object3D()
  spot.rotation.order = 'YZX' // le cap, puis la pente

  return {
    mesh,
    // `car` : l'état de conduite. Dans la voie des stands, les flèches mèneraient à travers le muret : aucune.
    update(car) {
      if (!mesh.visible) return
      const arrows = car.pit.inLane ? [] : guideArrows(road, car)
      mesh.count = Math.min(capacity, arrows.length)
      for (let index = 0; index < mesh.count; index += 1) {
        const arrow = arrows[index]
        spot.position.set(arrow.x, floorAt(road, arrow) + ARROW.lift, arrow.z)
        spot.rotation.set(0, arrow.heading, Math.atan(gradeAt(road, arrow.s)))
        spot.scale.setScalar(arrow.scale)
        spot.updateMatrix()
        mesh.setMatrixAt(index, spot.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
