// Décor de Silverstone. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 2 du 2026-12-15 : le Wing, l'hôtel,
// les tribunes réelles, les anciens stands du National, le clubhouse, des hangars du parc d'activités, les bois et les
// haies du Northamptonshire. Hors `live` : à valider par Dylan (captures et page de choix dans
// design/2026-12-14/vague2/silverstone/).
//
// Méthode de placement (2026-12-15, comme Las Vegas) : le tracé OpenStreetMap du Grand Prix (relation 51160 « Silverstone
// Grand Prix », ODbL, lu seulement) a été recalé sur la ligne centrale MultiViewer du jeu (similitude : échelle 0,994,
// miroir, 3,5 m d'écart moyen, 9,9 m au pire). Le tour du jeu fait 5 823 m, le vrai 5 891 m (Wikipédia en). Pour chaque
// objet OSM : abscisse `s` du point de piste le plus proche de son centre, côté, distance du centre à l'axe, rectangle
// englobant le long et en travers de la piste, profondeur moyenne = surface / longueur. Les centres et les rectangles
// englobants arrondis des repères sont donc tirés d'OSM (ODbL), comme à Las Vegas ; aucun contour n'est copié. La mention
// d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01, docs/references/README.md) : à régler avant
// `live`. Outil :
// design/2026-12-14/vague2/silverstone/outils/osm-recalage.mjs (ignoré par git).
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai
// objet est plus près (le Wing, les anciens stands), il est reculé : écart noté en commentaire, jugement de Claude.
// Silverstone tourne dans le sens des aiguilles d'une montre : l'extérieur du circuit est à gauche.
//
// Aucun nom n'est affiché dans le jeu ; les noms (tribunes, hôtel) ne servent qu'à retrouver la source. Aucune enseigne.
// `height` (m), `roof` et `levels` sont lus par le dessin (components/circuits/silverstone.js).

// Tribune réelle (OSM `building=grandstand`, ou bâtiment nommé comme une tribune). `roof` : toit d'après OSM
// (`roof:shape=skillion`) ; ailleurs OSM ne dit rien, voir ROOFS dans components/circuits/silverstone.js.
const stand = (id, s, side, length, depth, near, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near, close: 12, floors: 0, ...extra })
// Bois (OSM `natural=wood`) : rectangle du cœur du bois, plus petit que l'englobant (contours irréguliers).
const wood = (id, s, length, depth, near) => ({ id, kind: 'wood', side: 'left', s, length, depth, near, close: 30, floors: 0 })
// Haie (OSM `barrier=hedge`) : bande de 12 m (la haie au milieu, la couronne des arbres de haie de part et d'autre), posée le long de la piste (l'orientation réelle varie : jugement).
const hedge = (id, s, side, length, near) => ({ id, kind: 'hedge', side, s, length, depth: 12, near: near - 4, close: 20, floors: 0 })

const circuit = {
  key: '2', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'silverstone', // adresse d'essai : /garage?decor=silverstone
  name: 'Silverstone', // nom OpenF1 (lib/season-snapshot.js)
  country: 'United Kingdom',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Ancien aérodrome (RAF Silverstone, 1943-1946/47), terrain plat et ouvert (onboard 2025).
  setting: 'plain',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // Arbres (capacité commune du 2026-12-15, docs/CIRCUITS.md) : ancien aérodrome ouvert, peu d'arbres et presque pas de
  // résineux (onboard 2025, docs/references/silverstone.md) ; haies et tribunes réelles sont des repères. Moitié moins
  // d'arbres génériques, un sur dix résineux, et les arbres s'approchent des repères à 6 m de leur emprise.
  // Proportions : jugement de Claude, à valider par Dylan.
  trees: { density: 0.5, conifers: 0.1, landmarkGap: 6 },
  // Tribunes (capacité commune du 2026-12-15) : les vraies tribunes sont des repères (`stand`, d'après OSM) ; les tribunes
  // génériques du jeu et leurs bâches sont retirées en essai. Public sur les vraies tribunes : pas encore (changement
  // partagé à venir).
  stands: false,
  // L'ordre compte : chaque repère est posé en tenant compte des précédents.
  landmarks: [
    // --- Ligne droite Hamilton (départ, s 0) ---
    // Le Wing : OSM way 227332429 « Silverstone Wing », `building:levels=3`, `height=30`, 377 × 39 m (englobant),
    // 26 m de large en moyenne, centre à 41 m à droite de s 128. Dans la réalité il abrite les garages, face à la voie des
    // stands ; le jeu pose déjà au bord de la voie un bâtiment des stands générique (19,2 à 29,2 m de l'axe, s 90 à 230,
    // lib/pit-lane.js) : le Wing est posé juste derrière, façade à 31,4 m (vraie façade vers 22 m), sans le chevaucher
    // (testé). Profil du toit, façade, teintes : jugement de Claude, photo et coupe [À FOURNIR].
    { id: 'wing', kind: 'wing', side: 'right', s: 128, length: 377, depth: 26, near: 6, close: 10, floors: 3, height: 30, pitMargin: 6 },
    // Hôtel : OSM way 227342443 (`building=hotel`, 6 niveaux, toit plat), 123 × 19 m, à 47 m à gauche de s 109.
    // Hauteur 6 × 3,3 m (jugement). Façade et teintes : jugement de Claude, photo [À FOURNIR].
    { id: 'hotel', kind: 'hotel', side: 'left', s: 112, length: 123, depth: 19, near: 12, close: 12, floors: 6, levels: 6 },
    // Tribune « Hamilton Straight A » : OSM way 1387956625, toit en appentis (`roof:shape=skillion`), 95 × 18 m, à 41 m à
    // gauche de s 8.
    stand('tribune-hamilton', 8, 'left', 90, 18, 6, { roof: 'skillion' }),

    // --- Abbey, Farm, Village (s 350 à 900) ---
    // « Abbey » : OSM way 227342458, 141 × 16 m, à 39 m à gauche de s 347.
    stand('tribune-abbey', 347, 'left', 140, 16, 5),
    // « International Paddock » : OSM way 227342495, 103 × 12 m, à 60 m à droite de s 563.
    stand('tribune-paddock-international', 563, 'right', 100, 12, 28),
    // « Farm Curve » : OSM way 227342449, courbe (englobant 151 × 85 m, 1 806 m²) ; posée droite, 120 × 14 m, plus près
    // que son centre (68 m), qui est tiré vers l'intérieur de la courbe : jugement.
    stand('tribune-farm', 752, 'left', 120, 14, 25),
    // « Village A » : OSM way 227342451 (bâtiment nommé comme une tribune), 79 × 12 m, à 43 m à gauche de s 845.
    stand('tribune-village', 845, 'left', 79, 12, 11),

    // --- Wellington, Brooklands, Luffield (s 1600 à 2300) ---
    // « Wellington » : OSM way 804928143, 41 × 10 m, à 32 m à droite de s 1689.
    stand('tribune-wellington', 1689, 'right', 41, 10, 1),
    // « Jim Clark » : OSM way 360603859, 34 × 13 m, à 48 m à droite de s 1909.
    stand('tribune-jim-clark', 1909, 'right', 34, 13, 16),
    // « Luffield Corner » : OSM way 1560504709, 126 × 16 m, à 70 m à gauche de s 2178.
    stand('tribune-luffield-virage', 2178, 'left', 120, 16, 36),
    // « Luffield » : OSM way 227342456, 172 × 16 m, à 43 m à gauche de s 2278.
    stand('tribune-luffield', 2278, 'left', 170, 16, 9),

    // --- Woodcote, ligne droite du National (s 2400 à 2900) ---
    // « Woodcote A » : OSM way 227342450, 128 × 19 m, à 45 m à gauche de s 2418.
    stand('tribune-woodcote-a', 2418, 'left', 125, 19, 10),
    // « Woodcote B » : OSM way 227342459, 90 × 18 m, à 63 m à gauche de s 2523.
    stand('tribune-woodcote-b', 2523, 'left', 90, 18, 28),
    // « National Pit Straight » : OSM way 227342452, 95 × 12 m, à 65 m à gauche de s 2648.
    stand('tribune-national', 2648, 'left', 95, 12, 33),
    // Clubhouse : OSM way 360603862 « BRDC Clubhouse », 20 × 25 m, à 56 m à droite de s 2498. Deux niveaux, toit plat :
    // jugement de Claude, photo [À FOURNIR].
    { id: 'clubhouse', kind: 'pavilion', side: 'right', s: 2498, length: 22, depth: 25, near: 18, close: 12, floors: 2, levels: 2 },
    // Anciens stands du National : OSM ways 4859937 et 4859939 (`building=garages`), 119 × 18 m et 124 × 17 m, à 35 et
    // 36 m à droite de s 2773 et s 2883. Reculés de 0 à 2 m pour rester derrière le dégagement. Hauteur 5 m : jugement.
    { id: 'garages-national-1', kind: 'garages', side: 'right', s: 2773, length: 119, depth: 18, near: 1, close: 12, floors: 1 },
    { id: 'garages-national-2', kind: 'garages', side: 'right', s: 2883, length: 124, depth: 17, near: 2, close: 12, floors: 1 },

    // --- Copse (s 3000 à 3200) ---
    // « Copse A », « Copse C », « Copse D » : OSM ways 227342440 (73 × 10 m, à 64 m de s 3035), 227342444 (69 × 11 m, à
    // 89 m de s 3133), 1560504713 (41 × 14 m, à 69 m de s 3201), toutes à gauche. « Copse B » (way 227342441, entre A et
    // C) n'est pas posée : elle chevauchait les deux une fois redressées.
    stand('tribune-copse-a', 3035, 'left', 73, 10, 33),
    stand('tribune-copse-c', 3133, 'left', 69, 11, 58),
    stand('tribune-copse-d', 3201, 'left', 41, 14, 36),

    // --- Maggotts, Becketts, Chapel (s 3600 à 4100) ---
    // « Becketts » : OSM way 227342446, toit en appentis, 200 × 18 m, à 92 m à gauche de s 3907.
    stand('tribune-becketts', 3907, 'left', 200, 18, 57, { roof: 'skillion' }),
    // « Chapel » : OSM way 1430486596, 87 × 12 m, à 63 m à gauche de s 4068.
    stand('tribune-chapel', 4068, 'left', 87, 12, 31),

    // --- Stowe, Vale, Club (s 4900 à 5700) ---
    // « Stowe A » et « Stowe B » : OSM ways 227342460 (98 × 16 m, à 58 m de s 4942) et 227342442 (73 × 15 m, à 85 m de
    // s 5006), à gauche. « Stowe C » (way 227342461) chevauchait B une fois redressée : pas posée.
    stand('tribune-stowe-a', 4942, 'left', 98, 16, 24),
    stand('tribune-stowe-b', 5006, 'left', 73, 15, 52),
    // « Vale » : OSM way 227342453, 150 × 17 m, à 122 m à gauche de s 5360.
    stand('tribune-vale', 5360, 'left', 150, 17, 88),
    // « Club A » et « Club B » : OSM ways 227342445 (44 × 13 m, à 50 m de s 5566) et 227342448 (168 × 19 m, à 53 m de
    // s 5659), à gauche.
    stand('tribune-club-a', 5566, 'left', 44, 13, 18),
    stand('tribune-club-b', 5659, 'left', 165, 19, 18),
    // Hangars du parc d'activités, derrière Club : OSM ways 1120614881 (≈ 63 × 45 m, à 168 m de s 5668), 1120614877
    // (≈ 76 × 35 m, à 216 m de s 5741), 1120614876 (≈ 82 × 41 m, à 378 m de s 5757), à gauche, sans nom ni hauteur.
    // Hauteur 9 m, bardage, toit à faible pente : jugement de Claude, photo [À FOURNIR].
    { id: 'hangar-parc-1', kind: 'shed', side: 'left', s: 5668, length: 63, depth: 45, near: 120, close: 20, floors: 2, height: 9 },
    { id: 'hangar-parc-2', kind: 'shed', side: 'left', s: 5741, length: 76, depth: 35, near: 173, close: 20, floors: 2, height: 9 },
    { id: 'hangar-parc-3', kind: 'shed', side: 'left', s: 5757, length: 82, depth: 41, near: 332, close: 20, floors: 2, height: 9 },
    // Musée : OSM way 437429280 « Silverstone Museum », 3 800 m², englobant 77 × 108 m, à 158 m à gauche de s 2163. Ni
    // hauteur ni niveaux dans OSM, la page Wikipédia n'a pas pu être lue (404) : volume bas à toit plat, 100 × 38 m, 10 m
    // de haut, jugement de Claude, photo [À FOURNIR]. Aucun hangar de l'aérodrome n'est dessiné faute de source.
    { id: 'musee', kind: 'shed', side: 'left', s: 2163, length: 100, depth: 38, near: 113, close: 20, floors: 2, height: 10, roof: 'flat' },

    // --- Bois (natural=wood), tous à l'extérieur, à gauche ---
    // OSM way 605934889 « Chapel Copse » : 13,8 ha, englobant 510 × 469 m, centre à 238 m de s 3344. Cœur de 380 × 300 m.
    wood('bois-chapel', 3344, 380, 300, 60),
    // OSM way 605934888 « Hick's Copse » : 7,8 ha, englobant 396 × 500 m, centre à 496 m de s 3053. Cœur de 260 × 220 m.
    wood('bois-hicks', 3053, 260, 220, 360),
    // OSM way 4305887 (sans nom) : 4,6 ha, englobant 373 × 335 m, centre à 299 m de s 2598. Cœur de 200 × 200 m.
    wood('bois-woodcote', 2598, 200, 200, 175),
    // « Cheese Copse » (19 ha, à 568 m de s 3148) et « Foxhole Copse » (à 885 m de s 3040) chevauchent Hick's Copse une
    // fois redressés, ou sont au-delà de ce que le jeu dessine : pas posés.

    // --- Haies (barrier=hedge) les plus proches de la piste ---
    // OSM ways 605934912 (227 m, à 125 m à gauche de s 2442), 981926481 (141 m, à 147 m à gauche de s 3125),
    // 359146647 (70 m, à 187 m à gauche de s 494), 4860216 (59 m, à 140 m à gauche de s 4043), 605927355 (54 m, à 152 m à
    // droite de s 1671). Arbres isolés dans la haie (chênes des haies anglaises) : jugement de Claude, espèce à confirmer.
    hedge('haie-woodcote', 2442, 'left', 220, 97),
    hedge('haie-copse', 3125, 'left', 140, 118),
    hedge('haie-abbey', 494, 'left', 70, 159),
    hedge('haie-chapel', 4043, 'left', 59, 111),
    hedge('haie-wellington', 1671, 'right', 54, 124),
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 2) : bâtiment des stands propre au circuit
  // (le Wing à la place du bâtiment générique), passerelles et ponts au-dessus de la piste (s 118, s 1596, s 4447), cadre
  // `plain` sans pins (herbe rase, haies, bosquets de feuillus), tribunes génériques retirées quand les vraies sont posées,
  // dégagements d'asphalte peints (vert, bleu, mauve), ciel couvert.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 51160 « Silverstone Grand Prix » (lu le 2026-12-15, API 0.6)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (3,5 m d’écart moyen)' },
    { what: 'Wing, hôtel, tribunes, clubhouse, anciens stands, hangars, musée', where: 'OpenStreetMap, ways 227332429, 227342443, 1387956625, 227342458, 227342495, 227342449, 227342451, 804928143, 360603859, 1560504709, 227342456, 227342450, 227342459, 227342452, 360603862, 4859937, 4859939, 227342440, 227342444, 1560504713, 227342446, 1430486596, 227342460, 227342442, 227342453, 227342445, 227342448, 1120614881, 1120614877, 1120614876, 437429280', licence: 'ODbL', used: 'centres et rectangles englobants arrondis repris dans le jeu (attribution à trancher par Dylan), niveaux et hauteurs (`building:levels`, `height`), toits (`roof:shape`)' },
    { what: 'bois et haies', where: 'OpenStreetMap, ways 605934889, 605934888, 4305887, 605934912, 981926481, 359146647, 4860216, 605927355', licence: 'ODbL', used: 'centres, surfaces et longueurs repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'longueur du tour, ancien aérodrome, comtés', where: 'Wikipédia en « Silverstone Circuit » et « RAF Silverstone »', licence: 'CC BY-SA 4.0', used: 'faits seulement (5,891 km ; RAF Silverstone 1943-1946/47 ; Northamptonshire et Buckinghamshire)' },
    { what: 'ambiance (terrain plat, dégagements, tribunes basses, rideaux d’arbres au loin, ciel couvert)', where: 'onboard pole 2025 (Verstappen), chaîne Formula 1, https://www.youtube.com/watch?v=ooeujTa2-k8', licence: 'droits réservés', used: 'regardé seulement' },
  ],
}

export default circuit
