// Captures du jeu en `?moteur=rust` (et en JS pour comparer) dans Chrome, à 1440 et 375 px, avec les erreurs de la console.
// node engine/scripts/capture-rust.mjs <racine> <port site> <port cdp> <dossier de sortie>
// Prérequis : `npm run build`. Lance et arrête lui-même `next start` et Chrome (par pid).
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const [root, SITE = '3102', CDP = '9102', OUT = 'captures'] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const CAS = [
  { nom: 'monaco-rust', key: '22', query: '?moteur=rust' },
  { nom: 'monaco-js', key: '22', query: '' },
  { nom: 'bakou-rust-decor', key: '144', query: '?moteur=rust&decor=bakou' },
]
const TAILLES = [['1440', 1440, 900, false], ['375', 375, 812, true]]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const killTree = (child) => child?.pid && spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
const server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', SITE], { cwd: root, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(tmpdir(), `capture-rust-${SITE}`)}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const stop = () => { killTree(chrome); killTree(server) }
const watchdog = setTimeout(() => { stop(); process.exit(1) }, 1500000)
const erreurs = []
let courant = ''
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
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) erreurs.push(`${courant} [${m.params.type}] ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`.slice(0, 400))
    if (m.method === 'Runtime.exceptionThrown') erreurs.push(`${courant} [exception] ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`.slice(0, 400))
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
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen' })
  const button = (text) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))`
  for (const cas of CAS) {
    for (const [label, width, height, mobile] of TAILLES) {
      courant = `${cas.nom}-${label}`
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
      await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage${cas.query}` })
      await sleep(500)
      await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
      await sleep(800)
      await js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(cas.key)}); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
      await sleep(800)
      await js(`(${button('Conduire')}).click()`)
      await sleep(14000) // chargement de la scène (rendu sur carte graphique) puis départ
      const shot = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(OUT, `${cas.nom}-${label}.png`), Buffer.from(shot.data, 'base64'))
      console.log('capture', courant)
    }
  }
  writeFileSync(join(OUT, 'console.json'), JSON.stringify(erreurs, null, 2))
  console.log('erreurs / avertissements console :', erreurs.length)
} catch (e) {
  console.log('échec :', e.message)
} finally {
  clearTimeout(watchdog)
  stop()
}
