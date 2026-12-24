// Construit le moteur de dessin Rust (prototype `/garage?rendu=rust`, docs/SPEC-RENDU.md) en WASM :
//   lib/moteur/paddock_rendu.js           lien JS ↔ WASM généré par wasm-bindgen (ne pas modifier à la main)
//   public/moteur/paddock_rendu_bg.wasm   le binaire, chargé seulement avec `?rendu=rust`
// Mêmes prérequis que scripts/construire-moteur.mjs.
//
// Depuis la racine du dépôt :  node scripts/construire-rendu.mjs            WebGPU + repli WebGL2
//                              node scripts/construire-rendu.mjs --poids    pèse aussi la version WebGPU seule, sans
//                                                                          remplacer les fichiers du jeu

import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const path = (relative) => new URL(relative, root).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const run = (command, args, options = {}) => execFileSync(command, args, { cwd: path('.'), stdio: 'inherit', ...options })
const NOM = 'paddock_rendu'

const poids = (file) => {
  const bytes = readFileSync(file)
  return `${bytes.length} o brut, ${gzipSync(bytes, { level: 9 }).length} o gzip, ${brotliCompressSync(bytes).length} o brotli`
}

function construire(nom, options) {
  const temp = path(`engine/rendu-web/target/bindgen-${nom}`)
  run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', ...options], { cwd: path('engine/rendu-web') })
  rmSync(temp, { recursive: true, force: true })
  run('wasm-bindgen', [path(`engine/rendu-web/target/wasm32-unknown-unknown/release/${NOM}.wasm`), '--target', 'web', '--omit-default-module-path', '--no-typescript', '--out-dir', temp, '--out-name', NOM])
  const lie = `${temp}/${NOM}_bg.wasm`
  const optimise = `${temp}/${NOM}_opt.wasm`
  console.log(`${nom}, avant wasm-opt : ${poids(lie)}`)
  const reglages = ['-Oz', '--enable-bulk-memory', '--enable-nontrapping-float-to-int', '--enable-sign-ext', '--enable-mutable-globals', '--enable-reference-types', '--enable-multivalue', lie, '-o', optimise]
  for (const [command, prefix] of [['wasm-opt', []], ['npx', ['-y', '-p', 'binaryen@132.0.0', 'wasm-opt']]]) {
    try {
      run(command, [...prefix, ...reglages], { shell: process.platform === 'win32', stdio: ['ignore', 'inherit', 'ignore'] })
      console.log(`${nom}, après wasm-opt : ${poids(optimise)}`)
      return { lien: `${temp}/${NOM}.js`, binaire: optimise }
    } catch {
      console.log(`${command} : wasm-opt indisponible`)
    }
  }
  return { lien: `${temp}/${NOM}.js`, binaire: lie }
}

const complet = construire('complet', [])
mkdirSync(path('lib/moteur'), { recursive: true })
mkdirSync(path('public/moteur'), { recursive: true })
copyFileSync(complet.lien, path(`lib/moteur/${NOM}.js`))
copyFileSync(complet.binaire, path(`public/moteur/${NOM}_bg.wasm`))
if (process.argv.includes('--poids')) construire('webgpu-seul', ['--no-default-features'])
