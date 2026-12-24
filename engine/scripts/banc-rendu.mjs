// Compare le dessin three.js et le dessin Rust (`/garage?rendu=…`) dans Chrome sans écran, sur la vraie carte graphique.
// Lance `next start` sur le port 3110 s'il ne tourne pas (il faut un `npm run build` à jour), jamais `next dev`.
//
//   node engine/scripts/banc-rendu.mjs captures <dossier> [--modes js,rust] [--largeurs 1440,375] [--lieux grille,casino]
//   node engine/scripts/banc-rendu.mjs mesures <sortie.json> [--modes js,rust] [--tours 4] [--duree 12] [--lieux ville,port]
//
// Mesures : les modes alternent (A B A B), une page neuve à chaque fois, même trajet imposé à la même vitesse.

import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [action, sortie, ...reste] = process.argv.slice(2)
const option = (nom, defaut) => {
  const i = reste.indexOf(`--${nom}`)
  return i < 0 ? defaut : reste[i + 1]
}
const SITE = option('site', 'http://127.0.0.1:3110')
const CDP = option('cdp', '9311')
const CIRCUIT = option('circuit', '22')
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
// Abscisses (m depuis la ligne) sur le Monaco du jeu.
const LIEUX = { grille: 4, casino: 880, epingle: 1195, tunnel: 1530, port: 2300, piscine: 2480, massenet: 760, montee: 420 }
const TRAJETS = { ville: { s: 420, v: 45 }, port: { s: 2050, v: 45 }, tunnel: { s: 1330, v: 45 } }
const pause = (ms) => new Promise((d) => setTimeout(d, ms))

let serveur = null
if (!(await fetch(SITE).then((r) => r.ok).catch(() => false))) {
  serveur = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', new URL(SITE).port], { stdio: 'ignore' })
  for (let i = 0; i < 100 && !(await fetch(`${SITE}/garage`).then((r) => r.ok).catch(() => false)); i += 1) await pause(300)
}
const profil = mkdtempSync(join(tmpdir(), 'banc-rendu-')) // profil Chrome jetable, supprimé à la fin
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profil}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--no-first-run', 'about:blank'], { stdio: 'ignore' })

let cible
for (let i = 0; i < 80 && !cible; i += 1) {
  await pause(250)
  cible = await fetch(`http://127.0.0.1:${CDP}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
}
const ws = new WebSocket(cible.webSocketDebuggerUrl)
await new Promise((d) => ws.addEventListener('open', d))
let id = 0
const enCours = new Map()
let console_ = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id) { enCours.get(m.id)?.(m); enCours.delete(m.id) }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) console_.push(`${m.params.type} : ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`)
  if (m.method === 'Runtime.exceptionThrown') console_.push(`exception : ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`)
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') console_.push(`journal : ${m.params.entry.text} ${m.params.entry.url ?? ''}`)
})
const envoyer = (method, params = {}) => new Promise((ok, ko) => {
  const n = ++id
  enCours.set(n, (m) => (m.error ? ko(new Error(`${method} ${m.error.message}`)) : ok(m.result)))
  ws.send(JSON.stringify({ id: n, method, params }))
})
const js = async (expression) => {
  const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
const jusqua = async (expr, delai = 90000) => {
  const fin = Date.now() + delai
  while (Date.now() < fin) { if (await js(expr).catch(() => false)) return; await pause(150) }
  throw new Error(`délai dépassé : ${expr.slice(0, 80)} — console : ${console_.join(' | ').slice(0, 1500)}`)
}
const bouton = (t) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => (b.getAttribute('aria-label') ?? b.textContent).trim().startsWith(${JSON.stringify(t)}))`

// Ouvre le garage, choisit le circuit, clique « Conduire » et attend que le moteur demandé dessine.
async function conduire(mode, largeur, plus = '') {
  const petit = largeur < 700
  await envoyer('Emulation.setDeviceMetricsOverride', { width: largeur, height: petit ? 812 : 900, deviceScaleFactor: 1, mobile: petit })
  await envoyer('Emulation.setTouchEmulationEnabled', { enabled: petit })
  await envoyer('Page.navigate', { url: 'about:blank' })
  console_ = []
  await envoyer('Page.navigate', { url: `${SITE}/garage?rendu=${mode}${plus}` })
  await jusqua(`!!(${bouton('Conduire')}) && !(${bouton('Conduire')}).disabled`)
  // Le tracé vient d'un service extérieur, qui échoue parfois : on redemande, et on s'arrête plutôt que de mesurer
  // le circuit fictif à la place.
  const choisir = (cle) => js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${cle}'); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
  for (let essai = 0; ; essai += 1) {
    await choisir(CIRCUIT)
    await pause(300)
    await jusqua(`!(${bouton('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
    if (!(await js(`document.body.innerText.includes('Tracé indisponible')`))) break
    if (essai === 5) throw new Error('tracé indisponible (service extérieur)')
    await choisir('')
    await pause(4000)
  }
  await pause(6000) // préparation au repos et logos
  // Attente du joueur : du clic à dix images de suite sous 50 ms, une fois le moteur demandé à l'écran.
  const attente = await js(`new Promise((fin) => {
    const t0 = performance.now(); let avant = t0, suite = 0, premier = 0
    ;(${bouton('Conduire')}).click()
    const image = (now) => {
      if (now - avant < 50 && window.__rendu?.mesures.pret) { if (!suite) premier = now; suite += 1 } else suite = 0
      avant = now
      if (suite >= 10) return fin(Math.round(premier - t0))
      if (now - t0 > 90000) return fin(null)
      requestAnimationFrame(image)
    }
    requestAnimationFrame(image)
  })`)
  await js(`(${bouton('Passer en plein écran')})?.click()`)
  await pause(600)
  return attente
}
const quantile = (liste, q) => { const t = [...liste].sort((a, b) => a - b); return t.length ? t[Math.min(t.length - 1, Math.floor(t.length * q))] : null }
const arrondi = (x, n = 2) => (x === null || Number.isNaN(x) ? null : +x.toFixed(n))

try {
  await envoyer('Page.enable'); await envoyer('Runtime.enable'); await envoyer('Log.enable')
  await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen' })
  if (option('avant')) await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(option('avant'), 'utf8') }) // sonde à la demande
  const modes = option('modes', 'js,rust').split(',')
  if (action === 'captures') {
    mkdirSync(sortie, { recursive: true })
    for (const largeur of option('largeurs', '1440').split(',').map(Number)) {
      for (const mode of modes) {
        const attente = await conduire(mode, largeur, option('plus', ''))
        if (!reste.includes('--tableau')) await js(`document.head.insertAdjacentHTML('beforeend', '<style>[role=img] ~ * { display: none !important }</style>')`)
        for (const lieu of option('lieux', 'grille,casino,epingle,port,tunnel').split(',')) {
          await js(`window.__rendu.poser(${LIEUX[lieu] ?? Number(lieu)})`)
          await pause(900)
          if (option('sonde')) console.log(lieu, JSON.stringify(await js(option('sonde'))))
          const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
          writeFileSync(join(sortie, `${lieu}-${mode}-${largeur}.png`), Buffer.from(data, 'base64'))
        }
        console.log(JSON.stringify({ mode, largeur, attente, mesures: await js('window.__rendu.mesures'), comptes: await js('window.__rendu.comptes()'), console: console_ }))
      }
    }
  } else if (action === 'garage') {
    // Le jeu par défaut, sans réglage : capture du garage, console, et contrôle que rien du moteur Rust n'est chargé.
    mkdirSync(sortie, { recursive: true })
    for (const largeur of option('largeurs', '1440,375').split(',').map(Number)) {
      const petit = largeur < 700
      await envoyer('Emulation.setDeviceMetricsOverride', { width: largeur, height: petit ? 812 : 900, deviceScaleFactor: 1, mobile: petit })
      await envoyer('Page.navigate', { url: 'about:blank' })
      console_ = []
      await envoyer('Page.navigate', { url: `${SITE}/garage` })
      await jusqua(`!!(${bouton('Conduire')}) && !(${bouton('Conduire')}).disabled`)
      await pause(4000)
      const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(sortie, `garage-${largeur}.png`), Buffer.from(data, 'base64'))
      const charges = await js(`performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /paddock_rendu|rendu-pont/.test(n))`)
      console.log(JSON.stringify({ garage: largeur, fichiersDuRendu: charges, pontPresent: await js('typeof window.__rendu'), console: console_ }))
    }
  } else {
    const tours = Number(option('tours', 4))
    const duree = Number(option('duree', 12))
    const largeur = Number(option('largeur', 1440))
    const lignes = []
    for (let tour = 0; tour < tours; tour += 1) {
      for (const mode of modes) {
        const attente = await conduire(mode, largeur, '&mesure=1')
        for (const lieu of option('lieux', 'ville,port').split(',')) {
          const r = await js(`window.__rendu.trajet(${JSON.stringify({ ...TRAJETS[lieu], duree })})`)
          const tas = await js('performance.memory?.usedJSHeapSize ?? null')
          const ligne = {
            tour, mode, lieu, moteur: r.moteur, attente, preparation: (await js('window.__rendu.mesures')).preparation,
            images: r.images.length, moyenne: arrondi(r.images.reduce((a, b) => a + b, 0) / r.images.length), p95: arrondi(quantile(r.images, 0.95)), p99: arrondi(quantile(r.images, 0.99)), lentes: r.images.filter((x) => x > 33.4).length,
            carteMediane: arrondi(quantile(r.carte, 0.5)), carteP95: arrondi(quantile(r.carte, 0.95)), cartes: r.carte.length,
            processeurMediane: arrondi(quantile(r.processeur, 0.5)), processeurP95: arrondi(quantile(r.processeur, 0.95)),
            appels: quantile(r.appels, 0.5), comptes: r.comptes, tasMo: tas && arrondi(tas / 1048576, 0), console: console_,
          }
          lignes.push(ligne)
          console.log(JSON.stringify(ligne))
          writeFileSync(sortie, JSON.stringify(lignes, null, 1))
        }
      }
    }
  }
} catch (erreur) {
  console.log('échec :', erreur.message)
  process.exitCode = 1
} finally {
  // Fermeture propre, pour que Chrome rende son profil avant qu'on le supprime.
  const sorti = new Promise((d) => chrome.once('exit', d))
  await Promise.race([envoyer('Browser.close').catch(() => {}), pause(2000)])
  await Promise.race([sorti, pause(5000)])
  chrome.kill()
  serveur?.kill()
  let reste = true
  for (let essai = 0; essai < 30 && reste; essai += 1) {
    await pause(500)
    try { rmSync(profil, { recursive: true, force: true }); reste = false } catch { /* Chrome n'a pas encore tout rendu */ }
  }
  if (reste) console.log(`profil Chrome à supprimer à la main : ${profil}`)
  process.exit()
}
