// Choix du moteur qui construit le tracé d'un circuit, côté navigateur : JavaScript (défaut) ou noyau Rust en WASM
// avec `?moteur=rust` dans l'adresse de /garage. Le reste du jeu reçoit le même objet piste dans les deux cas.
//
// Avec `?moteur=rust` :
// - le WASM est chargé une fois, au premier circuit ; s'il échoue, avertissement et repli sur le JS (jamais de panne) ;
// - les noyaux du décor (lib/noyau.js) sont branchés : équipements, voie des stands, terrain et ville de Monaco
//   passent par le WASM ;
// - chaque tracé est aussi construit en JS et comparé (contrôle de parité en direct), une ligne dans la console ;
// - `window.__moteurPaddock` garde les mesures et offre `banc(n)` (tracé) et `bancDecor()` (voie, équipements,
//   terrain, décor) pour comparer JS et Rust (docs/SPEC-MOTEUR.md, § 7).

import { buildCircuitTrack } from '@/lib/car-drive'
import { NOYAU_WASM_URL, buildCircuitTrackRust, ecartPistes } from '@/lib/moteur-rust'
import { getFeatures, layoutFeatures } from '@/lib/circuit-features'
import { circuitOptions, settingOf } from '@/lib/circuit-setting'
import { getScenery } from '@/lib/circuit-scenery'
import { getSurroundings } from '@/lib/monaco-surroundings'
import { brancherNoyau } from '@/lib/noyau'
import { getPitLane } from '@/lib/pit-lane'
import { getTerrain } from '@/lib/terrain'

let chargement = null

export function moteurDemande() {
  try {
    return new URLSearchParams(window.location.search).get('moteur') === 'rust' ? 'rust' : 'js'
  } catch {
    return 'js'
  }
}

function bilan() {
  window.__moteurPaddock ??= { moteur: 'rust', mesures: [] }
  return window.__moteurPaddock
}

function chargerNoyau() {
  chargement ??= (async () => {
    const debut = performance.now()
    const glue = await import('@/lib/moteur/paddock_noyau.js')
    await glue.default({ module_or_path: NOYAU_WASM_URL })
    // Les noyaux du décor (équipements, voie des stands, terrain) passent aussi par le WASM.
    brancherNoyau(glue)
    Object.assign(bilan(), { version: glue.version(), chargementMs: performance.now() - debut })
    return glue
  })()
  return chargement
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

// Construit la piste à partir de la réponse de /api/circuit/[key] ({ points, relief }). Toujours une promesse.
export async function construirePiste(data, key) {
  const options = { key, relief: data.relief }
  if (moteurDemande() !== 'rust') return buildCircuitTrack(data.points, options)

  let noyau
  try {
    noyau = await chargerNoyau()
  } catch (error) {
    chargement = null
    console.warn('[moteur] noyau Rust indisponible, repli sur le JavaScript :', error)
    return buildCircuitTrack(data.points, options)
  }
  let debut = performance.now()
  const rust = buildCircuitTrackRust(noyau, data.points, options)
  const rustMs = performance.now() - debut
  debut = performance.now()
  const js = buildCircuitTrack(data.points, options)
  const jsMs = performance.now() - debut
  const ecart = ecartPistes(js, rust)
  const mesure = { circuit: key, points: rust?.points.length ?? 0, rustMs, jsMs, ecart }
  const etat = bilan()
  etat.mesures.push(mesure)
  // Banc d'essai à la demande (console) : n constructions de chaque côté sur le dernier circuit, médianes en ms.
  etat.banc = (n = 30) => {
    const temps = { rust: [], js: [] }
    for (let tour = 0; tour < n; tour += 1) {
      let t = performance.now()
      buildCircuitTrackRust(noyau, data.points, options)
      temps.rust.push(performance.now() - t)
      t = performance.now()
      buildCircuitTrack(data.points, options)
      temps.js.push(performance.now() - t)
    }
    return { circuit: key, n, rustMs: median(temps.rust), jsMs: median(temps.js) }
  }
  // Banc du décor : construit une piste neuve (donc sans cache) puis son décor, une fois en JS pur (noyau débranché),
  // une fois avec le noyau. Durées en ms par étape, dans l'ordre où le jeu les demande.
  etat.bancDecor = () => {
    const etapes = [['voie', getPitLane], ['equipements', getFeatures], ['ancien', layoutFeatures], ['terrain', getTerrain], ['decor', getScenery], ['abords', getSurroundings]]
    const resultats = []
    const mesurer = () => {
      const piste = buildCircuitTrack(data.points, options)
      const temps = {}
      const sorties = []
      let total = 0
      for (const [nom, fn] of etapes) {
        const t = performance.now()
        sorties.push(fn(piste))
        temps[nom] = Math.round(performance.now() - t)
        total += temps[nom]
      }
      resultats.push(sorties)
      return { total, ...temps }
    }
    brancherNoyau(null)
    try {
      const js = mesurer()
      brancherNoyau(noyau)
      const rust = mesurer()
      // Contrôle : voie, équipements, grille du terrain et décor complet (ville comprise) identiques ; les fonctions
      // sont ignorées par JSON.
      const empreinte = ([voie, equipements, ancien, terrain, decor]) =>
        JSON.stringify([voie, equipements, ancien, terrain && { ...terrain, heights: Array.from(terrain.heights) }, decor], (_, v) =>
          ArrayBuffer.isView(v) ? Array.from(v) : v,
        )
      // `cadre` : décor propre au circuit allumé ou non (`open` = le décor générique d'avant) ; `relief` : relief propre au circuit.
      const piste = buildCircuitTrack(data.points, options)
      const cadre = settingOf(piste)
      return { circuit: key, js, rust, identique: empreinte(resultats[0]) === empreinte(resultats[1]), cadre, relief: Boolean(circuitOptions(piste)?.relief) }
    } finally {
      brancherNoyau(noyau)
    }
  }
  console.info(
    `[moteur] Rust ${etat.version} : circuit ${key}, ${mesure.points} points, ${rustMs.toFixed(2)} ms (JS ${jsMs.toFixed(2)} ms), écart max ${ecart.toExponential(1)} m`,
  )
  if (!(ecart <= 1e-9)) {
    console.warn('[moteur] tracé Rust différent du JS au-delà de 1e-9 m : on garde le JS')
    return js
  }
  return rust
}
