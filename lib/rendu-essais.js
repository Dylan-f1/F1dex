// TEMPORAIRE : variantes du dessin en Rust à départager par Dylan (design/2026-12-24/rendu-design/choix.html), à supprimer après
// son choix. `/garage?rendu=rust&essai=3b`, ou plusieurs à la fois : `&essai=2a,3b`. Sans `essai`, rien ne change.
// Repères : photos de Monaco (Commons) et images embarquées de 2025, relevées dans le chantier `circuits`. Module pur.

export const ESSAIS = {
  // 1. Usure des glissières et des vibreurs (dessinée par le shader selon le numéro)
  '1a': { usure: 1 }, // peinture fraîche, veille de course
  '1b': { usure: 2 }, // bandes de gomme noire
  '1c': { usure: 3 }, // acier nu, peinture partie
  // 2. Ombres de jour. `haut` et `rebond` : lumière qui arrive à l'ombre ; `douceur` : largeur du bord, de près et de loin
  '2a': { ombres: { haut: ['#d3d6da', 0.72], rebond: ['#c2bcb2', 0.3] } },
  '2b': { ombres: { haut: ['#dcdcd8', 1.05], rebond: ['#cfc4b2', 0.46], douceur: [5, 2.2] } },
  '2c': { ombres: { haut: ['#c4cad3', 0.36], rebond: ['#b9b2a6', 0.17] } },
  // 3. Piste
  '3a': { piste: 1 }, // bitume sombre et fin
  '3b': { piste: 2 }, // gris moyen, un peu chaud
  '3c': { piste: 3 }, // vieux bitume, gros grain
  // 4. Façades de rue
  '4a': { facades: 1 }, // crème et pierre
  '4b': { facades: 2 }, // teintes soutenues, balcons fleuris
  '4c': { facades: 3 }, // stores de toile
  // 5. Ciel et lumière de jour. `hauteur` : degrés au-dessus de l'horizon (le cap du soleil ne change pas)
  '5a': {
    jour: { soleil: ['#fff6e6', 3.7], haut: ['#bdd0ea', 0.8], ciel: { zenith: '#174a98', horizon: '#a6c4e2', coverage: 0.12, glow: 0.25 } },
  },
  '5b': {
    jour: { voile: true, soleil: ['#f1f1ee', 1.15], haut: ['#dfe2e4', 1.5], rebond: ['#c9c5bc', 0.42], douceur: [9, 3], ciel: { zenith: '#8e9aa6', horizon: '#d2d6d9', cloud: '#eceeef', shade: '#8d959d', coverage: 0.8, glow: 0.12, disc: 0 }, brume: '#c9cfd3' },
  },
  '5c': {
    jour: { hauteur: 21, soleil: ['#ffe2bd', 3.7], haut: ['#bccbe0', 0.78], rebond: ['#cdb290', 0.34], ciel: { zenith: '#336ab4', horizon: '#dfdcd2', cloud: '#fff3e2', shade: '#a5a3ad', coverage: 0.4, glow: 0.6 }, brume: '#d3d2cc' },
  },
  // 6. Nuit. `reste` : part de lumière gardée dans l'ombre (plusieurs mâts éclairent) ; `fenetres` : teinte des vitres allumées
  '6a': { nuit: { soleil: ['#f3f1ec', 1.5], haut: ['#4c4d52', 0.95], rebond: ['#4b4a46', 1], reste: 0.55, douceur: [6, 2.5], fenetres: [0.6, 0.6, 0.6], halo: { taille: 0.8 } } },
  '6b': { nuit: { soleil: ['#ffe7ca', 1.15], haut: ['#4a494c', 0.95], rebond: ['#534b41', 1], reste: 0.3, douceur: [4, 2], fenetres: [1.5, 1.18, 0.74], halo: { taille: 1.35, teinte: '#ffd9a0' }, ciel: { horizon: '#262123' } } },
  '6c': { nuit: { soleil: ['#e2e7f2', 1], haut: ['#343840', 0.45], rebond: ['#33353a', 0.5], reste: 0.22, fenetres: [0.32, 0.32, 0.34], halo: { taille: 0.6 }, ciel: { horizon: '#0b0e16' } } },
}

// Lumière à appliquer selon l'heure. De jour, le point 2 (ombres) garde la main sur la lumière qui arrive à l'ombre et le point 5
// apporte le soleil et le ciel ; sous un voile gris (5b) il n'y a plus d'ombre franche, le point 2 ne compte pas.
export function lumiereEssai({ ombres, jour, nuit }, deNuit) {
  if (deNuit) return { ...nuit }
  return jour?.voile ? { ...jour } : { ...jour, ...ombres }
}

// Réunit les variantes demandées dans l'adresse. Objet vide sans réglage ; un nom inconnu est ignoré.
export function lireEssais(search) {
  const voulu = new URLSearchParams(search ?? '').get('essai')?.toLowerCase().split(',') ?? []
  return Object.assign({}, ...voulu.filter((nom) => Object.hasOwn(ESSAIS, nom)).map((nom) => ESSAIS[nom]))
}
