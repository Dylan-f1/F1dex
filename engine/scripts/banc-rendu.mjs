// Compare le dessin three.js et le dessin Rust (`/garage?rendu=…`) dans Chrome sans écran, sur la vraie carte graphique.
// Lance `next start` sur le port 3110 s'il ne tourne pas (il faut un `npm run build` à jour), jamais `next dev`.
//
//   node engine/scripts/banc-rendu.mjs captures <dossier> [--modes js,rust] [--largeurs 1440,375] [--lieux grille,casino]
//   node engine/scripts/banc-rendu.mjs mesures <sortie.json> [--modes js,rust] [--tours 4] [--duree 12] [--lieux ville,port]
//
//   node engine/scripts/banc-rendu.mjs interface <dossier> [--largeurs 1440]    HUD, pause, reprise, plein écran, quitter, revenir
//   node engine/scripts/banc-rendu.mjs changements <dossier>                    écurie puis circuit changés entre deux conduites
//   node engine/scripts/banc-rendu.mjs repli <dossier>                          sans WebGPU, puis avec le .wasm bloqué
//   node engine/scripts/banc-rendu.mjs stand <dossier>                          un arrêt complet, joué au clavier depuis la voie
//   node engine/scripts/banc-rendu.mjs garage <dossier>                         le jeu par défaut, sans rien du rendu Rust
//
// Lieu : un nom de LIEUX ou une abscisse (m), vue du jeu. Avec `@`, la caméra est posée ailleurs, la même pour les deux
// dessins : `900@haut` (110 m au-dessus), `900@-90` (de la piste, tournée de 90° à droite), `900@route` (4,5 m au-dessus),
// `900@de-30` (depuis 30 m sur le côté, regard vers la piste),
// `0@box` (les mécaniciens devant le garage du joueur). `--touche KeyT` : touche pressée après le départ ; `--sans-barre` : la barre
// de défilement de la page n'est pas sur l'image.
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
const lib = (nom) => import(new URL(`../../lib/${nom}`, import.meta.url).href)
let piste = null
async function vue(s, genre) {
  const { buildCircuitTrack, pointAt } = await lib('car-drive.js')
  const { heightAt } = await lib('relief.js')
  if (!piste) {
    const data = await fetch(`${SITE}/api/circuit/${CIRCUIT}?v=2`).then((r) => r.json())
    piste = buildCircuitTrack(data.points, { key: Number(CIRCUIT), relief: data.relief })
  }
  const [ici, devant] = [pointAt(piste, s), pointAt(piste, s + 45)]
  const derriere = pointAt(piste, s - (genre === 'haut' ? 120 : 14))
  const y = heightAt(piste, s)
  let oeil = [derriere.x, genre === 'haut' ? y + 110 : heightAt(piste, s - 14) + 4.5, derriere.z]
  let cible = genre === 'haut' ? [ici.x, y, ici.z] : [devant.x, heightAt(piste, s + 45) + 2, devant.z]
  if (genre === 'box') { // le box du joueur, vu de l'autre côté de la voie des stands
    const { getPitLane } = await lib('pit-lane.js')
    const voie = getPitLane(piste)
    const depuis = (rel, ecart) => { const p = pointAt(piste, (rel + piste.length) % piste.length); return [p.x + Math.cos(p.heading + Math.PI / 2) * -voie.sign * ecart, heightAt(piste, (rel + piste.length) % piste.length), p.z - Math.sin(p.heading + Math.PI / 2) * -voie.sign * ecart] }
    const large = piste.width / 2
    const [de, vers] = [depuis(voie.box + 12, large + voie.dims.width - 0.5), depuis(voie.box, large + voie.dims.box - 2)]
    oeil = [de[0], de[1] + 2.6, de[2]]
    cible = [vers[0], vers[1] + 1, vers[2]]
  }
  if (genre.startsWith('de')) {
    const cote = ici.heading + Math.PI / 2
    const ecart = Number(genre.slice(2))
    oeil = [ici.x + Math.cos(cote) * ecart, y + 3.2, ici.z - Math.sin(cote) * ecart]
    cible = [ici.x, y + 1.5, ici.z]
  }
  if (Number.isFinite(Number(genre))) {
    const cap = ici.heading + (Number(genre) * Math.PI) / 180
    oeil = [ici.x, y + 4.5, ici.z]
    cible = [ici.x + Math.cos(cap) * 300, y + 29.5, ici.z - Math.sin(cap) * 300]
  }
  return `(camera) => { camera.position.set(${oeil}); camera.lookAt(${cible}); camera.updateMatrixWorld() }`
}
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
// `=Quitter` : libellé exact (« Quitter le plein écran » commence pareil).
const bouton = (t) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => (b.getAttribute('aria-label') ?? b.textContent).replace('▸', '').trim()${t.startsWith('=') ? ` === ${JSON.stringify(t.slice(1))}` : `.startsWith(${JSON.stringify(t)})`})`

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
  if (reste.includes('--sans-barre')) await envoyer('Emulation.setScrollbarsHidden', { hidden: true })
  if (option('avant')) await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(option('avant'), 'utf8') }) // sonde à la demande
  const modes = option('modes', 'js,rust').split(',')
  if (action === 'captures') {
    mkdirSync(sortie, { recursive: true })
    for (const largeur of option('largeurs', '1440').split(',').map(Number)) {
      for (const mode of modes) {
        const attente = await conduire(mode, largeur, option('plus', ''))
        const presser = async () => { for (const type of ['keyDown', 'keyUp']) await envoyer('Input.dispatchKeyEvent', { type, code: option('touche'), key: option('touche').slice(-1).toLowerCase() }) }
        if (option('touche')) await presser()
        if (!reste.includes('--tableau')) await js(`document.head.insertAdjacentHTML('beforeend', '<style>[role=img] ~ * { display: none !important }</style>')`)
        for (const lieu of option('lieux', 'grille,casino,epingle,port,tunnel').split(',')) {
          const [endroit, genre] = lieu.split('@')
          const s = LIEUX[endroit] ?? Number(endroit)
          await js(`window.__rendu.poser(${s}); window.__decorCamera = ${genre ? await vue(s, genre) : 'undefined'}`)
          await pause(900)
          if (option('sonde')) console.log(lieu, JSON.stringify(await js(option('sonde'))))
          const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
          writeFileSync(join(sortie, `${lieu.replace('@', '-vue')}-${mode}-${largeur}.png`), Buffer.from(data, 'base64'))
        }
        if (option('touche')) await presser() // le jeu retient le réglage : on le remet comme avant pour le passage suivant
        const { recensement, images, ...mesures } = await js('window.__rendu.mesures')
        if (reste.includes('--images')) console.log(JSON.stringify(images))
        if (recensement) writeFileSync(join(sortie, `recensement-${largeur}.json`), JSON.stringify(recensement, null, 1))
        console.log(JSON.stringify({ mode, largeur, attente, mesures, comptes: await js('window.__rendu.comptes()'), console: console_ }))
      }
    }
  } else if (action === 'interface' || action === 'changements') {
    mkdirSync(sortie, { recursive: true })
    const mode = modes.at(-1)
    for (const largeur of option('largeurs', '1440').split(',').map(Number)) {
      const etape = async (nom) => {
        await pause(700)
        const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
        writeFileSync(join(sortie, `${action}-${nom}-${largeur}.png`), Buffer.from(data, 'base64'))
        // Chaque bouton visible reçoit-il bien le clic en son centre ? Le canevas de Rust est-il affiché ?
        console.log(JSON.stringify({ nom, ...(await js(`(() => {
          const boutons = [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return !b.disabled && r.width && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth })
          const caches = boutons.filter((b) => { const r = b.getBoundingClientRect(); const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return dessus?.tagName === 'CANVAS' }).map((b) => b.getAttribute('aria-label') ?? b.textContent)
          const toiles = [...document.querySelectorAll('[role=img] canvas')].map((c) => c.getAttribute('aria-hidden') ? 'rust ' + c.style.visibility + ' ' + c.width + 'x' + c.height : 'three ' + c.width + 'x' + c.height)
          return { boutons: boutons.length, sousUnCanevas: caches, toiles, moteur: window.__rendu?.mesures.moteur, lectures: window.__rendu?.mesures.lectures }
        })()`)) }))
      }
      // Un vrai clic de souris (ou du doigt), au centre du bouton : il échoue si quelque chose est posé dessus.
      const cliquer = async (nom) => {
        const lieu = await js(`(() => { const b = ${bouton(nom)}; if (!b) return null; if (b.getBoundingClientRect().bottom > innerHeight) b.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
        if (!lieu) throw new Error(`bouton absent : ${nom}`)
        for (const type of ['mousePressed', 'mouseReleased']) await envoyer('Input.dispatchMouseEvent', { type, x: lieu[0], y: lieu[1], button: 'left', clickCount: 1 })
        await pause(500)
      }
      const touche = (type, code, vk) => envoyer('Input.dispatchKeyEvent', { type, code, key: code, windowsVirtualKeyCode: vk })
      await conduire(mode, largeur, option('plus', ''))
      if (action === 'interface') {
        await jusqua(`!document.querySelector('[aria-label^="Feux de départ"]')`, 15000)
        await touche('keyDown', 'ArrowUp', 38)
        await pause(2500)
        await etape('1-conduite')
        await touche('keyUp', 'ArrowUp', 38)
        await cliquer('Pause')
        await etape('2-pause')
        await cliquer('Options')
        await etape('3-options')
        // Plein écran coupé depuis le menu : le cadre change de taille pendant que le jeu est figé.
        await js(`[...document.querySelectorAll('button[aria-pressed]')].find((b) => b.parentElement.textContent.trim().startsWith('Plein écran')).click()`)
        await touche('keyDown', 'Escape', 27)
        await touche('keyUp', 'Escape', 27)
        await etape('4-pause-taille-changee')
        await cliquer('Reprendre')
        await etape('5-reprise')
        await cliquer('Pause')
        await cliquer('=Quitter')
        await pause(400)
        if (await js(`!!(${bouton('Quitter la course')})`)) await cliquer('Quitter la course') // confirmation, en course
        await etape('6-garage')
        await cliquer('Conduire')
        await jusqua(`document.querySelector('[role=img] canvas[aria-hidden]')?.style.visibility === 'visible'`, 20000)
        await etape('7-retour')
      } else {
        await etape('1-depart')
        for (const [nom, changer] of [['2-ecurie', () => cliquer('Écurie suivante')], ['3-circuit', () => js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${option('puis', '144')}'); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)]]) {
          await cliquer('Pause')
          await cliquer('=Quitter')
          await pause(400)
          if (await js(`!!(${bouton('Quitter la course')})`)) await cliquer('Quitter la course') // confirmation, en course
          await js(`(${bouton('Quitter le plein écran')})?.click()`)
          await pause(500)
          await js('window.scrollTo(0, 0)')
          await changer()
          await pause(800)
          await jusqua(`!(${bouton('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
          await pause(2500)
          await js(`(${bouton('Conduire')}).click()`)
          await jusqua(`document.querySelector('[role=img] canvas[aria-hidden]')?.style.visibility === 'visible'`, 30000)
          await pause(2000)
          await etape(nom)
        }
      }
      console.log(JSON.stringify({ largeur, console: console_ }))
    }
  } else if (action === 'repli') {
    mkdirSync(sortie, { recursive: true })
    await envoyer('Network.enable')
    for (const cas of ['wasm-bloque', 'sans-webgpu']) {
      if (cas === 'wasm-bloque') await envoyer('Network.setBlockedURLs', { urls: ['*paddock_rendu_bg.wasm*'] })
      else {
        await envoyer('Network.setBlockedURLs', { urls: [] })
        await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Navigator.prototype.gpu' })
      }
      {
        const attente = await conduire('rust', 1440, '')
        await pause(1500)
        const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
        writeFileSync(join(sortie, `repli-${cas}.png`), Buffer.from(data, 'base64'))
        const { recensement, ...mesures } = await js('window.__rendu.mesures')
        const wasm = await js(`performance.getEntriesByType('resource').filter((r) => r.name.includes('paddock_rendu')).map((r) => r.name)`)
        console.log(JSON.stringify({ cas, attente, wasm, objetsLus: recensement ? Object.values(recensement).length : 0, mesures, toiles: await js(`[...document.querySelectorAll('[role=img] canvas')].map((c) => (c.getAttribute('aria-hidden') ? 'rust ' : 'three ') + c.style.visibility)`), console: console_ }))
      }
    }
  } else if (action === 'stand') {
    // La voiture est posée dans la voie, 45 m avant le box, puis rendue au jeu : limiteur, arrêt, mécaniciens et départ sont les siens.
    mkdirSync(sortie, { recursive: true })
    await conduire(modes.at(-1), 1440, option('plus', ''))
    await vue(0, 'haut') // charge la piste
    const { getPitLane } = await lib('pit-lane.js')
    const voie = getPitLane(piste)
    await jusqua(`!document.querySelector('[aria-label^="Feux de départ"]')`, 15000)
    await js(`window.__rendu.poser(${voie.box - 45}, ${voie.sign * (piste.width / 2 + voie.dims.box)})`)
    await pause(1200)
    await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', code: 'ArrowUp', key: 'ArrowUp', windowsVirtualKeyCode: 38 })
    await js('window.__rendu.poser(null)')
    const debut = Date.now()
    for (let i = 0; i < Number(option('images', 8)); i += 1) {
      const { data } = await envoyer('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(sortie, `stand-${String(i).padStart(2, '0')}.png`), Buffer.from(data, 'base64'))
      console.log(i, Date.now() - debut, 'ms', await js(`document.querySelector('[role=img]').parentElement.innerText.replace(/\\s+/g, ' ').slice(0, 160)`))
    }
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', code: 'ArrowUp', key: 'ArrowUp', windowsVirtualKeyCode: 38 })
    console.log(JSON.stringify({ moteur: await js('window.__rendu.mesures.moteur'), manques: await js('window.__rendu.mesures.manques'), console: console_ }))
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
      // Puis une conduite, toujours sans réglage.
      await js(`(${bouton('Conduire')}).click()`)
      await pause(9000)
      const vue_ = await envoyer('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(sortie, `conduite-${largeur}.png`), Buffer.from(vue_.data, 'base64'))
      // Les morceaux de Next ont des noms chiffrés : on cherche le pont dans leur contenu.
      const charges = await js(`(async () => {
        const noms = performance.getEntriesByType('resource').map((r) => r.name)
        const scripts = noms.filter((n) => new URL(n).pathname.endsWith('.js'))
        const duRendu = await Promise.all(scripts.map(async (n) => (/\\[rendu\\]|paddock_rendu/.test(await (await fetch(n)).text()) ? n : null)))
        return [...noms.filter((n) => /paddock_rendu|\\.wasm/.test(n)), ...duRendu.filter(Boolean)]
      })()`)
      console.log(JSON.stringify({ garage: largeur, fichiersDuRendu: charges, fichiers: await js(`performance.getEntriesByType('resource').length`), pontPresent: await js('typeof window.__rendu'), console: console_ }))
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
