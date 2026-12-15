// Décor de Spielberg. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 3 du 2026-12-15 : le bâtiment des
// stands, les tribunes réelles sur les pentes (départ, premier virage, montée vers le virage 3, virage 3, virage 4,
// virage 7, virages 9 et 10), les fermes du hameau de Kattigar, le village de Schönberg (église, hôtel, fermes), la
// sculpture du virage 7 réduite à un socle sans figure, quelques bâtiments de service, et les forêts de Styrie,
// découpées en blocs le long de la piste. Hors `live` : à valider par Dylan (captures et page de choix dans
// design/2026-12-15/vague3/spielberg/).
//
// Méthode de placement (2026-12-15, comme Spa et Silverstone) : le tracé OpenStreetMap du circuit (relation 5309181,
// sans la voie des stands ni les chicanes moto, ODbL, lu seulement, extrait de la boîte 14.745,47.210,14.785,47.235) a été
// recalé sur la ligne centrale MultiViewer du jeu (similitude : échelle 0,991, miroir, 2,5 m d'écart moyen, 11,5 m au
// pire). Le tour du jeu fait 4 292 m, le vrai 4 318 m (Wikidata Q171566, P2043). Pour chaque objet OSM : abscisse `s`
// du point de piste le plus proche de son centre, côté, distance du centre à l'axe, rectangle englobant le long et en
// travers de la piste, profondeur moyenne = surface / longueur. Les centres et les rectangles englobants arrondis sont
// donc tirés d'OSM (ODbL) ; aucun contour n'est copié. La mention d'attribution d'OSM reste à trancher par Dylan
// (refusée le 2026-12-01, docs/references/README.md) : à régler avant `live`. Outils : design/2026-12-15/vague3/spielberg/
// outils/osm-recalage.mjs et profil.mjs (ignorés par git), relevés dans osm-releve.txt et profil.txt à côté.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai
// objet est plus près (tribune du départ, stands, bois du virage 8), il est reculé : écart noté. Le circuit tourne dans
// le sens des aiguilles d'une montre : la droite est l'intérieur ; les tribunes sont presque toutes à l'extérieur, sur
// les pentes (gauche).
//
// Aucun nom n'est affiché dans le jeu ; les noms OSM ne servent qu'à retrouver la source (certains contiennent une
// marque : ils restent en commentaire, jamais dans un `id`). Aucune enseigne. `height` (m), `levels`, `roof`, `tower`
// sont lus par le dessin (components/circuits/spielberg.js).

// Tribune réelle (OSM `building=grandstand`), gradins posés sur un talus. `roof: 'cover'` : couverte sur l'onboard 2025
// (t 2) ; ailleurs, découvertes sur l'onboard (t 10 à t 22, t 58) : voir STAND_ROOFS.
const stand = (id, s, side, length, depth, near, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near, close: 12, floors: 0, ...extra })
// Bloc de forêt (OSM `landuse=forest`, relation 5691267 « leaf_type=mixed », et ways 123954601, 123954603, 123954637,
// 565037013) : la lisière est relevée tous les 20 m (profil.txt), le bloc est un rectangle du cœur du bois, plus petit
// que l'englobant (contours irréguliers) : jugement.
const wood = (id, s, side, length, depth, near) => ({ id, kind: 'wood', side, s, length, depth, near, close: 40, floors: 0 })

const circuit = {
  key: '19', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'spielberg', // adresse d'essai : /garage?decor=spielberg
  name: 'Spielberg', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Austria',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Prairies et forêts de montagne : les forêts commencent à 60-100 m de la piste, les abords sont des prairies (OSM).
  setting: 'forest',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Bâtiments et tribunes d'abord, bois ensuite.
  landmarks: [
    // --- Ligne droite des stands (s −125 à 300) ---
    // Bâtiment des stands : OSM way 118364939 « Box », 308 × 30 m (englobant), 6 973 m² (23 m de large en moyenne),
    // centre à 31 m à droite de s 73. Le jeu pose déjà au bord de la voie un bâtiment des stands générique (19 à 29 m de
    // l'axe, s −65 à 155, lib/pit-lane.js) : le vrai est posé juste derrière, façade à 30,4 m (vraie façade vers 19,5 m),
    // sans le chevaucher (testé). Garages, deux niveaux, terrasse sur le toit avec du public (onboard t 2) ; hauteur 16 m :
    // jugement, photo et coupe [À FOURNIR].
    { id: 'stands', kind: 'pits', side: 'right', s: 73, length: 308, depth: 23, near: 5, close: 10, floors: 3, height: 16, pitMargin: 6 },
    // Tribune du départ : OSM way 312030921 « Start/Ziel Tribüne », 422 × 37 m (8 674 m², 21 m de profondeur moyenne),
    // centre à 30 m à gauche de s 87 ; vraie façade vers 20 m, reculée de 6 m. Un seul rectangle de 422 m ne tient pas
    // sur la ligne droite qui tourne : trois tronçons de 140 m. Couverte (onboard t 2, à gauche).
    stand('tribune-depart-1', 4227, 'left', 140, 20, 0, { roof: 'cover' }),
    stand('tribune-depart-2', 87, 'left', 140, 20, 1, { roof: 'cover' }),
    stand('tribune-depart-3', 233, 'left', 140, 20, 1, { roof: 'cover' }),
    // Tribune du virage 1 : OSM way 312030917 « Steiermark Tribüne », 101 × 52 m (1 215 m², 12 m de profondeur
    // moyenne), à 33 m à gauche de s 422, à l'extérieur du virage.
    stand('tribune-virage-1', 422, 'left', 100, 12, 2),
    // Tribunes de la montée vers le virage 3 : OSM way 118364945, 239 × 47 m (8 206 m², 34 m de profondeur moyenne), à
    // 46 m à gauche de s 624 ; et way 604402038, 195 × 37 m (3 680 m², 19 m), à 51 m à gauche de s 873. La première en
    // deux tronçons de 119 m. Sur le talus herbeux de l'onboard (t 10 à t 14).
    stand('tribune-montee-1', 565, 'left', 119, 34, 4),
    stand('tribune-montee-2', 690, 'left', 119, 34, 4),
    stand('tribune-montee-3', 873, 'left', 195, 19, 16),
    // Tribune du virage 3 : OSM way 1228485529 « Tribüne 13 », 96 × 65 m (4 558 m²), à 112 m à gauche de s 1392, sur la
    // pente à l'extérieur de l'épingle. Posée 96 × 40 m : jugement.
    stand('tribune-virage-3', 1392, 'left', 96, 40, 63),
    // Tribune du virage 4 : OSM way 565072384 « Tribüne Nord », 144 × 41 m (3 804 m², 26 m), à 129 m à gauche de s 2185.
    stand('tribune-virage-4', 2185, 'left', 144, 26, 90),
    // Tribune du virage 7 : OSM way 1077517159 « Tribüne Mitte », 51 × 123 m (4 668 m²), à 107 m à gauche de s 3103 :
    // en vrai elle descend la pente en travers de la piste. Posée parallèle, 60 × 70 m : jugement.
    stand('tribune-virage-7', 3095, 'left', 60, 70, 45),
    // Sculpture du virage 7 : OSM nœud 5443064309 (`tourism=artwork`, 2013, Clemens Neugebauer et Martin Kölldorfer), à
    // 92 m à gauche de s 3136. C'est l'emblème d'une marque : aucune figure n'est dessinée, seulement un socle (variante
    // A) ou un volume abstrait (B), voir SCULPTURE. Emprise 14 × 14 m : jugement, taille réelle [À FOURNIR].
    { id: 'socle-virage-7', kind: 'plinth', side: 'left', s: 3140, length: 14, depth: 14, near: 60, close: 30, floors: 0 },
    // Tribunes des virages 9 et 10 : OSM way 1077423719 « Tribüne Ost », 57 × 35 m (1 263 m², 22 m), à 73 m à gauche de
    // s 3825 ; way 1077423720 « Tribüne T10 », 140 × 34 m (2 285 m², 16 m), à 52 m à gauche de s 3914.
    stand('tribune-virage-9', 3825, 'left', 57, 22, 37),
    stand('tribune-virage-10', 3920, 'left', 140, 16, 19),

    // --- Bâtiments de service à l'intérieur ---
    // OSM way 194684170, 39 × 25 m (447 m², 11 m), à 127 m à droite de s 314 ; way 194684182, 39 × 11 m (310 m²), à 69 m
    // à droite de s 515 ; way 380480389, 95 × 30 m (831 m², 9 m), à 133 m à droite de s 4123. Usage absent d'OSM : halls à
    // toit plat, 6 m : jugement, photo [À FOURNIR].
    { id: 'hall-paddock', kind: 'hall', side: 'right', s: 314, length: 39, depth: 12, near: 95, close: 20, floors: 1, height: 6 },
    { id: 'hall-virage-1', kind: 'hall', side: 'right', s: 515, length: 39, depth: 8, near: 39, close: 20, floors: 1, height: 5 },
    { id: 'hall-virage-10', kind: 'hall', side: 'right', s: 4123, length: 95, depth: 9, near: 103, close: 20, floors: 1, height: 6 },

    // --- Hameau de Kattigar, à l'extérieur du virage 1 (OSM `landuse=residential` way 144379641) ---
    // Fermes : ways 155459249 (23 × 52 m, 900 m², à 110 m à gauche de s 320), 155459242 (35 × 17 m, 439 m², à 139 m de
    // s 400), 155459251 (28 × 21 m, 268 m², à 159 m de s 295), 155459313 (21 × 24 m, 302 m², à 176 m de s 311), 155459232
    // (41 × 22 m, 616 m², à 230 m de s 307). Niveaux absents d'OSM : deux, enduit clair, toit à deux pans : jugement
    // d'après le type régional, photo [À FOURNIR].
    { id: 'ferme-kattigar-1', kind: 'farm', side: 'left', s: 320, length: 23, depth: 39, near: 65, close: 20, floors: 2, levels: 2 },
    { id: 'ferme-kattigar-2', kind: 'farm', side: 'left', s: 400, length: 35, depth: 13, near: 107, close: 20, floors: 2, levels: 2 },
    { id: 'ferme-kattigar-3', kind: 'farm', side: 'left', s: 293, length: 28, depth: 12, near: 128, close: 20, floors: 2, levels: 2 },
    { id: 'ferme-kattigar-4', kind: 'farm', side: 'left', s: 340, length: 21, depth: 14, near: 143, close: 20, floors: 2, levels: 2 },
    { id: 'ferme-kattigar-5', kind: 'farm', side: 'left', s: 307, length: 41, depth: 15, near: 197, close: 20, floors: 2, levels: 1 },

    // --- Schönberg, à l'extérieur du virage 4 ---
    // Hôtel : OSM way 155581853 (`building=yes`, hôtel et maison d'hôtes), englobant 95 × 74 m, 2 720 m², à 193 m à
    // gauche de s 1722. Posé 95 × 30 m. Trois niveaux, toit à deux pans : jugement, photo [À FOURNIR].
    { id: 'hotel-schonberg', kind: 'farm', side: 'left', s: 1722, length: 95, depth: 30, near: 153, close: 30, floors: 3, levels: 3 },
    // Fermes : ways 155581859 (45 × 24 m, 592 m², à 118 m à gauche de s 1880) et 155581832 (22 × 18 m, 353 m², à 97 m de
    // s 2005).
    { id: 'ferme-schonberg-1', kind: 'farm', side: 'left', s: 1880, length: 45, depth: 13, near: 86, close: 20, floors: 2, levels: 2 },
    { id: 'ferme-schonberg-2', kind: 'farm', side: 'left', s: 2005, length: 22, depth: 16, near: 63, close: 20, floors: 2, levels: 2 },
    // Église de Schönberg : OSM way 194684176 (`amenity=place_of_worship`, catholique), 33 × 14 m (316 m²), à 206 m à
    // gauche de s 1982, à côté du cimetière (way 180323833). Nef et clocher : hauteurs absentes d'OSM, clocher de 24 m :
    // jugement, photo [À FOURNIR].
    { id: 'eglise-schonberg', kind: 'church', side: 'left', s: 1982, length: 33, depth: 12, near: 175, close: 20, floors: 2, tower: 24 },
    // Chapelle : OSM way 262847501 (`building=chapel`, oratoire), 6 × 6 m, à 362 m à gauche de s 1365.
    { id: 'chapelle-remus', kind: 'church', side: 'left', s: 1365, length: 7, depth: 7, near: 329, close: 20, floors: 1, tower: 0 },

    // --- Forêts (relevé des lisières : profil.txt) ---
    // Gauche, de la montée au virage 3 (way 123954601, 20 ha, lisière à 75-90 m, fond à 330-375 m). La piste tourne vers
    // s 1050 : les blocs se resserrent côté gauche, d'où le trou de s 1025 à 1120 et le bloc court de s 1191.
    wood('foret-montee-1', 690, 'left', 220, 180, 52),
    wood('foret-montee-2', 915, 'left', 220, 200, 55),
    wood('foret-montee-3', 1191, 'left', 141, 200, 45),
    wood('foret-virage-3', 1330, 'left', 100, 140, 50),
    // Gauche, du virage 3 au virage 4 (relation 5691267, lisière à 150-350 m).
    wood('foret-schonberg-1', 1560, 'left', 200, 200, 200),
    wood('foret-schonberg-2', 1890, 'left', 260, 220, 290),
    // Gauche, derrière la tribune du virage 4 (way 565037013, 2,6 ha, 105-230 m).
    wood('foret-virage-4', 2188, 'left', 200, 80, 125),
    // Gauche, virage 8 (way 123954601 ? bande de 30-80 m) : lisière réelle à 30 m, reculée à 33 m.
    wood('bosquet-virage-8', 3510, 'left', 180, 45, 6),
    // Gauche, virages 9 et 10 jusqu'à la ligne (way 123954603, 33 ha, lisière à 60-100 m).
    wood('foret-virage-9', 3830, 'left', 180, 220, 80),
    wood('foret-virage-10', 4020, 'left', 200, 220, 50),
    wood('foret-arrivee', 4200, 'left', 120, 150, 120),
    // Droite, virage 8 (way 123954637, 2,4 ha, lisière à 20 m) : reculée à 25,4 m.
    wood('bois-virage-8-1', 3452, 'right', 150, 70, 0),
    wood('bois-virage-8-2', 3596, 'right', 130, 90, 2),
    // L'intérieur du circuit est fait de prairies : les lisières relevées à droite (profil.txt, s 1420-1820, 2460-2980,
    // 4020-4280, 0-60) sont celles des forêts déjà posées de l'autre côté d'un autre tronçon (carte.png).
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 3) : montagnes boisées tout autour et relief
  // au-delà de 140 m, cadre `forest` sans pins génériques au bord de la piste, bâtiment des stands propre au circuit,
  // dégagements peints rouge, blanc et bleu-violet avec bandes de gravier beige, tribunes génériques retirées quand les
  // vraies sont posées, étangs (OSM : s 203, 647, 1051), ligne à haute tension.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 5309181 (extrait du 2026-12-15, API 0.6)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (2,5 m d’écart moyen)' },
    { what: 'stands, tribunes, bâtiments', where: 'OpenStreetMap, ways 118364939, 312030921, 312030917, 118364945, 604402038, 1228485529, 565072384, 1077517159, 1077423719, 1077423720, 194684170, 194684182, 380480389, 155459249, 155459242, 155459251, 155459313, 155459232, 155581853, 155581859, 155581832, 194684176, 262847501', licence: 'ODbL', used: 'centres et rectangles englobants arrondis repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'sculpture du virage 7', where: 'OpenStreetMap, nœud 5443064309 (tourism=artwork)', licence: 'ODbL', used: 'position seulement ; aucune figure dessinée (emblème de marque)' },
    { what: 'forêts', where: 'OpenStreetMap, relation 5691267 (landuse=forest, leaf_type=mixed), ways 123954601, 123954603, 123954637, 565037013', licence: 'ODbL', used: 'lisières relevées tous les 20 m, découpées en blocs (attribution à trancher par Dylan)' },
    { what: 'longueur du tour', where: 'Wikidata Q171566, propriété P2043', licence: 'CC0', used: 'fait seulement (4 318 m)' },
    { what: 'ambiance (cirque de montagnes boisées, prairies en pente, tribunes sur talus, tribune couverte au départ, terrasse sur le toit des stands)', where: 'onboard pole 2025 (Norris), chaîne Formula 1, https://www.youtube.com/watch?v=nEWdQ4QeF5w', licence: 'droits réservés', used: 'regardé seulement' },
    { what: 'catégorie du circuit', where: 'Wikimedia Commons', licence: 'CC BY 4.0 et CC BY-SA 4.0 surtout', used: 'listée seulement (docs/references/spielberg.md), aucune photo copiée' },
  ],
}

export default circuit
