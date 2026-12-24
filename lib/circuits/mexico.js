// Décor de Mexico (Autódromo Hermanos Rodríguez, Ciudad Deportiva Magdalena Mixhuca). Fichier du circuit : seul l'agent
// de ce circuit le modifie (règles dans docs/CIRCUITS.md). Données seulement, aucun import (testé par
// tests/circuits-registry.test.js). Vague 3 du 2026-12-15 : le stade que la piste traverse (deux tribunes en L, une de
// chaque côté de la piste), le bâtiment des stands, les tribunes de la ligne droite, du premier virage et de la
// Peraltada, le stade de baseball au toit en trident, le vélodrome, la coupole du Palais des sports, deux halls, et le
// parc (pelouses et allées d'arbres) qui tient la ville générique à distance. Hors `live` : à valider par Dylan
// (captures et page de choix dans design/2026-12-15/vague3/mexico/).
//
// Méthode de placement (comme Interlagos) : extrait OpenStreetMap de la zone (API 0.6, quatre tuiles de la boîte
// -99.100,19.395,-99.078,19.412, le 2026-12-15, ODbL, lu seulement, **mesure seulement**). Les voies `highway=raceway` +
// `sport=motor` (sans la voie des stands) sont recalées sur la ligne centrale MultiViewer du jeu (similitude : échelle
// 0,9985, miroir, 3,0 m d'écart moyen, 9,8 m au pire). Le tour du jeu fait 4 243 m ; longueur réelle [À FOURNIR] (non
// relue). Pour chaque objet OSM : coins arrondis au mètre dans le repère du jeu, puis la plus petite emprise posable qui
// les contient (abscisse, côté, recul, longueur, profondeur). Seuls des rectangles et des points arrondis sont repris ;
// aucun contour n'est copié. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outils : design/2026-12-15/vague3/mexico/outils/
// (osm-recalage.mjs, emprises-osm.mjs, stade.mjs, carte.mjs ; relevé dans osm-releve.txt ; ignorés par git).
//
// Repères de la piste (s du jeu) : ligne droite des stands de 0 à 1100, virages 1 à 3 de 1140 à 1390, l'« Ese » de 2515
// à 3100, entrée du stade vers 3560, virages du stade de 3560 à 3930 (passage sous la passerelle de 3907 à 3929), fin de
// la Peraltada de 3930 à 4170. Le circuit tourne dans le sens des aiguilles d'une montre : la droite est l'intérieur
// (stands, stade de baseball).
//
// Aucun nom n'est affiché dans le jeu ; les noms commerciaux des stades ne sont écrits nulle part : les objets sont
// cités par leur numéro OSM ou Wikidata. Aucune enseigne.
//
// Le cadre reste `urban` (jugement du 2026-11-28) : la glissière y est à 1,9 m du bord et un repère reste à 13,9 m de
// l'axe au moins. La réalité est un circuit permanent dans un parc des sports (pelouses, allées d'arbres, terrains,
// murs de béton, grillages, dégagements peints) : le rapport de la vague 3 propose un autre cadre. Pour en changer,
// régler les deux nombres ci-dessous (hors ville : `WALL = 6.5 + 18.9`, `MIN = 0`, lib/landmarks.js RUNOFF) ; les
// `near` en découlent (les tribunes reculeront alors de 17 m environ).
const WALL = 6.5 + 1.9 // m de l'axe à la glissière de la ville (demi-largeur + STREET_WALL, lib/landmarks.js)
const MIN = 5.5 // m : la façade reste au moins à WALL + MIN de l'axe (CLEAR de lib/landmarks.js)
// `near` d'une emprise dont le bord proche est à `front` m de l'axe (emprise calculée sur le relevé OSM).
const near = (front) => Math.max(MIN, Math.round(front - WALL))

// Tribune réelle (OSM `building=grandstand` ou `leisure=bleachers`) : gradins nus face à la piste, sans toit (onboard
// 2025, t 2 à 14 et t 62 à 66).
const stand = (id, s, side, length, depth, front) => ({ id, kind: 'tribuna', side, s, length, depth, near: near(front), close: 10, floors: 0 })
// Quartier de maisons basses (OSM : des centaines de petits `building=yes` en damier au-delà des avenues qui bordent le
// parc). Seule la densité est reprise (nombre de bâtiments par tranche), pas les bâtiments : le dessin tire des maisons
// de 1 à 3 niveaux sur des parcelles étroites (jugement, page de choix point 4).
const colonia = (id, s, length, depth, front) => ({ id, kind: 'colonia', side: 'left', s, length, depth, near: near(front), close: 20, floors: 2 })
// Parc des sports (OSM : `landuse=grass`, `natural=tree_row`, `leisure=pitch` tout autour de la piste ; onboard t 10 à 14
// et t 50 : pelouses et grands arbres épars au-dessus des murs) : pelouse et allées d'arbres. Ces blocs réservent la bande
// de 14 à 76 m de part et d'autre de la piste là où rien d'autre n'est posé, pour que la ville générique (cadre `urban`)
// ne s'y mette pas. Générés par design/2026-12-15/vague3/mexico/outils/parque.mjs (chaque bloc tient à sa place exacte) :
// la position des arbres est un jugement (allées parallèles à la piste), pas un relevé.
const park = (s, side, length, depth, back = 6) => ({ id: `parque-${side === 'left' ? 'g' : 'd'}-${s}`, kind: 'parque', side, s, length, depth, near: near(WALL + back), close: 4, floors: 0 })

const circuit = {
  key: '65', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'mexico', // adresse d'essai : /garage?decor=mexico
  name: 'Mexico City', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Mexico',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan. Parc des sports
  // au milieu de la ville : voir plus haut et le rapport de la vague 3.
  setting: 'urban',
  live: false, // true seulement quand Dylan a validé le décor
  // Couleurs des immeubles génériques qui restent (une centaine, dans les creux des virages : le parc couvre le reste) et
  // du sol de la ville (le cadre `urban` les dessine). En vrai, ce sont des bâtiments bas du parc des sports et, plus
  // loin, des maisons de 1 à 3 niveaux (OSM : `building:levels` de 1 à 3, quelques immeubles de 6 niveaux à 430 m de la
  // Peraltada). Enduits clairs et quelques couleurs, toits-terrasses gris ; sol de béton poussiéreux. Teintes et hauteurs :
  // jugement de Claude, à trancher (page de choix, point 6 ; `null` = les teintes neutres d'avant).
  palette: {
    walls: ['#e6e1d4', '#d9cfba', '#e3b35a', '#d98b6a', '#c9c5ba', '#8fb4c8'],
    tall: ['#d9d6cc', '#c8c4ba'],
    roofs: ['#9e9b94', '#8f8c86'],
    ground: { lush: '#c4c7ae', dry: '#c6bc9f' },
    floors: [1, 3],
    tallest: 4,
  },
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Le stade d'abord (repère clé), puis les
  // bâtiments, les tribunes, enfin le parc.
  landmarks: [
    // --- Le stade (virages 12 à 15, s 3560 à 3930) ---
    // Deux tribunes en L, face à face de part et d'autre de la piste, reliées par une passerelle au-dessus de la piste
    // (OSM way 1315400019, `building=bridge`, s 3907 à 3929, de 7 m à gauche à 21 m à droite : pas construite,
    // changement partagé demandé). Enceinte du stade : OSM way 1315412542, 291 × 279 m. Chaque bras est une emprise ;
    // `arm` donne le bras réel dans le repère du jeu (bord intérieur A → B face au terrain, profondeur vers `o`), arrondi
    // au mètre, que le dessin suit (rien ne dépasse de l'emprise : testé). Hauteurs [À FOURNIR] (pas dans OSM) : 0,5 m de
    // montée par mètre de profondeur, jugement.
    // Tribune sud, OSM way 1315400018 : bras long le long de l'entrée du stade (à gauche de s 3650 à 3700, bord proche à
    // 19 à 28 m), bras court qui finit au mur de la piste sous la passerelle (à 6 m de l'axe). Deux emprises qui ne se
    // chevauchent pas (marge de 3 m entre repères, lib/landmarks.js) : le bras long est raccourci de 16 m côté coude, le
    // bras court prolongé de 6 m vers le coude et raccourci de 12 m côté piste (il reste à 18 m de l'axe, règle de la
    // ville). Le coin arrondi du L manque (écart noté dans le rapport).
    { id: 'estadio-sur', kind: 'graderio', side: 'left', s: 3678, length: 59, depth: 101, near: near(WALL + 9), close: 6, floors: 0, arm: { A: [-523, 307], B: [-610, 339], o: [13, 33] } },
    { id: 'estadio-sur-codo', kind: 'graderio', side: 'left', s: 3911, length: 38, depth: 34, near: near(WALL + 10), close: 6, floors: 0, arm: { A: [-623, 349], B: [-636, 324], o: [-29, 17] } },
    // Tribune nord, OSM way 377679562 : dos à la Peraltada (à droite de s 4088 à 4212, à 25 à 60 m), face au terrain ;
    // bras court jusqu'à la passerelle (à 20 m de l'axe). Bras long raccourci de 16 m côté coude, bras court prolongé de
    // 4 m vers le coude.
    { id: 'estadio-norte', kind: 'graderio', side: 'right', s: 4158, length: 100, depth: 41, near: near(WALL + 32), close: 6, floors: 0, arm: { A: [-588, 188], B: [-662, 244], o: [-21, -28] } },
    { id: 'estadio-norte-codo', kind: 'graderio', side: 'right', s: 3911, length: 40, depth: 46, near: near(WALL + 11), close: 6, floors: 0, arm: { A: [-677, 251], B: [-657, 288], o: [-30, 16] } },

    // --- Ligne droite des stands (s 0 à 1100) ---
    // Bâtiment des stands : OSM way 377679570 (`building=yes`, 3 niveaux), de s −20 à 285, à droite, de 30 à 70 m.
    // Raccourci à s 1 à 291 (la tribune nord du stade est juste avant). Le jeu pose déjà au bord de la voie un bâtiment
    // des stands générique (de 20 à 30 m, s 17 à 167) : le vrai est posé juste derrière, façade à 33,4 m (3,4 m plus loin
    // que la vraie), fond à 71 m. Hauteur : 3 niveaux et une terrasse, 15 m, jugement ; photo [À FOURNIR].
    { id: 'pits', kind: 'pits', side: 'right', s: 146, length: 290, depth: 38, near: near(WALL + 25), close: 8, floors: 3, height: 15, pitMargin: 6 },
    // Tribunes en face des stands : OSM ways 377679571 (s 19 à 197, à 24 à 43 m) et 377679572 (s 210 à 300, à 27 à 44 m).
    stand('tribuna-principal', 103, 'left', 191, 22, WALL + 14),
    stand('tribuna-recta', 256, 'left', 94, 21, WALL + 16),
    // Gradins le long de la ligne droite : OSM ways 1212660336 (s 655 à 735) et 1212660337 (s 735 à 835), à 15 à 26 m.
    stand('gradas-recta-1', 696, 'left', 83, 15, WALL + 6),
    stand('gradas-recta-2', 793, 'left', 98, 12, WALL + 7),

    // --- Virages 1 à 3 (s 1140 à 1390) ---
    // Gradins OSM `leisure=bleachers` à l'extérieur : ways 1191967004 (s 1124, bord à 11 m : reculé de 3 m),
    // 605366591 (s 1176, bord à 14 m), 605366589 (s 1211, à 42 m), 605366586 (s 1353), 999257666 (s 1412) ; à
    // l'intérieur : 1191525031 (s 1271) et 1162963329 (s 1381).
    stand('gradas-v1-a', 1118, 'left', 34, 26, WALL + 5.5),
    stand('gradas-v1-b', 1180, 'left', 70, 28, WALL + 7),
    stand('gradas-v1-c', 1211, 'left', 74, 58, WALL + 40),
    stand('gradas-v2', 1356, 'left', 90, 49, WALL + 6),
    stand('gradas-v3', 1428, 'left', 40, 19, WALL + 6),
    stand('gradas-v2-int', 1271, 'right', 60, 19, WALL + 17),
    stand('gradas-v3-int', 1381, 'right', 60, 50, WALL + 19),

    // --- Stade de baseball (intérieur des virages 1 à 3) ---
    // OSM way 827822088 (`leisure=stadium`, Wikidata [À FOURNIR]) : tribunes en V derrière le marbre (ways 828705058,
    // 828705060, 1313865160, 2 niveaux, 10 m), gradins de champ extérieur en arc (way 828705076, 2 niveaux), toit en
    // trident au-dessus du V (way 828705077, `building=roof`, 202 × 219 m, toit blanc d'après `roof:colour`). `park` :
    // points arrondis dans le repère du jeu, lus par le dessin (centre du terrain, rayons et angles de l'arc, bras du V).
    // Le toit n'est pas recopié : trois lames et des dents dessinées à la main (jugement), photo [À FOURNIR].
    {
      id: 'beisbol', kind: 'beisbol', side: 'right', s: 1036, length: 230, depth: 235, near: near(WALL + 49), close: 6, floors: 0,
      park: {
        field: [405, -220], // centre de l'arc du champ extérieur
        outfield: { inner: 75, outer: 105, from: -42, to: 88 }, // m et degrés (atan2(z, x) dans le repère du jeu)
        arms: [{ A: [346, -246], B: [380, -144], o: [-28, 9] }, { A: [352, -256], B: [445, -291], o: [-8, -22] }],
        plate: [338, -252], // sommet du V
        // Lame centrale du toit vers l'esplanade : en vrai 130 m dans cette direction ; le dessin l'arrête au bord de
        // l'emprise (sinon l'emprise touchait la ligne droite). Dents par lame : jugement.
        roof: { dir: [-0.95, -0.31], reach: 130, prongs: 7 },
      },
    },

    // --- Bâtiments du parc des sports ---
    // Vélodrome : OSM way 377679564 (`building=stadium`, `roof:shape=dome`), à gauche de s 3193 à 3320, bord proche à
    // 22 m, 120 × 74 m. Ovale sous un toit bombé ; hauteur [À FOURNIR], 14 m au faîte, jugement.
    { id: 'velodromo', kind: 'velodromo', side: 'left', s: 3261, length: 125, depth: 78, near: near(WALL + 11), close: 8, floors: 1, height: 14 },
    // Halls de la piscine et des sports : OSM ways 377555345 (s 2645, 109 × 113 m) et 377555342 (s 2722, 109 × 113 m),
    // à gauche de l'Ese ; way 1309442839 (s 2140, 144 × 28 m, bord à 18 m). Hauteurs [À FOURNIR] : 12 et 8 m, jugement.
    { id: 'pabellon-1', kind: 'pabellon', side: 'left', s: 2651, length: 115, depth: 118, near: near(WALL + 13), close: 8, floors: 2, height: 12 },
    { id: 'pabellon-2', kind: 'pabellon', side: 'left', s: 2140, length: 144, depth: 24, near: near(WALL + 10), close: 8, floors: 1, height: 8 },
    // Palais des sports (Wikidata Q301937, Félix Candela, Antonio Peyri, Enrique Castañeda, 1968) : coupole de cuivre en
    // paraboloïdes hyperboliques. OSM relation 20951534 (way extérieur 126607350), à gauche de la fin de la Peraltada, à
    // 192 m au plus près. Diamètre de la coupole [À FOURNIR] : 0,75 × la plus petite dimension de l'emprise OSM, jugement.
    { id: 'palacio', kind: 'palacio', side: 'left', s: 3976, length: 246, depth: 248, near: near(WALL + 181), close: 10, floors: 0 },

    // --- Peraltada (s 3930 à 4243) ---
    // Gradins OSM `leisure=bleachers` à l'extérieur : ways 999255087 à 999255082 (s 4077 à 4167, six gradins de 20 × 9 m
    // en arc, bord à 16 à 25 m), réunis en deux emprises droites et la tribune 736211980 (s 4216, 55 × 14 m, à 22 m).
    stand('gradas-peraltada-1', 4085, 'left', 70, 14, WALL + 6),
    stand('gradas-peraltada-2', 4151, 'left', 60, 15, WALL + 12),
    stand('tribuna-peraltada', 4215, 'left', 46, 16, WALL + 12),

    // --- La ville autour du parc (OSM, densité de petits bâtiments par tranche de 50 m) ---
    // Au nord de la ligne droite (à gauche de s 0 à 1000), de 300 à 700 m : 30 à 125 bâtiments par tranche.
    colonia('colonia-recta-1', 330, 380, 160, 300),
    colonia('colonia-recta-2', 760, 380, 160, 300),
    // À l'est des virages 1 à 3 (à gauche de s 1250, dès 100 m) et de l'épingle (à gauche de s 2000 à 2250, dès 150 m).
    colonia('colonia-este', 1250, 160, 120, 130),
    colonia('colonia-horquilla', 2120, 220, 120, 160),

    // --- Le parc (pelouses et allées d'arbres), en dernier ---
    park(340, 'left', 56, 62),
    park(412, 'left', 80, 62),
    park(546, 'left', 180, 62),
    park(940, 'left', 180, 62),
    park(1062, 'left', 56, 62),
    park(1220, 'left', 36, 28),
    park(1542, 'left', 180, 62),
    park(1691, 'left', 110, 62),
    park(1840, 'left', 180, 62),
    park(1952, 'left', 36, 62),
    park(2086, 'left', 80, 28),
    park(2244, 'left', 180, 62),
    park(2408, 'left', 140, 62),
    park(2506, 'left', 36, 28),
    park(2900, 'left', 180, 62),
    park(3108, 'left', 36, 62),
    park(3154, 'left', 36, 62),
    park(3360, 'left', 56, 28),
    park(3482, 'left', 180, 62),
    park(3616, 'left', 80, 62),
    park(3828, 'left', 36, 28),
    park(3964, 'left', 180, 62),
    park(384, 'right', 180, 62),
    park(548, 'right', 140, 62),
    park(683, 'right', 110, 62),
    park(803, 'right', 110, 62),
    park(938, 'right', 140, 28),
    park(1073, 'right', 110, 28),
    park(1444, 'right', 36, 44),
    park(1496, 'right', 36, 62),
    park(1614, 'right', 180, 44),
    park(1763, 'right', 110, 62),
    park(1846, 'right', 36, 62),
    park(1902, 'right', 56, 62),
    park(1974, 'right', 80, 28),
    park(2046, 'right', 56, 44),
    park(2598, 'right', 140, 44),
    park(2768, 'right', 180, 62),
    park(3042, 'right', 180, 62),
    park(3226, 'right', 180, 62),
    park(3410, 'right', 180, 62),
    park(3532, 'right', 56, 62),
    park(3730, 'right', 140, 44),
    // Second passage : blocs plus courts ou plus reculés (intérieur des virages, derrière les gradins).
    park(666, 'left', 48, 40, 34),
    park(718, 'left', 48, 40, 34),
    park(770, 'left', 48, 40, 24),
    park(814, 'left', 32, 40, 24),
    park(1248, 'left', 48, 40, 34),
    park(1420, 'left', 48, 40, 34),
    park(2300, 'left', 48, 28),
    park(2716, 'left', 32, 40, 34),
    park(2765, 'left', 22, 28, 14),
    park(2984, 'left', 48, 40),
    park(3036, 'left', 48, 28, 14),
    park(3579, 'left', 22, 40, 34),
    park(4038, 'left', 48, 40, 34),
    park(4090, 'left', 48, 40, 34),
    park(4142, 'left', 48, 40, 34),
    park(4194, 'left', 48, 40, 34),
    park(4233, 'left', 22, 40, 34),
    park(1156, 'right', 32, 28, 14),
    park(2021, 'right', 22, 28, 14),
    park(2196, 'right', 32, 28, 14),
    park(2856, 'right', 32, 40),
    park(3127, 'right', 22, 40, 24),
    park(3813, 'right', 22, 28),
    // Troisième passage : petits blocs (creux des virages, terrain du stade).
    park(1244, 'left', 28, 14, 16),
    park(1280, 'left', 12, 10, 10),
    park(1317, 'left', 18, 10),
    park(1990, 'left', 28, 10, 10),
    park(2548, 'left', 28, 14, 10),
    park(2706, 'left', 28, 10),
    park(2736, 'left', 12, 14),
    park(3186, 'left', 12, 10),
    park(3645, 'left', 18, 30, 46),
    park(3718, 'left', 12, 10),
    park(3856, 'left', 40, 10, 16),
    park(3940, 'left', 12, 10),
    park(4018, 'left', 40, 14),
    park(273, 'right', 18, 10, 10),
    park(1207, 'right', 18, 10, 10),
    park(1247, 'right', 18, 10),
    park(2076, 'right', 12, 20, 16),
    park(2161, 'right', 18, 10),
    park(2364, 'right', 12, 10),
    park(2443, 'right', 18, 10),
    park(2536, 'right', 40, 10),
    park(2683, 'right', 18, 10),
    park(2708, 'right', 12, 10),
    park(2826, 'right', 12, 10),
    park(2898, 'right', 40, 10, 10),
    park(3110, 'right', 40, 10),
    park(3572, 'right', 12, 10),
    park(3596, 'right', 28, 10, 24),
    park(3638, 'right', 12, 10),
    park(3788, 'right', 40, 20),
    park(3868, 'right', 40, 10, 10),
    park(3990, 'right', 28, 10, 10),
    park(4038, 'right', 12, 10),
    park(4068, 'right', 28, 20, 10),
    park(4131, 'right', 18, 10, 16),
    park(4159, 'right', 18, 10, 16),
    park(4187, 'right', 18, 10, 16),
    park(4224, 'right', 12, 10, 16),
  ],
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, voies highway=raceway sport=motor de l’Autódromo Hermanos Rodríguez (extrait du 2026-12-15, API 0.6, boîte -99.100,19.395,-99.078,19.412)', licence: 'ODbL', used: 'mesure seulement : recalage de la carte sur la ligne centrale du jeu (3,0 m d’écart moyen)' },
    { what: 'stade traversé par la piste, passerelle, stands, tribunes et gradins', where: 'OpenStreetMap, ways 1315412542, 1315400018, 1315400019, 377679562, 377679570, 377679571, 377679572, 1212660336, 1212660337, 1191967004, 999255082 à 999255087 (cités dans les commentaires)', licence: 'ODbL', used: 'mesure seulement : rectangles et bras arrondis au mètre (attribution à trancher par Dylan)' },
    { what: 'stade de baseball, vélodrome, halls, Palais des sports', where: 'OpenStreetMap, ways 827822088, 828705058, 828705076, 828705077, 377679564, 377555345, 377555342, relation 20951534', licence: 'ODbL', used: 'mesure seulement : emprises, bras du V, arc des gradins, centre du terrain' },
    { what: 'parc (pelouses, alignements d’arbres, terrains) et densité des maisons autour', where: 'OpenStreetMap, landuse=grass, natural=tree_row, leisure=pitch, building=yes de la même boîte', licence: 'ODbL', used: 'mesure seulement : où poser parc et quartiers, nombre de bâtiments par tranche ; aucun contour repris' },
    { what: 'Palais des sports', where: 'Wikidata Q301937 (cité par l’objet OSM)', licence: 'CC0', used: 'identification seulement ; diamètre de la coupole [À FOURNIR]' },
    { what: 'ambiance (tribunes nues sans toit, murs de béton, pelouses et grands arbres, toit blanc du stade de baseball, maisons basses)', where: 'onboard pole 2025 (Norris), chaîne Formula 1, https://www.youtube.com/watch?v=1ML-7FvHcYk', licence: 'droits réservés', used: 'regardé seulement' },
    { what: 'catégorie « Autódromo Hermanos Rodríguez »', where: 'Wikimedia Commons', licence: 'licences libres variées', used: 'listée seulement (docs/references/mexico.md), aucune photo copiée' },
    { what: 'longueur réelle du tour, hauteurs des tribunes, photo du bâtiment des stands', where: '[À FOURNIR]', licence: '', used: '' },
  ],
}

export default circuit
