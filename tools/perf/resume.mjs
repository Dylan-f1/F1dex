// Résume les mesures de tools/perf/banc.mjs : médiane (et étendue min–max) par variante, sur les lancements d'un dossier.
// Usage : node tools/perf/resume.mjs design/2026-12-16/nuit/perf/mesures/monaco-desktop
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const runs = readdirSync(dir).filter((name) => /^\d+-\d+-.+\.json$/.test(name)).map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')))
const median = (values) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }
const cell = (values, digits = 1) => `${median(values).toFixed(digits)} [${Math.min(...values).toFixed(digits)}–${Math.max(...values).toFixed(digits)}]`
const variants = [...new Set(runs.map((run) => run.variant))]
const lines = [`| variante | n | clic→fin (ms) | clic→affichée (ms) | tâche max (ms) | image max au lancement (ms) | durée d'image moy (ms) | p95 | p99 | > 33 ms (sur 300) | CPU render moy (ms) | appels | triangles | ratio | console |`, '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|']
for (const variant of variants) {
  const mine = runs.filter((run) => run.variant === variant)
  const views = mine.flatMap((run) => run.views)
  lines.push(`| ${variant} | ${mine.length} | ${cell(mine.map((r) => r.prep.clicToFin), 0)} | ${cell(mine.map((r) => r.prep.clicToShown), 0)} | ${cell(mine.map((r) => r.prep.longMax), 0)} | ${cell(mine.map((r) => r.prep.frameMax), 0)} | ${cell(views.map((v) => v.frame.mean))} | ${cell(views.map((v) => v.frame.p95))} | ${cell(views.map((v) => v.frame.p99))} | ${cell(views.map((v) => v.frame.over33), 0)} | ${cell(views.map((v) => v.cpu.mean))} | ${[...new Set(views.map((v) => v.calls))].join('/')} | ${[...new Set(views.map((v) => v.triangles))].join('/')} | ${[...new Set(views.map((v) => v.ratio))].join('/')} ${[...new Set(views.map((v) => v.canvas.join('×')))].join('/')} | ${mine.reduce((n, r) => n + r.console.length, 0)} |`)
}
console.log(`${dir} — coarse: ${[...new Set(runs.map((r) => r.coarse))].join('/')}, clic→affichée = max(fin de start(), affichage de la piste)\n`)
console.log(lines.join('\n'))
