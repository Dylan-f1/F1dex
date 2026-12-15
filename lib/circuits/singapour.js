// Décor de Singapour. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Première tranche du 2026-12-06 (profil de
// ville, Singapore Flyer), repères de Marina Bay le 2026-12-15 (vague 1), hors `live` : à valider par Dylan.
//
// Virages du tracé MultiViewer (abscisse `s` en m depuis le départ approximatif, tour de 4 859 m), rapprochés de la
// description de Wikipédia en « Marina Bay Street Circuit » (tracé 2023) par le sens et l'angle de chaque virage :
//   1-3 (s 400 à 540, gauche-droite-gauche, sous le pont Benjamin Sheares) ; 5 (s 930, droite) ; ligne droite de Raffles
//   Boulevard ; 7 « Memorial » (s 1770, gauche) ; 8 (s 1970, droite) ; 9 (s 2160, gauche, vers St Andrew's Road) ;
//   10 (s 2580, gauche, « in front of the Padang ») ; 11-12 (s 2720 à 2810, pont Anderson) ; 13 (s 3000, épingle
//   « in front of Fullerton Hotel ») ; pont de l'Esplanade ; 14 (s 3530, droite, « in front of Esplanade ») ;
//   15-16 (s 4260 à 4340) ; 17-19 vers le Flyer et la ligne droite des stands.
// Côtés : recalage grossier des coordonnées Wikipédia/Wikidata (CC0) sur le tracé (transformation ajustée sur 5 points :
// Fullerton, pont de l'Esplanade, bout sud du Padang, Civilian War Memorial, Esplanade ; 70 à 170 m d'écart). Les
// repères qui ont servi à l'ajuster ne sont pas confirmés par lui : leur côté est un jugement de Claude. Il ne vaut que
// pour les autres (centre du Padang, National Gallery, Marina Bay Sands, Flyer), sans les poser au mètre. Plan [À FOURNIR].

const circuit = {
  key: '61', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'singapour', // adresse d'essai : /garage?decor=singapour
  name: 'Singapore', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Singapore',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Marina Bay.
  setting: 'urban',
  live: false, // true seulement quand Dylan a validé le décor
  walls: { style: 'beton-rouge-blanc' }, // mur béton peint, grillage au-dessus (choix de Dylan du 2026-12-15, point 7.4)
  // Eau (capacité commune du 2026-12-15, lib/water.js) : Marina Bay, à droite de l'Esplanade et de Raffles Avenue
  // (s 3700 à 4550), entre la piste et Marina Bay Sands (à 560 m). Rive à 150 m (derrière l'Esplanade et le Float), 350 m de
  // large : jugement de Claude, contour réel [À FOURNIR].
  water: [{ id: 'marina-bay', side: 'right', from: 3700, to: 4550, quay: 150, width: 350 }],
  // Nuit (capacité commune du 2026-12-15, lib/night.js) : course de nuit ; ciel « B, nuit pleine » (choix de Dylan du
  // 2026-12-09), mâts de projecteurs, fenêtres allumées. Vaut en essai (?decor=) tant que le circuit n'est pas `live`.
  night: true,
  // Tours de verre bleu-gris, blanc, acier ; Padang et bâtiments coloniaux blancs. Teintes relevées à l'œil sur des photos
  // de Wikimedia Commons, lues seulement ; étages : jugement de Claude. `tower` : mur-rideau vitré.
  palette: {
    walls: ['#8fa3b1', '#a9b8c2', '#e6e8e6', '#6c7d89', '#c9d2d6'],
    tall: ['#7f97a8', '#5e6e7a', '#b6c3ca'],
    roofs: ['#7c8389'],
    ground: { lush: '#c9c9c3', dry: '#b9bab2' },
    style: 'tower', floors: [6, 22], tallest: 44, gables: 0,
  },
  // L'ordre compte : chaque repère est posé en tenant compte des précédents, les immeubles après eux.
  landmarks: [
    // Singapore Flyer : « Running down towards turn 18 passes the 165 m tall Singapore Flyer », stands « beside the
    // Singapore Flyer » (Wikipédia en). Roue de 150 m sur un terminal de trois étages. Côté **non tranché** : posé à gauche
    // le 2026-12-06 (jugement de Claude, gardé ici : tests/city-settings.test.js, partagé, l'exige), mais le recalage du
    // 2026-12-15 le met à droite, à 60 m environ, du même côté que la baie. Plan [À FOURNIR]. Emplacement exact et
    // orientation : jugement de Claude. `clear` : au bord de la baie, au milieu d'espaces ouverts.
    { id: 'flyer', kind: 'wheel', plot: { s: 4520, side: 'left', length: 90, depth: 40, reach: 200 }, floors: 3, clear: 45 },
    // Padang : terrain de jeu ouvert entre St Andrew's Road et Connaught Drive ; le virage 10 est « in front of the
    // Padang ». Recalage : à gauche de s 2317 (Padang à l'est de St Andrew's Road, la piste y descend vers le sud).
    // Taille : jugement de Claude (Wikipédia ne la donne pas), plan [À FOURNIR]. Pelouse, rien de haut.
    { id: 'padang', kind: 'padang', side: 'left', s: 2360, length: 200, depth: 110, floors: 0, near: 3, close: 24 },
    // National Gallery Singapore : ancien City Hall (« 18 three-storey-high Corinthian columns facing the Padang ») et
    // ancienne Cour suprême (rotonde à dôme), l'un à côté de l'autre, face au Padang, donc à droite de St Andrew's Road
    // (recalage : à droite de s 2402). City Hall au nord, la Cour suprême au sud : ordre d'après ce que Claude connaît
    // du lieu, photo [À FOURNIR]. Longueur, profondeur, étages : jugement de Claude.
    { id: 'gallery', kind: 'gallery', side: 'right', s: 2380, length: 190, depth: 60, floors: 5, near: 8, close: 30 },
    // Civilian War Memorial : « four identical pillars, each 70 metres high », dans le War Memorial Park de Beach Road
    // (Wikipédia en) ; le virage 7 s'appelle « Memorial » pour lui. Côté (droite, vers s 1800) : jugement de Claude, le
    // recalage s'appuie sur lui et ne le confirme pas. Emprise du parc : jugement. `clear` : parc ouvert autour.
    { id: 'memorial', kind: 'memorial', plot: { s: 1800, side: 'right', length: 50, depth: 50, reach: 160 }, floors: 0, clear: 25 },
    // The Fullerton Hotel : épingle du virage 13 « in front of Fullerton Hotel ». À l'extérieur de l'épingle
    // (à droite) : jugement de Claude. 37 m de haut, colonnade dorique sur deux étages posée sur un soubassement lourd, granit
    // gris (Wikipédia en). Emprise : jugement de Claude (« 41 100 m² » mêle terrain et plancher), plan [À FOURNIR].
    { id: 'fullerton', kind: 'fullerton', facing: { s: 3000, side: 'right' }, length: 110, depth: 70, floors: 6 },
    // Esplanade – Theatres on the Bay : virage 14 « in front of Esplanade », puis Raffles Avenue. Côté baie, à droite : jugement
    // de Claude. Deux coques de verre arrondies couvertes de « more than 7,000 triangular aluminium sunshades »
    // (Wikipédia en). Tailles des deux coques : [À FOURNIR] (Wikipédia ne les donne pas) ; jugement de Claude.
    { id: 'esplanade', kind: 'esplanade', side: 'right', s: 3640, length: 210, depth: 110, floors: 0, near: 6, close: 40 },
    // The Float@Marina Bay : plate-forme flottante au bord de Raffles Avenue, côté baie (à droite) ; le tracé 2023 longe
    // son ancien emplacement en ligne droite (Wikipédia en, « Marina Bay Street Circuit »). Taille et position exacte :
    // [À FOURNIR], jugement de Claude. `clear` : vue ouverte sur la baie et Marina Bay Sands au lieu d'une rue de tours.
    { id: 'float', kind: 'float', plot: { s: 4380, side: 'right', length: 120, depth: 80, reach: 120 }, floors: 0, clear: 40 },
    // Marina Bay Sands : de l'autre côté de la baie, au sud ; recalage à 760 m à droite de s 4394 (on le voit depuis le
    // pont de l'Esplanade et Raffles Avenue). Trois tours de 55 étages, SkyPark de 340 m à 200 m de haut, porte-à-faux de
    // 66,5 m au nord ; chaque tour a deux jambes, l'une, courbe, appuyée sur l'autre (Wikipédia en). Écartement des tours
    // et largeur du SkyPark : jugement de Claude. Sans la baie (changement partagé), il est posé parmi les tours de la
    // ville ; `late` : il retire les immeubles qu'il touche au lieu de décaler la ville.
    { id: 'mbs', silhouette: true, kind: 'mbs', side: 'right', s: 4400, length: 340, depth: 60, floors: 55, near: 560, close: 120, late: true },
  ],
  // Proposé, pas construit (changements partagés) : Marina Bay (l'eau), la nuit et les projecteurs, murs de béton et
  // grillage continu, passage couvert sous une tribune.
  sources: [
    { what: 'Singapore Flyer, Marina Bay Street Circuit (virages, repères le long du tracé)', where: 'Wikipédia en', licence: 'CC BY-SA 4.0', used: 'faits seulement (hauteur, roue, cabines, virages 7, 10, 13, 14, 18)' },
    { what: 'positions du Flyer, de l’Esplanade, du Fullerton, du Padang, de la National Gallery, du Civilian War Memorial, de Marina Bay Sands, du pont de l’Esplanade', where: 'Wikidata Q752407, Q559113, Q4409125, Q7123224, Q6970475, Q5124736, Q548679, Q1368284 (via Wikipédia en)', licence: 'CC0', used: 'côté et ordre de grandeur des distances (recalage à 70–170 m près)' },
    { what: 'Civilian War Memorial, The Fullerton Hotel, Esplanade, Marina Bay Sands, National Gallery Singapore, Padang', where: 'Wikipédia en', licence: 'CC BY-SA 4.0', used: 'faits seulement (hauteurs, étages, colonnes, matériaux)' },
    { what: 'teintes des tours', where: 'Commons « Skylines of the Central Business District, Singapore at dusk.jpg » (Basile Morin) et « Singapore (SG), Marina Bay, Night View -- 2019 -- 4573-81.jpg » (Dietmar Rabich)', licence: 'CC BY-SA 4.0', used: 'lue seulement' },
    { what: 'onboard pole 2025 (Russell)', where: 'YouTube, chaîne Formula 1, https://www.youtube.com/watch?v=UsYE6ctkLEg', licence: 'droits réservés', used: 'regardé seulement (murs, grillage, bâches, nuit)' },
  ],
}

export default circuit
