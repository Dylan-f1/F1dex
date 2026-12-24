// Décor de Monaco, le seul validé par Dylan (`live`). Fichier du circuit : données seulement, aucun import (testé par
// tests/circuits-registry.test.js). Figé par tests/monaco-freeze.test.js : les agents de vague n'y touchent pas.
//
// Ce qui fait le décor de Monaco, et où c'est :
//  - ici : cadre, couleurs de la ville, repères (Casino, Café de Paris, jardins, fontaine, Hôtel de Paris, Piscine,
//    Fairmont), voitures garées devant le Casino ;
//  - components/circuits/monaco.js : le dessin de ces repères ;
//  - modules propres à Monaco, gardés à leur place (ils ne s'activent que pour le circuit 22) : lib/harbour.js et
//    components/drive-harbour.js (port), lib/tunnel.js et components/drive-tunnel.js (tunnel), lib/monaco-surroundings.js
//    et components/drive-surroundings.js (mer et ville en gradins), lib/yachts.js, MONACO_PIT de lib/pit-lane.js (stands),
//    STREET_GAP de lib/terrain.js (murs de soutènement entre deux rues).

// Voitures garées devant le Casino : parallèles à la façade, entre elle et la glissière, hors de l'avant-corps (marquise
// et piliers) et des deux tours qui l'encadrent (photo de la place, Commons : les tours flanquent l'entrée et l'horloge,
// elles ne sont pas aux angles). Formes génériques, sans marque. Leur présence pendant un Grand Prix est un
// jugement de Claude (l'image connue est celle de la place hors course), à confirmer par Dylan.
// Placement : forecourtCars (lib/landmarks.js) ; dessin : components/circuits/monaco.js.
export const FORECOURT = {
  car: { length: 4.6, width: 1.9 }, // m : un grand coupé (jugement de Claude)
  fromFacade: 3.2, // m de la façade au milieu de la voiture
  gap: 1.8, // m entre deux voitures
  porch: 0.3, // part de la longueur du Casino occupée par l'avant-corps (comme dans components/circuits/monaco.js)
  tower: 11, // m : largeur de chacune des deux tours, de part et d'autre de l'avant-corps
  behind: 1.2, // m : une voiture reste au moins à cela derrière la glissière
}

// Repères de Monaco, posés à la main le long de la piste. Chacun est accroché à une abscisse `s` et à un côté de la piste
// (comme les pontons du port), pas à des coordonnées de carte : le recalage d'une carte sur le tracé MultiViewer a 20 à
// 25 m d'écart, trop pour y poser un bâtiment. Sources (voir docs/DECISIONS.md, 2026-12-01, « références ») : côtés du
// Casino et du Café de Paris confirmés par les coordonnées Wikidata (CC0) ; Fairmont du côté extérieur de l'épingle,
// au-dessus du tunnel, d'après des photos (Wikimedia Commons) et Wikipédia ; 7 étages d'après Wikidata. Tailles du Casino
// et des jardins : relevées à l'origine sur OpenStreetMap, ordre de grandeur seulement. Silhouettes et couleurs :
// jugement de Claude d'après photos. L'ordre compte : chaque repère est posé en tenant compte des précédents.
// `near` : écart du bord de la glissière à la façade, au plus près ; la façade recule tant qu'elle ne tient pas.
export const LANDMARKS = [
  // Place du Casino (choix de Dylan, 2026-12-01 : « refaire la place »). D'après la photo de la place (Commons, Puig
  // Vilado, CC BY-SA 3.0) et les coordonnées Wikidata (CC0) : à l'intérieur du virage du Casino (s ≈ 880), le jardin
  // rond, puis le parvis où les voitures sont garées, puis la façade du Casino tournée vers le virage ; en face, de
  // l'autre côté de la piste, l'Hôtel de Paris ; le Café de Paris à gauche après le virage. `facing` : posé du côté
  // `side`, façade tournée vers le point de la piste à l'abscisse `s` ; `behind` : au-delà d'un autre repère, avec
  // `gap` m entre les deux. Tailles : jugement de Claude (ordre de grandeur des photos), plan [À FOURNIR].
  { id: 'jardin-casino', kind: 'roundgarden', facing: { s: 880, side: 'right' }, length: 40, depth: 30, floors: 0 },
  { id: 'casino', kind: 'casino', facing: { s: 880, side: 'right', behind: 'jardin-casino', gap: 9 }, length: 96, depth: 50, floors: 6, forecourt: FORECOURT },
  { id: 'cafe-de-paris', kind: 'cafe', side: 'left', s: 958, length: 62, depth: 46, floors: 3, near: 7 },
  { id: 'jardins', kind: 'garden', side: 'right', s: 1055, length: 58, depth: 34, floors: 0, near: 6, close: 40 },
  // Fontaine du Casino : OpenStreetMap (way 572935479, « Fontaine du Casino ») la met à gauche, vers s 898, bassin
  // d'environ 8 m de diamètre. Recalage à 25 m près : elle est posée au plus près de la glissière. Son dessin
  // (vasque, jets) est un jugement de Claude, photos [À FOURNIR]. `late` : posée après les immeubles (voir
  // lib/circuit-scenery.js), pour ne pas changer la disposition du reste de la ville.
  { id: 'fontaine-casino', kind: 'fountain', side: 'left', s: 898, length: 12, depth: 12, floors: 0, near: 6, close: 30, late: true },
  // Hôtel de Paris (Wikidata Q1279896 : à gauche vers s 878, 9 étages) : façade crème, dômes d'ardoise sombre aux angles,
  // stores blancs au rez-de-chaussée (photo de la place). Emprise : jugement de Claude.
  { id: 'hotel-de-paris', kind: 'grandhotel', side: 'left', s: 862, length: 64, depth: 36, floors: 9, near: 6, close: 24 },
  // Stade nautique Rainier-III, la « Piscine » qui donne son nom au virage (Wikipédia en, CC BY-SA 4.0 : bassin d'eau de mer
  // aux dimensions olympiques, plongeoirs de 1 à 10 m). Côté : à droite de la piste entre le Tabac et la Piscine, entre
  // elle et la ligne droite (point Wikidata Q13385309, CC0 ; photo Commons « Piscine de Monaco.jpg », Zil, CC BY-SA 3.0,
  // lue seulement : le bassin est entre la route du quai et le boulevard Albert-Ier). Emprise, plage et bâtiment bas :
  // jugement de Claude d'après la photo, plan [À FOURNIR].
  // 2026-12-12 : modèle Sculta, emprise 46 × 36 m (bassin 38 × 25 m, choix de Dylan). Posée à s 2580, entre les chicanes
  // 13-14 (s 2471) et 15-16 (s 2635) : les virages 13 à 16 contournent la piscine (Wikipédia en, formula1.com) et le tracé y
  // laisse 70 à 80 m d'axe en axe, contre 45 m à s 2390 où rien de cette taille ne tient. Position **non confirmée** par un plan.
  // `late` : posée après la ville (comme la fontaine), sinon changer son emprise décalait 130 immeubles ailleurs dans Monaco.
  // 2026-12-14 : la voie des stands de Monaco passe maintenant entre la ligne droite et elle (docs/SPEC-MONACO-STANDS.md) ;
  // `pitMargin` : en vrai, seule une clôture les sépare, la marge de 6 m des autres repères ne tient pas dans le couloir.
  { id: 'piscine', kind: 'pool', side: 'right', s: 2580, length: 46, depth: 36, floors: 0, near: 6, close: 8, late: true, pitMargin: 1 },
  // Le Fairmont, en deux morceaux : sur la voûte du tunnel (la route passe dessous, Wikipédia : « running under the
  // Fairmont Hotel ») et à l'extérieur de l'épingle, façade tournée vers le virage (photos Commons : l'hôtel fait face à
  // l'île plantée du virage). 7 étages (Wikidata Q18216800, P1101). Emprises : jugement de Claude, plan `[À FOURNIR]`.
  { id: 'hotel-tunnel', kind: 'hotel', over: { length: 70, depth: 34 }, floors: 7 },
  { id: 'hotel-epingle', kind: 'hotel', plot: { s: 1218, side: 'right', length: 56, depth: 28 }, floors: 7 },
]

const circuit = {
  key: '22', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'monaco', // adresse d'essai : /garage?decor=monaco (inutile : Monaco est validé)
  name: 'Monte Carlo', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Monaco',
  setting: 'urban', // rues d'une ville : glissière au ras de la piste, immeubles
  live: true, // validé par Dylan (2026-11-28, puis passes suivantes)
  // Couleurs des immeubles et du sol. Teintes d'enduit de la Riviera (ocre, jaune pâle, rose saumon, crème, terre cuite)
  // et toits de tuiles, d'après ce que Claude connaît du lieu, pas d'après des photos du dossier : à valider par Dylan
  // avec des références réelles [À FOURNIR]. Ni `style` ni `floors` : les immeubles gardent les valeurs de lib/city-layout.js.
  palette: {
    walls: ['#d9b87a', '#e6cf94', '#d99b83', '#ece0c6', '#c98a64', '#b9c0bf', '#ebe6da', '#e0b98f'],
    tall: ['#ebe6da', '#e3dccb', '#cfc9bd'], // les immeubles hauts du fond : plus clairs, plus neutres
    roofs: ['#b5593a', '#a64b30', '#935039', '#a85c3f'],
    ground: { lush: '#d6cfc2', dry: '#c2b8a6' },
  },
  landmarks: LANDMARKS,
  sources: [
    { what: 'positions du Casino, du Café de Paris, de l’Hôtel de Paris, du Fairmont, de la Piscine', where: 'Wikidata (Q1279896, Q18216800, Q13385309…)', licence: 'CC0', used: 'coordonnées, étages' },
    { what: 'place du Casino', where: 'Commons, photo de Puig Vilado', licence: 'CC BY-SA 3.0', used: 'lue seulement' },
    { what: 'Piscine', where: 'Commons « Piscine de Monaco.jpg » (Zil) ; Wikipédia en « Rainier III Nautical Stadium »', licence: 'CC BY-SA 3.0 ; CC BY-SA 4.0', used: 'lue seulement ; faits' },
    { what: 'fontaine du Casino, tailles du Casino et des jardins', where: 'OpenStreetMap (way 572935479)', licence: 'ODbL', used: 'position et ordre de grandeur' },
  ],
}

export default circuit
