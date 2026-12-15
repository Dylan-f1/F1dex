// Décor d'Austin (Circuit of the Americas). Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans
// docs/CIRCUITS.md). Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 3 du 2026-12-15 :
// la tour d'observation et son voile rouge au-dessus de la scène de l'amphithéâtre, les gradins de l'amphithéâtre, la
// tribune principale, le bâtiment des stands, les tribunes des virages 1, 12 et 15, le bâtiment du virage 20, un bâtiment
// à l'entrée des stands, trois parkings et deux bois de chênes. Hors `live` : à valider par Dylan (captures et page de
// choix dans design/2026-12-15/vague3/austin/).
//
// Méthode de placement (comme Interlagos et Silverstone) : extrait OpenStreetMap de la zone (API 0.6, trois tuiles de la
// boîte -97.650,30.124,-97.618,30.142, le 2026-12-15, ODbL, lu seulement : mesure de référence). Les voies
// `highway=raceway` du Grand Prix (sans la voie des stands, le karting ni les tracés courts) sont recalées sur la ligne
// centrale MultiViewer du jeu (similitude : échelle 0,995, miroir, 2,8 m d'écart moyen, 11,7 m au pire). Le tour du jeu
// fait 5 424 m, le vrai 5 514 m (Wikipédia en). Pour chaque objet OSM : abscisse `s`, côté, bord proche et lointain le
// long de la normale à la piste, d'où un rectangle le long de la piste. Seuls des centres et des rectangles arrondis sont
// repris ; aucun contour n'est copié. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outils : design/2026-12-15/vague3/austin/outils/ (osm-recalage.mjs,
// mesure.mjs, relevé dans osm-releve.txt ; ignorés par git).
//
// Virages d'après les voies OSM nommées (s du jeu) : virage 1 s 637 (sommet de la montée), 2 s 882, 3 à 9 s 1150 à 1950
// (les S), 12 s 3720 (bout de la ligne droite opposée), 13 à 15 s 3945 à 4155 (le « stade »), 16 à 18 s 4220 à 4680,
// 19 s 4980, 20 s 5257. Austin tourne dans le sens inverse des aiguilles d'une montre : la gauche est l'intérieur.
//
// Hors ville, un repère reste derrière le plus large dégagement possible : son bord proche est au moins à
// 6,5 + 18,9 = 25,4 m de l'axe (lib/landmarks.js). `near` = bord proche réel − 25,4, au moins 0 ; quand le vrai bord est
// plus près, le repère est reculé (écart noté). Aucun nom n'est affiché dans le jeu ; les noms ne servent qu'à retrouver
// la source. Aucune enseigne, aucun logo, aucun écran. `height` (m), `tiers`, `roof`, `frame` et les points `tower`,
// `base`, `stage` sont lus par le dessin (components/circuits/austin.js).
const RUNOFF = 6.5 + 18.9 // m de l'axe au bord proche le plus près permis hors ville (lib/landmarks.js)
// `near` d'un rectangle dont le bord proche est, en vrai, à `front` m de l'axe.
const near = (front) => Math.max(0, Math.round(front - RUNOFF))

// Tribune réelle (OSM `building=grandstand`).
const stand = (id, s, side, length, depth, front, extra = {}) => ({ id, kind: 'stand', side, s, length, depth, near: near(front), close: 10, floors: 0, ...extra })
// Parking réel (OSM `amenity=parking`) : rectangle du cœur, plus petit que l'englobant.
const lot = (id, s, side, length, depth, front) => ({ id, kind: 'parking', side, s, length, depth, near: near(front), close: 12, floors: 0 })
// Bois (OSM `natural=wood`) : rectangle du cœur, plus petit que l'englobant (contours irréguliers).
const wood = (id, s, side, length, depth, front) => ({ id, kind: 'oaks', side, s, length, depth, near: near(front), close: 12, floors: 0 })

const circuit = {
  key: '9', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'austin', // adresse d'essai : /garage?decor=austin
  name: 'Austin', // nom OpenF1 (lib/season-snapshot.js)
  country: 'United States',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan. Prairie plate et
  // sèche, très peu d'arbres (onboard 2025, t 18 à 26 et t 46 à 58) : `plain` convient.
  setting: 'plain',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // hors ville : pas d'immeubles
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. La tour d'abord (le coin le plus serré), puis
  // la ligne droite, les tribunes des virages, les bâtiments, les parkings et les bois.
  landmarks: [
    // --- Tour d'observation et scène de l'amphithéâtre (virages 17 et 18) ---
    // Tour : OSM node 7911006730 (`man_made=tower`, `tower:type=observation`, `height=76.5`) et way 847781224 (fût,
    // 12 × 16 m, `height=76.5`), à 58 m à droite de s 4588. Socle : way 998801550 (22 × 27 m). Scène : way 847781223
    // (`amenity=theatre`, 35 × 35 m, nom commercial non repris), à 93 à 128 m à droite de s 4655 à 4690. Wikipédia en :
    // 77 m, plate-forme à 70 m, cage d'ascenseur et escalier à double hélice, « voile » de 18 tubes d'acier rouges sur
    // presque toute la hauteur. Photos Commons lues : le voile coiffe la plate-forme, descend le long d'une face, puis se
    // couche en auvent horizontal sur des poteaux en V, vers la scène. Une seule emprise pour la tour, l'auvent et la scène
    // (s 4598 à 4682, 38 à 130 m : raccourcie le long de la piste pour rester à 25,4 m du virage 17, testé). `tower`,
    // `base` et `stage` : centres recalés dans le repère du jeu (x, z), lus par le dessin ; le test vérifie qu'ils tiennent
    // dans l'emprise (fût et socle tournés vers la scène, scène dans l'axe de l'emprise). Hauteur de l'auvent et de la
    // scène [À FOURNIR] : 15 m et 11 m, jugement (pour que l'auvent reste visible au-dessus de la scène).
    {
      id: 'tour', kind: 'tower', side: 'right', s: 4640, length: 84, depth: 92, near: near(38.4), close: 8, floors: 0,
      tower: { x: -378, z: 62, w: 12, d: 16 }, base: { x: -388, z: 69, w: 22, d: 27 }, stage: { x: -417, z: 16, w: 35, d: 35 },
      height: 77, deck: 70,
    },
    // Gradins de l'amphithéâtre : OSM ways 460658893 et 460658895 (`leisure=bleachers`), à 79 à 123 m à droite de s 4786 à
    // 4845, tournés vers la scène (centres (-472, -16) et (-456, -3)). Gradins découverts, jugement ; la pelouse en pente
    // derrière n'est pas dessinée. Posés 24 m plus loin le long de la piste (s 4839) : à leur place, ils touchaient l'emprise de
    // la tour (testé).
    // `seats` : milieu réel des deux gradins (repère du jeu), lu par le dessin de la scène pour tourner son ouverture.
    { id: 'amphi-gradins', kind: 'bowl', side: 'right', s: 4839, length: 60, depth: 44, near: near(79), close: 10, floors: 0, seats: { x: -464, z: -10 } },

    // --- Ligne droite des stands (s 5400 à 640) ---
    // Tribune principale : OSM way 460658889 (`building=grandstand`) avec les gradins 460658888 et le bâtiment 376713393
    // derrière, ensemble de s −21 à 292, bord avant à 20 m à droite, arrière à 59 m. Reculée de 8,4 m (bord à 28,4 m de
    // l'axe au milieu : la ligne droite est un peu courbe, il faut 3 m de plus pour que les bouts restent à 25,4 m ; testé).
    // Wikipédia en : environ 9 000 places sur trois niveaux, 20 m de haut, sièges en majorité sous une toile tendue.
    { id: 'tribune-principale', kind: 'grandstand', side: 'right', s: 136, length: 313, depth: 31, near: 3, close: 8, floors: 0, height: 20, tiers: 3 },
    // Bâtiment des stands : OSM way 376713391 « Pit Garages », 364 × 31 m, de s −16 à 348, bord avant à 27 m à gauche,
    // arrière à 59 m. Le jeu pose déjà au bord de la voie un bâtiment des stands générique (19,2 à 29,2 m, s 2 à 222,
    // lib/pit-lane.js) : le vrai est posé juste derrière, façade à 31,4 m (4,4 m plus loin que la vraie), arrière à 59,4 m.
    // Garages puis deux niveaux en terrasses (onboard t 2 et t 94) ; hauteur [À FOURNIR] : 16 m, jugement.
    { id: 'stands', kind: 'pits', side: 'left', s: 166, length: 360, depth: 28, near: 6, close: 8, floors: 3, height: 16, pitMargin: 6 },
    // Parking « Lot A » : OSM way 376713390, à 117 à 216 m à droite de s −81 à 53, derrière la tribune principale.
    lot('parking-a', 5410, 'right', 120, 90, 122),

    // --- Virage 1 (s 640, sommet de la montée) ---
    // Tribune : OSM way 460658890, 80 × 38 m, de s 588 à 668, bord avant à 65 m à droite, arrière à 103 m. Sur la colline,
    // face au virage (onboard t 10). Structure d'échafaudage (photo Commons « Crowds at Circuit of the Americas », lue).
    stand('tribune-virage-1', 628, 'right', 80, 38, 65, { roof: 'none', frame: 'scaffold' }),

    // --- Les S (s 900 à 1950) ---
    // Bois : OSM way 997474700 (`natural=wood`, 1,3 ha), à 53 à 166 m à droite de s 939 à 1113. Cœur de 140 × 80 m.
    wood('bois-esses', 1030, 'right', 140, 80, 66),
    // Bois : OSM way 1272901955 (`natural=wood`, 4,8 ha), à 65 à 359 m à droite de s 513 à 802, derrière la tribune du
    // virage 1. Cœur de 220 × 160 m, posé au-delà de la tribune.
    wood('bois-virage-1', 690, 'right', 220, 160, 135),

    // --- Ligne droite opposée (s 2600 à 3700) ---
    // Parking « Lot H » : OSM way 614097327, à 104 à 209 m à droite de s 2807 à 3319. Cœur de 440 × 90 m.
    lot('parking-h', 3050, 'right', 440, 90, 110),
    // Parking « Lot E » : OSM way 614097983, à 123 à 228 m à droite de s 3307 à 3538. Cœur de 200 × 90 m.
    lot('parking-e', 3430, 'right', 200, 90, 130),
    // Tribune du virage 12 : OSM way 460683347, 131 × 27 m, de s 3581 à 3712, bord avant à 26 m à droite (recul 0 à 1 m).
    stand('tribune-virage-12', 3646, 'right', 130, 27, 26, { roof: 'variant' }),

    // --- Le stade (virages 13 à 15) ---
    // « Turn 15 Grandstands » : OSM way 460658892, 175 × 32 m, de s 4215 à 4390, bord avant à 31 m à droite.
    stand('tribune-virage-15', 4300, 'right', 170, 31, 31, { roof: 'variant' }),

    // --- Virages 19 et 20 ---
    // Bâtiment nommé « T20 » dans OSM (way 1573726226), 87 × 48 m, de s 5197 à 5284, bord avant à 25 m à droite. Usage et
    // hauteur [À FOURNIR] : pavillon bas de deux niveaux à toit plat, jugement (onboard t 82 : toits blancs bas).
    { id: 'pavillon-virage-20', kind: 'hall', side: 'right', s: 5240, length: 86, depth: 46, near: near(25.4), close: 10, floors: 2, height: 9 },
    // Bâtiment sans nom à l'entrée des stands : OSM way 376713392, 77 × 67 m (englobant), de s 5322 à 5399, à 32 à 98 m à
    // gauche. Posé 76 × 50 m (plus profond, il touchait la piste du virage 19). Usage et hauteur [À FOURNIR] : hall de deux
    // niveaux, jugement.
    { id: 'batiment-entree-stands', kind: 'hall', side: 'left', s: 5360, length: 76, depth: 50, near: near(34), close: 12, floors: 2, height: 10 },
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 3) : dégagements d'asphalte peints
  // rouge-orangé à bandes blanches et bleues (vert dans les S) ; cadre `plain` sans pins, herbe sèche jaune ; relief au-delà
  // de 140 m (41 m de dénivelé sur le site, Wikipédia) ; un bâtiment des stands propre au circuit à la place du générique ;
  // tribunes génériques retirées là où les vraies sont posées ; l'eau (étang au sud, bassin de la Grand Plaza) ; soleil bas
  // dans le dernier secteur.
  sources: [
    { what: 'tracé du circuit (recalage), noms des virages', where: 'OpenStreetMap, voies highway=raceway du Circuit of the Americas (extrait du 2026-12-15, API 0.6 ; liste dans le relevé de la vague 3)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (2,8 m d’écart moyen)' },
    { what: 'tour d’observation, scène, gradins de l’amphithéâtre', where: 'OpenStreetMap, node 7911006730, ways 847781224, 998801550, 847781223, 460658893, 460658895', licence: 'ODbL', used: 'centres et rectangles arrondis repris dans le jeu (attribution à trancher par Dylan), hauteur de la tour (`height=76.5`)' },
    { what: 'tribunes, stands, bâtiments, parkings, bois', where: 'OpenStreetMap, ways 460658889, 460658888, 376713393, 376713391, 460658890, 460683347, 460658892, 1573726226, 376713392, 376713390, 614097327, 614097983, 997474700, 1272901955', licence: 'ODbL', used: 'centres et rectangles arrondis repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'tour (77 m, plate-forme à 70 m, 18 tubes rouges), tribune principale (9 000 places, trois niveaux, 20 m, toile tendue), montée de plus de 11 % au virage 1, longueur du tour', where: 'Wikipédia en « Circuit of the Americas » (lu le 2026-12-15)', licence: 'CC BY-SA 4.0', used: 'faits seulement' },
    { what: 'forme de la tour et du voile, tribune du virage 1', where: 'Wikimedia Commons, « Tower at Circuit of the Americas.jpg » (Earl McGehee, CC BY-SA 3.0), « COTA Tower 217.jpg » (gillfoto, CC BY-SA 4.0), « Crowds at Circuit of the Americas.jpg » (Earl McGehee, CC BY-SA 3.0)', licence: 'CC BY-SA', used: 'regardées seulement, aucune image copiée dans le dépôt' },
    { what: 'ambiance (montée du virage 1, prairie sèche, dégagements peints, tribunes blanches, tour au loin, soleil bas)', where: 'onboard pole 2025 (Verstappen), chaîne Formula 1, https://www.youtube.com/watch?v=lqDFtwA7EKQ', licence: 'droits réservés', used: 'regardé seulement' },
  ],
}

export default circuit
