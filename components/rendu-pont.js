// Pont entre la scène three.js de la conduite et le dessin en Rust (engine/rendu-web, compilé en WASM). Prototype :
// chargé seulement avec `/garage?rendu=…`, sinon rien de ce fichier n'est téléchargé. Voir docs/SPEC-RENDU.md.
//
// Le jeu garde tout (physique, caméra, tableau de bord, décor calculé) : le pont lit la scène une fois, l'envoie à
// Rust, puis à chaque image transmet la caméra et ce qui bouge. Les immeubles de rue font exception : Rust les
// construit lui-même, à partir des mêmes emprises et des mêmes teintes.
//
// `?rendu=rust` demande WebGPU ; sans lui, three.js continue et rien n'est téléchargé. `?rendu=js` garde three.js et donne
// seulement les mesures. Dans les deux cas `window.__rendu` sert aux bancs d'essai (engine/scripts).

import { offsetPoint, indexAt } from '@/lib/drive-track'
import { CLASSE, ECARTES, cadrage, classer, oublis } from '@/lib/rendu-scene'
import { lireEssais, lumiereEssai } from '@/lib/rendu-essais'
import { TUNNEL, getTunnel } from '@/lib/tunnel'
import { createBatch } from './drive-batch'
import { drawingName } from './drive-textures'

const WASM_URL = '/moteur/paddock_rendu_bg.wasm'
const MOBILE = 1
const OMBRE = 2
const HAUT = 4
const SOL = 8
const SEPARE = 16
const MARGE_PLAN = 260 // m autour du circuit : occlusion et ombre de la ville
const ATTENTE_MAX = 6000 // ms sans image de Rust avant de laisser three.js dessiner
const STABLE = 24 // images sans changement avant de lire la scène (logos et modèles arrivent après coup)
const BATIS = ['reperes', 'stands'] // groupes dont les instances (modèles Sculta) sont des bâtiments, pas des arbres
const TAILLES = {
  // `matieres` : asphalte (vu de tout près), puis les autres ; `scene` : ombre de la ville, ombre proche, ombre de la voiture,
  // plan vu de dessus, ciel
  fin: { matieres: [1024, 512], scene: [2944, 2048, 512, 1024, 1024, 512] },
  tactile: { matieres: [512, 512], scene: [1664, 1024, 512, 512, 512, 256] },
}
const tailles = () => (window.matchMedia?.('(pointer: coarse)').matches ? TAILLES.tactile : TAILLES.fin)

export function renduDemande(search) {
  const voulu = new URLSearchParams(search ?? '').get('rendu')
  return ['rust', 'js'].includes(voulu) ? voulu : null
}

let chargement = null
function chargerMoteur() {
  chargement ??= (async () => {
    const moteur = await import('@/lib/moteur/paddock_rendu.js')
    await moteur.default({ module_or_path: WASM_URL })
    return moteur
  })()
  return chargement
}

// Compile les programmes de la carte graphique à côté de la page. wgpu les demande un par un avec `createRenderPipeline`, qui
// fige la carte (et la page) le temps de chaque compilation. Un premier passage note donc ce qu'il demande, sans rien créer ; le
// navigateur les compile ensemble ; le second passage, identique, les reçoit prêts. La fonction du navigateur n'est remplacée que
// pendant ces deux appels, qui ne rendent jamais la main.
async function compilerEnsemble(ouverture, tailles) {
  const { prototype } = window.GPUDevice
  const { createRenderPipeline } = prototype
  const pendant = (remplacante, appel) => {
    prototype.createRenderPipeline = remplacante
    try {
      return appel()
    } finally {
      prototype.createRenderPipeline = createRenderPipeline
    }
  }
  const demandes = []
  pendant(function (description) {
    demandes.push(this.createRenderPipelineAsync(description))
    return {} // jamais utilisé : l'inventaire oublie ce qu'il crée
  }, () => ouverture.inventaire())
  const prets = await Promise.all(demandes)
  let rang = 0
  return pendant(function (description) {
    const pret = prets[rang]
    rang += 1
    return pret ?? createRenderPipeline.call(this, description)
  }, () => ouverture.terminer(...tailles))
}

// Réglages de lumière : couleurs de lib/ambiance.js, forces propres à ce rendu (unités libres, exposition à la fin).
function lumieres(THREE, { ambiance: reelle, sun: vrai }, plan, hauteurs, essai) {
  // Variante à l'essai (lib/rendu-essais.js) : `v` est vide sans réglage, et tout garde sa valeur.
  const v = lumiereEssai(essai, reelle.night)
  const ambiance = { ...reelle, sky: { ...reelle.sky, ...v.ciel }, fog: { ...reelle.fog, ...(v.brume && { colour: v.brume }) } }
  const incline = (angle) => {
    const plat = Math.cos(angle) / Math.hypot(vrai.x, vrai.z)
    return { x: vrai.x * plat, y: Math.sin(angle), z: vrai.z * plat }
  }
  const sun = v.hauteur ? incline((v.hauteur * Math.PI) / 180) : vrai
  const lin = (hex, force = 1) => {
    const c = new THREE.Color(hex)
    return [c.r * force, c.g * force, c.b * force]
  }
  const fort = ambiance.sun.intensity / 2.3
  const ciel = ambiance.sky
  // Nuit d'un circuit (NIGHT de lib/ambiance.js) : projecteurs moins forts, et des façades qui renvoient la couleur de la nuit au
  // lieu du beige d'une rue au soleil (ombres brunes sinon). Jugé sur captures à côté de three.js.
  // Gris bleutés plus neutres que `ambient.sky` : le passage aux couleurs d'écran (`tons`) force la saturation.
  let [soleil, haut, rebond] = ambiance.night
    ? [2.0 * fort, lin('#454c5a', 1.1), lin('#4a4e56')]
    : [3.3 * fort, lin(ambiance.ambient.sky, 0.85), lin('#cdb592', 0.34 * (0.35 + 0.65 * fort))]
  let astre = ambiance.sun.colour
  if (v.soleil) [astre, soleil] = [v.soleil[0], v.soleil[1] * (ambiance.night ? 1 : fort)]
  if (v.haut) haut = lin(...v.haut)
  if (v.rebond) rebond = lin(...v.rebond)
  // Tunnel : ciel et appoint du jeu, à la force choisie par Dylan (TUNNEL.dark). 0.68 : accordé sur captures à celui de three.js.
  const [voile, appoint] = [lin(ambiance.ambient.sky, ambiance.ambient.intensity), lin('#dfe7f5', ambiance.fill * 0.6)]
  const jour = voile.map((x, i) => x + appoint[i])
  const gris = (jour[0] + jour[1] + jour[2]) / 3 // à moitié neutre : `tons` force la saturation
  const tunnel = jour.map((x) => ((x + gris) / 2) * TUNNEL.dark.light * 0.68)
  return {
    exposition: 1.1,
    lumiere: new Float32Array([
      sun.x, sun.y, sun.z, 0.95,
      ...lin(astre, soleil), ciel.disc ?? 1,
      ...haut, 0,
      ...lin(ciel.horizon, 0.8), 0,
      ...rebond, 0,
      ...tunnel, 0,
      ...lin(ambiance.fog.colour, 0.95), 1.05 / ambiance.fog.far,
      ...plan,
      ...hauteurs, 0, 0,
      essai.usure ?? 0, essai.piste ?? 0, essai.facades ?? 0, 0,
      ...(v.douceur ?? [1, 1]), v.reste ?? 0, 0,
    ]),
    ciel: new Float32Array([
      sun.x, sun.y, sun.z, ciel.coverage,
      ...lin(astre), ciel.glow,
      ...lin(ciel.zenith, 1.45), 0,
      ...lin(ciel.horizon, 1.1), 0,
      ...lin(ciel.cloud), 0,
      ...lin(ciel.shade), 0,
      ...lin(ambiance.fog.colour), 0,
    ]),
  }
}

// Immeubles de rue « riviera » : ce que components/drive-city.js vient de tirer pour chacun (`rues`), en nombres. Null si la
// ville est d'un autre style (tours, pierre) ou de nuit (fenêtres allumées) : ses maillages three.js sont alors lus tels quels.
function immeubles(rues) {
  if (!rues || rues.materials.facade.material.emissiveMap) return null
  return new Float32Array(
    rues.immeubles.flatMap(({ x, z, rotation, length, depth, floors, low, high, wall, roof, pitched }) => [x, z, rotation, length, depth, floors, low, high, wall.r, wall.g, wall.b, roof.r, roof.g, roof.b, pitched ? 1 : 0, 0]),
  )
}

// Stores, cheminées, climatiseurs, citernes et antennes de ces immeubles, réunis comme le fait le jeu.
function details(THREE, rues) {
  const groupe = new THREE.Group()
  const lot = createBatch(THREE)
  for (const piece of rues.details) lot.box(...piece)
  lot.build(groupe, rues.materials, [])
  return groupe
}

function bordsTunnel(road) {
  const tunnel = getTunnel(road)
  if (!tunnel) return new Float32Array(0)
  const bords = []
  for (let s = tunnel.from; s <= tunnel.to; s += 5) {
    const index = indexAt(road, s)
    for (const ecart of [-TUNNEL.half - 2, TUNNEL.half + 1]) {
      const p = offsetPoint(road, index, ecart)
      bords.push(p.x, p.z)
    }
  }
  return new Float32Array(bords)
}

// Empreinte d'une image, tous ses points compris (deux sommes indépendantes).
function signature(octets) {
  const mots = new Uint32Array(octets.buffer, octets.byteOffset, octets.byteLength >> 2)
  let a = 0
  let b = 1
  for (let i = 0; i < mots.length; i += 1) {
    a = Math.imul(a ^ mots[i], 0x01000193)
    b = (Math.imul(b, 31) + mots[i]) | 0
  }
  return `${a}:${b}`
}

// Nombres d'un attribut à la suite, quels que soient son rangement et son type.
function aplatir(attribut, taille) {
  if (!attribut) return new Float32Array(0)
  if (attribut.array instanceof Float32Array && !attribut.isInterleavedBufferAttribute && attribut.itemSize === taille) return attribut.array
  const sortie = new Float32Array(attribut.count * taille)
  for (let i = 0; i < attribut.count; i += 1) for (let c = 0; c < taille; c += 1) sortie[i * taille + c] = c < attribut.itemSize ? attribut.getComponent(i, c) : 0
  return sortie
}

// Lit toute la scène et la confie au moteur. Renvoie de quoi la suivre image par image.
function envoyer({ THREE, rendu, rig, decor, livree }) {
  const { road, parties, ambiance, group, rues } = decor
  const essai = lireEssais(window.location.search)
  const dessinDe = (map) => (map ? drawingName(map.image) : null)
  const brouillon = document.createElement('canvas')
  const pinceau = brouillon.getContext('2d', { willReadFrequently: true })
  const textures = new Map()
  const parContenu = new Map()
  const matieres = new Map()
  const mailles = new Map()
  const suivis = [] // matières dont la couleur peut changer en roulant
  const mobiles = []
  const objets = []
  const blanc = new Float32Array([1, 1, 1])
  let haut = 20
  let bas = 0

  const placer = (mesh, nombre) => instances(THREE, mesh, nombre)
  const manques = [] // ce que le pont n'a pas su ranger, dit dans la console et lu par les bancs d'essai
  const signaler = (oubli) => {
    console.warn(`[rendu] ${oubli} (voir lib/rendu-scene.js)`)
    manques.push(oubli)
  }
  const recensement = new Map() // partie | texture | classe → nombre d'objets
  function noter(partie, m, dessin, c) {
    const cle = [partie, m.map ? (dessin ?? 'image à part') : 'unie', NOMS[c.classe]].join(' | ')
    recensement.set(cle, (recensement.get(cle) ?? 0) + 1)
  }

  function pixels(source) {
    const { image } = source
    brouillon.width = image.width // efface aussi l'image et la transformation d'avant
    brouillon.height = image.height
    if (source.flipY) pinceau.setTransform(1, 0, 0, -1, 0, image.height)
    pinceau.drawImage(image, 0, 0)
    return new Uint8Array(pinceau.getImageData(0, 0, image.width, image.height).data.buffer)
  }
  // Numéro de la texture chez Rust. `objet` : numéro de l'objet qui la porte, pour ne repeindre que ce qui se voit.
  function texture(source, objet) {
    const { image } = source
    if (!textures.has(image)) {
      const points = pixels(source)
      const repete = source.wrapS === THREE.RepeatWrapping
      // La nuit, le jeu redessine les mêmes fenêtres allumées pour chaque matière : une seule image suffit à la carte graphique.
      const cle = `${image.width}x${image.height}|${repete}|${signature(points)}`
      const pareille = parContenu.get(cle)
      const id = pareille ?? rendu.texture(image.width, image.height, points, repete)
      parContenu.set(cle, id)
      textures.set(image, { id, source, version: source.version, objets: [], copie: pareille !== undefined })
    }
    const connue = textures.get(image)
    connue.objets.push(objet)
    return connue.id
  }

  function valeurs(m, c) {
    const v = new Float32Array(40)
    const propre = c.classe === CLASSE.simple || c.classe === CLASSE.nu || c.classe === CLASSE.halo
    if (propre) v.set([m.color.r, m.color.g, m.color.b, m.transparent ? m.opacity : 1])
    else v.set([1, 1, 1, 1])
    if (m.emissive) v.set([m.emissive.r, m.emissive.g, m.emissive.b].map((x) => x * m.emissiveIntensity), 4)
    if (m.emissiveMap && ambiance.night && essai.nuit?.fenetres) essai.nuit.fenetres.forEach((force, i) => { v[4 + i] *= force })
    v[7] = m.alphaTest
    v.set([m.roughness ?? 1, m.metalness ?? 0, c.decalage ?? 0, c.couche ?? -1, c.uv ? 1 : 0, c.uv || 1, m.map ? 1 : 0, c.tourne ? 1 : 0], 8)
    v.set([...cadrage(m.map), ...cadrage(m.emissiveMap)], 16)
    if (c.classe === CLASSE.halo) { // fondu dans la brume du jeu, comme three.js
      if (essai.nuit?.halo?.teinte) v.set(new THREE.Color(essai.nuit.halo.teinte).toArray())
      const { colour, near, far } = ambiance.fog
      v.set(new THREE.Color(colour).toArray(), 4)
      v.set([near, far], 20)
    }
    if (c.classe === CLASSE.voiture) {
      const u = livree
      ;[u.uLiveryBase, u.uLiveryWing, u.uLiveryTrim, u.uLiverySpine].forEach(({ value }, i) => v.set([value.r, value.g, value.b, 0], 16 + i * 4))
      v.set(u.uBoxMin.value.toArray(), 32)
      v.set(u.uBoxSize.value.toArray(), 36)
    }
    return v
  }

  function matiere(m, c, ordre) {
    if (c.montagne) c.decalage = -1
    const v = valeurs(m, c)
    const reunie = !A_PART.includes(c.classe)
    const aTexture = m.map && !reunie
    if (!aTexture) v[14] = 0
    // Les murs et sols portent rugosité et métal dans leurs sommets : ils partagent la même matière.
    if (reunie) {
      v.set([0.9, 0], 8)
      v.set([1, 1, 0, 0], 16)
    }
    const alpha = m.alphaTest > 0 ? 1 : m.transparent ? 2 : 0
    const double = m.side === THREE.DoubleSide
    const image = aTexture ? texture(m.map, objets.length) : -1
    const lueur = m.emissiveMap && c.classe === CLASSE.simple ? texture(m.emissiveMap, objets.length) : -1
    const cle = reunie ? `${c.classe}|${alpha}|${double}|${v.join()}` : `${m.uuid}|${ordre}`
    if (!matieres.has(cle)) {
      const id = rendu.matiere(c.classe, alpha, double, ordre, image, lueur, v)
      matieres.set(cle, id)
      if (!reunie) suivis.push({ id, m, c, v, texture: aTexture })
    }
    return { id: matieres.get(cle), reunie }
  }

  function maille(geometrie, m, c, reunie, separee) {
    const couleurs = m.vertexColors ? aplatir(geometrie.attributes.color, 3) : new Float32Array(0)
    const teinte = reunie ? [m.color.r, m.color.g, m.color.b] : blanc
    const facade = c.classe === CLASSE.facade || c.classe === CLASSE.rez
    const cle = `${geometrie.uuid}|${m.vertexColors}|${reunie ? m.uuid : ''}|${separee}`
    if (!mailles.has(cle)) {
      const { position, normal, uv } = geometrie.attributes
      const nombre = position.count
      const indices = geometrie.index ? Uint32Array.from(geometrie.index.array) : Uint32Array.from({ length: nombre }, (_, i) => i)
      const normales = normal ? aplatir(normal, 3) : new Float32Array(nombre * 3).map((_, i) => (i % 3 === 1 ? 1 : 0))
      // Les façades lisent l'identité de l'immeuble à la place de la rugosité.
      const [rugosite, metal] = facade || !reunie ? [0, 0] : [m.roughness, m.metalness]
      mailles.set(cle, rendu.maillage(aplatir(position, 3), normales, aplatir(uv, 2), couleurs, indices, new Float32Array(teinte), rugosite, metal))
    }
    return mailles.get(cle)
  }

  // `petit` : détail de toit ou de boutique, trop fin pour la carte des hauteurs. Les couronnes d'arbres (matière nommée
  // `feuillage`) n'y vont pas non plus : elle prend tout ce qui dépasse pour un toit, et le sol dessous virait au noir.
  function objet(mesh, partie, petit = false) {
    const m = mesh.material
    const genre = `${partie}|${mesh.type}`
    if (mesh.isPoints && m.sizeAttenuation && m.blending === THREE.AdditiveBlending) return halo(mesh, partie)
    if ((!mesh.isMesh && m && !Object.hasOwn(ECARTES, genre)) || Array.isArray(m)) signaler(`${genre} : non dessiné`)
    if (!mesh.isMesh || Array.isArray(m) || !mesh.geometry.attributes.position?.count || !m.visible) return
    if (partie === 'ciel' && mesh.renderOrder === -3) return // le dôme : Rust peint son propre ciel
    // Le jeu coupe le tri par le champ de vision des objets qui bougent… et de la ville lointaine, qui ne bouge pas.
    const mobile = partie === 'voiture' || (mesh.frustumCulled === false && partie !== 'horizon')
    const dessin = dessinDe(m.map)
    const c = classer(m, { partie, mobile, dessin })
    noter(partie, m, dessin, c)
    if (partie === 'ciel') c.montagne = true
    const { id, reunie } = matiere(m, c, mesh.renderOrder)
    const separee = mesh.isInstancedMesh
    const g = maille(mesh.geometry, m, c, reunie, separee)
    const decoupe = m.alphaTest > 0 || m.transparent
    const lointain = partie === 'abords' && c.classe === CLASSE.facade
    let drapeaux = (mobile ? MOBILE : 0) | (mesh.castShadow || lointain ? OMBRE : 0) | (c.sol ? SOL : 0) | (separee ? SEPARE : 0)
    if (!mobile && !decoupe && !petit && m.name !== 'feuillage' && ((mesh.castShadow && (!separee || BATIS.includes(partie))) || lointain)) drapeaux |= HAUT
    mesh.updateWorldMatrix(true, false)
    let matrices = new Float32Array(mesh.matrixWorld.elements)
    let teintes = new Float32Array(0)
    if (separee) {
      matrices = placer(mesh, mesh.instanceMatrix.count)
      if (mesh.instanceColor) teintes = new Float32Array(mesh.instanceColor.array)
    }
    if (drapeaux & HAUT) {
      const boite = new THREE.Box3().setFromObject(mesh)
      haut = Math.max(haut, boite.max.y)
    }
    const numero = rendu.objet(g, id, drapeaux, partie === 'piste' && m.metalness === 0.25 ? 650 : 0, matrices, teintes)
    objets.push(mesh)
    if (mobile) mobiles.push({ mesh, numero, partie, derniere: matrices, version: -1, couleurs: -1 })
  }

  // Nuage de points lumineux (halo des projecteurs) : un carré de `size` m par point, tourné vers l'œil par le shader.
  function halo(points, partie) {
    const { material: m, geometry } = points
    const c = classer(m, { partie })
    noter(partie, m, dessinDe(m.map), c)
    const { id } = matiere(m, c, points.renderOrder)
    const d = (m.size / 2) * (essai.nuit?.halo?.taille ?? 1)
    const g = rendu.maillage(new Float32Array([-d, -d, 0, d, -d, 0, d, d, 0, -d, d, 0]), new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), new Float32Array(0), new Uint32Array([0, 1, 2, 0, 2, 3]), blanc, 0, 0)
    const lieux = geometry.attributes.position
    const pose = new THREE.Matrix4()
    const matrices = new Float32Array(lieux.count * 16)
    points.updateWorldMatrix(true, false)
    for (let i = 0; i < lieux.count; i += 1) pose.makeTranslation(new THREE.Vector3().fromBufferAttribute(lieux, i).applyMatrix4(points.matrixWorld)).toArray(matrices, i * 16)
    rendu.objet(g, id, SEPARE, 0, matrices, new Float32Array(0))
    objets.push(points)
  }

  const ville = immeubles(rues)
  for (const oubli of oublis(group.children, parties)) signaler(`groupe « ${oubli} » absent de PARTIES`)
  const autres = group.children.filter((enfant) => !Object.values(parties).includes(enfant))
  for (const [partie, groupe] of [...Object.entries(parties), ...autres.map((enfant) => ['divers', enfant]), ['voiture', rig]]) {
    if (partie === 'ville' && ville) details(THREE, rues).traverse((mesh) => objet(mesh, partie, true))
    else groupe.traverse((mesh) => objet(mesh, partie))
  }
  const { minX, maxX, minZ, maxZ } = road.bounds
  bas = (road.relief?.min ?? 0) - 12
  for (let i = 0; ville && i < ville.length; i += 16) haut = Math.max(haut, ville[i + 7] + ville[i + 5] * 3.2 + 8)
  const plan = [minX - MARGE_PLAN, minZ - MARGE_PLAN, maxX - minX + 2 * MARGE_PLAN, maxZ - minZ + 2 * MARGE_PLAN]
  const { lumiere, ciel, exposition } = lumieres(THREE, { ambiance, sun: decor.sun }, plan, [bas, haut], essai)
  rendu.finir(ville ?? new Float32Array(0), bordsTunnel(road), lumiere, ciel, new Uint32Array(tailles().scene))
  return { objets, mobiles, suivis, images: [...textures.values()].filter(({ copie }) => !copie).map(({ source }) => `${drawingName(source.image) ?? '?'} ${source.image.width}x${source.image.height}`), textures: [...textures.values()], pixels, placer, valeurs, exposition, manques, recensement: Object.fromEntries(recensement), immeubles: ville ? ville.length / 16 : 0, visibles: new Uint8Array(objets.length) }
}

// Classes dont la couleur et la texture viennent de leur propre matière ; les autres sont réunies dans les sommets.
const A_PART = [CLASSE.simple, CLASSE.nu, CLASSE.voiture, CLASSE.halo]
const NOMS = Object.fromEntries(Object.entries(CLASSE).map(([nom, numero]) => [numero, nom]))
const IDENTITE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

// Matrices des `nombre` premières instances, dans le repère du monde.
function instances(THREE, mesh, nombre) {
  const locales = mesh.instanceMatrix.array.subarray(0, nombre * 16)
  if (IDENTITE.every((valeur, i) => mesh.matrixWorld.elements[i] === valeur)) return locales
  const matrices = new Float32Array(locales)
  const matrice = new THREE.Matrix4()
  for (let i = 0; i < nombre; i += 1) matrice.fromArray(matrices, i * 16).premultiply(mesh.matrixWorld).toArray(matrices, i * 16)
  return matrices
}

// Empreinte de la scène : change quand un logo, un modèle ou une livrée arrive après coup.
function empreinte(racines) {
  let somme = 0
  for (const racine of racines) {
    racine.traverse((o) => {
      if (o.isMesh && o.material.visible) somme = (somme * 31 + o.id) % 2147483647
    })
  }
  return somme
}

const matricesEgales = (a, b) => {
  for (let i = 0; i < 16; i += 1) if (a[i] !== b[i]) return false
  return true
}

export function creerPont({ THREE, mode, container, renderer, scene, rig, camera, drive, livree }) {
  const mesures = { mode, moteur: 'three.js', pret: mode === 'js', preparation: null, erreur: null }
  let canevas = null
  let rendu = null
  let suivi = null
  let etat = mode === 'js' ? 'js' : 'attente' // attente → pret ; 'js' : on laisse three.js dessiner
  let decorLu = null
  let derniere = 0
  let depuis = 0
  let image = 0
  let libre = false
  const chrono = {} // du premier appel en conduite à la première image de Rust
  let montre = false // le canevas de Rust est à l'écran
  let envoyee = false
  let ouvertA = 0
  const vue = new Float32Array(24)

  function abandonner(erreur) {
    console.warn('[rendu] dessin Rust indisponible, on garde three.js :', erreur)
    Object.assign(mesures, { erreur: String(erreur), moteur: 'three.js', pret: true })
    etat = 'js'
    fermer()
  }
  function fermer() {
    suivi = null
    rendu?.free()
    rendu = null
    canevas?.remove()
    canevas = null
  }
  function mesurer() {
    const { width, height } = renderer.domElement
    canevas.width = width
    canevas.height = height
  }

  // Dès l'ouverture du garage : le module, la carte graphique, les programmes et les matières. Tout se fait à côté de
  // la page (le navigateur compile dans un autre processus), three.js continue d'afficher.
  async function preparer() {
    const debut = performance.now()
    // Avant tout téléchargement : pas de carte utilisable, pas de moteur, et three.js continue sans attendre.
    if (!(await navigator.gpu?.requestAdapter())) throw new Error('WebGPU absent')
    const moteur = await chargerMoteur()
    const charge = performance.now()
    canevas = document.createElement('canvas')
    canevas.setAttribute('aria-hidden', 'true')
    // Invisible tant que la première image n'est pas prête.
    Object.assign(canevas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', visibility: 'hidden' })
    container.style.position = 'relative'
    container.appendChild(canevas)
    mesurer()
    const ouverture = await moteur.ouvrir(canevas, new URLSearchParams(window.location.search).has('mesure'))
    const ouvert = await compilerEnsemble(ouverture, tailles().matieres)
    if (libre) return ouvert.free()
    rendu = ouvert
    mesures.preparation = { wasm: Math.round(charge - debut), carte: Math.round(performance.now() - charge) }
  }

  // Lit la scène et l'envoie. Bloque la page le temps de la lecture (durée relevée dans `mesures`).
  function lire() {
    const debut = performance.now()
    if (!montre) mesures.pret = false
    try {
      decorLu = drive.decor()
      if (suivi) rendu.recommencer()
      suivi = envoyer({ THREE, rendu, rig, decor: decorLu, livree })
      const { manques, recensement, immeubles: batis, images } = suivi
      Object.assign(mesures, { moteur: rendu.moteur, lectures: (mesures.lectures ?? 0) + 1, manques, recensement, images, immeubles: batis, objets: suivi.objets.length })
      ouvertA = performance.now()
      mesures.preparation.scene = Math.round(ouvertA - debut)
      etat = 'pret'
      envoyee = false
      taillePosee()
    } catch (erreur) {
      abandonner(erreur)
    }
  }
  function taillePosee() {
    mesurer()
    rendu.taille(canevas.width, canevas.height)
  }
  if (mode !== 'js') preparer().catch((erreur) => !libre && abandonner(erreur))

  // Ce qui a changé depuis l'image d'avant : voiture, mécaniciens, flèches, montagnes, couleurs.
  function suivre() {
    rig.updateMatrixWorld()
    decorLu.parties.ciel.updateMatrixWorld()
    const { objets, mobiles, suivis, visibles, valeurs } = suivi
    for (const mobile of mobiles) {
      const { mesh, numero } = mobile
      if (mesh.isInstancedMesh) {
        const nombre = mesh.count
        if (mesh.instanceMatrix.version === mobile.version && nombre === mobile.nombre) continue
        const teintes = mesh.instanceColor && mesh.instanceColor.version !== mobile.couleurs ? mesh.instanceColor.array : blancVide
        Object.assign(mobile, { version: mesh.instanceMatrix.version, nombre, couleurs: mesh.instanceColor?.version })
        rendu.bouger(numero, suivi.placer(mesh, nombre), teintes)
      } else if (!matricesEgales(mesh.matrixWorld.elements, mobile.derniere)) {
        mobile.derniere.set(mesh.matrixWorld.elements)
        rendu.bouger(numero, mobile.derniere, blancVide)
      }
    }
    for (let i = 0; i < objets.length; i += 1) {
      let o = objets[i]
      let vu = o.material.visible ? 1 : 0
      for (; vu && o && o !== scene; o = o.parent) if (!o.visible) vu = 0
      visibles[i] = vu
    }
    // Écran animé (Sphere de Las Vegas) : le jeu a redessiné son canevas, on renvoie l'image si quelqu'un la voit.
    for (const t of suivi.textures) {
      if (t.version === t.source.version || !t.objets.some((i) => visibles[i])) continue
      t.version = t.source.version
      rendu.repeindre(t.id, suivi.pixels(t.source))
    }
    for (const s of suivis) {
      const { v, m } = s
      const livreeChange = s.c.classe === CLASSE.voiture && v[16] !== livree.uLiveryBase.value.r
      if (livreeChange || (s.c.classe !== CLASSE.voiture && (v[0] !== Math.fround(m.color.r) || v[1] !== Math.fround(m.color.g) || v[2] !== Math.fround(m.color.b)))) {
        s.v = valeurs(m, s.c)
        if (!s.texture) s.v[14] = 0
        rendu.regler_matiere(s.id, s.v)
      }
    }
  }

  const releve = creerReleve({ renderer, drive, mesures, rendu: () => rendu })

  return {
    avant: releve.avant,
    // Une image de conduite : par Rust s'il est prêt, sinon par three.js (`dessinThree`).
    image(now, dessinThree) {
      const debut = performance.now()
      if (!drive.active) {
        this.cacher()
        dessinThree()
      } else if (!this.dessiner(now)) releve.chronometrer(dessinThree)
      releve.noter(now, performance.now() - debut)
    },
    // Dessine l'image de conduite. Renvoie false tant que three.js doit le faire.
    dessiner(now) {
      if (etat === 'js') return false
      chrono.clic ??= performance.now()
      if (!rendu) return false // le moteur se prépare encore : three.js dessine
      // La scène est lue dès la première image de conduite, sans laisser three.js la dessiner (il compilerait ses
      // propres programmes pour rien). Elle est relue si un logo ou un modèle arrive après coup, une fois stable.
      if (image % 15 === 0 || depuis > 0) {
        const decor = drive.decor()
        const marque = decor ? empreinte([decor.group, rig]) : 0
        if (marque !== derniere) {
          derniere = marque
          // Autre circuit : l'ancienne scène n'a plus de sens, on lit la nouvelle sans attendre.
          depuis = decorLu && decor && decor.group !== decorLu.group ? STABLE + 1 : 1
        } else if (depuis > 0) depuis += 1
        if (marque && (etat === 'attente' || depuis > STABLE)) {
          depuis = 0
          lire()
          if (etat === 'js') return false
        }
      }
      image += 1
      if (etat === 'attente') return false
      suivre()
      camera.updateMatrixWorld()
      vue.set(camera.matrixWorld.elements)
      const { position, rotation } = rig
      vue.set([(camera.fov * Math.PI) / 180, (now / 1000) % 3600, position.x, position.y, position.z, Math.cos(rotation.y), -Math.sin(rotation.y), suivi.exposition], 16)
      try {
        if (montre || !envoyee) rendu.image(vue, suivi.visibles)
        envoyee = true
        const panne = rendu.panne()
        if (panne) throw new Error(panne)
      } catch (erreur) {
        abandonner(erreur)
        return false
      }
      // La première image attend la fin de la compilation des programmes : le canevas n'est montré qu'après. Passé
      // ATTENTE_MAX, three.js dessine en attendant.
      if (!montre && rendu.finie()) {
        montre = true
        canevas.style.visibility = 'visible'
        mesures.pret = true
        mesures.preparation.compilation = Math.round(performance.now() - ouvertA)
        mesures.preparation.total = Math.round(performance.now() - chrono.clic)
      }
      return montre || performance.now() - ouvertA < ATTENTE_MAX
    },
    // Hors conduite : le garage reste à three.js.
    cacher() {
      if (canevas && canevas.style.visibility !== 'hidden') canevas.style.visibility = 'hidden'
      montre = envoyee = false
    },
    taille() {
      if (rendu && suivi) taillePosee()
    },
    fermer() {
      libre = true
      etat = 'js'
      releve.fermer()
      fermer()
    },
  }
}
const blancVide = new Float32Array(0)
const GENRES = ['matieres', 'ombres', 'cartes', 'images', 'maillages', 'ecran'] // mémoire en Mo, ordre de `Genre` (gpu.rs)

// Mesures, pour les bancs d'essai : `window.__rendu`. Les mêmes pour three.js et pour Rust : intervalle entre images,
// temps passé dans l'appel de dessin (processeur) et durée de l'image sur la carte graphique.
function creerReleve({ renderer, drive, mesures, rendu }) {
  const detaille = new URLSearchParams(window.location.search).has('mesure')
  const gl = renderer.getContext()
  const minuterie = detaille ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null
  const attente = []
  let rail = null
  let serie = null
  let avantImage = 0

  function lireThree() {
    while (attente.length && gl.getQueryParameter(attente[0], gl.QUERY_RESULT_AVAILABLE)) {
      const requete = attente.shift()
      if (!gl.getParameter(minuterie.GPU_DISJOINT_EXT)) serie?.carte.push(gl.getQueryParameter(requete, gl.QUERY_RESULT) / 1e6)
      gl.deleteQuery(requete)
    }
  }
  const comptes = () => {
    const r = mesures.moteur !== 'three.js' && rendu()
    if (!r) return { appels: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries }
    const [appels, triangles, appelsOmbre, ombresRefaites, lots, variantes, trianglesEnTout, octets, ...genres] = r.comptes()
    return { appels: appels + appelsOmbre, parClasse: [...r.appels_par_classe()].join(), triangles, appelsOmbre, ombresRefaites, lots, variantes, trianglesEnTout, octets, parGenre: Object.fromEntries(GENRES.map((genre, i) => [genre, Math.round(genres[i] / 1e5) / 10])) }
  }

  window.__rendu = {
    mesures,
    comptes,
    // Pose la voiture à l'abscisse `s` (m depuis la ligne), à `ecart` m de l'axe, et l'y laisse ; null la rend au joueur.
    poser(s, ecart = 0) {
      rail = s === null ? null : { s, v: 0, ecart, debut: null }
    },
    // Trajet imposé, identique pour les deux moteurs : de `s` à la vitesse `v` (m/s) pendant `duree` secondes.
    trajet: ({ s, v, duree }) =>
      new Promise((fin) => {
        rail = { s, v, debut: null }
        serie = { duree: duree * 1000, debut: null, images: [], processeur: [], carte: [], appels: [], fin }
        rendu()?.durees_gpu()
      }),
  }

  return {
    avant(now) {
      if (!rail || !drive.active) return
      rail.debut ??= now
      drive.poser(rail.s + (rail.v * (now - rail.debut)) / 1000, rail.v, rail.ecart)
    },
    chronometrer(dessin) {
      if (!minuterie || !serie) return dessin()
      const requete = gl.createQuery()
      gl.beginQuery(minuterie.TIME_ELAPSED_EXT, requete)
      dessin()
      gl.endQuery(minuterie.TIME_ELAPSED_EXT)
      attente.push(requete)
      lireThree()
    },
    noter(now, duree) {
      if (serie) {
        serie.debut ??= now
        // La première seconde n'est pas comptée : mise en route.
        if (now - serie.debut > 1000) {
          serie.images.push(now - avantImage)
          serie.processeur.push(duree)
          serie.appels.push(comptes().appels)
        } else {
          serie.carte.length = 0
          rendu()?.durees_gpu()
        }
        if (now - serie.debut > serie.duree + 1000) {
          const { fin, images, processeur, appels, carte } = serie
          const gpu = [...carte, ...(rendu()?.durees_gpu() ?? [])]
          serie = null
          rail.v = 0
          fin({ moteur: mesures.moteur, images, processeur, appels, carte: gpu, comptes: comptes() })
        }
      }
      avantImage = now
    },
    fermer() {
      delete window.__rendu
    },
  }
}
