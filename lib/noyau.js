// Noyaux de calcul du décor en Rust (WASM), branchés à la demande. Tant qu'aucun noyau n'est branché (le défaut, et
// toujours sans `?moteur=rust`), `pisteNoyau` renvoie null et lib/ prend son chemin JavaScript habituel.
//
// Branché (components/moteur-trace.js, ou un test), chaque piste reçoit une copie résidente dans la mémoire du WASM
// (`PisteNoyau`), créée au premier besoin et gardée tant que l'objet piste vit. Les noyaux (lib/circuit-features.js,
// lib/pit-lane.js, lib/terrain.js, lib/harbour.js, lib/circuit-scenery.js) reproduisent exactement les boucles JS qu'ils remplacent : mêmes décisions, même
// décor (tests/moteur-rust.test.js).
//
// À ne brancher qu'avant de construire le décor d'une piste : les résultats sont gardés en cache par piste.

let noyau = null
let contextes = new WeakMap()
let polygones = new WeakMap()
let zones = new WeakMap()

export function brancherNoyau(glue) {
  noyau = glue ?? null
  contextes = new WeakMap()
  polygones = new WeakMap()
  zones = new WeakMap()
}

export const noyauBranche = () => noyau !== null

// Le module WASM branché (conduite, lib/conduite-rust.js), ou null.
export const glueNoyau = () => noyau

// Piste résidente de `track`, ou null sans noyau.
export function pisteNoyau(track) {
  if (!noyau) return null
  let piste = contextes.get(track)
  if (!piste) {
    const flat = new Float64Array(track.points.length * 2)
    track.points.forEach((point, index) => {
      flat[2 * index] = point.x
      flat[2 * index + 1] = point.z
    })
    piste = new noyau.PisteNoyau(
      flat,
      Float64Array.from(track.cumulative),
      Float64Array.from(track.curvature),
      track.length,
      track.width,
      track.spacing,
      Float64Array.from(track.relief?.heights ?? []),
    )
    contextes.set(track, piste)
  }
  return piste
}

// Polygone résident (port, tunnel : lib/harbour.js), ou null sans noyau. Les petits polygones restent en JS : le
// passage dans le WASM n'y gagnerait rien, et un polygone fabriqué à la volée créerait un objet Rust par appel.
const POLYGONE_MIN = 16

export function polygoneNoyau(polygon) {
  if (!noyau || polygon.length < POLYGONE_MIN) return null
  let rust = polygones.get(polygon)
  if (!rust) {
    rust = new noyau.PolygoneNoyau(Float64Array.from(polygon.flat()))
    polygones.set(polygon, rust)
  }
  return rust
}

// Repères résidents d'une voie des stands (lib/pit-lane.js, `nearLane`), ou null sans noyau.
export function zoneNoyau(lane) {
  if (!noyau) return null
  let rust = zones.get(lane)
  if (!rust) {
    rust = new noyau.ZoneNoyau(Float64Array.from(lane.samples.flatMap((sample) => [sample.x, sample.z, sample.half])))
    zones.set(lane, rust)
  }
  return rust
}
