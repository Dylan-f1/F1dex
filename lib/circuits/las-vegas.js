// Décor de Las Vegas. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Première tranche du 2026-12-06 (profil de
// ville, Sphere) ; vague 1 du 2026-12-14 (vraies tours du Strip, de Harmon et de Sands, paddock, lac, Sphere recalée).
// Hors `live` : à valider par Dylan (captures et page de choix dans design/2026-12-14/vague1/las-vegas/).
//
// Méthode de placement (2026-12-14) : le tracé OpenStreetMap du circuit (relation 16696508, ODbL) a été recalé sur la
// ligne centrale MultiViewer du jeu (similitude, 4 m d'écart moyen, 21 m au pire) ; les centres des bâtiments
// d'OpenStreetMap et les points Wikidata ont été reportés dans ce repère. Chaque repère est posé à l'abscisse `s` du point
// de piste le plus proche de son centre, du bon côté, façade reculée de `near` m derrière la glissière :
// near ≈ distance du centre à l'axe − profondeur / 2 − 8,4 m (demi-piste 6,5 m + glissière 1,9 m). `length` : le long de
// la piste ; `depth` : vers l'extérieur. Rectangles englobants des contours OSM, arrondis : ordre de grandeur, pas un plan.
// Aucun nom de lieu n'est affiché dans le jeu ; les identifiants restent génériques, les noms ne servent qu'à retrouver
// la source.
//
// `height` (m), `plan` et `tint` sont lus par le dessin (components/circuits/las-vegas.js) ; `floors` n'est qu'un ordre
// de grandeur (hauteur / 4,2 m, la travée des grands bâtiments du jeu).

// Repères « à thème » (réplique au demi de la tour Eiffel, campanile, grande roue) : chacun appartient à un casino précis.
// Ni logo ni nom, mais ils évoquent une marque. **Choix de Dylan du 2026-12-15 (point 2, B) : construits.**
export const THEMED = true

// Hauteur des immeubles génériques de la ville (point 1 de Dylan : « d'après photos et cartes », OSM accepté, 2026-12-15).
// Relevé OSM du 2026-12-17 (Overpass, ODbL) : 358 bâtiments à moins de 350 m de la piste (toits, abris et bateaux écartés),
// dont 138 (39 %) portent `building:levels` ou `height`. Hors tours (plus de 14 niveaux : ce sont les repères ci-dessous),
// 103 bâtiments à 4,3 niveaux en moyenne (10 % : 2 ; 25 % : 2,6 ; médiane 3 ; 75 % : 5 ; 90 % : 8,8). Le long du Strip,
// de Koval Lane, de Sands et de Harmon, ce sont des galeries, parkings et socles de casino de 2 à 9 niveaux, pas des
// immeubles de 5 à 20 étages (l'ancien profil, 40 au plus, avait été validé sans carte). Biais : les 61 % non balisés
// n'ont pas de niveaux ; la part des hôtels de 8 à 14 niveaux est peut-être sous-estimée.
// Réglage : `cityBuildings` ajoute 2 étages par rangée (3 rangées). `floors` [2, 3] donne, mesuré sur le décor généré :
// 10 % à 2, médiane 4, 75 % à 5, 90 % à 7, moyenne 4,0 (contre 4,3 pour OSM). Vérifié par tests/circuits/las-vegas.test.js.
export const FILLER = { floors: [2, 3], tallest: 9 }

const tower = (id, where, size, height, extra = {}) => ({ id, kind: 'tower', ...where, ...size, floors: Math.round(height / 4.2), height, plan: 'slab', ...extra })

const REAL = [
  // Sphere : OSM way 976405284 (height 112) ; Wikidata Q60749353 ; Wikipédia en « Sphere (venue) » : 516 ft (157 m) de
  // large, 366 ft (112 m) de haut. Recalée le 2026-12-14 : centre à 117 m à gauche de s 2355 (Sands Avenue), dans la
  // boucle des virages 7 à 9 ; l'ancienne pose (`plot` vers s 1880) la mettait 112 m trop à l'est.
  // Toujours posée par `plot` (le terrain libre le plus proche de s 2355, à gauche) : seul `plot` garde la place libre
  // `clear` autour d'elle (lib/landmarks.js), sans laquelle les immeubles la cachaient, et tests/city-settings.test.js
  // attend une emprise de 157 m. Résultat : centre à 94 m de l'axe au lieu de 117, à 23 m du vrai (testé).
  // `clear` : en vrai, parkings et rues l'entourent (jugement de Claude). `ball.z` : décalage de la boule dans l'emprise.
  { id: 'sphere', silhouette: true, kind: 'sphere', plot: { s: 2355, side: 'left', length: 157, depth: 157, reach: 140 }, floors: 0, clear: 40, ball: { radius: 78.5, height: 112, z: 0 } },
  // Bâtiment du paddock : OSM way 1198427833 (« Grand Prix Plaza », 4 niveaux, 19,5 m), emprise 307 × 64 m, centre à
  // 60 m à gauche de s 102. Le jeu pose déjà au bord de la voie des stands un bâtiment générique de 10 m de profondeur
  // (lib/pit-lane.js) : ce repère n'en est que l'arrière, sans le chevaucher (testé). Façade, auvent et teintes :
  // jugement de Claude, photos [À FOURNIR].
  { id: 'paddock', kind: 'paddock', side: 'left', s: 102, length: 290, depth: 40, near: 42, close: 12, floors: 5, height: 19.5 },
  // Lac devant le casino du sud-ouest : OSM way 22971030 (water), 310 × 157 m, centre à 97 m à droite de s 4654 ;
  // Wikipédia en « Fountains of Bellagio » : lac de 8,5 acres (3,4 ha). Rectangle de 300 × 115 m (3,45 ha) le long du
  // trottoir ; coins arrondis et balustrade : jugement de Claude (contour réel irrégulier). Eau dessinée, pas une vraie
  // zone d'eau (changement partagé) : la voiture s'arrête à son bord comme devant un bâtiment.
  { id: 'lac', kind: 'lake', side: 'right', s: 4654, length: 300, depth: 115, near: 10, close: 10, floors: 0 },

  // Harmon Avenue (s 5300 à 5950, à moins de 900 m du départ : visibles en capture).
  // OSM way 276427203 (38 niveaux, 128 m), 96 × 100 m, à 62 m à droite de s 5487 ; Wikipédia en « Marriott's Grand
  // Chateau » : tour de 38 étages à trois ailes.
  tower('harmon-trois-ailes', { side: 'right', s: 5487, near: 6, close: 10 }, { length: 100, depth: 96 }, 128, { plan: 'y' }),
  // Wikidata Q3391421 (50 étages), point à 57 m à gauche de s 5509. Ni contour ni hauteur dans OSM : emprise 50 × 40 m
  // et hauteur 160 m (50 × 3,2 m) sont des jugements de Claude, hauteur réelle [À FOURNIR].
  tower('harmon-50-etages', { side: 'left', s: 5509, near: 25, close: 12 }, { length: 50, depth: 40 }, 160),
  // Trois tours de 38 étages, 145 m (OSM ways 95223231, 95223232, 95223224 ; Wikipédia en « The Signature at MGM
  // Grand » : trois tours de 38 étages, verre doré). Contours de 59 × 26 m tournés d'environ 45° par rapport à la rue :
  // posés en carrés de 42 m (jugement).
  tower('harmon-doree-1', { side: 'right', s: 5729, near: 22, close: 10 }, { length: 42, depth: 42 }, 145, { tint: 'gold' }),
  tower('harmon-doree-2', { side: 'right', s: 5727, near: 98, close: 10 }, { length: 42, depth: 42 }, 145, { tint: 'gold' }),
  tower('harmon-doree-3', { side: 'right', s: 5714, near: 181, close: 10 }, { length: 42, depth: 42 }, 145, { tint: 'gold' }),

  // Le Strip, côté ouest (à droite en descendant vers le sud, s 3300 à 5070).
  // Wikidata Q1360313, point à 179 m à droite de s 3342 ; Wikipédia en : tour de 36 étages. Plan en Y, emprise de 110 m
  // et hauteur 115 m (36 × 3,2 m) : jugements de Claude, contour et hauteur [À FOURNIR].
  tower('strip-o-y-nord', { side: 'right', s: 3342, near: 110, close: 16 }, { length: 110, depth: 110 }, 115, { plan: 'y' }),
  // Wikidata Q900983, point à 118 m à droite de s 3752 ; Wikipédia en « The Mirage » : tour de 29 étages en Y.
  // Emprise de 120 m et hauteur 93 m (29 × 3,2 m) : jugements, [À FOURNIR].
  tower('strip-o-y-sud', { side: 'right', s: 3752, near: 50, close: 16 }, { length: 120, depth: 120 }, 93, { plan: 'y' }),
  // Trois tours d'un même casino (OSM ways 134944648 : 30 niveaux, 133 m ; 1176928048 : 26 niveaux, 111 m ;
  // 126267789 : 23 niveaux, 107 m).
  tower('strip-o-trio-1', { side: 'right', s: 4222, near: 266, close: 12 }, { length: 30, depth: 160 }, 133),
  tower('strip-o-trio-2', { side: 'right', s: 4384, near: 135, close: 12 }, { length: 43, depth: 140 }, 111),
  tower('strip-o-trio-3', { side: 'right', s: 4374, near: 293, close: 12 }, { length: 37, depth: 115 }, 107),
  // Tour derrière le lac : OSM way 25723909 (34 niveaux, 120 m), 234 × 161 m, à 344 m à droite de s 4627. Façade
  // courbe : jugement de Claude d'après photos (Commons), plan [À FOURNIR].
  tower('strip-o-lac', { side: 'right', s: 4627, near: 255, close: 12 }, { length: 234, depth: 160 }, 120, { plan: 'curve' }),
  // Deux tours de 184 m (OSM ways 134795273 : 51 niveaux, 45 × 57 m, à 84 m de s 4947 ; 27897905 : 53 niveaux,
  // 39 × 169 m, à 269 m de s 4992 ; Wikipédia en : 52 et 50 étages).
  tower('strip-o-jumelle-1', { side: 'right', s: 4947, near: 47, close: 12 }, { length: 45, depth: 57 }, 184),
  tower('strip-o-jumelle-2', { side: 'right', s: 4992, near: 176, close: 12 }, { length: 39, depth: 169 }, 184),
  // Deux tours au sud-ouest du virage 14 (OSM ways 134930090 : 55 niveaux, 163 m ; 134930092 : 60 niveaux, 183 m).
  tower('strip-o-virage-14-1', { side: 'right', s: 5094, near: 290, close: 12 }, { length: 122, depth: 29 }, 163),
  tower('strip-o-virage-14-2', { side: 'right', s: 5114, near: 377, close: 12 }, { length: 156, depth: 36 }, 183),

  // Le Strip, côté est (à gauche).
  // OSM way 30618090 (37 niveaux, 145 m), 146 × 182 m, à 228 m à gauche de s 3557 ; Wikipédia en « The Venetian Las
  // Vegas » : tour de 35 étages, 480 ft. Plan en U : jugement de Claude. Et OSM way 111322067 (24 niveaux, 99 m), à 244 m
  // de s 3714.
  tower('strip-e-u', { side: 'left', s: 3557, near: 129, close: 12 }, { length: 146, depth: 180 }, 145, { plan: 'u' }),
  tower('strip-e-24-etages', { side: 'left', s: 3714, near: 169, close: 12 }, { length: 97, depth: 134 }, 99),
  // OSM way 111367828 (35 niveaux, 109 m), à 219 m de s 3857 ; Wikipédia en « Harrah's Las Vegas » : tour de 35 étages.
  tower('strip-e-35-etages', { side: 'left', s: 3857, near: 175, close: 12 }, { length: 104, depth: 71 }, 109),
  // OSM way 115773426 (20 niveaux, sans hauteur), à 205 m de s 4014. Hauteur 64 m (20 × 3,2 m) : jugement.
  tower('strip-e-20-etages', { side: 'left', s: 4014, near: 110, close: 12 }, { length: 108, depth: 173 }, 64),
  // OSM ways 115766957 (28 niveaux, 83 m, à 139 m de s 4192) et 115766962 (28 niveaux, 83 m, à 158 m de s 4284) ;
  // Wikipédia en « Flamingo Las Vegas » : hôtel de 28 étages. Emprise du second raccourcie pour ne pas toucher le premier.
  tower('strip-e-28-etages-1', { side: 'left', s: 4192, near: 91, close: 12 }, { length: 90, depth: 80 }, 83),
  tower('strip-e-28-etages-2', { side: 'left', s: 4295, near: 67, close: 12 }, { length: 96, depth: 160 }, 83),
  // OSM way 27831697 (35 niveaux, 112 m), 125 m de côté, à 234 m de s 4687.
  tower('strip-e-35-etages-sud', { side: 'left', s: 4687, near: 163, close: 12 }, { length: 125, depth: 125 }, 112),
  // OSM way 134921373 (39 niveaux, 122 m), 195 × 67 m, à 167 m de s 4949 ; Wikipédia en : tour de 39 étages.
  tower('strip-e-39-etages', { side: 'left', s: 4949, near: 125, close: 12 }, { length: 195, depth: 67 }, 122),

  // Sands Avenue, avant le virage 12.
  // OSM way 30424125 (53 niveaux, 196 m), à 98 m à gauche de s 2880 ; Wikipédia en « The Palazzo » : 50 étages, 642 ft.
  // Contour tourné par rapport à la rue : posé en carré de 110 m (jugement).
  tower('sands-196-m', { side: 'left', s: 2880, near: 34, close: 12 }, { length: 110, depth: 110 }, 196),
  // OSM way 205501268 (187 m), 49 × 230 m, à 244 m à droite de s 2977. Façade courbe et verre bronze : jugement de Claude
  // d'après photos (Commons).
  tower('sands-courbe', { side: 'right', s: 2977, near: 120, close: 12 }, { length: 60, depth: 220 }, 187, { plan: 'curve', tint: 'bronze' }),

  // Tours ajoutées le 2026-12-17 (retour de Dylan : hauteurs réelles le long du Strip et de Koval Lane), à la fin de la
  // liste pour ne rien déplacer. Méthode : emprises OSM (Overpass, ODbL) reportées dans le repère du jeu par une similitude
  // ajustée sur 11 bâtiments déjà placés (échelle 0,997, écart moyen 14 m, 36 m au pire), puis boîte englobante dans le repère
  // de la piste ; near = distance du centre à l'axe − profondeur / 2 − 8,4 m. Hauteur : balise `height` d'OSM, sinon niveaux
  // × 3,2 m (jugement de Claude, [À FOURNIR : hauteur réelle]). Écartés parce qu'ils chevauchent une tour déjà placée : ways
  // 52194829 (même tour que strip-o-virage-14-1 à 1,3 m près), 134930088, 134921379, 134921371, 134949402, 472669744.
  // Le Strip, côté ouest (à droite) : OSM way 52134834 (« Veer Towers East », 37 niveaux, height 132) et 52134835 (« West »,
  // 37 niveaux, 132) ; way 27897911 (18 niveaux, sans hauteur : 58 m) ; ways 134949102 (22 niveaux, 71 m) et 134949098
  // (16 niveaux, 52 m).
  tower('veer-est', { side: 'right', s: 5132, near: 146, close: 12 }, { length: 56, depth: 40 }, 132),
  tower('veer-ouest', { side: 'right', s: 5127, near: 190, close: 12 }, { length: 59, depth: 41 }, 132),
  tower('strip-o-18-niveaux', { side: 'right', s: 5334, near: 118, close: 12 }, { length: 88, depth: 66 }, 58),
  tower('strip-o-22-niveaux', { side: 'right', s: 4159, near: 190, close: 12 }, { length: 60, depth: 76 }, 71),
  tower('strip-o-16-niveaux', { side: 'right', s: 4279, near: 211, close: 12 }, { length: 73, depth: 38 }, 52),
  // Le Strip, côté est (à gauche) : OSM way 128632721 (23 niveaux, 72 m) et way 27897921 (25 niveaux, 80 m).
  tower('strip-e-23-niveaux', { side: 'left', s: 3867, near: 96, close: 12 }, { length: 67, depth: 33 }, 72),
  tower('strip-e-25-niveaux', { side: 'left', s: 4579, near: 88, close: 12 }, { length: 26, depth: 126 }, 80),
  // Koval Lane (à droite de s 1800 à 1950, 340 à 360 m de la piste) : OSM ways 156624462 (18 niveaux, 58 m) et 182464631
  // (20 niveaux, 64 m), sans hauteur dans OSM.
  tower('koval-18-niveaux', { side: 'right', s: 1935, near: 310, close: 12 }, { length: 48, depth: 48 }, 58),
  tower('koval-20-niveaux', { side: 'right', s: 1810, near: 334, close: 12 }, { length: 57, depth: 41 }, 64),
]

// Repères « à thème » (voir THEMED).
export const THEMED_LANDMARKS = [
  // Réplique au demi de la tour Eiffel : OSM way 27831699 (165 m), 57 × 55 m, à 81 m à gauche de s 4689 ; Wikipédia en
  // « Paris Las Vegas » : 540 ft. Treillis simplifié : jugement de Claude.
  { id: 'tour-treillis', kind: 'lattice', side: 'left', s: 4689, length: 55, depth: 55, near: 44, close: 10, floors: 0, height: 165 },
  // Campanile : OSM way 43875964 (96 m), 17 m de côté, à 52 m à gauche de s 3659. Brique et toit en pointe : jugement.
  { id: 'campanile', kind: 'campanile', side: 'left', s: 3659, length: 17, depth: 17, near: 35, close: 10, floors: 0, height: 96 },
  // Grande roue : Wikidata Q892103 (point à 365 m à gauche de s 1400, Koval Lane) ; Wikipédia en « High Roller (Ferris
  // wheel) » : 550 ft (167,6 m), roue de 520 ft (158,5 m), 28 cabines. Orientation de la roue : jugement, [À FOURNIR].
  { id: 'grande-roue', kind: 'wheel', side: 'left', s: 1400, length: 172, depth: 30, near: 342, close: 16, floors: 0, height: 167.6 },
]

const circuit = {
  key: '152', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'las-vegas', // adresse d'essai : /garage?decor=las-vegas
  name: 'Las Vegas', // nom OpenF1 (lib/season-snapshot.js)
  country: 'United States',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Le Strip.
  setting: 'urban',
  live: false, // true seulement quand Dylan a validé le décor
  walls: { style: 'beton-rouge-blanc' }, // mur béton peint, grillage au-dessus (choix de Dylan du 2026-12-15, point 7.4)
  // Nuit (capacité commune du 2026-12-15, lib/night.js) : course de nuit ; ciel « B, nuit pleine » (choix de Dylan du
  // 2026-12-09), mâts de projecteurs, fenêtres allumées. Vaut en essai (?decor=) tant que le circuit n'est pas `live`.
  night: true,
  // Tours crème et blanches, verre doré ou bronze, stuc beige au pied. Teintes relevées à l'œil sur des photos de
  // Wikimedia Commons, lues seulement. `tower` : mur-rideau vitré. Étages des immeubles génériques : voir FILLER.
  palette: {
    walls: ['#e9e2d3', '#d8c7a8', '#c9a35a', '#efe9dc', '#a8b4bd'],
    tall: ['#c9a35a', '#e9e2d3', '#8a6a45'],
    roofs: ['#8d8a85'],
    ground: { lush: '#cbc4b6', dry: '#b9ae98' },
    style: 'tower', ...FILLER, gables: 0,
  },
  landmarks: THEMED ? [...REAL, ...THEMED_LANDMARKS] : REAL,
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 1) : la nuit et ses lumières, murs de béton
  // et grillage continus, vraie eau, hauteur du bâtiment des stands propre au circuit.
  sources: [
    { what: 'tracé du circuit (recalage)', where: 'OpenStreetMap, relation 16696508 « Las Vegas Strip Circuit »', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (4 m d’écart moyen)' },
    { what: 'emprises et hauteurs des tours, du paddock, du lac', where: 'OpenStreetMap, ways 1198427833, 22971030, 276427203, 95223224, 95223231, 95223232, 134944648, 1176928048, 126267789, 25723909, 134795273, 27897905, 134930090, 134930092, 30618090, 111322067, 111367828, 115773426, 115766957, 115766962, 27831697, 134921373, 30424125, 205501268, 976405284, 27831699, 43875964', licence: 'ODbL', used: 'centres, rectangles englobants, niveaux et hauteurs (`building:levels`, `height`)' },
    { what: 'hauteur des immeubles génériques ; 9 tours ajoutées (Strip, Koval Lane)', where: 'OpenStreetMap, requêtes Overpass du 2026-12-17 : bâtiments à moins de 350 m de la relation 16696508 ; ways 52134834, 52134835, 27897911, 134949102, 134949098, 128632721, 27897921, 156624462, 182464631', licence: 'ODbL', used: 'niveaux, hauteurs, emprises (reportées dans le repère du jeu par similitude), statistiques de hauteur' },
    { what: 'socles bas, bandes de fenêtres, palmiers, parvis', where: 'Commons « Las Vegas Strip from Resorts World February 2023 HDR 1.jpg » (King of Hearts, CC BY-SA 4.0), « Bally\'s Las Vegas rear.jpg » (AJFU, CC BY-SA 4.0), « Las Vegas Monorail (10156846283).jpg » (DearEdward, CC BY 2.0)', licence: 'CC BY-SA 4.0 ; CC BY 2.0', used: 'lues seulement' },
    { what: 'Sphere, points des casinos sans contour, grande roue', where: 'Wikidata Q60749353, Q1360313, Q900983, Q3391421, Q892103', licence: 'CC0', used: 'coordonnées, étages' },
    { what: 'étages, hauteurs, lac, formes (trois ailes, Y, verre doré)', where: 'Wikipédia en « Sphere (venue) », « Las Vegas Strip Circuit », « Fountains of Bellagio », « Marriott’s Grand Chateau », « The Signature at MGM Grand », « The Mirage », « Treasure Island Hotel and Casino », « The Venetian Las Vegas », « The Palazzo », « Harrah’s Las Vegas », « Flamingo Las Vegas », « Cosmopolitan of Las Vegas », « Planet Hollywood Las Vegas », « Paris Las Vegas », « High Roller (Ferris wheel) »', licence: 'CC BY-SA 4.0', used: 'faits seulement' },
    { what: 'teintes des tours', where: 'Commons « Las Vegas (Nevada, USA), The Strip -- 2012 -- 6215.jpg » (Dietmar Rabich) et « Las Vegas Strip from Resorts World February 2023 HDR 1.jpg » (King of Hearts)', licence: 'CC BY-SA 4.0', used: 'lue seulement' },
    { what: 'ambiance de course (murs, grillage, nuit)', where: 'onboard pole 2025, chaîne Formula 1 (youtube.com/watch?v=wtXxkGvrokA)', licence: 'droits réservés', used: 'regardé seulement' },
  ],
}

export default circuit
