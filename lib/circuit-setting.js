// Cadre de chaque circuit (ville, parc, forêt, désert…) : il décide du décor. Jusqu'ici tous les circuits avaient le
// même (des pins et de l'herbe autour de la ligne centrale) ; le cadre est la donnée qui manquait. Module pur, testé.
//
// Le cadre, les couleurs et l'état de validation de chaque circuit sont dans son fichier (lib/circuits/<slug>.js) ; ce
// module en tire les tables utilisées par le reste du décor. `LIVE` : les circuits dont le décor suit déjà leur cadre
// (`live: true`, validés par Dylan) ; les autres gardent le décor d'avant (cadre `open`). `TRIAL` : circuits en essai
// pour la page en cours (`/garage?decor=<slug>`, docs/CIRCUITS.md), jamais enregistrés.

import { CIRCUITS, circuitByKey, circuitBySlug } from './circuits/index.js'

export const SETTINGS = {
  open: 'décor générique d’avant (herbe, pins)',
  urban: 'rues d’une ville : murs au ras de la piste, immeubles',
  semiville: 'circuit permanent dans une ville : herbe, vibreurs, dégagements, tribunes et stands ; la ville seulement au loin, basse, en silhouette',
  park: 'parc autour d’un lac ou d’un bassin',
  forest: 'forêt, collines boisées',
  plain: 'terrain dégagé',
  desert: 'sable, palmiers',
}

// Cadre de chacun des 24 circuits, par numéro OpenF1 (jugement de Claude, à corriger par Dylan : voir chaque fichier).
export const CIRCUIT_SETTINGS = Object.fromEntries(CIRCUITS.map((circuit) => [circuit.key, circuit.setting]))

export const LIVE = new Set(CIRCUITS.filter((circuit) => circuit.live).map((circuit) => circuit.key))
export const TRIAL = new Set()

// Essai d'un décor pas encore validé, depuis l'adresse de la page : `?decor=bakou` ou `?decor=bakou,las-vegas` (slugs de
// lib/circuits/). Remplace l'essai précédent ; renvoie les numéros retenus. Appelé une fois par components/drive-mode.js,
// avant tout calcul du décor (les calculs sont gardés par piste).
export function decorTrial(search) {
  const wanted = new URLSearchParams(search).get('decor') ?? ''
  TRIAL.clear()
  for (const slug of wanted.split(',')) {
    const circuit = circuitBySlug(slug.trim())
    if (circuit) TRIAL.add(circuit.key)
  }
  return [...TRIAL]
}

// Cadre dont le décor est dessiné pour cette piste (`open` : celui d'avant). `track.key` est le numéro du circuit.
export function settingOf(track) {
  const key = String(track?.key)
  return LIVE.has(key) || TRIAL.has(key) ? (CIRCUIT_SETTINGS[key] ?? 'open') : 'open'
}

// Réglages propres au circuit (`night`, `sky`, `grass`, `trees`, `hills`…, docs/CIRCUITS.md « Capacités communes ») : le
// fichier du circuit quand son décor est dessiné (LIVE ou essai), sinon null. Chaque capacité commune est lue par là :
// sans le champ, ou hors LIVE et hors essai, rien ne change.
export function circuitOptions(track) {
  if (settingOf(track) === 'open') return null
  return circuitByKey(track.key)
}

// Couleurs des immeubles et du sol d'une ville (`palette` du fichier de chaque circuit), par numéro OpenF1.
export const CITY_PALETTES = Object.fromEntries(CIRCUITS.filter((circuit) => circuit.palette).map((circuit) => [circuit.key, circuit.palette]))
const FALLBACK_PALETTE = {
  walls: ['#d8d4cb', '#c9c5ba', '#bdb9ae', '#dcd2c0'],
  tall: ['#d8d4cb', '#c4c6c7'],
  roofs: ['#8d8a85', '#7b7873'],
  ground: { lush: '#cfcbc3', dry: '#bdb8ae' },
}
export const cityPalette = (track) => CITY_PALETTES[String(track?.key)] ?? FALLBACK_PALETTE
