// Décor de Spa-Francorchamps. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 2 du 2026-12-15 : le bâtiment des
// stands F1 et celui de l'Endurance, les tribunes réelles (F1, La Source, Silver, Endurance, RX, Raidillon), les
// bâtiments de l'Eau Rouge (salons, conciergerie, ancienne douane), une ferme et l'hôtel de La Source, le Campus
// automobile et le karting, et surtout les bois des Ardennes, découpés en blocs le long de la piste. Hors `live` : à
// valider par Dylan (captures et page de choix dans design/2026-12-14/vague2/spa/).
//
// Méthode de placement (2026-12-15, comme Silverstone) : le tracé OpenStreetMap du circuit (relation 284560 « Circuit de
// Spa Francorchamps », sans la voie des stands, ODbL, lu seulement, extrait de la boîte 5.955,50.425,5.985,50.448) a été
// recalé sur la ligne centrale MultiViewer du jeu (similitude : échelle 0,995, miroir, 2,3 m d'écart moyen, 10,7 m au
// pire). Le tour du jeu fait 6 957 m, le vrai 7 003 m (Wikidata Q172851, P2043). Pour chaque objet OSM : abscisse `s` du point de piste
// le plus proche de son centre, côté, distance du centre à l'axe, rectangle englobant le long et en travers de la piste,
// profondeur moyenne = surface / longueur. Les centres et les rectangles englobants arrondis sont donc tirés d'OSM
// (ODbL) ; aucun contour n'est copié. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outil : design/2026-12-14/vague2/spa/outils/osm-recalage.mjs
// (ignoré par git), relevé complet dans osm-releve.txt à côté.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). Donc `near ≈ distance du centre − profondeur / 2 − 25,4`. Quand le vrai
// objet est plus près (tribune F1, stands de l'Endurance, salons de l'Eau Rouge, karting), il est reculé : écart noté.
// Spa tourne dans le sens des aiguilles d'une montre.
//
// Aucun nom n'est affiché dans le jeu ; les noms OSM ne servent qu'à retrouver la source. Aucune enseigne.
// `height` (m), `roof` et `levels` sont lus par le dessin (components/circuits/spa.js).

// Tribune réelle (OSM `building=grandstand`). `roof: 'cover'` : couverte sur l'onboard 2025 (t 2, t 14) ; ailleurs on ne
// sait pas, voir STAND_ROOFS dans components/circuits/spa.js.
const stand = (id, s, side, length, depth, near, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near, close: 12, floors: 0, ...extra })
// Bloc de bois (OSM `natural=wood` ou `landuse=forest`) : un grand bois réel est découpé en blocs de 240 à 300 m le long
// de la piste (un seul rectangle droit ne tient pas le long d'une piste qui tourne). Rectangle du cœur du bois, plus
// petit que l'englobant (contours irréguliers) : jugement.
const wood = (id, s, side, length, depth, near) => ({ id, kind: 'wood', side, s, length, depth, near, close: 40, floors: 0 })

const circuit = {
  key: '7', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'spa', // adresse d'essai : /garage?decor=spa
  name: 'Spa-Francorchamps', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Belgium',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Ardennes : près de la moitié de la surface autour du circuit est boisée (OSM, docs/references/spa.md).
  setting: 'forest',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // Réglages communs du 2026-12-16 (docs/CIRCUITS.md partie 5 bis), PROPOSÉS, à valider par Dylan (points 1 et 3 de sa page de
  // choix : « ? », refaits d'après les onboards) :
  // - vibreurs rouge et jaune (onboard pole 2025 : t 10, t 38, t 46, t 50, t 70 à 78, t 90 à 98) ;
  // - ciel couvert : tout le tour est gris-blanc lumineux sur l'onboard, lumière diffuse.
  kerbs: ['#c8242b', '#f0c52e'],
  sky: 'couvert',
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Bâtiments et tribunes d'abord, bois ensuite.
  landmarks: [
    // --- Ligne droite des stands et La Source (s 0 à 450) ---
    // Bâtiment des stands F1 : OSM way 77352246 « Stand F1 », 312 × 37 m (englobant), 7 137 m² (23 m de large en
    // moyenne), centre à 44 m à droite de s 146. Le jeu pose déjà au bord de la voie un bâtiment des stands générique
    // (19 à 29 m de l'axe, s −35 à 185, lib/pit-lane.js) : le vrai est posé juste derrière, façade à 31,4 m (vraie façade
    // vers 25 m), sans le chevaucher (testé). Niveaux et hauteur absents d'OSM : garages puis deux niveaux vitrés, 15 m,
    // jugement de Claude, photo et coupe [À FOURNIR].
    { id: 'stands-f1', kind: 'pits', side: 'right', s: 140, length: 312, depth: 28, near: 6, close: 10, floors: 3, height: 15, pitMargin: 6 },
    // « Tribune F1 » : OSM way 174882363, 90 × 25 m, centre à 32 m à gauche de s 41 ; vraie façade vers 20 m, reculée de
    // 6 m pour rester derrière le dégagement. Couverte (onboard t 2).
    stand('tribune-f1', 41, 'left', 90, 25, 1, { roof: 'cover' }),
    // Tribunes de La Source : OSM ways 1366085152, 1366085153, 1366085154 (39 × 32, 25 × 25, 20 × 17 m), à 63 à 81 m à
    // gauche de s 387 à 397 (extérieur de l'épingle). Réunies en une tribune de 60 × 22 m : jugement. Couverte (onboard t 14).
    stand('tribune-source', 392, 'left', 60, 22, 30, { roof: 'cover' }),
    // Hôtel de La Source : OSM way 297343839 (`building=hotel`), englobant 47 × 116 m, 2 288 m², à 313 m à gauche de s 380.
    // Posé 47 × 40 m. Niveaux absents d'OSM : 3, toit à deux pans d'ardoise, jugement, photo [À FOURNIR].
    { id: 'hotel-source', kind: 'farm', side: 'left', s: 380, length: 47, depth: 40, near: 265, close: 30, floors: 3, levels: 3 },

    // --- Descente vers l'Eau Rouge (s 450 à 1000) ---
    // « Grandstand Silver 1 » : OSM way 1353159437, 123 × 19 m, à 43 m à gauche de s 641.
    stand('tribune-silver', 641, 'left', 120, 19, 8),
    // « Tribune Endurance » : OSM way 1353159436, 104 × 41 m (3 014 m², 29 m de profondeur moyenne), à 44 m à gauche de s 749.
    stand('tribune-endurance', 755, 'left', 104, 29, 4),
    // Stands de l'Endurance : OSM way 77352249 « Stand Endurance », 308 × 16 m, centre à 24 m à droite de s 848 ; vraie
    // façade vers 16 m, reculée de 9 m (le jeu n'a pas la seconde voie des stands). Un niveau de garages, 6 m : jugement.
    { id: 'stands-endurance', kind: 'garages', side: 'right', s: 888, length: 300, depth: 16, near: 2, close: 10, floors: 1 },
    // « Tribune RX » : OSM way 868882525, courbe (englobant 120 × 192 m, 5 181 m²), à 178 m à gauche de s 879, sur le
    // versant face à l'Eau Rouge. Posée droite, parallèle à la piste, 120 × 24 m : jugement (en vrai elle monte le
    // versant en biais).
    stand('tribune-rx', 879, 'left', 120, 24, 140),
    // Ferme Foguenne : OSM way 175054896, 28 × 41 m (580 m²), à 247 m à gauche de s 795. Ferme ardennaise : murs de
    // moellons, toit d'ardoise à deux pans, deux niveaux : jugement d'après le type régional, photo [À FOURNIR].
    { id: 'ferme-foguenne', kind: 'farm', side: 'left', s: 795, length: 28, depth: 21, near: 210, close: 30, floors: 2, levels: 2 },

    // --- Eau Rouge et Raidillon (s 1000 à 1300) ---
    // « Salons de l'Eau Rouge » : OSM way 176136366, 49 × 46 m (1 351 m², 28 m de profondeur moyenne), centre à 39 m à
    // droite de s 1033 ; reculés de 0 à 2 m. Deux niveaux, toit plat : jugement, photo [À FOURNIR]. (« Hotel de l'Eau
    // Rouge », way 1509741652, 19 × 18 m, juste à côté, n'a pas de place une fois les salons redressés : pas posé.)
    { id: 'salons-eau-rouge', kind: 'hall', side: 'right', s: 1065, length: 49, depth: 28, near: 0, close: 12, floors: 2, height: 8, roof: 'flat' },
    // « Conciergerie » : OSM way 176136371, 20 × 16 m, à 92 m à droite de s 1006. Maison, deux niveaux : jugement.
    { id: 'conciergerie', kind: 'farm', side: 'right', s: 1006, length: 20, depth: 16, near: 58, close: 20, floors: 2, levels: 2 },
    // « Ancienne douane » : OSM way 77352241, 17 × 25 m, à 136 m à gauche de s 1135 (vallée de l'Eau Rouge). Deux niveaux,
    // toit d'ardoise : jugement, photo [À FOURNIR].
    { id: 'ancienne-douane', kind: 'farm', side: 'left', s: 1135, length: 17, depth: 25, near: 98, close: 20, floors: 2, levels: 2 },
    // « Tribune Raidillon » : OSM way 1134053908, 131 × 42 m (2 655 m², 20 m de profondeur moyenne), à 55 m à gauche de
    // s 1234, au sommet du Raidillon (l'onboard t 18 la montre en haut de la montée). Toit : voir STAND_ROOFS.
    stand('tribune-raidillon', 1234, 'left', 130, 20, 20),

    // --- Campus et karting (s 5000 à 5400) ---
    // « Campus Automobile » : OSM way 175535503, 58 × 74 m (1 898 m², 33 m de profondeur moyenne), à 77 m à droite de
    // s 5014. Hall à toit plat, 9 m : jugement, photo [À FOURNIR].
    { id: 'campus', kind: 'hall', side: 'right', s: 5014, length: 58, depth: 33, near: 35, close: 20, floors: 2, height: 9, roof: 'flat' },
    // Bâtiment du karting : OSM way 173937052 (`building=house`), 25 × 34 m (428 m², 17 m de profondeur moyenne), centre à
    // 28 m à droite de s 5395 ; reculé de 6 m. Deux niveaux, toit à deux pans : jugement.
    { id: 'karting', kind: 'farm', side: 'right', s: 5395, length: 25, depth: 17, near: 1, close: 16, floors: 2, levels: 2 },

    // --- Bois des Ardennes (OSM natural=wood / landuse=forest), découpés en blocs ---
    // Way 740275715 (3,4 ha, englobant 427 × 222 m, centre à 237 m à gauche de s 21) : cœur de 280 × 110 m.
    wood('bois-depart', 21, 'left', 280, 110, 155),
    // Way 186664680 (2,6 ha, 281 × 493 m, à 214 m à gauche de s 390, derrière La Source) : cœur de 160 × 140 m.
    wood('bois-source', 390, 'left', 160, 140, 120),
    // Way 740275887 (6 ha, 558 × 290 m, à 267 m à gauche de s 590) : deux blocs de 260 × 130 m.
    wood('bois-descente-1', 470, 'left', 260, 130, 175),
    wood('bois-descente-2', 688, 'left', 229, 130, 175),
    // Way 175178450 (4 ha, 289 × 422 m, à 289 m à gauche de s 1122) : cœur de 220 × 160 m.
    wood('bois-eau-rouge', 1122, 'left', 220, 160, 185),
    // Way 175175596 (29 ha, 1 398 × 416 m, centre à 188 m à droite de s 1822) : la forêt longe la ligne droite du Kemmel à
    // droite, jusqu'à 40 m environ de l'axe (onboard t 22 à 30). Quatre blocs de 280 × 170 m.
    wood('bois-kemmel-droite-1', 1330, 'right', 280, 170, 15),
    wood('bois-kemmel-droite-2', 1660, 'right', 280, 170, 21),
    wood('bois-kemmel-droite-3', 1930, 'right', 246, 170, 15),
    wood('bois-kemmel-droite-4', 2202, 'right', 280, 170, 15),
    // Way 175213375 (15,7 ha, 1 561 × 275 m, centre à 97 m à gauche de s 2003) : bande de forêt à gauche du Kemmel et des
    // Combes, jusqu'à 40 m environ de l'axe. Cinq blocs de 270 × 130 m.
    wood('bois-kemmel-gauche-1', 1420, 'left', 270, 130, 54),
    wood('bois-kemmel-gauche-2', 1669, 'left', 270, 130, 15),
    wood('bois-kemmel-gauche-3', 1944, 'left', 270, 130, 15),
    wood('bois-kemmel-gauche-4', 2219, 'left', 270, 130, 15),
    wood('bois-combes', 2420, 'left', 240, 130, 50),
    // Way 322487697 (6,9 ha, 544 × 448 m, à 250 m à gauche de s 2960, au-delà de Bruxelles) : cœur de 300 × 170 m.
    wood('bois-bruxelles', 2960, 'left', 300, 170, 135),
    // Way 740275725 (9,6 ha, 593 × 497 m, à 198 m à gauche de s 3480) : deux blocs de 260 × 190 m.
    wood('bois-pouhon-1', 3390, 'left', 229, 190, 75),
    wood('bois-pouhon-2', 3620, 'left', 229, 190, 75),
    // Ways 740275724 (3,1 ha, 198 × 298 m, à 199 m de s 4389) et 34404055 (13 ha, 455 × 591 m, à 242 m de s 4485), à gauche,
    // côte à côte. Un bloc de 240 × 200 m ne trouvait pas de place (un autre tronçon passe derrière) : deux blocs plus
    // petits, 150 × 100 m et 176 × 120 m, plus près que les vrais centres (jugement).
    wood('bois-campus-1', 4452, 'left', 150, 100, 80),
    wood('bois-campus-2', 4636, 'left', 176, 120, 60),
    // Way 175375327 (2,2 ha, 280 × 264 m, centre à 81 m à droite de s 4618) : cœur de 220 × 110 m, au plus près.
    wood('bois-stavelot', 4618, 'right', 220, 110, 0),
    // Way 700259958 (1,8 ha, 155 × 177 m, à 138 m à gauche de s 5075) : cœur de 140 × 110 m.
    wood('bois-paul-frere', 5075, 'left', 140, 110, 55),
    // Way 1366085166 (9,3 ha, 1 296 × 431 m, centre à 28 m à gauche de s 5946) : la forêt de Blanchimont, contre la piste
    // à gauche (onboard t 82 à 90). Quatre blocs de 270 × 140 m, à 35 m environ de l'axe.
    wood('bois-blanchimont-1', 5450, 'left', 270, 140, 10),
    wood('bois-blanchimont-2', 5712, 'left', 270, 140, 11),
    wood('bois-blanchimont-3', 6050, 'left', 173, 140, 10),
    wood('bois-blanchimont-4', 6340, 'left', 135, 140, 10),
    // Way 740275714 (14,8 ha, 794 × 590 m, à 255 m à gauche de s 5792), derrière la précédente : un bloc de 280 × 150 m
    // (un second, vers s 5930, ne trouve pas de place).
    wood('bois-blanchimont-fond', 5650, 'left', 280, 150, 170),
    // Pas posés : ways 762681589 et 740275826 (à plus de 990 m), 175176700 (à 490 m), 175178451 (1,1 ha seulement),
    // 740275713 (derrière les blocs du Kemmel), 34403956 (98 ha au-delà de Stavelot, centre à 772 m : le bord proche ne
    // se lit pas sur l'englobant, [À FOURNIR]). RSR (way 700256585, garage privé) : pas posé.
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 2) : collines et crêtes boisées au-delà de
  // 140 m, cadre `forest` sans pins génériques, bâtiment des stands propre au circuit, passerelle au-dessus de la piste
  // (OSM : pont à s 820), vibreurs rouge et jaune, dégagements peints en vert, ciel couvert, tribunes génériques retirées
  // quand les vraies sont posées.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 284560 « Circuit de Spa Francorchamps » (extrait du 2026-12-15, API 0.6)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (2,3 m d’écart moyen)' },
    { what: 'stands, tribunes, bâtiments', where: 'OpenStreetMap, ways 77352246, 174882363, 1366085152, 1366085153, 1366085154, 297343839, 1353159437, 1353159436, 77352249, 868882525, 175054896, 176136366, 176136371, 77352241, 1134053908, 175535503, 173937052', licence: 'ODbL', used: 'centres et rectangles englobants arrondis repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'bois', where: 'OpenStreetMap, ways 740275715, 186664680, 740275887, 175178450, 175175596, 175213375, 322487697, 740275725, 740275724, 34404055, 175375327, 700259958, 1366085166, 740275714', licence: 'ODbL', used: 'centres, surfaces et englobants, découpés en blocs (attribution à trancher par Dylan)' },
    { what: 'longueur du tour', where: 'Wikidata Q172851, propriété P2043 (lu le 2026-12-15)', licence: 'CC0', used: 'fait seulement (7 003 m)' },
    { what: 'ambiance (forêt de conifères sombres, collines, tribunes couvertes au départ et à La Source, Raidillon, ciel gris)', where: 'onboard pole 2025 (Norris), chaîne Formula 1, https://www.youtube.com/watch?v=dO7UdNWjtsw', licence: 'droits réservés', used: 'regardé seulement' },
    { what: 'catégorie « Circuit de Spa-Francorchamps »', where: 'Wikimedia Commons', licence: 'CC BY-SA 4.0 surtout, 7 CC0', used: 'listée seulement (docs/references/spa.md), aucune photo copiée' },
  ],
}

export default circuit
