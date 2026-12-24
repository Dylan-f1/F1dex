// Contrôle chiffré de la ville « riviera » du dessin en Rust : ce que components/drive-city.js transmet au pont (`rues`) doit
// être, immeuble par immeuble, ce que three.js dessine vraiment (emprise, hauteurs, teintes, toits, petites pièces).
//
//   node engine/scripts/verifier-ville.mjs [slug]      (le tracé vient de `next start`, port 3130, ou de --site)
//
// Les fichiers du jeu sont lus tels quels, avec le vrai three.js ; seul drive-textures.js est remplacé par des textures vides.
import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'

const racine = fileURLToPath(new URL('../../', import.meta.url))
registerHooks({
  resolve(nom, contexte, suite) {
    const base = nom.startsWith('@/') ? pathToFileURL(join(racine, nom.slice(2))).href : nom.startsWith('.') && contexte.parentURL ? new URL(nom, contexte.parentURL).href : null
    if (base && !existsSync(fileURLToPath(base)) && existsSync(fileURLToPath(`${base}.js`))) return suite(`${base}.js`, contexte)
    return suite(base ?? nom, contexte)
  },
  load(url, contexte, suite) {
    if (!url.endsWith('/components/drive-textures.js')) return suite(url, contexte)
    const noms = [...readFileSync(fileURLToPath(url), 'utf8').matchAll(/^export (?:const|function\*?) (\w+)/gm)].map(([, nom]) => nom)
    const source = noms.map((nom) => (nom === 'ATLAS_SIZE' ? 'export const ATLAS_SIZE = 4' : `export const ${nom} = (THREE) => new THREE.Texture()`)).join('\n')
    return { format: 'module', source, shortCircuit: true }
  },
})

const THREE = await import('three')
const { buildCity } = await import('@/components/drive-city')
const { buildCircuitTrack } = await import('@/lib/car-drive')
const { circuitBySlug } = await import('@/lib/circuits/index')
const slug = process.argv[2] ?? 'monaco'
const { key } = circuitBySlug(slug)
const site = process.argv.includes('--site') ? process.argv[process.argv.indexOf('--site') + 1] : 'http://127.0.0.1:3130'
const data = await fetch(`${site}/api/circuit/${key}?v=2`).then((r) => r.json())
const road = buildCircuitTrack(data.points, { key, relief: data.relief })
const { group, rues } = buildCity(THREE, road, [])
if (!rues) throw new Error(`${slug} : ville d'un autre style, lue telle quelle dans la scène`)

// Boîtes et pans dessinés par three.js, retrouvés dans les maillages : 24 sommets par boîte (façade), 12 par toit de tuiles.
const pieces = (materiau, taille) =>
  group.children.filter((m) => m.material === rues.materials[materiau].material).flatMap(({ geometry: { attributes: { position, color } } }) =>
    Array.from({ length: position.count / taille }, (_, i) => {
      const points = Array.from({ length: taille }, (_, k) => new THREE.Vector3().fromBufferAttribute(position, i * taille + k))
      return { points, boite: new THREE.Box3().setFromPoints(points), couleur: [0, 1, 2].map((c) => color.getComponent(i * taille, c)) }
    }))
const facades = pieces('facade', 24)
const toits = pieces('roof', 12)
const proche = (a, b, marge) => Math.abs(a - b) <= marge
const ecarts = []
let position = 0
let teinte = 0
const place = ({ boite }) => `${((boite.min.x + boite.max.x) / 2).toFixed(1)}|${((boite.min.z + boite.max.z) / 2).toFixed(1)}`
const parPlace = (liste) => new Map(liste.map((p) => [place(p), p]))
const [f, t] = [parPlace(facades), parPlace(toits)]
for (const im of rues.immeubles) {
  const cle = `${im.x.toFixed(1)}|${im.z.toFixed(1)}`
  const facade = [...f.values()].find((p) => proche((p.boite.min.x + p.boite.max.x) / 2, im.x, 0.02) && proche((p.boite.min.z + p.boite.max.z) / 2, im.z, 0.02))
  if (!facade) { ecarts.push(`${cle} : aucune façade three.js`); continue }
  // Coins de l'emprise dans le repère de l'immeuble.
  const [cos, sin] = [Math.cos(im.rotation), Math.sin(im.rotation)]
  for (const p of facade.points) {
    const [dx, dz] = [p.x - im.x, p.z - im.z]
    position = Math.max(position, Math.abs(Math.abs(dx * cos - dz * sin) - im.length / 2), Math.abs(Math.abs(dx * sin + dz * cos) - im.depth / 2))
  }
  position = Math.max(position, Math.abs(facade.boite.min.y - (im.high + 3.2)), Math.abs(facade.boite.max.y - (im.high + im.floors * 3.2)))
  teinte = Math.max(teinte, ...facade.couleur.map((c, i) => Math.abs(c - im.wall.toArray()[i])))
  const toit = [...t.values()].find((p) => proche((p.boite.min.x + p.boite.max.x) / 2, im.x, 0.02) && proche((p.boite.min.z + p.boite.max.z) / 2, im.z, 0.02))
  if (Boolean(toit) !== im.pitched) ecarts.push(`${cle} : toit de tuiles ${im.pitched ? 'attendu' : 'en trop'}`)
  if (toit) teinte = Math.max(teinte, ...toit.couleur.map((c, i) => Math.abs(c - im.roof.toArray()[i])))
}
console.log(JSON.stringify({ slug, immeubles: rues.immeubles.length, facades: facades.length, toitsDeTuiles: toits.length, petitesPieces: rues.details.length, plusGrandEcartMetres: +position.toFixed(4), plusGrandEcartTeinte: +teinte.toFixed(5), problemes: ecarts }))
process.exitCode = ecarts.length || facades.length !== rues.immeubles.length || position > 0.02 || teinte > 0.002 ? 1 : 0
