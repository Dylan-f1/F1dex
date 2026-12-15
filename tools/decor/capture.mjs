// Captures du décor de conduite d'un circuit, dans Chrome sans écran (carte graphique du PC), à des abscisses choisies de
// la piste. La caméra de conduite est remplacée juste avant chaque rendu (Scene.onBeforeRender) : vue « route » (4,5 m
// au-dessus de la piste, 14 m en arrière, regard 45 m devant) et vue « haut » (110 m au-dessus, 120 m en arrière).
// L'interface est masquée. Relève aussi les erreurs de la console. Outil partagé : ne pas le modifier pendant une vague.
// La caméra est posée par le crochet `window.__decorCamera` de components/drive-mode.js, avant le retrait des objets
// lointains (2026-12-15) : immeubles, repères et arbres sont retenus d'après la caméra de la capture, plus d'après la
// voiture restée sur la grille.
//
// Prérequis : `npm run build` fait dans ce dossier. Le script lance lui-même `next start` et Chrome, puis les arrête.
// Usage :
//   node tools/decor/capture.mjs --circuit bakou --s 0,1200,2700 --out design/2026-12-15/bakou/avant --port 3301 [--decor]
// `--decor` : ouvre /garage?decor=<slug> (décor en essai). `--port` : un port par agent (le suivant, +1000, sert à Chrome).
// `--frames` : mesure aussi la durée d'une image (180 images, à la dernière vue). Chrome sans écran est calé sur l'écran
// (environ 16,7 ms) : la mesure montre un décor qui fait tomber sous 60 images/s, pas un gain en dessous.
// `--query a=1&b=2` : paramètres d'adresse en plus (entre guillemets dans le terminal), par ex. `--query "ciel=soir"`.
// `--aim 90,-90` : en plus, une vue « visee<angle> » par abscisse, prise de la route (4,5 m au-dessus de la piste) et
// tournée de l'angle donné en degrés par rapport au cap de la piste (positif : vers la gauche, 90 = vue latérale gauche,
// 180 = vers l'arrière), visée à 300 m et un peu vers le haut (`--aim-up`, m, 25 par défaut). Pour voir un repère de côté.
// L'ombre portée reste centrée sur la voiture : loin d'elle, les objets n'ont pas d'ombre.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((part) => {
  const [name, ...rest] = part.trim().split(' ')
  return [name, rest.join(' ') || true]
}))
const lib = (name) => import(pathToFileURL(join(root, 'lib', name)).href)
const { circuitBySlug } = await lib('circuits/index.js')
const { buildCircuitTrack, pointAt } = await lib('car-drive.js')
const { heightAt } = await lib('relief.js')

const circuit = circuitBySlug(args.circuit)
if (!circuit) throw new Error(`--circuit : slug inconnu (${args.circuit}), voir lib/circuits/`)
const views = String(args.s ?? '0').split(',').map(Number)
const out = resolve(root, args.out ?? `design/captures/${circuit.slug}`)
const SITE = Number(args.port ?? 3301)
const CDP = SITE + 1000
const params = new URLSearchParams(typeof args.query === 'string' ? args.query.replace(/^["'?]+|["']+$/g, '') : '')
if (args.decor) params.set('decor', circuit.slug)
const query = params.size ? `?${params}` : ''
const aims = args.aim ? String(args.aim).split(',').map(Number).filter(Number.isFinite) : []
const AIM_UP = Number(args['aim-up'] ?? 25)
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
mkdirSync(out, { recursive: true })

const server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', String(SITE)], { cwd: root, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(tmpdir(), `capture-decor-${SITE}`)}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
// Sous Windows, tuer le seul processus principal laisse vivre les processus enfants de Chrome (gpu, crashpad, réseau) et le
// serveur de Next, qui retiennent le script : on arrête l'arbre entier.
const killTree = (child) => {
  if (!child.pid) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else try { child.kill() } catch { /* déjà arrêté */ }
}
const stop = () => {
  killTree(chrome)
  killTree(server)
}
const watchdog = setTimeout(() => { console.log('délai dépassé'); stop(); process.exit(1) }, 600000)
const report = { circuit: circuit.slug, query, views, console: [] }
try {
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`http://127.0.0.1:${SITE}/garage`).then((r) => r.ok).catch(() => false)) break
    await sleep(500)
  }
  let target
  for (let i = 0; i < 80 && !target; i += 1) {
    await sleep(250)
    target = await fetch(`http://127.0.0.1:${CDP}/json`).then((r) => r.json()).then((list) => list.find((t) => t.type === 'page')).catch(() => null)
  }
  if (!target) throw new Error(`Chrome ne répond pas sur le port ${CDP} (déjà pris ? attendre quelques secondes ou changer --port)`)
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done) => ws.addEventListener('open', done))
  let id = 0
  const pending = new Map()
  ws.addEventListener('message', (event) => {
    const m = JSON.parse(event.data)
    if (m.id) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) report.console.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
    if (m.method === 'Runtime.exceptionThrown') report.console.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  })
  const send = (method, params = {}) => new Promise((done, fail) => {
    const n = ++id
    pending.set(n, (m) => (m.error ? fail(new Error(`${method} ${m.error.message}`)) : done(m.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const until = async (expression, timeout = 90000) => {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      if (await js(expression).catch(() => false)) return true
      await sleep(250)
    }
    return false
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  // Accès à la scène three.js par le crochet des outils de développement de three.js.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; window.__scenes = []; window.__THREE_DEVTOOLS__ = new EventTarget(); window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => { if (e.detail.isScene) window.__scenes.push(e.detail) })" })
  const button = (text) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}) || b.getAttribute('aria-label') === ${JSON.stringify(text)})`

  await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage${query}` })
  await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
  await sleep(1500)
  report.picked = await js(`(() => {
    const field = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit'))
    const select = field.querySelector('select')
    const option = [...select.options].find((o) => o.value === ${JSON.stringify(circuit.key)})
    if (!option) return 'absent'
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return option.textContent
  })()`)
  await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
  await sleep(1000)
  await js(`(${button('Conduire')}).click()`)
  await sleep(8000) // construction du décor et préchauffage
  // Le tracé, avec quelques essais : la route répond parfois en erreur un instant (« track null »).
  let data = null
  for (let attempt = 0; attempt < 8 && !data?.points; attempt += 1) {
    if (attempt) await sleep(1000 * attempt)
    data = await fetch(`http://127.0.0.1:${SITE}/api/circuit/${circuit.key}?v=2`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  }
  if (!data?.points) throw new Error(`/api/circuit/${circuit.key} ne répond pas`)
  const track = buildCircuitTrack(data.points, { key: circuit.key, relief: data.relief })
  await js(`(() => { const s = document.createElement('style'); s.textContent = 'body * { visibility: hidden !important } canvas { visibility: visible !important }'; document.head.append(s) })()`)
  for (const s of views) {
    for (const kind of ['route', 'haut', ...aims.map((angle) => `visee${angle}`)]) {
      const here = pointAt(track, s)
      const ahead = pointAt(track, s + 45)
      const back = pointAt(track, s - (kind === 'route' ? 14 : 120))
      const y = heightAt(track, s)
      let eye = kind === 'route' ? { x: back.x, y: heightAt(track, s - 14) + 4.5, z: back.z } : { x: back.x, y: y + 110, z: back.z }
      let look = kind === 'route' ? { x: ahead.x, y: heightAt(track, s + 45) + 2, z: ahead.z } : { x: here.x, y, z: here.z }
      if (kind.startsWith('visee')) {
        // Cap de la piste (x vers l'avant, -z vers la gauche, comme lib/drive-track.js) tourné de l'angle demandé.
        const turn = here.heading + (Number(kind.slice(5)) * Math.PI) / 180
        eye = { x: here.x, y: y + 4.5, z: here.z }
        look = { x: here.x + Math.cos(turn) * 300, y: y + 4.5 + AIM_UP, z: here.z - Math.sin(turn) * 300 }
      }
      // Le crochet du jeu pose la caméra avant le retrait des objets lointains ; onBeforeRender la repose juste avant
      // le rendu (au cas où une autre partie du jeu la bougerait entre-temps).
      const place = `(camera) => { camera.position.set(${eye.x}, ${eye.y}, ${eye.z}); camera.lookAt(${look.x}, ${look.y}, ${look.z}); camera.updateMatrixWorld() }`
      await js(`(() => { const place = ${place}; window.__decorCamera = place; for (const scene of window.__scenes) scene.onBeforeRender = (renderer, sc, camera) => place(camera) })()`)
      await sleep(1500)
      const shot = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(out, `${circuit.slug}-s${s}-${kind}.png`), Buffer.from(shot.data, 'base64'))
    }
  }
  if (args.frames) {
    report.frames = await js(`new Promise((done) => { const t = []; let last = performance.now(); const tick = (now) => { t.push(now - last); last = now; if (t.length < 180) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); done({ mean: t.reduce((a, b) => a + b) / t.length, p95: t[Math.floor(t.length * 0.95)] }) } }; requestAnimationFrame(tick) })`)
    console.log('durée d’une image (ms) :', JSON.stringify(report.frames))
  }
  writeFileSync(join(out, 'rapport.json'), JSON.stringify(report, null, 2))
  console.log(`${views.length * (2 + aims.length)} captures dans ${out}`)
  console.log('console :', report.console.length ? report.console : 'propre')
} finally {
  clearTimeout(watchdog)
  stop()
}
