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
