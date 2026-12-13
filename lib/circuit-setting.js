// Cadre de chaque circuit (ville, parc, forêt, désert…) : il décide du décor. Jusqu'ici tous les circuits avaient le
// même (des pins et de l'herbe autour de la ligne centrale) ; le cadre est la donnée qui manquait. Module pur, testé.
//
// La table dit le cadre de chacun des 24 circuits (numéro OpenF1), d'après ce que sont ces lieux : c'est un jugement
// de Claude, à corriger par Dylan. `LIVE` liste les circuits dont le décor suit déjà leur cadre ; les autres gardent
// le décor d'avant (cadre `open`) jusqu'à ce que Dylan ait validé les premiers.

export const SETTINGS = {
  open: 'décor générique d’avant (herbe, pins)',
  urban: 'rues d’une ville : murs au ras de la piste, immeubles',
  park: 'parc autour d’un lac ou d’un bassin',
  forest: 'forêt, collines boisées',
  plain: 'terrain dégagé',
  desert: 'sable, palmiers',
}

export const CIRCUIT_SETTINGS = {
  10: 'park', // Melbourne : Albert Park, autour d'un lac
  49: 'plain', // Shanghai
  46: 'forest', // Suzuka
  63: 'desert', // Sakhir
  149: 'urban', // Jeddah : la corniche
  151: 'urban', // Miami : parkings et quartiers autour du stade (à confirmer)
  6: 'forest', // Imola : parc boisé
  22: 'urban', // Monaco
  15: 'plain', // Barcelone
  23: 'park', // Montréal : île Notre-Dame
  19: 'forest', // Spielberg : prairies et forêts de montagne
  2: 'plain', // Silverstone : ancien aérodrome
  7: 'forest', // Spa-Francorchamps : Ardennes
  4: 'plain', // Hongrie
  55: 'plain', // Zandvoort : dunes
  39: 'forest', // Monza : parc royal boisé
  144: 'urban', // Bakou : vieille ville et front de mer
  61: 'urban', // Singapour : Marina Bay
  9: 'plain', // Austin
  65: 'urban', // Mexico : parc et quartiers (à confirmer)
  14: 'urban', // Interlagos : quartier de São Paulo (à confirmer)
  152: 'urban', // Las Vegas : le Strip
  150: 'desert', // Lusail
  70: 'desert', // Abu Dhabi : île de Yas
}

export const LIVE = new Set(['22'])

// Cadre dont le décor est dessiné pour cette piste (`open` : celui d'avant). `track.key` est le numéro du circuit.
export function settingOf(track) {
  const key = String(track?.key)
  return LIVE.has(key) ? (CIRCUIT_SETTINGS[key] ?? 'open') : 'open'
}

// Couleurs des immeubles et du sol d'une ville. Monaco : teintes d'enduit de la Riviera (ocre, jaune pâle, rose saumon,
// crème, terre cuite) et toits de tuiles, d'après ce que Claude connaît du lieu, pas d'après des photos du dossier :
// à valider par Dylan avec des références réelles [À FOURNIR].
export const CITY_PALETTES = {
  22: {
    walls: ['#d9b87a', '#e6cf94', '#d99b83', '#ece0c6', '#c98a64', '#b9c0bf', '#ebe6da', '#e0b98f'],
    tall: ['#ebe6da', '#e3dccb', '#cfc9bd'], // les immeubles hauts du fond : plus clairs, plus neutres
    roofs: ['#b5593a', '#a64b30', '#935039', '#a85c3f'],
    ground: { lush: '#d6cfc2', dry: '#c2b8a6' },
  },
  // Villes suivantes (2026-12-06, première tranche, pas dans LIVE : à valider par Dylan sur la page de choix). Teintes
  // relevées à l'œil sur des photos de Wikimedia Commons, lues seulement (sources dans docs/DECISIONS.md) ; étages et
  // part de toits à pentes : jugement de Claude. `style` : `riviera` (façade enduite à volets) ou `tower` (mur-rideau
  // vitré) ; `floors` : étages de la première rangée, `tallest` : plafond.
  // Singapour : tours de verre bleu-gris, blanc, acier ; Padang et bâtiments coloniaux blancs.
  61: {
    walls: ['#8fa3b1', '#a9b8c2', '#e6e8e6', '#6c7d89', '#c9d2d6'],
    tall: ['#7f97a8', '#5e6e7a', '#b6c3ca'],
    roofs: ['#7c8389'],
    ground: { lush: '#c9c9c3', dry: '#b9bab2' },
    style: 'tower', floors: [6, 22], tallest: 44, gables: 0,
  },
  // Las Vegas : tours crème et blanches, verre doré ou bronze, stuc beige au pied.
  152: {
    walls: ['#e9e2d3', '#d8c7a8', '#c9a35a', '#efe9dc', '#a8b4bd'],
    tall: ['#c9a35a', '#e9e2d3', '#8a6a45'],
    roofs: ['#8d8a85'],
    ground: { lush: '#cbc4b6', dry: '#b9ae98' },
    style: 'tower', floors: [5, 20], tallest: 40, gables: 0,
  },
  // Bakou : pierre calcaire de la vieille ville et des immeubles du XIXe siècle, toits bas de tôle grise.
  144: {
    walls: ['#cdb68e', '#d8c6a0', '#bfa47a', '#e2d4b4', '#c7b089'],
    tall: ['#d8c6a0', '#e2d4b4'],
    roofs: ['#6f7478', '#7a7f82', '#8a6f58'],
    ground: { lush: '#d4c9b2', dry: '#c4b79c' },
    style: 'riviera', floors: [3, 6], tallest: 10, gables: 30,
  },
  // Djeddah : tours de la corniche, verre vert d'eau, crème et blanc ; sol sableux.
  149: {
    walls: ['#4f8a8c', '#e3d9c3', '#f0ece2', '#7ea6a3', '#d5c7a8'],
    tall: ['#4f8a8c', '#e3d9c3', '#9bb7b4'],
    roofs: ['#8d8a85'],
    ground: { lush: '#d8ccb2', dry: '#c8b896' },
    style: 'tower', floors: [5, 18], tallest: 32, gables: 0,
  },
}
const FALLBACK_PALETTE = {
  walls: ['#d8d4cb', '#c9c5ba', '#bdb9ae', '#dcd2c0'],
  tall: ['#d8d4cb', '#c4c6c7'],
  roofs: ['#8d8a85', '#7b7873'],
  ground: { lush: '#cfcbc3', dry: '#bdb8ae' },
}
export const cityPalette = (track) => CITY_PALETTES[String(track?.key)] ?? FALLBACK_PALETTE
