// Ce que le dessin en Rust (components/rendu-pont.js, `?rendu=rust`) sait du décor : les groupes, et la façon de dessiner
// chaque matière. Le pont échoue en silence (un groupe oublié n'est pas dessiné, une matière inconnue change d'aspect) :
// ces tables sont à part pour être vérifiées par tests/rendu-scene.test.js. Module pur, sans three.js.

// Groupes du décor (`parties` de components/drive-mode.js), tous dessinés. Un groupe ajouté au jeu doit figurer ici.
export const PARTIES = {
  ciel: 'montagnes ; le dôme est écarté, Rust peint son propre ciel',
  horizon: 'ville lointaine des circuits « semi-ville »',
  piste: 'piste, sol, vibreurs, murs, grillages',
  fleches: 'flèches de trajectoire',
  batiments: 'tribunes, stands, portique, panneaux',
  ville: 'immeubles de rue (construits par Rust en ville « riviera », lus dans la scène sinon)',
  reperes: 'repères du circuit, modèles .glb compris',
  port: 'port de Monaco',
  tunnel: 'tunnel de Monaco et son toit',
  abords: 'mer et pâtés lointains de Monaco',
  stands: 'voie des stands et mécaniciens',
  arbres: 'arbres',
  monacoV2: 'Rocher, arbres de rue, protections (?monaco=…)',
  nuit: 'mâts de projecteurs et leur halo',
  eaux: 'plans d’eau hors Monaco',
}

// Objets du décor volontairement non dessinés : `partie|type three.js` → raison.
export const ECARTES = {}

export const CLASSE = { simple: 0, route: 1, sol: 2, vibreur: 3, glissiere: 4, mur: 5, facade: 6, rez: 7, toit: 8, voiture: 9, nu: 10, eau: 11, halo: 15 }
export const COUCHE = { dalles: 1, enduit: 2, pierre: 3, beton: 10, peinture: 11, herbe: 12, gravier: 13 }

// Dessins de components/drive-textures.js (noms donnés à `drawing`) → matière. `image` : le dessin du jeu tel quel. Les
// autres sont repeints par le moteur, avec relief et rugosité.
export const DESSINS = {
  asphalte: 'route',
  herbe: 'herbe',
  gravier: 'gravier',
  dalles: 'dalles',
  beton: 'beton',
  'beton-tunnel': 'beton',
  pierre: 'pierre',
  assises: 'pierre',
  facade: 'facade',
  'facade-atlas': 'facade',
  rez: 'rez',
  'rez-atlas': 'rez',
  'arcade-atlas': 'rez',
  tuiles: 'tuiles',
  eau: 'eau',
  carrelage: 'image',
  tour: 'image',
  'tour-atlas': 'image',
  'pierre-facade': 'image',
  'pierre-rez': 'image',
  'pierre-atlas': 'image',
  'mur-beton': 'image',
  quai: 'image',
  bordure: 'image',
  grillage: 'image',
  pneus: 'image',
  feuilles: 'image',
  aiguilles: 'image',
  contact: 'image',
}

const FACE_AVANT = 0 // THREE.FrontSide
const DEUX_FACES = 2 // THREE.DoubleSide

// Classe et réglages d'une matière three.js `m`. `dessin` : nom du dessin de sa texture (null : inconnue ou absente) ;
// `mobile` : l'objet bouge. `uv` : m par unité de texture (0 : repère du monde) ; `sol` : compte comme le sol.
export function classer(m, { partie, mobile = false, dessin = null }) {
  const matiere = m.map ? DESSINS[dessin] : null
  const decalage = m.polygonOffset ? -m.polygonOffsetFactor : 0
  const simple = { classe: CLASSE.simple, decalage }
  const mur = (couche, uv = 0) => ({ classe: CLASSE.mur, couche, uv, decalage })
  if (m.isPointsMaterial) return { classe: CLASSE.halo, decalage }
  if (m.isMeshBasicMaterial) return { classe: CLASSE.nu, decalage }
  if (partie === 'voiture' && Object.hasOwn(m, 'onBeforeCompile')) return { classe: CLASSE.voiture, decalage }
  // Fenêtres allumées de nuit : les façades repeintes par le moteur n'ont pas de lampes, on garde l'image du jeu.
  if (m.emissiveMap) return simple
  if (matiere === 'route') return { classe: CLASSE.route, uv: 6, decalage, sol: true }
  if (matiere === 'herbe' || matiere === 'gravier' || matiere === 'dalles') return { classe: CLASSE.sol, couche: COUCHE[matiere], decalage, sol: true }
  if (matiere === 'pierre') return mur(COUCHE.pierre, partie === 'piste' ? 3 : 0)
  if (matiere === 'facade') return { classe: CLASSE.facade }
  if (matiere === 'rez') return { classe: CLASSE.rez }
  if (matiere === 'tuiles') return { classe: CLASSE.toit }
  if (matiere === 'eau') return { classe: CLASSE.eau, sol: true }
  if (matiere === 'beton') {
    if (partie === 'piste') {
      if (decalage === 6) return { classe: CLASSE.vibreur, decalage }
      if (decalage === 3 || m.side === FACE_AVANT) return { classe: CLASSE.sol, couche: COUCHE.dalles, decalage, sol: true }
      return mur(COUCHE.beton, 3)
    }
    // Muret de la voie : un long ruban courbe. Calé sur le monde, le dessin se tordait dans les courbes ; ses propres uv (u en
    // hauteur, v le long) le suivent.
    if (m.name === 'muret') return { ...mur(COUCHE.beton, 6), tourne: true }
    return mur(COUCHE.beton, partie === 'tunnel' && m.side === DEUX_FACES ? 6 : 0)
  }
  if (partie === 'piste' && !m.map && m.roughness === 0.65) return { classe: CLASSE.glissiere }
  // Matière unie : enduit ou peinture selon sa rugosité, sauf l'eau dormante d'un repère (`name: 'lisse'`).
  const uni = !mobile && !m.map && !m.transparent && m.emissive.getHex() === 0 && m.name !== 'lisse'
  if (uni && m.roughness >= 0.5) return mur(m.roughness >= 0.8 && m.metalness < 0.1 ? COUCHE.enduit : COUCHE.peinture)
  return simple
}

// Répétition et décalage d'une texture (atlas de façades : un quart d'image par travée), à appliquer aux uv.
export const cadrage = (texture) => (texture ? [texture.repeat.x, texture.repeat.y, texture.offset.x, texture.offset.y] : [1, 1, 0, 0])

// Enfants du décor absents de `parties`, et rôles absents de PARTIES : ce que le pont ne saurait pas nommer.
export function oublis(enfants, parties) {
  const connus = new Set(Object.values(parties))
  return [...enfants.filter((enfant) => !connus.has(enfant)).map((enfant) => enfant.name || enfant.type), ...Object.keys(parties).filter((role) => !Object.hasOwn(PARTIES, role))]
}
