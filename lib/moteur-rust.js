// Pont entre le noyau Rust (engine/noyau, compilé en WASM) et le jeu : même entrée et **même objet de sortie** que
// buildCircuitTrack (lib/drive-track.js), pour que le reste de lib/ et components/ ne voie aucune différence.
// Module pur : le noyau (module généré par wasm-bindgen, déjà initialisé) est passé en paramètre, ce qui permet de
// le tester avec `node --test` (tests/moteur-rust.test.js) comme dans le navigateur.
//
// Frontière : on envoie un Float64Array à plat, on relit des Float64Array (copies), puis on libère le tracé Rust.
// Le relief est aussi calculé par le noyau depuis la tranche 2 (docs/SPEC-MOTEUR.md, section 7).

import { CIRCUIT_WIDTH } from './drive-track.js'

// Fichiers générés par `npm run moteur` (scripts/construire-moteur.mjs) : ne pas modifier à la main.
export const NOYAU_WASM_URL = '/moteur/paddock_noyau_bg.wasm'

function versObjets(flat) {
  const points = new Array(flat.length / 2)
  for (let index = 0; index < points.length; index += 1) points[index] = { x: flat[2 * index], z: flat[2 * index + 1] }
  return points
}

// Copie d'un tracé Rust en objet piste (forme de finishTrack), puis libération de la mémoire du WASM.
function lirePiste(trace, { key, width }) {
  try {
    const [minX, maxX, minZ, maxZ, radius] = trace.bounds()
    const track = {
      key,
      points: versObjets(trace.points()),
      cumulative: Array.from(trace.cumulative()),
      length: trace.length,
      width,
      spacing: trace.spacing,
      curvature: Array.from(trace.curvature()),
      bounds: { minX, maxX, minZ, maxZ, radius },
      clockwise: trace.clockwise,
    }
    let built = null
    if (trace.relief) {
      const [min, max] = trace.relief_bornes()
      built = {
        heights: Array.from(trace.relief_heights()),
        grade: Array.from(trace.relief_grade()),
        bend: Array.from(trace.relief_bend()),
        min,
        max,
      }
    }
    const result = { ...track, relief: built }
    const origin = trace.origin()
    if (origin.length === 2) result.origin = { x: origin[0], z: origin[1] }
    return result
  } finally {
    trace.free()
  }
}

// Profil de relief transmis au noyau, ou undefined s'il est inutilisable (mêmes règles que buildRelief : un tableau
// d'au moins 4 nombres finis ; une chaîne ne doit pas devenir un nombre en passant dans un Float64Array).
const profilValide = (profile) =>
  Array.isArray(profile) && profile.length >= 4 && profile.every(Number.isFinite) ? Float64Array.from(profile) : undefined

// Équivalent de buildCircuitTrack(svgPoints, { key, width, relief }) calculé par le noyau Rust.
export function buildCircuitTrackRust(noyau, svgPoints, { key, width = CIRCUIT_WIDTH, relief } = {}) {
  if (!Array.isArray(svgPoints) || svgPoints.length < 8) return null
  const flat = new Float64Array(svgPoints.length * 2)
  svgPoints.forEach((point, index) => {
    // Une entrée qui n'est pas une paire devient NaN : le noyau refuse alors le tracé, comme le JS.
    flat[2 * index] = Array.isArray(point) ? point[0] : Number.NaN
    flat[2 * index + 1] = Array.isArray(point) ? point[1] : Number.NaN
  })
  const trace = noyau.construire_circuit(flat, profilValide(relief))
  return trace ? lirePiste(trace, { key: String(key), width }) : null
}

// Plus grand écart entre deux pistes (positions, abscisses, courbures, longueur), ou Infinity si leurs tailles
// diffèrent. Sert au contrôle en direct derrière `?moteur=rust` et aux tests.
export function ecartPistes(a, b) {
  if (!a || !b || a.points.length !== b.points.length || a.clockwise !== b.clockwise) return Infinity
  let worst = Math.abs(a.length - b.length)
  for (let index = 0; index < a.points.length; index += 1) {
    worst = Math.max(
      worst,
      Math.abs(a.points[index].x - b.points[index].x),
      Math.abs(a.points[index].z - b.points[index].z),
      Math.abs(a.cumulative[index] - b.cumulative[index]),
      Math.abs(a.curvature[index] - b.curvature[index]),
    )
  }
  return worst
}
