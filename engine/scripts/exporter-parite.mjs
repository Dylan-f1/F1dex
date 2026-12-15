// Données de référence pour les tests de parité du noyau Rust (engine/noyau) : entrées et sorties de
// buildCircuitTrack / buildDriveTrack (lib/drive-track.js) **telles que le jeu les calcule**, en pleine précision
// (JSON garde les 17 chiffres significatifs d'un double). Lecture seule du code du jeu.
//
// Lancer depuis la racine du dépôt :  node engine/scripts/exporter-parite.mjs
// Sorties (lues par `cargo test`) :
//   engine/noyau/tests/donnees/parite.json     les 7 circuits des fixtures + fictif (1,2 Mo, ignoré par git)
//   engine/noyau/tests/reference/parite.json   Monaco, Suzuka + fictif (versionné : `cargo test` passe sur une copie neuve)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack } from '../../lib/drive-track.js'
import { FICTIVE_RELIEF } from '../../lib/relief.js'
import { RELIEF } from '../../lib/relief-data.js'
import { buildTrack } from '../../lib/track.js'

const root = new URL('../../', import.meta.url)
const circuits = JSON.parse(readFileSync(new URL('tests/fixtures/circuits.json', root), 'utf8'))

// Relief (tranche 2) : profil d'entrée et sortie de buildRelief, ou null si la piste est plate.
const sortie = (track) => ({
  points: track.points.flatMap((point) => [point.x, point.z]),
  cumulative: track.cumulative,
  curvature: track.curvature,
  length: track.length,
  spacing: track.spacing,
  bounds: [track.bounds.minX, track.bounds.maxX, track.bounds.minZ, track.bounds.maxZ, track.bounds.radius],
  clockwise: track.clockwise,
  origin: track.origin ? [track.origin.x, track.origin.z] : [],
  relief: track.relief
    ? { heights: track.relief.heights, grade: track.relief.grade, bend: track.relief.bend, bornes: [track.relief.min, track.relief.max] }
    : null,
})

const cas = Object.entries(circuits).map(([nom, raw]) => {
  const svg = buildTrack(raw).points
  const profil = RELIEF[String(raw.circuitKey)] ?? null
  return { nom, svg: svg.flat(), profil, attendu: sortie(buildCircuitTrack(svg, { key: raw.circuitKey, relief: profil })) }
})
// Circuit fictif : copie des points de contrôle par défaut de buildDriveTrack (non exportés par lib/). S'ils changent
// dans lib/, la sortie attendue change aussi et la parité échoue : la copie ne peut pas dériver en silence.
const FICTIF = [
  [-70, 0], [60, 0], [150, -8], [195, -55], [170, -110], [95, -112],
  [55, -150], [-10, -185], [-90, -170], [-140, -115], [-135, -50], [-115, -12],
]
const fictif = { nom: 'fictif', controle: FICTIF.flat(), profil: FICTIVE_RELIEF, attendu: sortie(buildDriveTrack({ relief: FICTIVE_RELIEF })) }

const ecrire = (dossier, circuits) => {
  const url = new URL(dossier, root)
  mkdirSync(url, { recursive: true })
  writeFileSync(new URL('parite.json', url), JSON.stringify({ source: 'lib/drive-track.js', circuits, fictif }))
}
ecrire('engine/noyau/tests/donnees/', cas)
ecrire('engine/noyau/tests/reference/', cas.filter((c) => c.nom === 'monaco' || c.nom === 'suzuka'))
console.log(`parite.json : ${cas.length} circuits + fictif (${cas.map((c) => `${c.nom} ${c.attendu.points.length / 2}`).join(', ')})`)
