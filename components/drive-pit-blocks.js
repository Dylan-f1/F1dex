// Gros œuvre des 13 blocs de garages de Monaco : un modèle Sculta (choix A de Dylan, 2026-12-14) posé 13 fois. Source
// scripts/models/stands-monaco-bloc.sculta. Régénérer : npx -y sculta-3d eval --strict --scene --out
// public/models/monaco-stands-bloc.glb scripts/models/stands-monaco-bloc.sculta
// Le modèle ne porte que ce qui est commun aux 13 blocs (béton, étage, vitrage, garde-corps, toit). Sol, rideaux, cloisons,
// bandeaux d'écurie, garages du joueur, tour de contrôle restent dans components/drive-scenery.js, le dos côté piste dans
// components/drive-pit-back.js. Un fichier chargé une fois, un appel de dessin par matière pour les 13 blocs.

import { seededRandom } from '@/lib/noise'
import { layTexture, loadParts, placeMany, poseMatrix } from './drive-models'

export const PIT_BLOCK_URL = '/models/monaco-stands-bloc.glb'
const TILE = 3 // m : répétition du béton, comme les pièces en code

// Pièces du modèle réunies par matière du décor (`materials` de components/drive-scenery.js). Seul le béton projette une ombre :
// celle des barreaux et des stores se voit à peine et doublait leurs triangles, 13 fois (mesuré le 2026-12-22).
const SURFACES = [
  { material: 'concrete', parts: ['beton', 'blanc'], shade: true, cast: true },
  { material: 'metal', parts: ['metal'] },
  { material: 'paint', parts: ['sombre', 'filet', 'store'] },
  { material: 'glass', parts: ['vitre'] },
  { material: 'lamp', parts: ['lampe'] },
]

const SLATS = 0.475 // m : hauteur d'un module de lames (pièce `lame`)
const CLOSED_EVERY = 3 // le rideau d'un garage sur trois est baissé (comme components/drive-scenery.js)

// `chunks`, `bays`, `own` : les blocs, les garages et ceux du joueur (playerGarage de lib/pit-garage.js). `fallback` : les
// maillages en code que le modèle remplace ; ils restent affichés tant que le fichier n'est pas là, ou s'il ne charge pas.
export async function loadPitBlocks(THREE, { group, chunks, bays, own, fallback, materials, resources }) {
  let gone = false
  resources.push({ dispose: () => { gone = true } }) // le circuit a changé pendant le chargement
  try {
    const [{ mergeGeometries }, parts] = await Promise.all([import('three/examples/jsm/utils/BufferGeometryUtils.js'), loadParts(THREE, PIT_BLOCK_URL)])
    const random = seededRandom('stands-monaco-blocs')
    const matrices = chunks.map(({ origin, level }) => poseMatrix(THREE, { ...origin, y: level }))
    // Le béton de deux blocs voisins n'a pas tout à fait la même clarté.
    const shades = chunks.map(() => new THREE.Color().setScalar(0.92 + random() * 0.1))
    const meshes = SURFACES.map(({ material, parts: names, shade = false, cast = false }) => {
      const pieces = names.map((name) => layTexture(THREE, parts[name].geometry, TILE))
      const geometry = pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]
      if (pieces.length > 1) for (const piece of pieces) piece.dispose()
      const { material: surface, receive = true } = materials[material]
      return placeMany(THREE, geometry, surface, matrices, { cast, receive, tints: shade ? shades : null })
    })
    // Lames des rideaux : un module sous le linteau, quatre quand le rideau est baissé ; pas chez le joueur.
    const slats = bays.flatMap((bay, number) => {
      if (number >= own.first && number < own.first + own.count) return []
      const { origin, level } = chunks[bay.chunk]
      const x = origin.x + bay.x * Math.cos(origin.rotation)
      const z = origin.z - bay.x * Math.sin(origin.rotation)
      const count = number % CLOSED_EVERY === CLOSED_EVERY - 1 ? 4 : 1
      return Array.from({ length: count }, (_, row) => poseMatrix(THREE, { x, y: level - row * SLATS, z, rotation: origin.rotation }))
    })
    meshes.push(placeMany(THREE, layTexture(THREE, parts.lame.geometry, TILE), materials.metal.material, slats, { cast: false }))
    const made = meshes.flatMap((mesh) => [mesh, mesh.geometry])
    if (gone) {
      for (const resource of made) resource.dispose()
      return
    }
    resources.push(...made)
    group.remove(...fallback)
    group.add(...meshes)
  } catch {
    // le fichier manque ou est illisible : on garde le dessin en code
  }
}
