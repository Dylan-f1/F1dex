// Construit le noyau Rust en WASM et range les fichiers là où le jeu les attend :
//   lib/moteur/paddock_noyau.js        lien JS ↔ WASM généré par wasm-bindgen (ne pas modifier à la main)
//   public/moteur/paddock_noyau_bg.wasm  le binaire, servi tel quel par Next.js
// Les deux sont versionnés : `npm run build` (et Vercel) n'ont pas besoin de Rust.
//
// Prérequis (une fois) : `rustup target add wasm32-unknown-unknown`,
// `cargo install wasm-bindgen-cli --version 0.2.130 --locked` (même version que la crate, engine/noyau/Cargo.toml),
// et en option `wasm-opt` (Binaryen) dans le PATH : il est utilisé s'il est présent.
//
// Lancer depuis la racine du dépôt :  npm run moteur

import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const path = (relative) => new URL(relative, root).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const run = (command, args, cwd = path('.')) => execFileSync(command, args, { cwd, stdio: 'inherit' })

const NOM = 'paddock_noyau'
const brut = path(`engine/noyau/target/wasm32-unknown-unknown/release/${NOM}.wasm`)
const temp = path('engine/noyau/target/bindgen')

run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], path('engine/noyau'))
rmSync(temp, { recursive: true, force: true })
run('wasm-bindgen', [brut, '--target', 'web', '--omit-default-module-path', '--no-typescript', '--out-dir', temp, '--out-name', NOM])

const taille = (file) => {
  const bytes = readFileSync(file)
  return `${bytes.length} o brut, ${gzipSync(bytes, { level: 9 }).length} o gzip`
}
const lie = `${temp}/${NOM}_bg.wasm`
console.log(`avant wasm-opt : ${taille(lie)}`)

// wasm-opt : celui du PATH, sinon le paquet npm `binaryen` (version fixée) par npx, sinon on s'en passe.
const OPTIONS_OPT = ['-Oz', '--enable-bulk-memory', '--enable-nontrapping-float-to-int', '--enable-sign-ext', '--enable-mutable-globals', lie, '-o', `${temp}/${NOM}_opt.wasm`]
let optimise = lie
for (const [command, prefix] of [['wasm-opt', []], ['npx', ['-y', '-p', 'binaryen@132.0.0', 'wasm-opt']]]) {
  try {
    execFileSync(command, [...prefix, ...OPTIONS_OPT], { cwd: path('.'), stdio: 'inherit', shell: process.platform === 'win32' })
    optimise = `${temp}/${NOM}_opt.wasm`
    console.log(`après wasm-opt -Oz (${command}) : ${taille(optimise)}`)
    break
  } catch {
    console.log(`${command} : wasm-opt indisponible`)
  }
}
if (optimise === lie) console.log('binaire non optimisé (wasm-opt est facultatif)')

mkdirSync(path('lib/moteur'), { recursive: true })
mkdirSync(path('public/moteur'), { recursive: true })
copyFileSync(`${temp}/${NOM}.js`, path(`lib/moteur/${NOM}.js`))
copyFileSync(optimise, path(`public/moteur/${NOM}_bg.wasm`))
console.log(`public/moteur/${NOM}_bg.wasm : ${statSync(path(`public/moteur/${NOM}_bg.wasm`)).size} o`)
