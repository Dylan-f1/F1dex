// Décor de Melbourne (Albert Park). Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 3 du 2026-12-15 : le bâtiment des
// stands d'Aughtie Drive, le Melbourne Sports and Aquatic Centre (MSAC) au virage 3, le Lakeside Stadium (stade
// d'athlétisme entre la piste et le lac, virages 4 à 6), l'ancienne salle d'exercice des Transmissions en brique rouge
// (probablement celle vue à gauche sur l'onboard), les ovales de cricket et de football australien qui bordent la piste,
// les tours de St Kilda Road à l'est (virages 6 à 8, les seules tours assez proches pour être dessinées) et des bosquets
// d'eucalyptus. Hors `live` : à valider par Dylan (captures et page de choix dans design/2026-12-15/vague3/melbourne/).
//
// Méthode de placement (2026-12-15, comme Zandvoort, Spa et Silverstone) : le tracé OpenStreetMap du circuit (relation
// 280443 « Albert Park Circuit », ODbL, lu seulement, extrait de la boîte 144.955,-37.862,144.982,-37.835 par l'API 0.6) a
// été recalé sur la ligne centrale MultiViewer du jeu (similitude : échelle 0,9965, miroir, 2,6 m d'écart moyen, 7,9 m au
// pire). Le tour du jeu fait 5 240 m, le vrai 5 278 m (Wikipédia en, « Albert Park Circuit »). Pour chaque objet OSM :
// abscisse `s` du point de piste le plus proche de son centre, côté, distance du centre à l'axe, rectangle englobant le
// long et en travers de la piste. OSM sert de **mesure seulement** : aucun contour n'est copié, seuls des centres et des
// rectangles arrondis sont repris. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outils : design/2026-12-15/vague3/melbourne/outils/ (ignoré par
// git), relevé complet dans osm-releve.txt.
//
// Virages MultiViewer sur la piste du jeu (s, côté intérieur) : 1 350 (droite), 2 445 (gauche), 3 1079 (droite), 4 1232,
// 5 1434, 6 1861 (droite), 7 1967, 8 2175, 9 3282 (gauche), 10 3396, 11 4097 (droite), 12 4358, 13 4605 (gauche), 14 4769.
// Le circuit tourne dans le sens des aiguilles d'une montre autour du lac : le lac et l'intérieur du parc sont à droite ;
// à gauche, les quartiers de Middle Park, Albert Park et South Melbourne, puis St Kilda Road à l'est.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à 25,4 m de l'axe
// (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai objet est plus près (stands,
// MSAC, ovales collés à la piste), il est reculé : écart noté.
//
// Aucun nom n'est affiché dans le jeu ; les noms servent à retrouver la source. Aucune enseigne, aucune marque.
// `height` (m) est lu par le dessin (components/circuits/melbourne.js).

// Ovale de cricket ou de football australien (OSM `leisure=pitch`, nommé) : pelouse ovale tondue, clôture basse blanche.
// Taille : rectangle englobant OSM, un peu réduit ; la clôture est un jugement (photo [À FOURNIR]).
const oval = (id, s, side, length, depth, near) => ({ id, kind: 'oval', side, s, length, depth, near, close: 30, floors: 0 })
// Bosquet d'eucalyptus (palmiers mêlés selon la variante 1) : les grands arbres du parc, vus sur tout l'onboard (t 18,
// t 42, t 50). Emplacements : terrains libres d'OSM (pelouses, bords du lac, golf) ; densité et essences : jugement.
const grove = (id, s, side, length, depth, near) => ({ id, kind: 'grove', side, s, length, depth, near, close: 40, floors: 0 })
// Tour de St Kilda Road (OSM `building` avec `height` ou `building:levels`) : volume nu, hauteur OSM.
const tower = (id, s, side, length, depth, near, height) => ({ id, kind: 'tower', side, s, length, depth, near, close: 40, floors: Math.round(height / 3.2), height })

const circuit = {
  key: '10', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'melbourne', // adresse d'essai : /garage?decor=melbourne
  name: 'Melbourne', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Australia',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Albert Park, autour d’un lac. `park` garde l'herbe et les pins génériques entre les repères : un cadre de parc sans
  // pins, l'eau du lac, les murs et grillages au ras de la piste sont demandés en changement partagé.
  setting: 'park',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles générés
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Bâtiments d'abord, ovales, tours, bosquets.
  landmarks: [
    // --- Ligne droite des stands (Aughtie Drive) ---
    // Bâtiment des stands : OSM ways 321789095, 321789094, 321789092, 321789093, 321789097 (cinq blocs de 37 × 33 m,
    // `building:levels=2`, centres à 42 m à droite de s 5035 à 5196, occupés hors Grand Prix par des clubs de sport) et
    // 993669986 (« Pavilion », `addr:unit=Pit Building 1`, 3 niveaux, 38 × 33 m, à 32 m à droite de s 1). Ensemble :
    // environ 225 m de long, de s 5017 à s 20. Le jeu pose déjà au bord de la voie un bâtiment des stands générique : le vrai
    // est posé juste derrière, sans le chevaucher (testé), donc plus loin que la vraie façade (vers 25 m de l'axe).
    // 2 niveaux, 10 m : jugement d'après l'onboard t 2 et t 74, coupe [À FOURNIR].
    { id: 'stands', kind: 'pits', side: 'right', s: -118, length: 220, depth: 30, near: 10, close: 12, floors: 2, height: 10, pitMargin: 6 },

    // Tribunes provisoires du Grand Prix (échafaudage, gradins, toit léger) : absentes d'OSM. Positions d'après l'onboard
    // 2025 : en face des stands à gauche de la ligne droite (t 2, t 74 à 78), à l'extérieur du freinage du virage 1 (t 6),
    // à gauche avant le virage 11 (t 58). Tailles, hauteurs et toit : jugement de Claude, plan officiel des tribunes
    // [À FOURNIR].
    { id: 'tribune-ligne', kind: 'stand', side: 'left', s: -60, length: 140, depth: 24, near: 0, close: 12, floors: 0, height: 13, roof: 'cover' },
    { id: 'tribune-virage-1', kind: 'stand', side: 'left', s: 230, length: 100, depth: 22, near: 0, close: 12, floors: 0, height: 12 },
    { id: 'tribune-virage-11', kind: 'stand', side: 'left', s: 4040, length: 100, depth: 22, near: 0, close: 12, floors: 0, height: 12 },

    // --- Virage 3 : MSAC (à gauche, extérieur) ---
    // Melbourne Sports and Aquatic Centre : OSM way 15867023 (`leisure=sports_centre`, 435 × 207 m) et way 154881920
    // (bâtiment, `height=13`, 312 × 143 m, 30 852 m², centre à 85 m à gauche de s 1045). Vraie façade vers 13 m de l'axe,
    // reculée de 12 m pour rester derrière le dégagement. Forme du toit : jugement (variante 2), photo [À FOURNIR].
    { id: 'msac', kind: 'aquatic', side: 'left', s: 1045, length: 300, depth: 130, near: 0, close: 20, floors: 3, height: 13 },
    // Ancienne salle d'exercice des Transmissions (« Royal Australian Corps of Signals Drill Hall », `designation=Heritage
    // Place`, aujourd'hui une école) : OSM way 26813292 (`building=military`, 2 niveaux, 69 × 50 m, centre à 77 m à gauche
    // de s 1343). Probablement le bâtiment de brique rouge vu à gauche sur l'onboard t 22 : jugement, à confirmer.
    { id: 'drill-hall', kind: 'brick', side: 'left', s: 1343, length: 66, depth: 46, near: 25, close: 20, floors: 2, height: 11 },

    // --- Virages 4 à 6 : Lakeside Stadium (à droite, entre la piste et le lac) ---
    // Bâtiment principal : OSM way 619251112 (sans nom ; identification au Lakeside Stadium : jugement d'après le terrain
    // voisin), 100 × 54 m, centre à 38 m à droite de s 1374 ; vraie façade vers 11 m,
    // reculée, et décalée à s 1326 (la courbe du virage 5 ne laisse pas la place à s 1374). Le terrain voisin est nommé « South Melbourne Football Club » dans OSM (way 154181835). Hauteur absente
    // d'OSM : 12 m comme les tribunes, jugement.
    { id: 'lakeside-tribune', kind: 'stadium', side: 'right', s: 1326, length: 100, depth: 40, near: 0, close: 14, floors: 3, height: 12 },
    // Tribunes du stade : OSM ways 45381088 (`building=grandstand`, `height=12`, à 112 m à droite de s 1300) et 154181818
    // (même hauteur, à 89 m à droite de s 1583). Emprises réduites à 60-70 × 26 m (rectangles OSM de travers) : jugement.
    { id: 'lakeside-ouest', kind: 'stadium', side: 'right', s: 1290, length: 60, depth: 26, near: 60, close: 20, floors: 3, height: 12 },
    { id: 'lakeside-est', kind: 'stadium', side: 'right', s: 1583, length: 70, depth: 26, near: 40, close: 20, floors: 3, height: 12 },

    // --- Ovales (OSM `leisure=pitch`) ---
    oval('ovale-bob-skilton', 105, 'right', 140, 120, 28), // way 221443752, 155 × 127 m, à 116 m de s 91
    oval('ovale-bill-woodfull', 260, 'right', 140, 116, 8), // way 26812829, 142 × 124 m, à 81 m de s 270 (reculé de 12 m, derrière le bâtiment des stands générique)
    oval('ovale-john-blackham', 380, 'left', 140, 116, 0), // way 26812839, 143 × 118 m, à 68 m de s 411 (reculé de 16 m ; décalé à s 380, le virage 2 ne laisse pas la place plus près)
    oval('ovale-ross-gregory', 4206, 'left', 150, 116, 0), // way 26811924, 157 × 116 m, à 78 m de s 4206 (reculé de 5 m)
    oval('ovale-warwick-armstrong', 4653, 'right', 116, 120, 0), // way 26812693, 118 × 132 m, à 78 m de s 4653
    oval('ovale-gary-smorgon', 4760, 'left', 140, 140, 6), // way 26812640, 151 × 144 m, à 105 m de s 4760
    oval('ovale-lindsay-hassett', 4880, 'left', 150, 126, 0), // way 26812669, 158 × 131 m, à 70 m de s 4861
    oval('ovale-henry-scott', 4975, 'right', 130, 116, 44), // way 26812705, 138 × 119 m, à 129 m de s 4983

    // --- Tours de St Kilda Road (à gauche, virages 6 à 8) ---
    // Les tours du centre de Melbourne (CBD, 3 à 5 km au nord) sont au-delà de la distance de dessin des repères (800 à
    // 900 m) : demandées en changement partagé (silhouettes lointaines). Celles de St Kilda Road sont à 200 à 600 m :
    // posées d'après OSM (centre, rectangle, `height`). Rectangles réduits quand deux tours se touchaient.
    tower('tour-australian-unity', 1884, 'left', 54, 32, 255, 45), // way 200524549, 14 niveaux (45 m à 3,2 m), à 308 m
    tower('tour-queens-domain', 2238, 'left', 28, 54, 250, 38), // way 306785231, 38 m, à 305 m
    tower('tour-10-queens-road', 2205, 'left', 28, 42, 275, 48), // way 186083981, 48 m, à 323 m
    tower('tour-ansvar', 2195, 'left', 34, 46, 350, 36), // way 306785228, 36 m, à 402 m
    tower('tour-st-kilda-road', 2120, 'left', 90, 70, 385, 45), // way 306785089 « St Kilda Road Towers », 45 m, à 445 m
    tower('tour-emerald', 2050, 'left', 70, 40, 420, 57.5), // way 221297530, 19 niveaux, 57,5 m, à 466 m
    tower('tour-72', 2150, 'left', 48, 56, 465, 72), // way 494135666, 24 niveaux, 72 m, à 517 m
    tower('tour-56', 2263, 'left', 52, 58, 470, 56), // way 1081955939, 15 niveaux, 56 m, à 527 m
    tower('tour-52', 2330, 'left', 58, 88, 500, 52.5), // way 1081955975, 10 niveaux, 52,5 m, à 572 m

    // --- Bosquets d'eucalyptus ---
    // Côté lac (droite) : rives et pelouses entre la piste et l'eau (OSM way 26353084 « Coot Picnic Area », à 68 m de
    // s 1168 ; parc, way 15865305).
    grove('bosquet-coot', 1190, 'right', 120, 70, 10),
    grove('bosquet-lac-nord', 1980, 'right', 160, 60, 0),
    grove('bosquet-lac-est', 2640, 'right', 200, 60, 0),
    grove('bosquet-lac-sud', 3550, 'right', 200, 60, 0),
    grove('bosquet-virage-11', 3950, 'right', 150, 60, 0),
    // Côté ville (gauche) : golf public (OSM way 15865886, à 61 m de s 2515), terrain d'entraînement de golf (way
    // 1036697375, à 111 m de s 681), parc de part et d'autre de Lakeside Drive.
    grove('bosquet-golf', 2520, 'left', 260, 70, 0),
    grove('bosquet-golf-sud', 2900, 'left', 220, 70, 0),
    grove('bosquet-practice', 690, 'left', 180, 60, 10),
    grove('bosquet-virage-10', 3700, 'left', 200, 60, 0),
    grove('bosquet-virage-12', 4450, 'left', 140, 60, 0),
    grove('bosquet-depart', 5150, 'left', 140, 50, 0),
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 3) : l'eau du lac, les murs de béton et
  // grillages au ras de la piste, la ligne d'horizon du centre de Melbourne jamais retirée, un cadre de parc sans pins
  // génériques, les marquages routiers blancs de la circulation normale, un bâtiment des stands propre au circuit.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 280443 « Albert Park Circuit » (extrait du 2026-12-15, API 0.6)', licence: 'ODbL', used: 'mesure seulement : recalage de la carte sur la ligne centrale du jeu (2,6 m d’écart moyen)' },
    { what: 'stands, MSAC, salle des Transmissions, Lakeside Stadium', where: 'OpenStreetMap, ways 321789092 à 321789097, 993669986, 15867023, 154881920, 26813292, 619251112, 154181835, 45381088, 154181818', licence: 'ODbL', used: 'mesure seulement : centres, rectangles englobants arrondis, hauteurs (attribution à trancher par Dylan)' },
    { what: 'ovales de sport', where: 'OpenStreetMap, ways 221443752, 26812829, 26812839, 26811924, 26812693, 26812640, 26812669, 26812705', licence: 'ODbL', used: 'mesure seulement : où poser les ovales' },
    { what: 'tours de St Kilda Road', where: 'OpenStreetMap, ways 200524549, 306785231, 186083981, 306785228, 306785089, 221297530, 494135666, 1081955939, 1081955975', licence: 'ODbL', used: 'mesure seulement : positions et hauteurs (`height`, `building:levels`)' },
    { what: 'parc, golf, aire de pique-nique', where: 'OpenStreetMap, ways 15865305, 15865886, 1036697375, 26353084', licence: 'ODbL', used: 'mesure seulement : où poser les bosquets' },
    { what: 'longueur (5 278 m), parc et lac, circuit sur routes ouvertes', where: 'Wikipédia en, « Albert Park Circuit » (lu le 2026-12-15)', licence: 'CC BY-SA', used: 'faits seulement, aucun texte repris' },
    { what: 'ambiance (murs bâchés, grillages, eucalyptus et palmiers, tours à l’horizon, brique rouge, tribunes du départ)', where: 'onboard pole 2025 (Norris), chaîne Formula 1, https://www.youtube.com/watch?v=DwEPWRAFcn0', licence: 'droits réservés', used: 'regardé seulement (planche docs/references/melbourne.md)' },
  ],
}

export default circuit
