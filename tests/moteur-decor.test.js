// Parité des noyaux Rust du décor (lib/noyau.js) : avec le noyau branché, la voie des stands, les équipements, le
// terrain et le décor complet doivent être **exactement** ceux du JavaScript (les noyaux ne prennent que des décisions
// oui / non ou recalculent les mêmes nombres dans le même ordre). Deux objets piste distincts : chacun a ses caches.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { getFeatures, layoutFeatures } from '../lib/circuit-features.js'
import { getScenery, hitsScenery, makeNearest } from '../lib/circuit-scenery.js'
import { buildCircuitTrack, buildDriveTrack } from '../lib/drive-track.js'
import { circuitOptions, decorTrial } from '../lib/circuit-setting.js'
import { CIRCUITS } from '../lib/circuits/index.js'
import { brancherNoyau, noyauBranche } from '../lib/noyau.js'
import { farBlocks, getSurroundings } from '../lib/monaco-surroundings.js'
import { getPitLane, legacyPitLane, nearPitLane } from '../lib/pit-lane.js'
import { getTerrain } from '../lib/terrain.js'
import { getTunnel } from '../lib/tunnel.js'
import { FICTIVE_RELIEF } from '../lib/relief.js'
import { RELIEF } from '../lib/relief-data.js'
import { barrierLayout, groveTrees, racingLine } from '../lib/scenery-layout.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const WASM = new URL('../public/moteur/paddock_noyau_bg.wasm', import.meta.url)
const skip = !existsSync(WASM) && 'WASM absent : npm run moteur'

async function noyau() {
  const glue = await import('../lib/moteur/paddock_noyau.js')
  glue.initSync({ module: readFileSync(WASM) })
  return glue
}

const pistes = () => [
  ['fictif', () => buildDriveTrack({ relief: FICTIVE_RELIEF })],
  ...Object.entries(circuits).map(([name, raw]) => {
    const key = String(raw.circuitKey)
    return [name, () => buildCircuitTrack(buildTrack(raw).points, { key, relief: RELIEF[key] })]
  }),
]

// Ce que les tranches comparent : la voie des stands (et l'ancienne à Monaco), les équipements des deux jeux (tranche 3),
// le terrain (tranche 4), le décor complet (tranche 4 bis).
// La fonction `surface` du terrain est une fermeture différente à chaque piste : on compare les données.
const terrainSansFonctions = (terrain) => terrain && { ...terrain, surface: undefined }

const decor = (track) => ({
  lane: getPitLane(track),
  legacy: legacyPitLane(track),
  features: getFeatures(track),
  layout: layoutFeatures(track),
  terrain: terrainSansFonctions(getTerrain(track)), // tranche 4 : grille de hauteurs comparée valeur par valeur
  // Tranche 4 bis : tout le décor (tribunes, ville, repères, pubs…) et les gradins de Monaco, en JSON (les accesseurs
  // `city` et `cityGrid` sont évalués).
  scenery: JSON.stringify(getScenery(track)),
  blocks: JSON.stringify(farBlocks(track)),
  // Autres appelants des noyaux : trajectoire, glissières, arbres, et les requêtes de points faites en roulant
  // (collisions avec le décor, l'eau et le tunnel) ou au dessin (mer, terre lointaine, dégagement), sur une grille
  // de 25 m qui couvre le circuit et ses abords.
  layout: JSON.stringify([racingLine(track), barrierLayout(track), groveTrees(track)], (_, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)),
  requetes: requetes(track),
})

function requetes(track) {
  const { minX, maxX, minZ, maxZ } = track.bounds
  const surroundings = getSurroundings(track)
  const tunnel = getTunnel(track)
  const nearest = makeNearest(track)
  const out = []
  for (let x = minX - 150; x <= maxX + 150; x += 25) {
    for (let z = minZ - 150; z <= maxZ + 150; z += 25) {
      out.push(
        hitsScenery(track, x, z),
        nearPitLane(track, x, z, 2),
        nearest(x, z, 60),
        tunnel ? tunnel.covers(x, z, 2) : null,
        surroundings ? [surroundings.seaShare(x, z), surroundings.farLand(x, z, 4), surroundings.clearance(x, z)] : null,
      )
    }
  }
  return JSON.stringify(out)
}

// Calcule `fn(track)` avec le noyau branché, puis le débranche (même en cas d'erreur).
function avecNoyau(glue, fn) {
  brancherNoyau(glue)
  try {
    return fn()
  } finally {
    brancherNoyau(null)
  }
}

test('voie des stands, équipements, terrain et décor identiques avec le noyau Rust', { skip }, async () => {
  const glue = await noyau()
  for (const [name, build] of pistes()) {
    const js = decor(build())
    const rust = avecNoyau(glue, () => decor(build()))
    assert.deepEqual(rust, js, `${name} : décor différent`)
  }
  assert.equal(noyauBranche(), false, 'le noyau est débranché après le test')
})

// Décor par circuit (lib/circuits/<slug>.js) : hors Monaco, aucun circuit n'est encore `live`, leur décor n'existe que
// sous `?decor=<slug>`. Sans cet essai, le test ci-dessus ne passerait que par le décor générique d'avant. Ici, tous les
// décors par circuit sont allumés (relief propre au circuit, plans d'eau, repères, pubs, matières) sur les 6 autres
// circuits des fixtures + le fictif (Monaco est `live`, donc déjà couvert plus haut), et comparés JS contre Rust.
test('décor par circuit (?decor=<tous>) identique avec le noyau Rust', { skip }, async () => {
  const glue = await noyau()
  const essai = decorTrial(`?decor=${CIRCUITS.map((circuit) => circuit.slug).join(',')}`)
  try {
    assert.equal(essai.length, CIRCUITS.length, 'tous les circuits sont en essai')
    let capacites = 0
    for (const [name, build] of pistes()) {
      if (name === 'monaco') continue // déjà `live` : comparé par le test précédent, et c'est le circuit le plus long à calculer
      const piste = build()
      if (circuitOptions(piste)?.relief) capacites += 1
      const js = decor(build())
      const rust = avecNoyau(glue, () => decor(build()))
      assert.deepEqual(rust, js, `${name} : décor différent (?decor=)`)
    }
    assert.ok(capacites > 0, 'au moins un circuit des fixtures utilise le relief propre au circuit')
  } finally {
    decorTrial('')
  }
  assert.equal(noyauBranche(), false)
})
