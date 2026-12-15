// Décor de Zandvoort. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 3 du 2026-12-15 : le bâtiment des
// stands et la tribune principale (les deux seuls bâtiments du circuit connus d'OpenStreetMap), les tribunes provisoires
// du Grand Prix (ligne droite, Tarzan, épingle du virage 10, Arena du virage 12), et surtout les dunes d'oyats et de
// broussailles tout autour de la piste, avec au sud le bord du village (Santhorst, hôtel). Hors `live` : à valider par
// Dylan (captures et page de choix dans design/2026-12-15/vague3/zandvoort/).
//
// Méthode de placement (2026-12-15, comme Spa et Silverstone) : le tracé OpenStreetMap du Grand Prix (relation 13545573
// « Grand Prix Formule 1 van Nederland », ODbL, lu seulement, extrait de la boîte 4.515,52.376,4.560,52.400 par l'API 0.6)
// a été recalé sur la ligne centrale MultiViewer du jeu (similitude : échelle 0,996, miroir, 2,4 m d'écart moyen, 7,5 m
// au pire). Le tour du jeu fait 4 218 m, le vrai 4 259 m (Wikipédia en, « Circuit Zandvoort »). Pour chaque objet OSM :
// abscisse `s` du point de piste le plus proche de son centre, côté, distance du centre à l'axe, rectangle englobant le
// long et en travers de la piste. OSM sert de **mesure seulement** : aucun contour n'est copié, seuls des centres et des
// rectangles arrondis sont repris. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outil : design/2026-12-15/vague3/zandvoort/outils/osm-recalage.mjs
// (ignoré par git), relevé complet dans osm-releve.txt à côté.
//
// Virages MultiViewer sur la piste du jeu (s, côté intérieur) : 1 Tarzan 361 (droite), 2 Gerlach 668, 3 Hugenholtz 828
// (gauche, relevé), 4 Hunserug 1039, 5 1232, 6 Slotemaker 1395, 7 Scheivlak 1686, 8 Masters 2006, 9 2227, 10 2484
// (intérieur à gauche), 11 et 12 Hans Ernst 3066 et 3153 (intérieur du 12 à gauche), 13 3454, 14 Arie Luyendyk 3738
// (droite, relevé). Noms : Wikipédia en. Abscisses tirées des positions MultiViewer (outils/virages.mjs), côtés du centre
// de courbure (outils/cotes.mjs). Dans le jeu, l'intérieur du circuit (stands, paddock) est à droite ; la mer et la
// réserve de dunes du Kraansvlak sont à gauche, le village au sud, à gauche du virage 14.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai
// objet est plus près (stands, tribune principale, dunes qui montent au ras des clôtures), il est reculé : écart noté.
//
// Aucun nom n'est affiché dans le jeu ; les noms servent à retrouver la source. Aucune enseigne, aucune marque.
// `height` (m), `roof`, `levels` sont lus par le dessin (components/circuits/zandvoort.js).

// Tribune provisoire du Grand Prix (échafaudage, gradins, foule) : absente d'OSM. Position d'après les guides de
// billetterie et l'onboard 2025 (voir chaque ligne) ; taille et hauteur : jugement de Claude, plan coté [À FOURNIR].
const stand = (id, s, side, length, depth, near, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near, close: 14, floors: 0, ...extra })
// Bloc de dunes (OSM `natural=scrub`, `natural=sand`, `landuse=grass` entre deux dunes, réserve du Kraansvlak, ou dune
// vue sur l'onboard) : rectangle droit le long de la piste, plus court dans les virages (un rectangle droit ne suit pas la
// courbe). Relief, oyats et broussailles sont dessinés dans l'emprise ; hauteur : DUNES dans
// components/circuits/zandvoort.js (jugement).
const dune = (id, s, side, length, depth, near, close = 30) => ({ id, kind: 'dune', side, s, length, depth, near, close, floors: 0 })

const circuit = {
  key: '55', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'zandvoort', // adresse d'essai : /garage?decor=zandvoort
  name: 'Zandvoort', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Netherlands',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Dunes : le circuit est « dans les dunes au nord de Zandvoort, près de la côte de la mer du Nord » (Wikipédia en).
  // `plain` garde l'herbe et les pins génériques entre les dunes : un cadre « dunes » est demandé en changement partagé.
  setting: 'plain',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Bâtiments et tribunes d'abord, dunes ensuite.
  landmarks: [
    // --- Ligne droite des stands (s −300 à 250) ---
    // Bâtiment des stands : OSM way 52473177 « Pitgebouw », 186 × 29 m (englobant), 4 000 m², centre à 26 m à droite de
    // s 105 ; vraie façade vers 11 m de l'axe. Le jeu pose déjà au bord de la voie un bâtiment des stands générique (19 à
    // 29 m de l'axe, s −70 à 150, lib/pit-lane.js) : le vrai est posé juste derrière, façade à 31,4 m, sans le chevaucher
    // (testé). Niveaux et hauteur absents d'OSM ; l'onboard (t 6, t 14) montre des garages surmontés d'étages vitrés :
    // 3 niveaux, 14 m, jugement de Claude, coupe [À FOURNIR]. Posé 166 × 17 m, centré à s 115 : derrière le bâtiment
    // générique (façade à 33,4 m : la ligne droite tourne un peu, les deux rectangles droits divergent), l'infield ne laisse que 28 m (un autre tronçon passe derrière au bout côté départ, mesuré).
    { id: 'stands', kind: 'pits', side: 'right', s: 115, length: 166, depth: 17, near: 8, close: 6, floors: 3, height: 14, pitMargin: 6 },
    // Tribune principale : OSM way 52473180 « Hoofdtribune » (`building=grandstand`, `building:use=main_viewing_box`,
    // construite en 2002), 77 × 29 m, centre à 35 m à gauche de s 4189 (29 m avant la ligne) ; vraie façade vers 20 m,
    // reculée de 5 m pour rester derrière le dégagement. Couverte : jugement (les guides de billetterie se contredisent sur
    // la tribune couverte), photo [À FOURNIR].
    stand('tribune-principale', -29, 'left', 77, 29, 2, { roof: 'cover', height: 14 }),
    // « Pit Grandstand » : en face des garages, au milieu de la ligne droite (guide p1travel) ; l'onboard t 6 la montre à
    // gauche, haute, juste après la tribune principale. 110 × 30 m, 16 m : jugement.
    stand('tribune-stands', 90, 'left', 110, 30, 2, { height: 16 }),
    // « Tarzan-In » : à l'extérieur, le long de la ligne droite, au freinage du virage 1, la Pit Grandstand juste à côté ;
    // sans toit, 42 rangs, le premier au niveau du haut du grillage (guide oversteer48). 42 rangs de 0,8 m : 34 m de
    // profondeur ; longueur et hauteur (20 m) : jugement.
    stand('tribune-tarzan-in', 230, 'left', 100, 34, 2, { height: 20, raised: 3 }),

    // --- Tarzan (virage 1, s 361) ---
    // Tribune à l'extérieur de Tarzan, en haut de la dune, écran au-dessus (onboard t 10 ; écran non dessiné : pas d'écran
    // allumé). L'extérieur de Tarzan est à gauche. 120 × 26 m, sur la dune à 12 m derrière le dégagement : jugement.
    stand('tribune-tarzan', 395, 'left', 120, 26, 12, { height: 15, raised: 4 }),

    // --- Bâtiments de l'intérieur ---
    // OSM way 906789793 (`building=yes`, construit en 2007), 75 × 51 m (1 544 m²), centre à 40 m à droite de s 1095 ;
    // usage inconnu [À FOURNIR]. Volume nu à toit plat, 7 m : jugement.
    { id: 'batiment-hunserug', kind: 'hall', side: 'right', s: 1095, length: 70, depth: 30, near: 0, close: 12, floors: 2, height: 7 },
    // OSM way 271618724 (`building=yes`), 26 × 32 m (763 m²), centre à 58 m à droite de s 3893 ; usage inconnu
    // [À FOURNIR]. Volume nu à toit plat, 6 m : jugement.
    { id: 'batiment-paddock', kind: 'hall', side: 'right', s: 3893, length: 28, depth: 24, near: 18, close: 12, floors: 1, height: 6 },

    // --- Épingle du virage 10 (s 2484) et Arena du virage 12 (s 3153) ---
    // « Hairpin » : tribune au virage 10 (guide p1travel). Côté : jugement (l'extérieur, à droite), plan [À FOURNIR].
    stand('tribune-epingle', 2484, 'right', 100, 22, 6, { height: 12 }),
    // « Arena 1 » : « s'enroule autour du virage 12 » (guide p1travel) ; l'onboard t 58 la montre à droite, à l'extérieur,
    // très haute, foule serrée. Posée droite en deux tronçons (un rectangle droit ne s'enroule pas) : jugement.
    stand('arena-1', 3100, 'right', 70, 30, 6, { height: 18 }),
    stand('arena-2', 3230, 'right', 90, 30, 6, { height: 18 }),

    // --- Bord du village (au sud, à gauche du virage 14) ---
    // Santhorst : OSM way 271613447 (`building=apartments`, `building:levels=9`), 63 × 66 m, centre à 413 m à gauche de
    // s 3735. Posé 63 × 40 m (barre d'appartements, forme exacte [À FOURNIR]).
    { id: 'santhorst', kind: 'block', side: 'left', s: 3735, length: 63, depth: 40, near: 345, close: 40, floors: 9, levels: 9 },
    // Hôtel : OSM way 52473140 (`building=hotel`), 98 × 67 m (2 663 m²), centre à 376 m à gauche de s 3757. Niveaux
    // absents d'OSM : 5, jugement, photo [À FOURNIR]. Posé 90 × 30 m, à côté de Santhorst (les deux se touchaient).
    { id: 'hotel', kind: 'block', side: 'left', s: 3640, length: 90, depth: 30, near: 320, close: 40, floors: 5, levels: 5 },

    // --- Dunes (OSM `natural=scrub` / `natural=sand`, réserve Het Kraansvlak, onboard) ---
    // Derrière les tribunes de la ligne droite : OSM way 1324853663 (scrub, 298 × 24 m, à 102 m à gauche de s 22).
    dune('dune-ligne-gauche', 50, 'left', 300, 70, 40),
    // Extérieur de Tarzan : OSM ways 584619758 (scrub, à 298 m de s 293) et 1174668485 (sable, à 218 m de s 340) ; la
    // dune monte derrière le gravier (onboard t 10).
    dune('dune-tarzan', 300, 'left', 150, 80, 50),
    // Extérieur de la Hugenholtz (relevée), à droite : OSM way 1069289274 (scrub, 252 × 67 m, à 20 m à droite de s 938).
    // La dune sur laquelle le public se tient en vrai, vue de côté depuis la sortie du virage.
    dune('dune-hugenholtz', 868, 'right', 60, 35, 0),
    // Hunserug, à gauche : OSM way 106666726 (scrub, 450 × 97 m, collé à la piste à gauche de s 1043).
    dune('dune-hunserug', 1070, 'left', 180, 90, 0),
    // Slotemaker et Scheivlak, à gauche : réserve Het Kraansvlak (OSM way 1018618514, `leisure=nature_reserve`, 474 ha,
    // dès 68 m à gauche) et ses mares (ways 106667981, 106666238, à 69 à 157 m : pas d'eau dessinée hors Monaco).
    dune('dune-slotemaker', 1355, 'left', 160, 70, 0),
    dune('dune-scheivlak-gauche', 1560, 'left', 200, 110, 0),
    // Scheivlak, à droite : dunes hautes de part et d'autre de la descente (onboard t 34).
    dune('dune-scheivlak-droite', 1490, 'right', 140, 40, 0),
    dune('dune-masters', 2085, 'right', 110, 60, 0),
    // Masters, à gauche : OSM way 106665511 (`landuse=grass`, à 207 m de s 2003), golf « The Dunes » au-delà (281 m).
    dune('dune-masters-gauche', 1950, 'left', 180, 80, 0),
    // Virage 9 et épingle du 10 : OSM ways 484636471 et 484383105 (`landuse=grass`, à gauche de s 2536 et 2689).
    dune('dune-virage-9', 2230, 'left', 150, 80, 0),
    dune('dune-epingle', 2670, 'left', 80, 70, 0),
    // Intérieur après l'Arena (130 à 200 m libres) : OSM ways 106667221 (scrub, 258 × 245 m, à droite de s 3641) et
    // 484706778 ; dunes vues sur l'onboard t 62. L'intérieur du circuit est un seul terrain partagé entre plusieurs
    // tronçons : les blocs essayés à droite de s 560, 1680, 2960, 3650 et 4000 tombaient sur un repère déjà posé depuis un
    // autre tronçon (stands, tribunes, bâtiment, ce bloc ; mesuré avec outils/libre.mjs) et ont été retirés.
    dune('dune-hans-ernst', 3345, 'right', 140, 110, 10),
    // Virage 13, à gauche : OSM ways 1292838448 (scrub, 643 × 407 m, à 187 m de s 3528) et 1292838447 (scrub, 326 × 144 m,
    // à 7 m de s 3616).
    dune('dune-virage-13', 3420, 'left', 180, 90, 0),
    // Extérieur du virage 14, à gauche : OSM way 484714701 (scrub, 272 × 98 m, à 31 m de s 3808), puis 484710892
    // (scrub, à 27 m de s 4059) avant la tribune principale.
    dune('dune-luyendyk-gauche', 3820, 'left', 180, 80, 0),
    dune('dune-retour', 4040, 'left', 160, 60, 0),

  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 3) : dévers des virages 3 et 14 dans la
  // route et la physique, relief des dunes au-delà de 140 m, sol de sable et d'oyats au lieu de la pelouse, cadre sans
  // pins génériques, mer du Nord et plage à l'ouest, bâtiment des stands propre au circuit, vibreurs orange et blanc,
  // dégagements d'asphalte bleu, tribunes génériques retirées quand les vraies sont posées.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 13545573 « Grand Prix Formule 1 van Nederland » (extrait du 2026-12-15, API 0.6)', licence: 'ODbL', used: 'mesure seulement : recalage de la carte sur la ligne centrale du jeu (2,4 m d’écart moyen)' },
    { what: 'stands, tribune principale, bâtiments', where: 'OpenStreetMap, ways 52473177, 52473180, 906789793, 271618724, 271613447, 52473140', licence: 'ODbL', used: 'mesure seulement : centres et rectangles englobants arrondis (attribution à trancher par Dylan)' },
    { what: 'dunes, broussailles, sable, réserve', where: 'OpenStreetMap, ways 1324853663, 584619758, 1174668485, 1069289274, 106666726, 1018618514, 106665511, 484636471, 484383105, 1292838448, 1292838447, 106667221, 484706778, 484714701, 484710892', licence: 'ODbL', used: 'mesure seulement : où poser les blocs de dunes (attribution à trancher par Dylan)' },
    { what: 'noms des virages, longueur (4 259 m), dévers (Hugenholtz 18 ou 19° selon le passage, Arie Luyendyk 18°), « dans les dunes au nord de Zandvoort »', where: 'Wikipédia en, « Circuit Zandvoort » (lu le 2026-12-15)', licence: 'CC BY-SA', used: 'faits seulement, aucun texte repris' },
    { what: 'tribunes du Grand Prix : Pit Grandstand en face des garages, Hairpin au virage 10, Arena 1 autour du virage 12', where: 'https://www.p1travel.com/en/blog/trackguide-everything-you-need-to-know-about-circuit-zandvoort (guide de billetterie, lu le 2026-12-15)', licence: 'droits réservés', used: 'positions approchées seulement ; plan officiel coté [À FOURNIR]' },
    { what: 'tribune Tarzan-In : extérieur, fin de la ligne droite, 42 rangs, sans toit, Pit Grandstand à côté', where: 'https://oversteer48.com/tarzan-in-grandstand-zandvoort/ (guide, lu le 2026-12-15)', licence: 'droits réservés', used: 'faits seulement' },
    { what: 'ambiance (dunes d’oyats et de broussailles, tribunes hautes, foule orange, virages relevés, presque aucun arbre)', where: 'onboard pole 2025 (Piastri), chaîne Formula 1, https://www.youtube.com/watch?v=QGIEhlHEUKI', licence: 'droits réservés', used: 'regardé seulement (planche docs/references/zandvoort.md)' },
  ],
}

export default circuit
