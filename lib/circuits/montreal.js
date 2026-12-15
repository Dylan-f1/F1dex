// Décor de Montréal. Fichier du circuit : seul l'agent de ce circuit le modifie (règles dans docs/CIRCUITS.md).
// Données seulement, aucun import (testé par tests/circuits-registry.test.js). Rien n'est encore construit pour ce
// circuit : il garde le décor générique (herbe, pins) tant qu'il n'est pas dans `live`.

const circuit = {
  key: '23', // numéro du circuit chez OpenF1 et MultiViewer
  slug: 'montreal', // adresse d'essai : /garage?decor=montreal
  name: 'Montreal', // nom OpenF1 (lib/season-snapshot.js)
  country: 'Canada',
  // Cadre (SETTINGS de lib/circuit-setting.js) : jugement de Claude du 2026-11-28, à corriger par Dylan.
  // Île Notre-Dame.
  setting: 'park',
  live: false, // true seulement quand Dylan a validé le décor
  palette: null, // couleurs des immeubles et du sol d'une ville (voir lib/circuits/monaco.js) ; null : teintes par défaut
  landmarks: [], // repères (docs/CIRCUITS.md, « Ajouter un repère »)
  sources: [], // références réelles lues : { what, where, licence, used }
}

export default circuit
