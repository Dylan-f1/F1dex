// Emplacements publicitaires du décor : les panneaux le long de la piste (lib/circuit-scenery.js) et leur contenu.
// Le contenu se change ici seul, sans toucher au code 3D. Tant qu'aucune marque ne paie, chaque emplacement porte le
// nom du jeu : aucune marque inventée, aucun faux logo, aucun message de vente en jeu (choix de Dylan, 2026-12-13).
// Module pur, testé avec `node --test`.
//
// Règle de discrétion (demande de Dylan, 2026-12-13) : de la pub dans le décor, jamais par-dessus le jeu. Les
// panneaux sont fixes (rien qui clignote ni qui bouge), peu nombreux, bas, hors de la trajectoire, loin des panneaux
// de freinage, de la voie des stands et du portique de départ.

export const AD_SLOTS = [
  { id: 'paddock-rouge', lines: ['SPEEDTRACK', 'PADDOCK'], sub: '', background: '#15171b', colour: '#f4f5f6', accent: '#da291c' },
  { id: 'paddock-jaune', lines: ['SPEEDTRACK', 'PADDOCK'], sub: '', background: '#1b1f26', colour: '#f4f5f6', accent: '#f1c232' },
  { id: 'paddock-bleu', lines: ['SPEEDTRACK', 'PADDOCK'], sub: '', background: '#1d3b63', colour: '#f4f5f6', accent: '#f4f5f6' },
]

export const AD_RULES = {
  length: 3, // m : un panneau (choix de Dylan 2026-12-13 : haut et étroit)
  height: 1.8, // m
  every: 200, // m minimum entre deux panneaux publicitaires
  max: 16, // par circuit
  straight: 1 / 600, // courbure maximale sur la longueur du panneau
  fromBoard: 25, // m minimum d'un panneau de freinage
  fromStart: 40, // m minimum de la ligne de départ
  behindWall: 0.45, // m derrière la glissière
  maxDrop: 1.5, // m : pas de panneau là où le sol est plus bas que la piste de plus que cela (falaise, remblai)
  onGrass: 3.5, // m derrière le gravier quand il n'y a pas de glissière
}

// Autres formats (choix 1 B, C, D de Dylan, 2026-12-13 ; construits le 2026-12-14, mesures : jugement de Claude, à
// valider sur captures). Même contenu que les panneaux (AD_SLOTS), même règle de gêne : fixes, rien qui bouge ni ne
// clignote, hors de la trajectoire, au plus un exemplaire de B et de C par circuit.
export const AD_FORMATS = {
  // B : passerelle au-dessus de la piste, au milieu de la plus longue ligne droite (hors ligne de départ), une
  // banderole sur chaque face. Assez haute pour ne rien cacher du virage suivant.
  bridge: {
    clearance: 7.5, // m sous le tablier, au-dessus de la piste
    deck: 1.6, // m : hauteur du tablier, donc de la banderole
    width: 2.4, // m : largeur du tablier (le long de la piste)
    minStraight: 140, // m : ligne droite assez longue pour qu'on la voie venir (Monaco n'en a pas de plus de 155 m)
    fromStart: 150, // m de la ligne de départ (le portique y est déjà)
    fromBoard: 60, // m d'un panneau de freinage
    fromPit: 40, // m au-delà des bouts de la voie des stands
    maxSpan: 40, // m entre les pieds
  },
  // C : écran fixe (image figée, pas de vidéo), sur deux poteaux, en retrait d'une ligne droite, tourné vers les
  // voitures qui arrivent. Du côté opposé aux stands.
  screen: {
    width: 8,
    height: 4.5,
    base: 4, // m : bas de l'écran au-dessus de la piste
    back: 8, // m derrière la glissière (ou le bord du gravier)
    turn: 0.45, // rad : tourné vers les voitures qui arrivent
    minStraight: 140,
    fromBridge: 150,
    fromStart: 100,
    maxDrop: 1.5, // m : comme les panneaux, pas là où le sol est plus bas que la piste
    // Monaco (retour de Dylan du 2026-12-15, point 1.4 : « il faut l'ajouter ») : aucune place derrière la glissière
    // (règle ci-dessus), l'écran se pose donc sur le toit du bâtiment des stands, côté piste, au bout d'où l'on arrive
    // du virage 19. Choix de Claude, pas un fait sourcé : voir RAPPORT.md. Le haut du toit est à 3,52 m au-dessus du rez
    // (étage 3,2 + toit 0,32 : components/drive-scenery.js).
    roof: { rise: 3.52, base: 1.1, fromEnd: 3.9, fromBack: 1.3, turn: 0.5 },
  },
  // D : bâche face à la piste, au-dessus du public : sous l'avant du toit d'une tribune couverte, sinon en haut de son
  // mur du fond.
  banner: {
    height: 1.4,
    most: 24, // m : longueur maximale
    share: 0.6, // part de la longueur de la tribune
    max: 3, // tribunes bâchées par circuit, les plus longues (les couvertes d'abord)
  },
}
