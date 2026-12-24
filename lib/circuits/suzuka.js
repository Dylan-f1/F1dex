// Décor de Suzuka. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 2 du 2026-12-15 : bâtiment des stands
// et bureaux des écuries, tribunes réelles (V1, V2, A1 à S), grande roue et parc d'attractions, bois des collines.
// Hors `live` : à valider par Dylan (captures et page de choix dans design/2026-12-14/vague2/suzuka/).
//
// Méthode de placement (2026-12-15, comme Silverstone) : le tracé OpenStreetMap du circuit (relation 284570
// « 鈴鹿サーキット », ODbL, lu seulement, voie des stands exclue) a été recalé sur la ligne centrale MultiViewer du jeu
// (similitude : échelle 0,9985, miroir, 1,7 m d'écart moyen, 5,3 m au pire). Le tour du jeu fait 5 772 m, le vrai 5 807 m
// (Wikipédia en). Pour chaque objet OSM : abscisse `s` du point de piste le plus proche de son centre, côté, distance du
// centre à l'axe, rectangle englobant le long et en travers de la piste, profondeur moyenne = surface / longueur. Centres et
// rectangles arrondis tirés d'OSM (ODbL) ; aucun contour copié. La mention d'attribution d'OSM reste à trancher par Dylan
// (refusée le 2026-12-01, docs/references/README.md) : à régler avant `live`. Outil (ignoré par git) :
// design/2026-12-14/vague2/suzuka/outils/osm-recalage.mjs, relevé dans osm-releve.txt.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai
// objet est plus près (la plupart des tribunes de Suzuka, posées au ras du grillage), il est reculé : écart noté en
// commentaire. Les tribunes courbes (C, D1 à D4) sont posées droites et plus courtes : jugement de Claude.
//
// Aucun nom n'est affiché dans le jeu ; les lettres des tribunes ne servent qu'à retrouver la source. Aucune enseigne.
// `height` (m) et `rows` sont lus par le dessin (components/circuits/suzuka.js).

// Tribune réelle (OSM `grandstand=yes`, `leisure=bleachers`). OSM ne dit rien des toits : voir STAND_ROOFS dans le dessin.
const stand = (id, s, side, length, depth, near, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near, close: 14, floors: 0, ...extra })
// Bois (OSM `natural=wood`) : rectangle du cœur du bois, plus petit que l'englobant (contours irréguliers).
const wood = (id, s, side, length, depth, near) => ({ id, kind: 'wood', side, s, length, depth, near, close: 40, floors: 0 })

const circuit = {
  key: '46', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'suzuka', // adresse d'essai : /garage?decor=suzuka
  name: 'Suzuka', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Japan',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan. L'onboard 2025
  // montre des collines basses boisées derrière le circuit, pas une forêt au bord de la piste : `forest` reste juste
  // pour l'arrière-plan, à condition que le cadre dessine un jour des feuillus et de l'herbe sèche (rapport de la vague 2).
  setting: 'forest',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // L'ordre compte : chaque repère est posé en tenant compte des précédents.
  landmarks: [
    // --- Ligne droite des stands (s 5650 à 400) ---
    // Bâtiment des stands : OSM way 184422099 (`building=yes`, nommé « bâtiment des stands »), englobant 356 × 57 m,
    // 11 176 m² (31 m de profondeur moyenne), centre à 44 m à droite de s 105. Le jeu pose déjà au bord de la voie des
    // stands un bâtiment générique (s −65 à 155, lib/pit-lane.js) : le vrai est posé juste derrière, sans le chevaucher
    // (testé). Niveaux, hauteur et toit : OSM ne dit rien ; trois niveaux, 15 m, loges vitrées à l'étage : jugement de
    // Claude, photo et coupe [À FOURNIR].
    { id: 'stands', kind: 'pits', side: 'right', s: 105, length: 340, depth: 26, near: 6, close: 10, floors: 3, height: 15, pitMargin: 6 },
    // Bureaux des écuries : OSM way 184423963, 137 × 20 m (2 292 m²), à 85 m à droite de s 57. Deux niveaux : jugement.
    { id: 'bureaux-ecuries', kind: 'offices', side: 'right', s: 57, length: 135, depth: 17, near: 51, close: 12, floors: 2, height: 7 },
    // Tribune principale V1 : OSM way 184107052, 296 × 19 m (3 229 m², 11 m de profondeur moyenne), à 30 m à gauche de
    // s 176 ; reculée de 1 m. La plus longue du circuit (onboard t 2 et t 86 à 94 : pleine, le long du muret).
    stand('tribune-v1', 176, 'left', 290, 12, 0, { rows: 'main' }),
    // V2, derrière V1 : OSM way 183394522 (`building=yes`), 187 × 23 m (4 133 m², 22 m de profondeur moyenne), à 52 m à
    // gauche de s 64.
    stand('tribune-v2', 64, 'left', 185, 22, 16, { rows: 'main' }),
    // Loges VIP : OSM way 183394524 (`building=yes`), 59 × 24 m, à 49 m à gauche de s 204. Bâtiment fermé : jugement.
    { id: 'loges-vip', kind: 'offices', side: 'left', s: 204, length: 59, depth: 24, near: 12, close: 12, floors: 3, height: 11 },
    // A1 (premier virage) : OSM way 184120096, 117 × 15 m (1 421 m²), à 28 m à gauche de s 402 ; reculée de 3 m.
    stand('tribune-a1', 402, 'left', 115, 12, 0),

    // --- Premier et deuxième virages, S (s 600 à 1650) ---
    // B2 : OSM way 184143132, englobant 158 × 51 m, 1 914 m² (12 m de profondeur moyenne), à 59 m à gauche de s 795. B1
    // (way 184143131, à 58 m de s 815) est dans la même emprise une fois redressée : pas posée.
    stand('tribune-b', 795, 'left', 150, 12, 28),
    // C : OSM way 184143133, courbe (englobant 318 × 88 m, 6 924 m²), à 49 m à gauche de s 908 ; posée droite, 180 × 20 m,
    // le long de la sortie du deuxième virage : jugement.
    stand('tribune-c', 920, 'left', 180, 20, 8),
    // D5 : OSM way 469395390, 66 × 26 m (1 274 m², 19 m de profondeur moyenne), à 50 m à gauche de s 1284.
    stand('tribune-d5', 1284, 'left', 66, 19, 15),
    // D1 à D4 : OSM way 469368057, courbe (englobant 256 × 83 m, 4 856 m²), centre à 17 m à gauche de s 1490 (tiré vers
    // l'intérieur des S). Posée droite, 200 × 19 m, au ras du dégagement : jugement.
    stand('tribune-d', 1490, 'left', 200, 19, 2),
    // E : OSM way 467982372, 95 × 117 m (3 143 m²), à 48 m à gauche de s 1805 (Dunlop). 95 × 26 m : jugement.
    stand('tribune-e', 1805, 'left', 95, 26, 10),

    // --- Degner, passage sous le pont, épingle (s 2000 à 3100) ---
    // G : OSM ways 184102012 et 184102013 (deux gradins voisins, 110 × 17 m et 85 × 15 m, à 29 et 41 m à droite de s 2615
    // et s 2609) : un seul gradin de 110 × 24 m, reculé de 8 m.
    stand('tribune-g-degner', 2612, 'right', 110, 24, 0),
    // Épingle, sans nom dans OSM : ways 184004012 (104 × 34 m, 2 391 m², à 31 m de s 2761), 184105033 (95 × 38 m, 798 m²,
    // à 28 m de s 2902), 183999779 (54 × 12 m, à 29 m de s 2963), 183999763 (72 × 23 m, à 25 m de s 3048), toutes à
    // droite. Reculées de 5 à 14 m (la première, dans la courbe, de 12 m). 183999779 chevauche 184105033 une fois reculée : pas posée.
    stand('tribune-epingle-1', 2761, 'right', 80, 16, 10),
    stand('tribune-epingle-2', 2902, 'right', 95, 9, 0),
    stand('tribune-epingle-3', 3048, 'right', 72, 11, 0),

    // --- Spoon (s 3700 à 4100) ---
    // L : OSM way 184104828, 159 × 24 m (1 696 m², 11 m), à 42 m à droite de s 3728.
    stand('tribune-l', 3728, 'right', 155, 11, 11),
    // M et N : OSM ways 183953761 (105 × 24 m, 755 m², à 58 m de s 3930) et 183953758 (81 × 31 m, 755 m², à 42 m de
    // s 3992), à droite.
    stand('tribune-m', 3930, 'right', 100, 8, 29),
    stand('tribune-n', 3992, 'right', 81, 10, 12),

    // --- Ligne droite opposée, pont, 130R (s 4300 à 5100) ---
    // O : OSM way 184415310, 171 × 28 m (3 816 m², 22 m), à 36 m à droite de s 4591 ; reculée de 0,4 m.
    stand('tribune-o', 4591, 'right', 170, 22, 0),
    // G du 130R : OSM ways 184102361 (121 × 13 m, à 40 m de s 5000) et 184102368 (120 × 15 m, à 55 m de s 4995), deux
    // rangs l'un derrière l'autre, à gauche : un seul gradin de 120 × 24 m, reculé de 2 m.
    stand('tribune-g-130r', 4998, 'left', 120, 24, 0),
    // P : OSM way 184419745, 157 × 27 m (2 316 m², 15 m), à 32 m à gauche de s 5161 ; reculée de 1 m.
    stand('tribune-p', 5161, 'left', 155, 15, 0),

    // --- Chicane et dernier virage (s 5300 à 5700) ---
    // Q2 : OSM ways 183393102, 183393101, 183393103 (trois gradins de 520 m², à 44, 59 et 47 m à gauche de s 5352, 5457
    // et 5481). Q1 : OSM way 183393132, 73 × 16 m (703 m²), à 31 m à gauche de s 5493. Q1 au ras du dégagement (reculée
    // de 5 m), Q2 en deux gradins (5352 ; 5457 et 5481 réunis) derrière.
    stand('tribune-q1', 5493, 'left', 73, 10, 0),
    stand('tribune-q2-1', 5352, 'left', 40, 17, 10),
    stand('tribune-q2-2', 5469, 'left', 60, 15, 22),
    // R : OSM way 183393129, 106 × 38 m (2 122 m², 20 m), à 44 m à gauche de s 5572.
    stand('tribune-r', 5572, 'left', 105, 20, 9),
    // S : OSM way 183394069, 67 × 24 m (1 156 m², 17 m), à 42 m à gauche de s 5650.
    stand('tribune-s', 5650, 'left', 67, 17, 8),
    // Grande roue : OSM way 184107083 (`attraction=big_wheel`), emprise 47 × 17 m, à 89 m à gauche de s 5682, le plan de
    // la roue le long de la ligne droite (onboard t 82 : vue à gauche en sortie de chicane). Diamètre 46 m, d'après la
    // longueur de l'emprise ; hauteur 50 m d'après un guide (ikidane, « from 50 meters high ») : jugement de Claude,
    // hauteur et diamètre exacts [À FOURNIR]. Nombre de nacelles (32) : jugement.
    { id: 'grande-roue', kind: 'wheel', side: 'left', s: 5682, length: 48, depth: 18, near: 55, close: 20, floors: 0, height: 50 },
    // Parc d'attractions : OSM way 465643272 (`tourism=theme_park`), englobant 602 × 482 m, 18 ha, centre à 237 m à gauche
    // de s 5707. Seule une bande de 260 × 150 m, côté piste, est posée (les manèges eux-mêmes : OSM ne donne que des
    // bâtiments bas, sans hauteur). Pavillons bas et arbres : jugement de Claude, photo [À FOURNIR].
    { id: 'parc-attractions', kind: 'park', side: 'left', s: 5700, length: 260, depth: 150, near: 105, close: 40, floors: 1 },

    // --- Bois des collines (natural=wood) ---
    // OSM way 184252619 : 1,8 ha, englobant 301 × 93 m, centre à 76 m à gauche de s 1512 (derrière les S). Cœur 240 × 50 m.
    wood('bois-s', 1512, 'left', 240, 50, 30),
    // OSM way 184410564 : 5,2 ha, englobant 420 × 456 m, centre à 183 m à gauche de s 2381 (Degner). Cœur 300 × 220 m.
    // Le bois voisin 184410568 (à 160 m de s 2439) est dans la même emprise : pas posé.
    wood('bois-degner', 2381, 'left', 300, 220, 60),
    // OSM way 183953762 : 1,7 ha mais englobant 407 × 335 m (bois en bandes), à 90 m à droite de s 3850 (Spoon).
    // Cœur 200 × 70 m.
    wood('bois-spoon', 3850, 'right', 200, 70, 30),
    // OSM way 183953797 : 2,8 ha, englobant 319 × 281 m, à 92 m à droite de s 4328 (ligne droite opposée). Cœur 220 × 110 m.
    wood('bois-ligne-opposee', 4328, 'right', 220, 110, 15),
    // OSM way 184103171 : 5,8 ha, englobant 360 × 292 m, à 212 m à gauche de s 5477 (derrière la chicane). Cœur 280 × 180 m.
    wood('bois-chicane', 5477, 'left', 280, 180, 95),
    // OSM way 466012481 : 2,2 ha, englobant 235 × 203 m, à 518 m à gauche de s 157 (derrière le parc). Cœur 200 × 160 m.
    wood('bois-parc', 157, 'left', 200, 160, 410),
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 2) : le pont du huit (s 4858 à 4895 au-dessus
  // de s 2512), l'herbe sèche jaune-brun, des collines au-delà de 140 m, un cadre `forest` de feuillus sans pins, le
  // bâtiment des stands propre au circuit à la place du générique, les dégagements peints vert, blanc et bleu, les
  // glissières à trois lisses.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 284570 « 鈴鹿サーキット » (lu le 2026-12-15, API 0.6)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (1,7 m d’écart moyen)' },
    { what: 'bâtiment des stands, bureaux, tribunes, loges, grande roue, parc d’attractions', where: 'OpenStreetMap, ways 184422099, 184423963, 184107052, 183394522, 183394524, 184120096, 184143132, 184143131, 184143133, 469395390, 469368057, 467982372, 184102012, 184102013, 184004012, 184105033, 183999779, 183999763, 184104828, 183953761, 183953758, 184415310, 184102361, 184102368, 184419745, 183393101, 183393102, 183393103, 183393132, 183393129, 183394069, 184107083, 465643272', licence: 'ODbL', used: 'centres et rectangles englobants arrondis repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'bois', where: 'OpenStreetMap, ways 184252619, 184410564, 184410568, 183953762, 183953797, 184103171, 466012481', licence: 'ODbL', used: 'centres et surfaces repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'pont du croisement', where: 'OpenStreetMap, way 175231434 (`bridge=yes`, `layer=1`, `width=13`, 37 m)', licence: 'ODbL', used: 'mesure seulement : position du pont (changement partagé demandé, pas construit)' },
    { what: 'longueur du tour, huit, ouverture, architecte', where: 'Wikipédia en « Suzuka International Racing Course »', licence: 'CC BY-SA 4.0', used: 'faits seulement (5,807 km ; ligne droite opposée qui passe sur la partie avant ; 1962 ; John Hugenholtz)' },
    { what: 'hauteur de la grande roue', where: 'ikidane.pages.dev, fiche « Suzuka Circuit Motopia » (« from 50 meters high »)', licence: 'droits réservés', used: 'ordre de grandeur seulement (50 m), à confirmer [À FOURNIR]' },
    { what: 'ambiance (herbe sèche, collines boisées basses, glissières, tribune principale, grande roue)', where: 'onboard pole 2025 (Verstappen), chaîne Formula 1, https://www.youtube.com/watch?v=puWsv5-4ELg', licence: 'droits réservés', used: 'regardé seulement' },
  ],
}

export default circuit
