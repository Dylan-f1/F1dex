// Réglages d'essai de performance, lus dans l'adresse : /garage?perf=compile,pixels (liste exacte des réglages
// allumés), ?perf=none (aucun : comportement d'avant le chantier `perf`), sans paramètre : PERF_DEFAULT.
// Servent à comparer A et B sur la même version de production ; module pur, testé avec `node --test`.

// `compile` : programmes de dessin de la piste compilés à l'avance, en parallèle (components/drive-mode.js).
// `pixels` : plafond de résolution adaptatif (lib/pixel-budget.js) : change l'image, donc éteint par défaut.
// (`fusion`, pièces des .glb regroupées par matière, essayée puis abandonnée : voir le rapport du chantier perf.)
export const PERF_FLAGS = ['compile', 'pixels']
export const PERF_DEFAULT = []

export function perfFlags(search, defaults = PERF_DEFAULT) {
  const raw = new URLSearchParams(search).get('perf')
  if (raw === null) return new Set(defaults)
  return new Set(raw.split(',').map((name) => name.trim()).filter((name) => PERF_FLAGS.includes(name)))
}
