// Exporte, pour le prototype Rust, la ligne centrale de Monaco telle que le jeu la construit (lib/, lissage et relief
// compris) et l'emplacement de la Piscine choisi par lib/monaco-landmarks.js. Lecture seule du code du jeu : rien
// n'est modifié hors de engine/.
//
// Lancer depuis la racine du dépôt :  node engine/scripts/exporter-monaco.mjs
// Sortie : engine/data/monaco.json

import { readFileSync, writeFileSync } from 'node:fs'
import { buildCircuitTrack } from '../../lib/car-drive.js'
import { getScenery } from '../../lib/circuit-scenery.js'
import { heightAt } from '../../lib/relief.js'
import { RELIEF } from '../../lib/relief-data.js'
import { buildTrack } from '../../lib/track.js'

const root = new URL('../../', import.meta.url)
const circuit = JSON.parse(readFileSync(new URL('tests/fixtures/circuits.json', root), 'utf8')).monaco
const track = buildCircuitTrack(buildTrack(circuit).points, { key: circuit.circuitKey, relief: RELIEF['22'] })
const pool = getScenery(track).landmarks.find((landmark) => landmark.id === 'piscine')

const round = (value) => Math.round(value * 100) / 100
const points = track.points.map((point, index) => [round(point.x), round(heightAt(track, track.cumulative[index])), round(point.z)])

// Altitude du socle : le jeu la calcule dans components/drive-landmarks.js (`footing`, point le plus haut du terrain
// sous l'emprise + 0,3 m). Ici on prend l'altitude de la piste à l'abscisse de la piscine : approximation.
const out = {
  source: 'lib/ (buildCircuitTrack + getScenery), tests/fixtures/circuits.json, RELIEF[22]',
  length: round(track.length),
  width: track.width,
  points,
  piscine: pool
    ? { x: round(pool.x), y: round(heightAt(track, pool.s) + 0.3), z: round(pool.z), rotation: pool.rotation, s: pool.s, length: pool.length, depth: pool.depth, approxY: true }
    : null,
}
writeFileSync(new URL('engine/data/monaco.json', root), JSON.stringify(out))
console.log(`monaco.json : ${points.length} points, ${out.length} m, piscine ${pool ? `à s ${pool.s}` : 'absente'}`)
