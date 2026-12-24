// Compare le sol de `lib/terrain.js` d'avant le chantier `perf` (relu dans git : la boucle `for (const spot of coarse)` du
// relief propre au circuit) et celui d'aujourd'hui : mêmes valeurs, octet pour octet, et durée du calcul en alternant
// A B B A (le PC est partagé). Le décor de tous les circuits est allumé (comme `?decor=<tous>`).
// Usage : node tools/perf/terrain-ab.mjs [--avant 9456504] [--rounds 5] [--out chemin.json]
// Si `--avant` désigne une version qui contient déjà le retrait, la comparaison est triviale (A = B).
import { execFileSync } from 'node:child_process'
import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]] : null)).filter(Boolean))
const rev = args.avant ?? '9456504'
const rounds = Number(args.rounds ?? 5)
const url = (path) => pathToFileURL(join(root, path)).href

const temporary = join(root, 'lib', 'terrain-avant.tmp.js')
writeFileSync(temporary, execFileSync('git', ['show', `${rev}:lib/terrain.js`], { cwd: root, encoding: 'utf8' }))
try {
  const avant = await import(url('lib/terrain-avant.tmp.js'))
  const apres = await import(url('lib/terrain.js'))
  const { CIRCUITS } = await import(url('lib/circuits/index.js'))
  const { TRIAL } = await import(url('lib/circuit-setting.js'))
  const { loadCircuit } = await import(url('tests/helpers/circuit.js'))
  for (const circuit of CIRCUITS) TRIAL.add(circuit.key)

  const same = (a, b) => Buffer.compare(Buffer.from(a.heights.buffer), Buffer.from(b.heights.buffer)) === 0 && a.columns === b.columns && a.rows === b.rows && a.minX === b.minX && a.minZ === b.minZ && a.base === b.base
  const report = { avant: rev, circuits: [], timings: {} }
  const slugs = []
  for (const circuit of CIRCUITS) {
    try { loadCircuit(circuit.slug); slugs.push(circuit.slug) } catch { /* pas de tracé en réserve pour ce circuit */ }
  }
  // Cas en plus : Bakou avec une cuvette (`bowl`), que le relief actuel ignore de la même façon avant et après.
  const bakou = CIRCUITS.find((circuit) => circuit.slug === 'bakou')
  const cases = slugs.map((slug) => ({ slug, bowl: null }))
  if (bakou?.relief) cases.push({ slug: 'bakou', bowl: 30 })
  for (const { slug, bowl } of cases) {
    const relief = CIRCUITS.find((circuit) => circuit.slug === slug).relief
    const saved = relief?.bowl
    if (bowl !== null) relief.bowl = bowl
    try {
      const a = avant.getTerrain(loadCircuit(slug))
      const b = apres.getTerrain(loadCircuit(slug))
      report.circuits.push({ slug, bowl, relief: Boolean(relief), identique: same(a, b), cases: a.heights.length })
    } finally {
      if (bowl !== null) { if (saved === undefined) delete relief.bowl; else relief.bowl = saved }
    }
  }
  // Durées : alternées A B A B, sur un circuit à relief (la boucle ne tourne que là) et sur Monaco et Suzuka (elle ne tourne pas).
  for (const slug of ['bakou', 'monaco', 'suzuka']) {
    const times = { avant: [], apres: [] }
    for (let round = 0; round < rounds; round += 1) {
      // A B puis B A : le second passage d'un tour ne profite pas toujours du même échauffement.
      const order = round % 2 === 0 ? [['avant', avant], ['apres', apres]] : [['apres', apres], ['avant', avant]]
      for (const [name, module] of order) {
        const track = loadCircuit(slug)
        const from = performance.now()
        module.getTerrain(track)
        times[name].push(performance.now() - from)
      }
    }
    const median = (values) => [...values].sort((x, y) => x - y)[Math.floor(values.length / 2)]
    report.timings[slug] = { avant_ms: times.avant.map((v) => +v.toFixed(1)), apres_ms: times.apres.map((v) => +v.toFixed(1)), mediane_avant: +median(times.avant).toFixed(1), mediane_apres: +median(times.apres).toFixed(1) }
  }
  console.log(JSON.stringify(report, null, 2))
  console.log(report.circuits.every((c) => c.identique) ? `IDENTIQUE sur ${report.circuits.length} cas` : 'DIFFÉRENT')
  if (args.out) writeFileSync(resolve(root, args.out), JSON.stringify(report, null, 2))
} finally {
  if (existsSync(temporary)) unlinkSync(temporary)
}
