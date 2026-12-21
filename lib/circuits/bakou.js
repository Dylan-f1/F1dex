// Décor de Bakou. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Première tranche du 2026-12-06 (profil de
// ville), repères ajoutés le 2026-12-15 (vague 1), hors `live` : à valider par Dylan.
//
// Méthode des positions (2026-12-15) : le tracé OpenStreetMap du circuit (relation 11266687) a été recalé sur le tracé
// MultiViewer du jeu (rotation et translation, écart moyen 2,1 m), puis chaque lieu OSM a été ramené à une abscisse `s`,
// un côté et une distance à l'axe de la piste. **Mesure seulement** : aucun contour ni emprise OSM n'est recopié (Dylan a
// refusé la mention OSM le 2026-12-01) ; les emprises ci-dessous sont des rectangles posés par lib/landmarks.js.
// Distances relevées (axe de la piste → point le plus proche) :
//  - contour de la vieille ville (way 152190481, « İçəri Şəhər », matériau pierre), à gauche : 26 à 28 m de s 2537 à
//    2700, 6 à 11 m de s 2754 à 2792 (le passage étroit), 15 à 23 m jusqu'à s 2814, puis il s'écarte ; de nouveau à
//    gauche de s 4421 à 4614, à 49 à 59 m (côté avenue Neftchilar) ;
//  - tour de la Vierge (way 299418016, Wikidata Q842822) : à gauche de s 4536, 58 m ;
//  - Maison du gouvernement (way 152809510, Wikidata Q2347389) : à gauche de s 177, 101 m, 10 niveaux (OSM) ;
//  - parc du boulevard (way 249016043, Wikidata Q2665945) : à droite, au ras de la piste, de s 4100 à la fin du tour ; la
//    côte de la Caspienne (coastline OSM) à 150 à 215 m à droite sur toute cette ligne droite ;
//  - Flame Towers (way 340060268, Wikidata Q80499) : à droite de s 3722, à 626 m (centre de l'ensemble).

// Boulevard : tronçons de parc à droite (abscisses des centres).
const BOULEVARD = [4250, 4420, 4760, 4930, 5100, 5270, 5440, 5610]

const circuit = {
  key: '144', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'bakou', // adresse d'essai : /garage?decor=bakou
  name: 'Baku', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Azerbaijan',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Vieille ville et front de mer.
  setting: 'urban',
  live: false, // true seulement quand Dylan a validé le décor
  walls: { style: 'beton-rouge-blanc' }, // mur béton peint, grillage au-dessus (choix de Dylan du 2026-12-15, point 7.4)
  // Eau (capacité commune du 2026-12-15, lib/water.js) : la Caspienne à droite du Boulevard (s 4170 à 5690), « la mer à
  // 150 à 215 m » (voir le Boulevard plus bas). Rive droite à 150 m de l'axe, 400 m de large : jugement de Claude, la vraie
  // rive n'est pas parallèle à la piste [À FOURNIR : contour].
  water: [{ id: 'caspienne', side: 'right', from: 4170, to: 5690, quay: 150, width: 400 }],
  // Relief (capacité commune du 2026-12-15, lib/terrain.js) : la colline des Flame Towers, au-dessus de la ville, à droite
  // de s 3722 (centre sous les tours, à 626 m de l'axe d'après OSM). Hauteur de 40 m, largeur et longueur : jugement de
  // Claude, altitude réelle [À FOURNIR]. Le sol ne monte qu'au-delà de 30 m de la piste ;
  // `margin` : la grille du sol s'étend jusqu'à la colline.
  relief: { hills: [{ s: 3722, side: 'right', distance: 626, height: 40, radius: 260, length: 380 }], margin: 720 },
  // Pierre calcaire de la vieille ville et des immeubles du XIXe siècle, toits bas de tôle grise. **Choix 4 B de Dylan
  // (2026-12-15) : pierre miel et crème.** Teintes relevées à l'œil sur les photos Commons « Baku Walled City.jpg »,
  // « Walls of the fortress of the Baku Old City 3 » et « Governement house - panoramio » (lues seulement) : miel sable
  // '#d9c08e' à '#cfb683', crème '#e4d3a8' à '#eadfbf' (éclaircies d'un cran : la texture de façade les assombrit) ; étages et part de toits à pentes : jugement de Claude.
  // `style: 'pierre'` : façade « pierre et hautes fenêtres » sans volets (capacité commune du 2026-12-15, prévue pour
  // Bakou : la pierre de Bakou n'a pas de volets, l'ancienne façade `riviera` en avait). **À valider.**
  palette: {
    walls: ['#f0d79a', '#f6e6bd', '#e6c98c', '#f8eccb', '#ebd29f'],
    tall: ['#f6e6bd', '#f8eccb'],
    roofs: ['#6f7478', '#7a7f82', '#8a6f58'],
    ground: { lush: '#d4c9b2', dry: '#c4b79c' },
    style: 'pierre', floors: [3, 6], tallest: 10, gables: 30,
  },
  // Repères. L'ordre compte (chacun tient compte des précédents). Champs propres à Bakou, lus par
  // components/circuits/bakou.js : `wall` (m entre le devant de l'emprise et la face du rempart : jardin devant, maisons
  // basses derrière), `tower` (tour de la Vierge dans l'emprise : m entre le devant et son centre), `low` (mur bas au lieu
  // du rempart crénelé).
  // Le rempart ne peut pas venir à moins de 14 m de l'axe (glissière puis 5,5 m, lib/landmarks.js) : au passage étroit
  // il est en vrai à 6 à 11 m. Écart connu, changement partagé demandé (rapport du 2026-12-15).
  // Hauteurs du rempart et des tours (8 et 10,5 m), merlons arrondis, tours rondes : jugement de Claude d'après les
  // photos Commons « Baku Walled City - 5463… » (xiquinhosilva, CC BY 4.0, lues seulement) ; relevé exact [À FOURNIR].
  // Dylan a demandé le 2026-12-09 de ne pas modéliser les remparts avant sa photo (pas encore reçue) : ce dessin en code
  // est une proposition, à remplacer par le modèle retenu.
  landmarks: [
    // Maison du gouvernement : derrière les stands, au fond de la place de la Liberté. Emprise de l'ordre de grandeur
    // OSM (environ 120 × 100 m), 10 niveaux (OSM) ; silhouette (corps, avant-corps central plus haut, pavillons
    // d'angle) : jugement de Claude, photo [À FOURNIR].
    { id: 'maison-gouvernement', kind: 'government', side: 'left', s: 177, length: 112, depth: 72, floors: 10, near: 82, close: 24 },
    // Vieille ville, virages 8 à 10 : jardin devant (parc archéologique et jardin du Khan, OSM ways 505556422 et
    // 1411050898), rempart, maisons basses derrière. Face du rempart visée à 25 m de l'axe (OSM : 26 à 28 m).
    // Les trois pièces forment un seul mur (`group` : elles peuvent se toucher). Mesuré le 2026-12-17 : le mur couvre s 2557 à
    // 2697 puis 2750 à 2820 ; entre les deux (53 m, le sommet du virage 9) la glissière et le mur de 14 m minimum ne laissent
    // aucune place (même avec `close` 4 à 14, `length` 30 à 90) : trou connu, demande de changement partagé (rapport).
    // `merlon` : 'gable' (créneaux pointus, photo Commons « Baku Old City Wall Section ») ou 'round' (dos rond, photo
    // « Walls of the fortress of the Baku Old City 3 ») ; `gate` : une porte en arc brisé entre deux tours (photo « Gosha
    // Gala Gapi », emplacement exact de la porte [À FOURNIR]) ; `lower` : mur de soutènement bas devant le grand mur.
    { id: 'remparts-nord', kind: 'rampart', side: 'left', s: 2622, length: 118, depth: 40, floors: 2, near: 6, close: 6, wall: 11, group: 'vieille-ville', merlon: 'gable', gate: true },
    // Entre les deux (s 2690 à 2750, contour à 16 à 28 m).
    { id: 'remparts-milieu', kind: 'rampart', side: 'left', s: 2700, length: 30, depth: 30, floors: 2, near: 6, close: 14, wall: 4, group: 'vieille-ville', merlon: 'round' },
    // Passage étroit (s 2754 à 2792, puis 15 à 23 m jusqu'à 2814) : le rempart au plus près permis, haut mur de 9 m derrière
    // un mur de soutènement de 3,4 m, trottoir pavé au pied (retour de Dylan du 2026-12-15 : « je ne vois pas de
    // différence entre A et B, mets des textures » : une seule version, en pierre texturée, pas deux variantes).
    { id: 'remparts-passage', kind: 'rampart', side: 'left', s: 2750, length: 70, depth: 34, floors: 2, near: 6, close: 14, wall: 0, group: 'vieille-ville', merlon: 'round', lower: true },
    // Côté avenue Neftchilar (s 4421 à 4614, contour à 49 à 59 m) : jardin devant, mur de soutènement bas (`low`), puis la
    // vieille ville. Pas de rempart crénelé ici : le pan côté mer a été démoli en 1865 (Wikipédia en « Old City (Baku) ») et
    // la photo « Baku Walled City.jpg » montre la tour au-dessus d'un jardin et d'un mur bas. Le contour OSM est celui du
    // quartier (place=neighbourhood), pas un relevé du rempart : les lignes de rempart ci-dessus en sont tirées, à vérifier.
    // Tour de la Vierge (Wikidata Q842822 : 29,5 m, 8 étages ; Wikipédia en « Maiden Tower (Baku) » : cylindre de
    // 16,5 m de diamètre à la base, contrefort plein, calcaire gris à assises alternées). Derrière le rempart, à 58 m
    // de l'axe (OSM). Direction du contrefort [À FOURNIR] : posé vers la piste. Posée avant le reste du rempart sud,
    // pour garder son abscisse.
    { id: 'tour-vierge', kind: 'rampart', side: 'left', s: 4540, length: 50, depth: 70, floors: 2, near: 6, close: 8, wall: 38, tower: 58, low: true },
    { id: 'remparts-sud', kind: 'rampart', side: 'left', s: 4446, length: 104, depth: 62, floors: 2, near: 6, close: 8, wall: 38, low: true },
    // Boulevard (parc du bord de mer) : à droite, de s 4170 à 5690. Refait le 2026-12-17 d'après les photos Commons
    // « Promenade, Baku » (Matti Blume, CC BY-SA 4.0), « Baku Seaside Bulevard » (Khortan, CC BY-SA 3.0) et « Baku
    // Boulevard Park » (Antoloji, CC BY-SA 4.0) : parc de platanes en allées, esplanade pavée, balustrade blanche au bord
    // de l'eau. Profondeur 122 m (au lieu de 64 ; 132 ne trouvait plus de place : l'eau) : de la rue jusqu'à la rive de la Caspienne (`water.quay` 150 m de l'axe),
    // sans quoi la ville générique posait des immeubles sur l'esplanade. Part des pelouses (60 m), largeur de l'allée
    // (14 m), essences et densité : jugement de Claude d'après les photos.
    ...BOULEVARD.map((s, index) => ({ id: `boulevard-${index + 1}`, kind: 'boulevard', side: 'right', s, length: 160, depth: 122, floors: 0, near: 6, close: 10 })),
    // Flame Towers (Wikipédia en : trois tours de 182, 165 et 161 m, façades de verre couvertes d'écrans) : à droite de
    // s 3722, à 626 m (OSM). Volumes nus, écrans éteints. Silhouette en flamme : jugement de Claude. En vrai elles sont
    // sur la colline, plus haut que la piste [À FOURNIR : altitude] ; ici à plat (relief : changement partagé).
    { id: 'flame-towers', silhouette: true, kind: 'flames', side: 'right', s: 3722, length: 150, depth: 130, floors: 33, near: 560, close: 30 },
  ],
  sources: [
    { what: 'teintes de la vieille ville', where: 'Commons « Baku Walled City.jpg » et « Baku Walled City - 54632598098.jpg » (xiquinhosilva)', licence: 'CC BY 4.0', used: 'lue seulement' },
    { what: 'remparts : merlons, tours rondes, teinte du calcaire ; tour de la Vierge', where: 'Commons « Baku Walled City - 54631510042.jpg », « … - 54632593338.jpg », « … - 54632599163.jpg », « Baku Walled City.jpg » (xiquinhosilva)', licence: 'CC BY 4.0', used: 'lue seulement' },
    { what: 'positions : vieille ville, tour de la Vierge, Maison du gouvernement, boulevard, Flame Towers, côte', where: 'OpenStreetMap, relation 11266687 (circuit), ways 152190481, 299418016, 152809510, 249016043, 340060268, coastline 287035247', licence: 'ODbL', used: 'mesure seulement (abscisse, côté, distance), rien de recopié' },
    { what: 'tour de la Vierge', where: 'Wikidata Q842822 ; Wikipédia en « Maiden Tower (Baku) »', licence: 'CC0 ; CC BY-SA 4.0', used: 'hauteur, étages, diamètre, forme' },
    { what: 'Flame Towers', where: 'Wikidata Q80499 ; Wikipédia en « Flame Towers »', licence: 'CC0 ; CC BY-SA 4.0', used: 'nombre et hauteurs des tours' },
    { what: 'Maison du gouvernement', where: 'Wikidata Q2347389 ; Wikipédia en « Government House, Baku »', licence: 'CC0 ; CC BY-SA 4.0', used: 'place face au boulevard' },
    { what: 'remparts (créneaux pointus et arrondis, meurtrières, tours à corbeaux, porte, mur de soutènement), texture de pierre', where: 'Commons « Baku Old City Wall Section.jpg », « Baku Old City Wall Tower.jpg » (John Deckinga), « Walls of the fortress of the Baku Old City (Azerbaijan) - 10-12centuries3.jpg », « Gosha Gala Gapi.jpg »', licence: 'CC BY-SA 4.0 ; domaine public', used: 'lues seulement (2026-12-17)' },
    { what: 'tour de la Vierge : pierre sombre à assises fines, contrefort clair', where: 'Commons « Baku Maiden Tower.jpg » (Derek Jones)', licence: 'CC BY-SA 2.0', used: 'lue seulement' },
    { what: 'maison du gouvernement : tours à loggias, clochetons, arcades', where: 'Commons « Governement house - panoramio.jpg » (Marco Monelli), « Hilton Hotel and Government House, Baku.jpg » (Nemoralis)', licence: 'CC BY-SA 3.0 ; CC BY-SA 4.0', used: 'lues seulement' },
    { what: 'boulevard : platanes, allée pavée, esplanade, balustrade blanche, réverbères', where: 'Commons « Promenade, Baku (P1090242).jpg » (Matti Blume), « Baku Seaside Bulevard.JPG » (Khortan)', licence: 'CC BY-SA 4.0 ; CC BY-SA 3.0', used: 'lues seulement' },
    { what: 'murs, bâches, grillage, tribunes, avenues', where: 'onboard pole 2025 (chaîne F1, YouTube), voir docs/references/bakou.md', licence: 'droits F1', used: 'regardé seulement' },
  ],
}

export default circuit
