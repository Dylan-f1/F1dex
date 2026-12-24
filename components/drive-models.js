// Modèles .glb fabriqués avec Sculta (scripts/models/*.sculta) : lecture des pièces, coordonnées de texture et instances.
// Sculta n'exporte ni image ni coordonnées de texture : le jeu pose les siennes au chargement, en mètres. Un modèle posé
// plusieurs fois (13 blocs de garages, tronçons de rempart) coûte un appel de dessin par pièce, quel que soit le nombre.

// Pièces d'un modèle : { nom de la pièce: { geometry (à sa place dans le modèle), colour } }. Chaque géométrie porte une couleur
// par sommet (celle de Sculta, ou les couleurs cuites avec `vcolor`), comme les pièces de components/drive-batch.js.
export async function loadParts(THREE, url) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { scene } = await new GLTFLoader().loadAsync(url)
  scene.updateMatrixWorld(true)
  const parts = {}
  scene.traverse((object) => {
    if (!object.isMesh) return
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld)
    paintVertices(THREE, geometry, object.material.color)
    parts[object.material.name] = { geometry, colour: object.material.color.clone() }
    object.geometry.dispose()
    object.material.dispose()
  })
  return parts
}

// Couleur de la pièce multipliée par ses couleurs cuites, en `color` à trois composantes.
function paintVertices(THREE, geometry, colour) {
  const { position, color: baked } = geometry.attributes
  const colours = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 1) {
    colours[i * 3] = colour.r * (baked ? baked.getX(i) : 1)
    colours[i * 3 + 1] = colour.g * (baked ? baked.getY(i) : 1)
    colours[i * 3 + 2] = colour.b * (baked ? baked.getZ(i) : 1)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
}

// Texture en mètres, projetée selon la face (dessus, façade ou côté) : une répétition tous les `tile` m. Avec `round` ({ radius }),
// la texture s'enroule autour de l'axe vertical du modèle (tour ronde) au lieu d'être projetée.
export function layTexture(THREE, geometry, tile, round = null) {
  const { position, normal } = geometry.attributes
  const uvs = new Float32Array(position.count * 2)
  // Triangle par triangle : un sommet partagé par deux faces d'orientation différente n'existe pas ici (normales par face).
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))]
    let u = nx > nz ? z : x
    let v = y
    if (ny > nx && ny > nz) [u, v] = [x, z]
    else if (round) u = Math.atan2(x, z) * round.radius
    uvs[i * 2] = u / tile
    uvs[i * 2 + 1] = v / tile
  }
  // Autour d'une tour, le triangle qui passe de +π à −π ferait défiler toute la texture à l'envers : on le recolle.
  if (round && !geometry.index) {
    const turn = (2 * Math.PI * round.radius) / tile
    for (let i = 0; i < position.count; i += 3) {
      const most = Math.max(uvs[i * 2], uvs[i * 2 + 2], uvs[i * 2 + 4])
      for (let k = i; k < i + 3; k += 1) if (most - uvs[k * 2] > turn / 2) uvs[k * 2] += turn
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  return geometry
}

// Une pièce posée à chaque matrice, en un seul appel de dessin. `tints` : une couleur par pose (facultatif).
export function placeMany(THREE, geometry, material, matrices, { cast = true, receive = true, tints = null } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length)
  matrices.forEach((matrix, i) => {
    mesh.setMatrixAt(i, matrix)
    if (tints) mesh.setColorAt(i, tints[i])
  })
  mesh.castShadow = cast
  mesh.receiveShadow = receive
  mesh.computeBoundingSphere()
  return mesh
}

// Repère local (x, y, z, rotation autour de la verticale, étirement en x) en matrice.
export function poseMatrix(THREE, { x, y, z, rotation = 0 }, stretch = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation), new THREE.Vector3(stretch, 1, 1))
}
