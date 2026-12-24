// Résume les mesures de engine/scripts/banc-rendu.mjs : médiane des tours par mode et par trajet, puis rapports
// Rust / three.js (les rapports comptent plus que les valeurs : le PC est partagé).
//   node engine/scripts/synthese-rendu.mjs <mesures.json>
import { readFileSync } from 'node:fs'

const lignes = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const mediane = (liste) => {
  const t = liste.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b)
  return t.length ? t[Math.floor((t.length - 1) / 2)] : null
}
const CHAMPS = ['moyenne', 'p95', 'p99', 'lentes', 'carteMediane', 'carteP95', 'processeurMediane', 'processeurP95', 'appels', 'tasMo', 'attente']
const groupes = new Map()
for (const l of lignes) {
  const cle = `${l.lieu} ${l.mode}`
  if (!groupes.has(cle)) groupes.set(cle, [])
  groupes.get(cle).push(l)
}
const resume = {}
for (const [cle, liste] of groupes) {
  resume[cle] = Object.fromEntries(CHAMPS.map((c) => [c, mediane(liste.map((l) => l[c]))]))
  resume[cle].tours = liste.length
  // Première page du banc : rien en cache (programmes de la carte graphique compris).
  resume[cle].attenteFroide = liste.find((l) => l.tour === 0)?.attente ?? null
  resume[cle].attenteChaude = mediane(liste.filter((l) => l.tour > 0).map((l) => l.attente))
}
console.table(resume)
const lieux = [...new Set(lignes.map((l) => l.lieu))]
const modes = [...new Set(lignes.map((l) => l.mode))].filter((m) => m !== 'js')
const rapports = {}
for (const lieu of lieux) {
  for (const mode of modes) {
    const [a, b] = [resume[`${lieu} js`], resume[`${lieu} ${mode}`]]
    if (!a || !b) continue
    rapports[`${lieu} ${mode}/js`] = Object.fromEntries(CHAMPS.filter((c) => c !== 'lentes').map((c) => [c, a[c] ? +(b[c] / a[c]).toFixed(2) : null]))
    rapports[`${lieu} ${mode}/js`].lentes = `${b.lentes} contre ${a.lentes}`
  }
}
console.table(rapports)
// Dispersion : étendue de chaque mesure sur les tours, pour juger si un écart dépasse le bruit.
const etendues = {}
for (const [cle, liste] of groupes) {
  etendues[cle] = Object.fromEntries(['moyenne', 'p95', 'carteMediane', 'processeurMediane'].map((c) => [c, `${Math.min(...liste.map((l) => l[c]))} à ${Math.max(...liste.map((l) => l[c]))}`]))
}
console.table(etendues)
