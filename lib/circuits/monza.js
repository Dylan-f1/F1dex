// Décor de Monza. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 2 du 2026-12-15 : tribunes du
// circuit, bâtiment des stands, virages relevés en béton de l'anneau de vitesse, bois du parc. Hors `live` : à valider
// par Dylan (captures et page de choix dans design/2026-12-14/vague2/monza/).
//
// Méthode des positions (2026-12-15) : les tronçons OpenStreetMap du circuit routier (ways 19842206, 38168756,
// 179968220, 179968228, 179968229, 179968230, 179968234, 179968239, 179968242, 179968245) ont été recalés sur la ligne
// centrale MultiViewer du jeu (déplacement rigide avec symétrie, sans mise à l'échelle : écart médian 3,7 m, 9,7 m en
// moyenne sur la Parabolica, la plus mal recalée). Chaque objet OSM a ensuite été ramené à une abscisse `s`, un côté et
// une distance à l'axe. **Mesure seulement** : aucun contour OSM n'est recopié (Dylan a refusé la mention OSM le
// 2026-12-01) ; les emprises sont des rectangles posés par lib/landmarks.js, de la taille des rectangles englobants OSM.
//
// Hors ville, un repère reste à 25,4 m au moins de l'axe (demi-piste 6,5 m + dégagement le plus large 18,9 m,
// lib/landmarks.js). Plusieurs objets réels sont plus près (écart noté à chaque ligne, changement partagé demandé dans
// le rapport du 2026-12-15) : leur face avant recule jusqu'à cette limite, ou ils sont absents.

// Choix de Dylan du 2026-12-15 (`design/retours/boite.log`) : 1 B, 2 B, 3 A, 4 B. Le réglage d'essai `?monza=B` est retiré.
// 1. Feuillage du parc : 'fin-ete' (B, choisi : vert plus clair, quelques houppiers jaunis) ; l'autre : 'ete' (A, vert d'été
//    soutenu).
export const LEAVES = 'fin-ete'
// 2. Béton des virages relevés : 'patine' (B, choisi : béton gris sombre, taché) ; l'autre : 'clair' (A, béton lavé).
export const CONCRETE = 'patine'
// 3. Tribunes : 'foule' (A, choisi : gradins pleins, foule surtout rouge comme sur l'onboard) ; l'autre : 'vides'.
export const STANDS = 'foule'

// Anneau de vitesse (1955) : deux virages relevés en béton armé, rayons 318 m (nord) et 312 m (sud), pente jusqu'à 80 %
// (38° 40′) au milieu (Wikipédia it « Autodromo nazionale di Monza », section « Il dopoguerra »). Cercles ajustés sur
// les ways OSM recalés (nord : 19982933, 725687994, 725687995, 34404729, 34404730 ; sud : 19983025, 231256009,
// 1313098146) : rayons mesurés 319,8 et 311,2 m. Centre noté par rapport à la piste : `s` du point le plus proche,
// `across` écart à l'axe (positif à droite) ; angles `from`, `to` en degrés depuis la normale droite de la piste en ce
// point, sens trigonométrique du plan (x, z) du jeu. Lu par components/circuits/monza.js, qui ne dessine que ce qui tombe
// dans les emprises `banking` ci-dessous. Largeur roulable 12 m, hauteur du bord extérieur, pente moyenne et structure
// dessous : jugement de Claude, relevé [À FOURNIR] (aucune source libre lue ne les donne).
export const BANKINGS = {
  nord: { s: 3883, across: 6.4, radius: 319.8, from: -40, to: 146 },
  sud: { s: 5025.5, across: -47.4, radius: 311.2, from: -186, to: 0 },
}
export const BANKING = { width: 12, inside: 8, outside: 9, rise: 6.5 }

const stand = (id, side, s, length, depth, near, extra = {}) => ({ id, kind: 'tribune', side, s, length, depth, near, close: 6, floors: 0, ...extra })

export const STAND_LANDMARKS = [
  // Ligne droite des stands. Tribunes (OSM, rectangles englobants, distances à l'axe) :
  // Laterale Destra (way 34404645), à gauche de s 45 à 262, 23 à 49 m : face reculée de 2,4 m.
  stand('laterale-destra', 'left', 153, 210, 24, 0, { roof: true }),
  // Centrale (way 193647796), à gauche de s 280 à 348, 24 à 50 m. Toit : jugement de Claude, photo [À FOURNIR].
  stand('centrale', 'left', 314, 68, 25, 0, { roof: true }),
  // Laterale Sinistra (way 193647795), à gauche de s 360 à 435, 19 à 43 m : face reculée de 6,4 m.
  stand('laterale-sinistra', 'left', 398, 74, 18, 0),
  // Bâtiment des stands (« Palazzina Box », way 34404652) : à droite de s 12 à 242, 21 à 51 m (230 × 25 m environ). Le jeu
  // pose déjà au bord de la voie un bâtiment générique de 10 m (lib/pit-lane.js, de 18 à 28 m de l'axe) : ce repère n'en
  // est que l'arrière, sans le chevaucher (testé). Deux niveaux, terrasse et podium sur le toit : jugement de Claude,
  // photo [À FOURNIR]. Le vrai podium avance au-dessus de la piste : changement partagé (repère qui enjambe la piste).
  { id: 'palazzina', kind: 'palazzina', side: 'right', s: 127, length: 224, depth: 20, near: 6, close: 4, floors: 3 },
  // Tribunes « Alta Velocità » (ways 231026018 et 231026024), à droite de s 658 à 843, 24 à 55 m, entre la ligne droite
  // et l'anneau.
  stand('alta-velocita-1', 'right', 703, 88, 14, 0),
  stand('alta-velocita-2', 'right', 798, 88, 26, 2),
  // Prima Variante Esterna (way 231026019), à gauche de s 913 à 1118, 19 à 73 m, autour de la première chicane : un seul
  // rectangle, face reculée de 6,4 m ; profondeur 30 m (jugement de Claude, le rectangle OSM englobe un plan coudé).
  stand('prima-variante', 'left', 1015, 140, 30, 0, { roof: true }),
  // Sortie d'Ascari (ways 194457688, 194457680), à droite, 25 à 37 m.
  stand('uscita-ascari-a', 'right', 4251, 48, 10, 2),
  stand('uscita-ascari-b', 'right', 4300, 30, 10, 0),
  // Ascari Uno et Due (ways 194457685, 194457674), à droite, 49 à 79 m.
  stand('ascari-uno', 'right', 4093, 21, 18, 24),
  stand('ascari-due', 'right', 3995, 31, 9, 47),
  // Parabolica (way 179794158), à gauche de s 5073 à 5136, 8 à 51 m : seule la partie au-delà de 25,4 m tient. Les
  // tribunes « Laterale Parabolica » (9 à 25 m) et « Parabolica interna » (14 à 30 m) sont trop près : absentes.
  stand('parabolica', 'left', 5100, 60, 24, 0),
  // Vedano (way 231026020), à gauche de s 5571 à 5713, 30 à 55 m.
  stand('vedano', 'left', 5642, 140, 24, 4, { roof: true }),
]

// Emprises de l'anneau : tronçons de l'arc qui tiennent à 25,4 m de la piste, chacun dans un rectangle aligné sur la piste
// (seule forme que lib/landmarks.js sait poser), à 3 m au moins du voisin. Calculées le 2026-12-15 par un script de
// session (hors dépôt) qui suit l'arc et agrandit chaque rectangle tant qu'il reste libre. Ce qui manque, en degrés de
// l'arc : nord -40 à -27 (ligne droite, à 17 à 25 m de l'axe), -21 à -8 (première chicane), 89 à 99 (le pont au-dessus
// du Serraglio, à 5 à 17 m de l'axe : changement partagé), et des joints de 2 à 12° entre deux emprises.
// `woods` : part de l'emprise que OSM marque en forêt (mêmes ways et relations que les bois ci-dessous, grille de 96 points
// par emprise, 2026-12-15) ; le dessin y plante des feuillus en dehors de l'anneau, à cette densité.
const bank = (id, side, s, length, depth, near, woods) => ({ id, kind: 'banking', side, s, length, depth, near, close: 2, floors: 0, woods })
export const BANKING_LANDMARKS = [
  bank('anneau-nord-1', 'right', 873, 39, 29, 3, 0), // arc -26,6 à -20,6°
  bank('anneau-nord-2', 'right', 978, 174, 141, 1, 0.85), // -8,3 à 20,2°
  bank('anneau-nord-3', 'right', 1010, 46, 163, 159, 0.56), // 22,4 à 50,8°
  bank('anneau-nord-4', 'right', 3595, 90, 153, 33, 0.36), // 54,6 à 83,1°
  bank('anneau-nord-5', 'right', 3565, 23, 28, 1, 0), // 84,7 à 89° (culée avant le pont)
  bank('anneau-nord-6', 'left', 3590, 75, 156, 1, 0.32), // 99,2 à 127,7° (après le pont)
  bank('anneau-nord-7', 'left', 3660, 73, 72, 161, 0.18), // 131,5 à 146°
  bank('anneau-sud-1', 'left', 5051, 170, 37, 305, 0.51), // -186 à -156,7°
  bank('anneau-sud-2', 'left', 5116, 207, 62, 249, 0.62), // -152,9 à -123,6°
  bank('anneau-sud-3', 'left', 5191, 434, 31, 153, 0.09), // -114,2 à -84,9°
  bank('anneau-sud-4', 'left', 5198, 49, 36, 112, 0.34), // -73,3 à -65,6°
  bank('anneau-sud-5', 'left', 5281, 281, 45, 44, 0.42), // -62,8 à -33,5°
  bank('anneau-sud-6', 'left', 5393, 170, 35, 1, 0.4), // -24,1 à -7° (au plus près de la Parabolica)
]

// Bois du parc : là où OSM marque de la forêt (landuse=forest et relations de bois, voir `sources`) entre 32 et 50 m de
// l'axe, d'un côté de la piste, sur au moins 40 m. Tronçons relevés tous les 20 m (abscisses) :
// à droite 480-560, 620-780, 1000-2120, 2260-3300, 3380-3540, 3580-3920, 4680-4920, 5140-5381, 5481-5641 ;
// à gauche 720-900, 1200-1480, 1520-1620, 1880-2200, 2440-2560, 2880-3540, 5180-5361, 5441-5541.
// Découpés en emprises d'environ 110 m, profondes de 70 m (lisière à 25,4 m de l'axe : en vrai, les arbres viennent
// souvent plus près, jusqu'à la glissière dans les Lesmo et au Serraglio ; changement partagé). Essences, hauteurs et
// densité : jugement de Claude d'après l'onboard (feuillus hauts et serrés), relevé [À FOURNIR]. Cinq tronçons sans place
// (s 700 à droite, déjà pris par les tribunes Alta Velocità ; 2549, 2896, 5321 à droite et 5316 à gauche, trop près
// d'un autre repère ou de la piste) sont retirés.
const WOODS = {
  right: [[520, 76], [1056, 108], [1168, 108], [1280, 108], [1392, 108], [1504, 108], [1616, 108], [1728, 108], [1840, 108], [1952, 108], [2064, 108], [2318, 112], [2433, 112], [2664, 112], [2780, 112], [3011, 112], [3127, 112], [3242, 112], [3460, 156], [3637, 109], [3750, 109], [3863, 109], [4740, 116], [4860, 116], [5200, 116], [5561, 156]],
  left: [[765, 86], [855, 86], [1270, 136], [1410, 136], [1570, 96], [1933, 103], [2040, 103], [2147, 103], [2500, 116], [2935, 106], [3045, 106], [3155, 106], [3265, 106], [3375, 106], [3485, 106], [5225, 86], [5491, 96]],
}
export const WOOD_LANDMARKS = Object.entries(WOODS).flatMap(([side, list]) => list.map(([s, length]) => ({ id: `bois-${side === 'right' ? 'd' : 'g'}-${s}`, kind: 'bois', side, s, length, depth: 70, near: 0, close: 12, floors: 0 })))

// Pont de l'anneau nord au-dessus de la route du Serraglio (choix de Dylan du 2026-12-15, point 4 B : « il manque l'anneau »).
// Position : le cercle de l'anneau nord (BANKINGS.nord) coupe la piste du jeu presque à angle droit à s 3563, à 94° de l'arc
// (mesuré le 2026-12-16 sur le tracé du jeu : l'anneau passe à 0,8 m de l'axe à 94°, à 22,8 m à 90° et à 21,8 m à 98°) ; le pont
// OSM 34404729 est au même endroit (s ≈ 3563, relevé du 2026-12-15). Le sol du jeu y est plat (3,2 à 3,9 m, piste à 3,4 m).
// `from` et `to` : arc, en degrés, où le dessin remplace la dalle posée au sol par un tablier épais (il couvre aussi le trou
// de 9 m que les emprises de dalle laissent entre 83° et 85°) ; `span` : demi-portée libre en m de part et d'autre de `mid`, au-delà le
// tablier repose sur un remblai plein ; `ramp` : arc en degrés sur lequel l'anneau monte (remblai) avant et après, pour que le
// tablier soit plus haut que la piste ; `clearance` :
// m sous le tablier au-dessus de la piste (7 m, comme la passerelle publicitaire de lib/ad-slots.js, pour que la caméra de
// poursuite passe) ; `deck` : épaisseur du tablier. **Chiffres de jugement de Claude** : hauteur réelle du pont, portée et piles
// [À FOURNIR] (aucune source libre lue ne les donne), à valider par Dylan sur capture.
export const BRIDGE = { s: 3563, mid: 94.1, from: 81, to: 101.2, ramp: 20, span: 30, clearance: 7, deck: 1.8, pierAt: 22 }
// Emprise « au-dessus de la piste » (`over`, lib/landmarks.js) : 20 m le long de la piste (largeur de l'anneau, 12 m, et ses
// murs), 56 m en travers (portée entre les têtes de pont). Pas solide : la voiture passe dessous.
const BRIDGE_LANDMARK = { id: 'pont-anneau', kind: 'pont', over: { s: BRIDGE.s, length: 20, depth: 56 }, floors: 0 }

const circuit = {
  key: '39', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'monza', // adresse d'essai : /garage?decor=monza
  name: 'Monza', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Italy',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Parc royal boisé. Monza est plat (relief du jeu : 0 à 12,4 m sur le tour) : « collines boisées » ne lui va pas ;
  // un cadre `park` ou une forêt plate est proposé dans le rapport du 2026-12-15 (pas changé ici).
  setting: 'forest',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // pas de ville
  // Repères. L'ordre compte (chacun tient compte des précédents) : tribunes et stands d'abord, puis les tronçons de
  // l'anneau, puis les bois, qui prennent la place qui reste. Le pont est le dernier : il n'a pas besoin de place libre
  // (il enjambe la piste) et rien d'autre ne bouge à cause de lui.
  landmarks: [...STAND_LANDMARKS, ...BANKING_LANDMARKS, ...WOOD_LANDMARKS, BRIDGE_LANDMARK],
  sources: [
    { what: 'recalage du circuit et positions (tribunes, stands, anneau, bois)', where: 'OpenStreetMap (API 0.6, boîte 9.275,45.610,9.298,45.635, lue le 2026-12-15) : ways cités en commentaire ; bois : landuse=forest et relations 3098357, 3098364, 3098402, 3100219, 3100229, 3100252, 3115113, 3302057, 3307584', licence: 'ODbL', used: 'mesure seulement (abscisse, côté, distance, rayon), rien de recopié' },
    { what: 'anneau de vitesse : année, longueur, rayons, pente, béton armé', where: 'Wikipédia it « Autodromo nazionale di Monza » (Il dopoguerra) ; Wikipédia en « Monza Circuit »', licence: 'CC BY-SA 4.0', used: 'faits seulement' },
    { what: 'position du circuit', where: 'Wikidata Q171417', licence: 'CC0', used: 'contrôle de la boîte OSM' },
    { what: 'arbres, glissières, tribunes, foule, stands, lumière', where: 'onboard pole 2025 (chaîne Formula 1, youtube.com/watch?v=wgZdpFRpZCs), voir docs/references/monza.md', licence: 'droits réservés', used: 'regardé seulement' },
  ],
}

export default circuit
