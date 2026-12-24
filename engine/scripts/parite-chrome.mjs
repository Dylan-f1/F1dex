// Parité JS / Rust du décor sur les 24 circuits de la saison, dans Chrome (données MultiViewer réelles), avec le décor
// propre à chaque circuit allumé (`?decor=<slug>`, sinon seul Monaco, le seul circuit `live`, passerait par son décor).
// Ne relève AUCUNE durée : seulement `identique` (voie, équipements, terrain, décor complet), les erreurs de la console
// et la présence du noyau. Pour les durées, voir engine/scripts/banc-chrome.mjs (mesure à faire à froid, le matin).
//
// node engine/scripts/parite-chrome.mjs <racine du projet> <port site> <port cdp> <sortie.json> [slug,slug…]
// Prérequis : `npm run build` fait dans la racine. Lance lui-même `next start` et Chrome, puis les arrête (par leur pid).
import { spawn, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const [root, SITE = '3102', CDP = '9102', OUT = 'parite-chrome.json', only] = process.argv.slice(2)
const { CIRCUITS } = await import(pathToFileURL(join(root, 'lib/circuits/index.js')).href)
const wanted = only ? only.split(',') : null
const LISTE = CIRCUITS.filter((circuit) => !wanted || wanted.includes(circuit.slug))
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const killTree = (child) => child?.pid && spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })

const server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', SITE], { cwd: root, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(tmpdir(), `parite-rust-${SITE}`)}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const stop = () => { killTree(chrome); killTree(server) }
const watchdog = setTimeout(() => { console.log('délai dépassé'); stop(); process.exit(1) }, 3000000)
const results = []
const errors = []
try {
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`http://127.0.0.1:${SITE}/garage`).then((r) => r.ok).catch(() => false)) break
    await sleep(500)
  }
  let target
  for (let i = 0; i < 80 && !target; i += 1) {
    await sleep(250)
    target = await fetch(`http://127.0.0.1:${CDP}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done) => ws.addEventListener('open', done))
  let id = 0
  const pending = new Map()
  let current = ''
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(`${current} [${m.params.type}] ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`.slice(0, 400))
    if (m.method === 'Runtime.exceptionThrown') errors.push(`${current} [exception] ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`.slice(0, 400))
  })
  const send = (method, params = {}) => new Promise((ok, ko) => {
    const n = ++id
    pending.set(n, (m) => (m.error ? ko(new Error(`${method} ${m.error.message}`)) : ok(m.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const until = async (expression, timeout = 120000) => {
    const end = Date.now() + timeout
    while (Date.now() < end) { if (await js(expression).catch(() => false)) return true; await sleep(250) }
    return false
  }
  await send('Page.enable'); await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen' })
  const button = (text) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))`
  for (const circuit of LISTE) {
    current = circuit.slug
    const r = { circuit: circuit.slug, key: circuit.key }
    try {
      await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage?moteur=rust&decor=${circuit.slug}` })
      await sleep(500)
      await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
      await sleep(800)
      await js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(String(circuit.key))}); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
      await sleep(800)
      await js(`(${button('Conduire')}).click()`) // c'est la conduite qui lit `?decor=` (components/drive-mode.js)
      await until(`window.__moteurPaddock?.mesures?.some((m) => m.circuit === ${JSON.stringify(String(circuit.key))})`, 60000)
      await sleep(1500)
      // Le décor est lu en essai seulement si la page l'a retenu : on le vérifie par l'adresse et le réglage du circuit.
      const bilan = await js(`(() => { const m = window.__moteurPaddock; const one = m.mesures.find((x) => x.circuit === ${JSON.stringify(String(circuit.key))}); return { noyau: m.version ?? null, points: one?.points, ecartTrace: one?.ecart } })()`)
      Object.assign(r, bilan)
      const decor = await js('window.__moteurPaddock.bancDecor()') // un passage : seul `identique` est gardé, aucune durée
      r.identique = decor.identique
      r.cadre = decor.cadre // `open` = décor générique : le décor du circuit n'était pas allumé
      r.relief = decor.relief
    } catch (e) {
      r.echec = e.message
    }
    console.log(JSON.stringify(r))
    results.push(r)
  }
  results.push({ consoleErreursEtAvertissements: errors })
} catch (e) {
  console.log('échec :', e.message)
} finally {
  writeFileSync(OUT, JSON.stringify(results, null, 2))
  clearTimeout(watchdog)
  stop()
}
