// Outils de test pour le décor d'un circuit (docs/CIRCUITS.md) : charger le tracé d'un circuit par son slug, et calculer
// son décor comme s'il était validé (comme `?decor=<slug>` dans le jeu), sans toucher au registre.
import { existsSync, readFileSync } from 'node:fs'
import { buildCircuitTrack } from '../../lib/car-drive.js'
import { circuitBySlug } from '../../lib/circuits/index.js'
import { TRIAL } from '../../lib/circuit-setting.js'
import { RELIEF } from '../../lib/relief-data.js'
import { buildTrack } from '../../lib/track.js'

const shared = JSON.parse(readFileSync(new URL('../fixtures/circuits.json', import.meta.url), 'utf8'))

// Tracé MultiViewer brut d'un circuit : tests/fixtures/circuits/<slug>.json, sinon tests/fixtures/circuits.json (les 7
// circuits qui y étaient déjà).
export function rawCircuit(slug) {
  const circuit = circuitBySlug(slug)
  if (!circuit) throw new Error(`circuit inconnu : ${slug}`)
  const own = new URL(`../fixtures/circuits/${slug}.json`, import.meta.url)
  if (existsSync(own)) return JSON.parse(readFileSync(own, 'utf8'))
  const found = Object.values(shared).find((entry) => String(entry.circuitKey) === circuit.key)
  if (!found) throw new Error(`pas de tracé pour ${slug}`)
  return found
}

// Piste de conduite d'un circuit (nouvel objet à chaque appel : les calculs du décor sont gardés par piste).
export function loadCircuit(slug) {
  const raw = rawCircuit(slug)
  const key = String(raw.circuitKey)
  return buildCircuitTrack(buildTrack(raw).points, { key, relief: RELIEF[key] })
}

// Exécute `run` avec le décor du circuit en essai (comme /garage?decor=<slug>), puis le retire. Les calculs faits pendant
// l'essai restent gardés pour la piste utilisée : charger une piste neuve dans `run` (loadCircuit).
export function withDecor(slug, run) {
  const { key } = circuitBySlug(slug)
  const had = TRIAL.has(key)
  TRIAL.add(key)
  try {
    return run()
  } finally {
    if (!had) TRIAL.delete(key)
  }
}
