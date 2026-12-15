// Décor de Djeddah. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Première tranche du 2026-12-06 (profil de
// ville), repères de la vague 1 du 2026-12-14, hors `live` : à valider par Dylan.
//
// Ce que disent les sources (voir `sources`). Tracé MultiViewer recalé sur la ligne `highway=raceway` d'OpenStreetMap
// (rotation et translation, écart moyen d'environ 38 m : côtés et ordres de grandeur seulement, aucun contour recopié) :
//  - la mer Rouge est à DROITE du retour (s ≈ 2400 à 4700), à 20 à 170 m de l'axe ; à l'aller (s ≈ 0 à 2300) elle est
//    à gauche, au-delà du retour : les deux branches ne sont qu'à 30 à 130 m l'une de l'autre ;
//  - une lagune est dans la boucle du dernier virage (à gauche de s ≈ 5600 à 6100, et à ~190 m à gauche du départ) ;
//  - côté terre, presque aucun bâtiment à moins de 450 m de la piste : une tour vers s 1905 (à droite, ~70 m), l'hôtel
//    du yacht-club vers s 2505 (à droite, ~50 m), des tours à plus de 330 m au sud-est (vers s 5500).
// L'eau de la mer et de la lagune n'est pas dessinée : c'est un changement partagé (lib/harbour.js à généraliser). Les
// repères ci-dessous gardent sa place libre (ni immeuble ni tribune dessus).

// Variante de densité, choix de goût à trancher par Dylan :
//  - 'A' : la ville de tours du profil actuel, sauf sur la promenade côté mer et sur la lagune ;
//  - 'B' : corniche dégagée, comme le montrent OpenStreetMap et la vue du ciel : terrains vagues côté terre et entre les
//    deux branches, les tours ne restent que là où il reste de la place.
// Essai sans recompiler : /garage?decor=djeddah&djeddah=B. Paramètre à retirer après le choix.
const asked = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('djeddah')
export const VARIANT = asked === 'A' || asked === 'B' ? asked : 'A'

// Promenade de la corniche, entre la piste et la mer, à droite du retour, en pièces le long de la courbe. Profondeur
// 120 m : jusqu'à la mer d'après le recalage (20 à 170 m de l'axe, à ~38 m près) ; le fond reste libre pour l'eau.
// Dallage, pelouse et rangée de palmiers : jugement de Claude (la corniche est une promenade plantée ; photo de cet
// endroit précis [À FOURNIR]). Dessin : `corniche`.
// Pièces de 40 à 100 m, cherchées une fois pour toutes pour suivre la courbe au plus près (une emprise est un rectangle
// droit ; entre deux pièces trop longues, des tours tombaient dans le coin) et tenir du premier coup (la recherche d'une
// place coûte cher au chargement du circuit). [s, longueur, recul] ; le recul (m derrière la glissière) est d'au moins 6.
export const CORNICHE = [
  [2750, 100, 10], [2932, 100, 6], [3014, 60, 8], [3166, 100, 6], [3268, 100, 6], [3370, 100, 6],
  [3472, 100, 9], [3589, 40, 6], [3666, 100, 6], [3768, 100, 6], [3875, 100, 9], [4002, 60, 7],
  [4099, 80, 7], [4206, 100, 6], [4288, 60, 6], [4465, 40, 7], [4582, 100, 6],
].map(([s, length, near]) => (
  { id: `corniche-${s}`, kind: 'corniche', side: 'right', s, length, depth: 120, floors: 0, near, close: 4 }
))
// Entre deux pièces, dans les virages, des tours tombaient côté mer : de petites places réservées (`late` : elles retirent
// les immeubles qu'elles touchent), rien de dessiné. Cherchées comme les pièces. [s, longueur, profondeur].
export const SEA_GAPS = [[2665, 18, 30], [2841, 18, 60], [3546, 18, 60], [3949, 18, 30], [4392, 28, 60], [4509, 18, 30], [4676, 80, 60]].map(
  ([s, length, depth]) => ({ id: `mer-${s}`, kind: 'vacant', side: 'right', s, length, depth, floors: 0, near: 6, close: 4, late: true }),
)

// Lagune dans la boucle du dernier virage (OpenStreetMap, relation 17098729 `natural=water`, environ 77 000 m², soit
// ~550 × 450 m). Place gardée libre, eau non dessinée ; emprise plus petite que la lagune : ce qui tient entre la piste,
// la voie des stands et le départ. Rien n'est dessiné dessus (pas de fonction `lagoon`).
export const LAGOON = { id: 'lagune', kind: 'lagoon', side: 'left', s: 5882, length: 260, depth: 190, floors: 0, near: 19, close: 30 }

// Hôtel du yacht-club au nord, près du virage relevé (OpenStreetMap, way 1258744123 : environ 3 400 m², ~50 m à droite
// de s 2505, étages non renseignés). Volume nu, sans nom ni enseigne. 4 étages et teinte : jugement de Claude, photo et
// hauteur [À FOURNIR]. Dessin : `lowhotel`.
export const YACHT_HOTEL = { id: 'hotel-yacht-club', kind: 'lowhotel', side: 'right', s: 2505, length: 70, depth: 44, floors: 4, near: 18, close: 20 }

// Variante B : terrains vagues tout autour, sauf la corniche et la lagune déjà posées. Pièces de 60 à 150 m, des
// deux côtés ; profondeur 90 m (presque tous les immeubles de la ville sont à moins de 100 m de la piste), ou moins entre
// les deux branches, là où 90 m ne tient pas (profondeurs cherchées une fois pour toutes, de 90 à 24 m). `late` : posés
// après la ville, ils retirent les immeubles qu'ils touchent sans déplacer les tribunes ni les panneaux. Rien n'est
// dessiné dessus : le sol sableux du profil. Jugement de Claude d'après OpenStreetMap et la vue du ciel.
// [côté, s, profondeur, longueur, recul] : là où chaque pièce tient du premier coup (la recherche d'une place coûte
// cher au chargement du circuit).
const LOTS = [
  ['r', 0, 90, 150, 6], ['r', 156, 90, 150, 6], ['r', 350, 90, 150, 6], ['l', 300, 40, 75, 10], ['r', 482, 90, 132, 6],
  ['l', 400, 24, 114, 8], ['r', 750, 90, 150, 6], ['r', 958, 90, 150, 6], ['l', 918, 24, 96, 6], ['r', 1250, 90, 150, 6],
  ['r', 1382, 90, 150, 6], ['l', 1332, 40, 75, 9], ['l', 1550, 40, 75, 6], ['r', 1682, 90, 150, 6], ['l', 1626, 60, 114, 6],
  ['r', 1850, 90, 150, 6], ['l', 1806, 60, 132, 8], ['r', 2000, 90, 150, 6], ['l', 1938, 40, 75, 7], ['r', 2150, 90, 132, 6],
  ['l', 2132, 24, 150, 6], ['r', 2300, 90, 150, 6], ['l', 2274, 60, 114, 9], ['r', 2406, 90, 150, 6], ['r', 2588, 90, 116, 6],
  ['l', 3406, 24, 114, 9], ['l', 4550, 90, 96, 6], ['r', 4758, 90, 75, 6], ['l', 4662, 90, 96, 9], ['r', 4876, 90, 150, 6],
  ['l', 4818, 90, 114, 10], ['r', 5030, 90, 150, 6], ['l', 4950, 60, 114, 8], ['r', 5174, 90, 150, 6], ['l', 5068, 40, 75, 8],
  ['r', 5324, 90, 150, 9], ['l', 5350, 90, 75, 6], ['r', 5474, 90, 150, 6], ['l', 5424, 60, 61, 6], ['r', 5556, 90, 150, 6],
  ['r', 5712, 90, 150, 6], ['l', 5712, 40, 73, 6], ['r', 5874, 90, 150, 6], ['r', 5988, 90, 75, 6],
]
export const VACANT = LOTS.map(([side, s, depth, length, near]) => (
  { id: `terrain-${side === 'r' ? 'droite' : 'gauche'}-${s}`, kind: 'vacant', side: side === 'r' ? 'right' : 'left', s, length, depth, floors: 0, near, close: 10, late: true }
))

// Repères d'une variante. L'ordre compte : corniche et lagune d'abord (des faits), puis l'hôtel, puis les terrains.
export const landmarksOf = (variant) => [...CORNICHE, ...SEA_GAPS, LAGOON, YACHT_HOTEL, ...(variant === 'B' ? VACANT : [])]

const circuit = {
  key: '149', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'djeddah', // adresse d'essai : /garage?decor=djeddah
  name: 'Jeddah', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Saudi Arabia',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // La corniche : `urban` pour les murs de béton au ras de la piste (c'est ce que montre l'onboard) ; côté terre ce sont
  // surtout des terrains vagues (OpenStreetMap, vue du ciel) : voir VARIANT.
  setting: 'urban',
  live: false, // true seulement quand Dylan a validé le décor
  walls: { style: 'beton-rouge-blanc' }, // mur béton peint, grillage au-dessus (choix de Dylan du 2026-12-15, point 7.4)
  // Vibreurs (capacité commune du 2026-12-15) : vert et blanc (onboard pole 2025, voir `sources`). Teinte du vert :
  // jugement de Claude, à comparer aux photos.
  kerbs: ['#f2f2ee', '#1d7a46'],
  // Eau (capacité commune du 2026-12-15, lib/water.js) : la mer Rouge à droite du retour (s 2400 à 4700, « 20 à 170 m de
  // l'axe », en-tête de ce fichier), derrière la corniche (120 m de profondeur). Rive à 210 m (plus près, elle mordait sur quatre pièces de la corniche), 600 m de large : jugement de
  // Claude, la rive réelle se rapproche par endroits [À FOURNIR : contour]. La lagune reste le repère `lagune`.
  water: [{ id: 'mer-rouge', side: 'right', from: 2400, to: 4700, quay: 210, width: 600 }],
  // Nuit (capacité commune du 2026-12-15, lib/night.js) : course de nuit ; ciel « B, nuit pleine » (choix de Dylan du
  // 2026-12-09), mâts de projecteurs, fenêtres allumées. Vaut en essai (?decor=) tant que le circuit n'est pas `live`.
  night: true,
  // Tours de la corniche, verre vert d'eau, crème et blanc ; sol sableux. Teintes relevées à l'œil sur une photo de
  // Wikimedia Commons, lue seulement ; étages : jugement de Claude.
  palette: {
    walls: ['#4f8a8c', '#e3d9c3', '#f0ece2', '#7ea6a3', '#d5c7a8'],
    tall: ['#4f8a8c', '#e3d9c3', '#9bb7b4'],
    roofs: ['#8d8a85'],
    ground: { lush: '#d8ccb2', dry: '#c8b896' },
    style: 'tower', floors: [5, 18], tallest: 32, gables: 0,
  },
  landmarks: landmarksOf(VARIANT),
  sources: [
    { what: 'teintes des tours', where: 'Commons « Buildings in Jeddah Corniche - panoramio.jpg » (alimkasim)', licence: 'CC BY 3.0', used: 'lue seulement' },
    { what: 'abords du circuit vus du ciel', where: 'Commons « Jeddah Corniche Circuit viewed from above.png » (GéoFr11), provenance non vérifiée', licence: 'marquée CC0', used: 'lue seulement' },
    { what: 'côtés de la mer et de la lagune, bâtiments proches (aucun contour recopié)', where: 'OpenStreetMap, extrait Overpass du 2026-12-14 : way 1007989410 et voisins (`highway=raceway`), `natural=coastline`, relation 17098729 (lagune), way 1258744123 (hôtel du yacht-club), way 1244131504 (tour vers s 1905)', licence: 'ODbL', used: 'mesure de référence seulement (côtés, ordres de grandeur)' },
    { what: 'corniche au bord de la mer Rouge, 6,174 km, 27 virages', where: 'Wikipédia en « Jeddah Corniche Circuit »', licence: 'CC BY-SA 4.0', used: 'faits seulement' },
    { what: 'murs de béton rapprochés, vibreurs vert et blanc, course de nuit', where: 'onboard pole 2025 (Verstappen), https://www.youtube.com/watch?v=yArPBLg2ZKI ; docs/references/djeddah.md', licence: 'droits de la F1', used: 'regardée seulement' },
  ],
}

export default circuit
