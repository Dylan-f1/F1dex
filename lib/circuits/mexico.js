// Décor de Mexico. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Rien n'est encore construit pour ce
// circuit : il garde le décor générique (herbe, pins) tant qu'il n'est pas dans `live`.

const circuit = {
  key: '65', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'mexico', // adresse d'essai : /garage?decor=mexico
  name: 'Mexico City', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Mexico',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Parc et quartiers (à confirmer).
  setting: 'semiville', // circuit permanent dans une ville (retour de Dylan du 2026-12-15, point 7.3) : voir lib/skyline.js
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // couleurs des immeubles et du sol d'une ville (voir lib/circuits/monaco.js) ; null : teintes par défaut
  landmarks: [], // repères (docs/CIRCUITS.md, « Ajouter un repère »)
  sources: [], // références réelles lues : { what, where, licence, used }
}

export default circuit
