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
}
const FALLBACK_PALETTE = {
  walls: ['#d8d4cb', '#c9c5ba', '#bdb9ae', '#dcd2c0'],
  tall: ['#d8d4cb', '#c4c6c7'],
  roofs: ['#8d8a85', '#7b7873'],
  ground: { lush: '#cfcbc3', dry: '#bdb8ae' },
}
export const cityPalette = (track) => CITY_PALETTES[String(track?.key)] ?? FALLBACK_PALETTE
