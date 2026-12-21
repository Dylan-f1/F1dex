// Décor d'Interlagos (Autódromo José Carlos Pace, São Paulo). Fichier du circuit : seul l'agent de ce circuit le modifie
// (règles dans docs/CIRCUITS.md). Données seulement, aucun import (testé par tests/circuits-registry.test.js). Vague 3 du
// 2026-12-15 : le bâtiment des stands, les trois tribunes de la ligne droite, le bâtiment du paddock, le kartódromo, les
// réservoirs d'eau au-dessus de la Subida dos Boxes, la favela Vila Autódromo derrière la Junção, les bois de la Reta
// Oposta et de la Subida, des pelouses entre les tronçons et la rive du lac. Hors `live` : à valider par Dylan (captures
// et page de choix dans design/2026-12-15/vague3/interlagos/).
//
// Méthode de placement (comme Spa et Silverstone) : extrait OpenStreetMap de la zone (API 0.6, quatre tuiles de la boîte
// -46.7075,-23.7115,-46.6905,-23.6955, le 2026-12-15, ODbL, lu seulement). Les voies `highway=raceway` + `sport=motor`
// (sans la voie des stands, le karting ni la piste d'accélération « Quartermile ») sont recalées sur la ligne centrale
// MultiViewer du jeu (similitude : échelle 0,998, miroir, 2,7 m d'écart moyen, 9,7 m au pire). Le tour du jeu fait
// 4 231 m, le vrai 4 309 m (Wikidata Q171387, P2043). Pour chaque objet OSM : abscisse `s` et écart à l'axe de chaque
// nœud du contour, d'où un rectangle le long de la piste. Seuls des centres et des rectangles arrondis sont repris ; aucun
// contour n'est copié. La mention d'attribution d'OSM reste à trancher par Dylan (refusée le 2026-12-01,
// docs/references/README.md) : à régler avant `live`. Outils : design/2026-12-15/vague3/interlagos/outils/
// (osm-recalage.mjs, formes.mjs, relevé dans osm-releve.txt ; ignorés par git).
//
// Noms des virages d'après les voies OSM (s du jeu) : S do Senna 290 à 490, Curva do Sol 500 à 760, Reta Oposta 760 à
// 1300, Descida do Lago 1310 à 1530, Ferradura 1930 à 2190, Laranjinha 2120, Pinheirinho 2430, Bico de Pato 2580 à
// 2770, Mergulho 2810 à 3020, Junção 3140 à 3250, Café 3310, Subida dos Boxes 3500 à 3620, Arquibancadas 3955.
// Interlagos tourne dans le sens inverse des aiguilles d'une montre : la gauche est l'intérieur (stands, paddock).
//
// Cadre `semiville` (retour de Dylan du 2026-12-15, points 5 B et 7.3) : circuit permanent dans une ville, herbe, vibreurs et
// gravier, aucun immeuble générique près de la piste, la ville seulement au loin (lib/skyline.js). Comme la règle de
// placement des repères reste celle de la ville tant que le circuit ne donne pas de `runoff` (lib/landmarks.js : glissière à
// 8,4 m de l'axe, façade à 5,5 m derrière), les deux nombres ci-dessous en découlent ; les `near` aussi. Dylan : « à Interlagos
// il n'y a pas de bâtiments à part les tribunes et la voie des stands » : voir le rapport du 2026-12-16 (Vila Autódromo,
// paddock, cuves, bâtiment du kartódromo conservés, à confirmer).
const WALL = 6.5 + 1.9 // m de l'axe à la glissière de la ville (demi-largeur + STREET_WALL, lib/landmarks.js)
const MIN = 5.5 // m : la façade reste au moins à WALL + MIN de l'axe (CLEAR de lib/landmarks.js)
// `near` d'un rectangle dont le bord proche est, en vrai, à `front` m de l'axe (relevé OSM). Plus près que la règle : reculé.
const near = (front) => Math.max(MIN, Math.round(front - WALL))

// Tribune réelle (OSM `building=grandstand`) : couverte sur l'onboard 2025 (t 70 à 74).
const stand = (id, s, side, length, depth, front) => ({ id, kind: 'stand', side, s, length, depth, near: near(front), close: 10, floors: 0, roof: 'cover' })
// Bloc de bois (OSM `landuse=forest`) : cœur du bois, plus petit que l'englobant (contours irréguliers), jugement.
const wood = (id, s, side, length, depth, front) => ({ id, kind: 'mata', side, s, length, depth, near: near(front), close: 12, floors: 0 })
// Pelouse (OSM `landuse=grass`) entre deux tronçons : tient la ville générique à l'écart, comme en vrai.
const lawn = (id, s, side, length, depth, front) => ({ id, kind: 'gramado', side, s, length, depth, near: near(front), close: 8, floors: 0 })

const circuit = {
  key: '14', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'interlagos', // adresse d'essai : /garage?decor=interlagos
  name: 'Interlagos', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Brazil',
  // Cadre (SETTINGS de lib/circuit-setting.js) : circuit permanent dans un quartier de São Paulo, voir plus haut.
  setting: 'semiville', // retour de Dylan du 2026-12-15 (7.3) : plus d'immeubles génériques près de la piste, la ville au loin (lib/skyline.js)
  live: false, // true seulement quand Dylan a validé le décor
  // Réglages communs du 2026-12-16 (docs/CIRCUITS.md partie 5 bis), PROPOSÉS, à valider par Dylan : vibreurs jaune, bleu et vert
  // (onboard pole 2025 : t 6, t 10, t 22, t 34, t 42, t 54, t 58) et ciel couvert (ciel gris clair sur tout le tour).
  kerbs: ['#e8c61e', '#2a6db3', '#3f9a3f'],
  sky: 'couvert',
  // Couleurs de la ville lointaine (les pâtés de `semiville`, lib/skyline.js ; plus d'immeubles génériques près de la piste)
  // et du sol. Quartiers de la zone sud de São Paulo vus
  // sur l'onboard 2025 (t 18, t 42, t 58) : enduits clairs et briques nues, toits de tuiles rouges et de fibrociment, terre
  // rouge ; maisons basses. Teintes et hauteurs : jugement de Claude, à trancher (page de choix, point 5 ; `null` = les
  // teintes neutres d'avant).
  palette: {
    walls: ['#d9cfbf', '#c8b49a', '#b07a5a', '#d6d2c6', '#c9a27e'],
    tall: ['#d4d0c6', '#bfc2c0'],
    roofs: ['#9a4f36', '#8c8a84', '#a85d3f'],
    ground: { lush: '#b8a58c', dry: '#a8876a' },
    floors: [2, 4],
    tallest: 8,
  },
  // L'ordre compte : chaque repère est posé en tenant compte des précédents. Bâtiments d'abord, bois et pelouses ensuite.
  landmarks: [
    // --- Ligne droite des stands (s −100 à 280) ---
    // Bâtiment des stands : OSM way 33779114 (`building=pavilion`), 294 × 53 m (englobant), 14 793 m² (50 m de profondeur
    // moyenne), de s −20 à 280, bord avant à 20 à 33 m à gauche, arrière à 55 à 79 m. Le jeu pose déjà au bord de la voie
    // un bâtiment des stands générique (19 à 29 m, s −65 à 155, lib/pit-lane.js) : le vrai est posé juste derrière, façade
    // à 31,4 m (2 à 11 m plus loin que la vraie), 280 × 36 m. Niveaux et hauteur absents d'OSM : garages puis deux niveaux
    // et une terrasse, 16 m, jugement de Claude, photo et coupe [À FOURNIR].
    { id: 'boxes', kind: 'pits', side: 'left', s: 125, length: 280, depth: 36, near: 23, close: 8, floors: 3, height: 16, pitMargin: 6 },
    // Tribune « M » : OSM way 138420844, de s 110 à 269, bord avant à 11 à 20 m à droite, arrière à 33 à 41 m.
    stand('tribune-m', 190, 'right', 156, 22, 11),
    // Tribune OSM way 138420848, de s 39 à 98, bord avant à 7 à 9 m à droite (contre le mur), arrière à 31 m ; reculée.
    stand('tribune-reta', 68, 'right', 56, 22, 8),
    // Tribune OSM way 138550780, de s 4149 à 19 (elle passe la ligne), bord avant à 8 à 10 m à droite, arrière à 25 m.
    stand('tribune-chegada', 4200, 'right', 96, 16, 9),

    // --- Paddock (entre les stands et la Ferradura) ---
    // Bâtiment OSM way 138433083 (`building=yes`, sans nom), 145 × 101 m (englobant), 8 350 m², à 78 à 130 m à gauche de
    // la Ferradura (s 1963 à 2026) et à 128 à 153 m à gauche de la ligne droite (s 37 à 73) : derrière les stands. Usage
    // [À FOURNIR] (paddock ou centre d'événements). Hall à toit plat, 10 m : jugement.
    { id: 'paddock', kind: 'hall', side: 'left', s: 1995, length: 110, depth: 52, near: near(80), close: 16, floors: 2, height: 10 },

    // --- Reta Oposta (s 760 à 1300) ---
    // Kartódromo Ayrton Senna : OSM way 1314540189 (`leisure=sports_centre`, `sport=karting`, Wikidata Q10313928, ouvert
    // en 1970), à droite de s 751 à 1150, bord proche à 77 à 95 m, bord lointain à 138 à 225 m (43 014 m²). Piste et
    // bâtiment bas dessinés à la main (jugement) : aucun contour OSM copié.
    { id: 'kartodromo', kind: 'kart', side: 'right', s: 960, length: 340, depth: 96, near: near(90), close: 12, floors: 0 },

    // --- Descida do Lago (s 1310 à 1530) ---
    // Lac : OSM way 138417940 (`natural=water`, `water=lake`), 27 904 m², à droite de la Descida do Lago (bord à 37 m de
    // s 1505) et jusqu'à la Junção. Le jeu n'a pas d'eau hors de Monaco (changement partagé demandé) : on réserve sa rive,
    // une pelouse basse, pour que la ville générique ne s'y pose pas. Jugement.
    { id: 'margem-lago', kind: 'gramado', side: 'right', s: 1478, length: 70, depth: 140, near: near(52), close: 10, floors: 0 },

    // --- Junção, Café, Subida dos Boxes (s 3140 à 3620) ---
    // Réservoirs d'eau : OSM ways 138542322 à 138542326 (`man_made=storage_tank`, `content=water`), trois de 47 m et deux
    // de 33 m de diamètre (d'après leur surface), à droite de s 3542 à 3616, à 118 à 217 m. Hauteur [À FOURNIR] : 12 m,
    // jugement. `tanks` : centres recalés dans le repère du jeu (x, z) et diamètres, lus par le dessin. L'emprise (172 ×
    // 150 m, bord proche à 93 m) est réglée pour contenir les cinq cuves (testé).
    {
      id: 'reservatorios', kind: 'tanks', side: 'right', s: 3571, length: 172, depth: 150, near: near(93), close: 12, floors: 0,
      tanks: [{ x: 537, z: -265, d: 33 }, { x: 641, z: -234, d: 47 }, { x: 635, z: -285, d: 47 }, { x: 584, z: -253, d: 47 }, { x: 506, z: -280, d: 33 }],
    },
    // Vila Autódromo : OSM way 253716585 (`landuse=residential`, `residential=slum`, source IBGE), à droite de s 3193 à
    // 3416, à 90 à 163 m, une pointe jusqu'à 370 m vers s 3200. Maisons basses serrées, briques et tuiles (onboard t 58).
    // Deux blocs : le cœur (s 3290 à 3410) et la pointe. Densité et teintes : jugement (page de choix, point 3).
    { id: 'vila-autodromo', kind: 'vila', side: 'right', s: 3350, length: 118, depth: 64, near: near(95), close: 12, floors: 1 },
    { id: 'vila-autodromo-alto', kind: 'vila', side: 'right', s: 3232, length: 56, depth: 100, near: near(150), close: 20, floors: 1 },

    // --- Bois (OSM landuse=forest) ---
    // Way 712501507 (3,3 ha), à gauche de la Reta Oposta, de s 713 à 1202, à 20 à 161 m : deux blocs.
    wood('mata-oposta', 860, 'left', 170, 58, 84),
    wood('mata-oposta-curva', 1110, 'left', 140, 66, 28),
    // Way 1263139977 (0,9 ha), à droite de s 3302 à 3511, à 24 à 87 m (dans la courbe du Café vers la Subida).
    wood('mata-subida', 3420, 'right', 140, 40, 30),

    // --- Pelouses entre les tronçons (OSM landuse=grass) ---
    // Way 1263139975 : à droite de la Reta Oposta (s 760 à 1220), de 7 à 36 m, jusqu'au kartódromo.
    lawn('grama-oposta', 994, 'right', 360, 52, 14),
    // Way 1263139998 : l'intérieur de la Subida et de l'Arquibancadas, à gauche de s 3560 à 3930, à 5 à 29 m ; 150 × 34 m, ce qui tient.
    lawn('grama-subida', 3786, 'left', 150, 34, 14),
  ],
  // Proposé, pas construit (changements partagés, voir le rapport de la vague 3) : un cadre de circuit permanent au lieu de
  // `urban` ; vibreurs et dégagements peints vert, jaune et bleu ; l'eau du lac ; la cuvette (relief au-delà de 140 m) ;
  // les tours d'habitation à l'horizon (au-delà de la distance de dessin) ; la passerelle piétonne au-dessus de la piste
  // (OSM way 189535484, s 279) ; un bâtiment des stands propre au circuit ; ciel couvert.
  sources: [
    { what: 'tracé du circuit (recalage), noms des virages', where: 'OpenStreetMap, voies highway=raceway sport=motor de l’Autódromo José Carlos Pace (extrait du 2026-12-15, API 0.6)', licence: 'ODbL', used: 'recalage de la carte sur la ligne centrale du jeu (2,7 m d’écart moyen)' },
    { what: 'stands, tribunes, paddock, réservoirs', where: 'OpenStreetMap, ways 33779114, 138420844, 138420848, 138550780, 138433083, 138542322 à 138542326', licence: 'ODbL', used: 'centres et rectangles arrondis repris dans le jeu (attribution à trancher par Dylan)' },
    { what: 'kartódromo, lac, favela, bois, pelouses', where: 'OpenStreetMap, ways 1314540189, 138417940, 253716585, 712501507, 1263139977, 1263139975, 1263139998', licence: 'ODbL', used: 'rectangles arrondis le long de la piste (attribution à trancher par Dylan)' },
    { what: 'longueur du tour, date d’ouverture', where: 'Wikidata Q171387, propriétés P2043 et P1619 (lu le 2026-12-15)', licence: 'CC0', used: 'faits seulement (4 309 m, 1940)' },
    { what: 'kartódromo', where: 'Wikidata Q10313928 (cité par l’objet OSM)', licence: 'CC0', used: 'identification seulement' },
    { what: 'ambiance (cuvette, tours au loin, maisons de briques et tuiles, vibreurs vert-jaune-bleu, terre rouge, ciel gris, tribunes couvertes)', where: 'onboard pole 2025 (Norris), chaîne Formula 1, https://www.youtube.com/watch?v=4Z3y6mYDJgM', licence: 'droits réservés', used: 'regardé seulement' },
    { what: 'catégorie « Autódromo de Interlagos »', where: 'Wikimedia Commons', licence: 'CC BY 3.0 et CC BY 4.0 surtout, 3 domaine public', used: 'listée seulement (docs/references/interlagos.md), aucune photo copiée' },
  ],
}

export default circuit
