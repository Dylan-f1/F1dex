// Banc de mesure de la fluidité de la conduite, dans Chrome sans écran (carte graphique du PC), sur la version de
// production (`next start`). Alterne les variantes A B A B… : le PC est partagé, une seule série de mesures serait faussée.
// Une variante = la valeur du paramètre d'adresse `?perf=` (lib/perf.js) : `none` (comportement d'avant), `compile`,
// `pixels` (la variante `fusion`, abandonnée, a existé), ou une liste `compile,pixels` ; les variantes se séparent par `|` : --variants "none|compile".
//
// Mesure, par lancement (Chrome neuf à chaque fois : aucun cache partagé) :
//  - la préparation du circuit : clic sur « Conduire » → fin de `start()` (partie qui fige la page) → piste affichée ;
//    tâches longues (> 50 ms) et plus longue image entre le clic et 4 s après l'affichage ;
//  - à des abscisses fixes de la piste (caméra posée par `__decorCamera`, voiture sur la grille) : durée d'image
//    (moyenne, p50, p95, p99, images > 33 ms), temps de soumission de `renderer.render` côté processeur, appels de
//    dessin, triangles, programmes, géométries, textures, rapport de pixels, taille du canvas ;
//  - la console (erreurs, avertissements) et `(pointer: coarse)`.
// Chrome est lancé avec `--disable-gpu-vsync --disable-frame-rate-limit` : sans cela, l'écran virtuel plafonne la durée
// d'image à 16,7 ms et un gain en dessous reste invisible.
//
// Prérequis : `npm run build` fait dans ce dossier. Le script lance lui-même `next start` et Chrome, puis les arrête (par pid).
// Usage :
//   node tools/perf/banc.mjs --circuit monaco --mode desktop|phone --variants "none|compile" --rounds 3 --port 3112 \
//        --out design/2026-12-16/nuit/perf/mesures/monaco-desktop [--decor] [--s 800,2400] [--frames 300] [--shots img]
// `--decor` : ajoute ?decor=<slug>. `--query a=1` : paramètres d'adresse en plus. `--shots <dossier>` : une capture PNG par
// vue et par lancement (comparaison d'image). `--keep` : n'arrête pas le serveur à la fin (port déjà servi : `--no-server`).
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const args = Object.fromEntries(process.argv.slice(2).join(' ').split(' --').map((part) => part.replace(/^--/, '')).filter(Boolean).map((part) => {
  const [name, ...rest] = part.trim().split(' ')
  return [name, rest.join(' ') || true]
}))
const lib = (name) => import(pathToFileURL(join(root, 'lib', name)).href)
const { circuitBySlug } = await lib('circuits/index.js')
const { buildCircuitTrack, pointAt } = await lib('car-drive.js')
const { heightAt } = await lib('relief.js')

const circuit = circuitBySlug(args.circuit)
if (!circuit) throw new Error(`--circuit : slug inconnu (${args.circuit})`)
const mode = args.mode === 'phone' ? 'phone' : 'desktop'
const rounds = Number(args.rounds ?? 1)
const frames = Number(args.frames ?? 300)
const views = String(args.s ?? '300,1500').split(',').map(Number)
const SITE = Number(args.port ?? 3112)
const CDP = SITE + 1000
const out = resolve(root, args.out ?? `design/2026-12-16/nuit/perf/mesures/${circuit.slug}-${mode}`)
const shots = args.shots ? resolve(root, args.shots) : null
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
mkdirSync(out, { recursive: true })
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const killTree = (child) => {
  if (!child?.pid) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else try { child.kill() } catch { /* déjà arrêté */ }
}
let server = null
let chrome = null
const stop = () => { killTree(chrome); killTree(server) }
const watchdog = setTimeout(() => { console.log('délai dépassé'); stop(); process.exit(1) }, Number(args.timeout ?? 7200) * 1000)

const stats = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]
  return { n: sorted.length, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: sorted.at(-1), over33: sorted.filter((v) => v > 33).length }
}

// Piste, pour poser la caméra (même lecture que tools/decor/capture.mjs).
async function loadTrack() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (attempt) await sleep(1000 * attempt)
    const data = await fetch(`http://127.0.0.1:${SITE}/api/circuit/${circuit.key}?v=2`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    if (data?.points) return buildCircuitTrack(data.points, { key: circuit.key, relief: data.relief })
  }
  throw new Error(`/api/circuit/${circuit.key} ne répond pas`)
}

const INIT = `
  delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen;
  window.__scenes = []; window.__marks = []; window.__long = []; window.__raf = []; window.__cpu = [];
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => { if (e.detail.isScene) window.__scenes.push(e.detail) });
  window.__perfMark = (name) => window.__marks.push({ name, t: performance.now() });
  window.__perfRenderer = (r) => {
    window.__r = r;
    const render = r.render.bind(r);
    r.render = (...a) => { const t = performance.now(); render(...a); window.__cpu.push(performance.now() - t) };
  };
  try { new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push({ t: e.startTime, d: e.duration }) }).observe({ type: 'longtask', buffered: true }) } catch {}
  (function loop() { let last = performance.now(); const tick = (now) => { window.__raf.push({ t: now, dt: now - last }); last = now; requestAnimationFrame(tick) }; requestAnimationFrame(tick) })();
`

async function oneRun(variant, label) {
  let dir = null
  dir = mkdtempSync(join(tmpdir(), `banc-perf-${SITE}-`))
  if (await fetch(`http://127.0.0.1:${CDP}/json/version`).then(() => true).catch(() => false)) throw new Error(`le port ${CDP} est déjà pris`)
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${dir}`,
    '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--no-first-run', '--disable-gpu-vsync', '--disable-frame-rate-limit', 'about:blank'], { stdio: 'ignore' })
  const result = { variant, label, mode, circuit: circuit.slug, console: [] }
  try {
    let target
    for (let i = 0; i < 80 && !target; i += 1) {
      await sleep(250)
      target = await fetch(`http://127.0.0.1:${CDP}/json`).then((r) => r.json()).then((list) => list.find((t) => t.type === 'page')).catch(() => null)
    }
    if (!target) throw new Error(`Chrome ne répond pas sur le port ${CDP}`)
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((done) => ws.addEventListener('open', done))
    let id = 0
    const pending = new Map()
    ws.addEventListener('message', (event) => {
      const m = JSON.parse(event.data)
      if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id) }
      if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) result.console.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
      if (m.method === 'Runtime.exceptionThrown') result.console.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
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
    const until = async (expression, timeout = 120000) => {
      const end = Date.now() + timeout
      while (Date.now() < end) {
        if (await js(expression).catch(() => false)) return true
        await sleep(250)
      }
      return false
    }
    await send('Page.enable')
    await send('Runtime.enable')
    if (mode === 'phone') {
      await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 3, mobile: true })
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await send('Emulation.setCPUThrottlingRate', { rate: 4 })
    } else {
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    }
    await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT })
    const params = new URLSearchParams(typeof args.query === 'string' ? args.query : '')
    if (args.decor) params.set('decor', circuit.slug)
    params.set('perf', variant)
    const button = (text) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}) || b.getAttribute('aria-label') === ${JSON.stringify(text)})`
    await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage?${params}` })
    await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
    await sleep(1500)
    result.coarse = await js("matchMedia('(pointer: coarse)').matches")
    result.picked = await js(`(() => {
      const field = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit'))
      const select = field.querySelector('select')
      const option = [...select.options].find((o) => o.value === ${JSON.stringify(circuit.key)})
      if (!option) return 'absent'
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value)
      select.dispatchEvent(new Event('change', { bubbles: true }))
      return option.textContent
    })()`)
    await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
    await sleep(Number(args.idle ?? 6000)) // le repos : la préparation au repos (`warmUp`) se termine avant le clic
    const t0 = await js(`(() => { window.__marks.length = 0; const t = performance.now(); window.__perfMark('clic'); (${button('Conduire')}).click(); return t })()`)
    const revealed = await until(`window.__marks.some((m) => m.name === 'affichee')`, 60000)
    await sleep(4000)
    const prep = await js(`(() => {
      const mark = (n) => window.__marks.find((m) => m.name === n)?.t
      const clic = mark('clic'), fin = mark('start-fin'), shown = mark('affichee')
      const end = (shown ?? clic) + 4000
      const rafs = window.__raf.filter((f) => f.t >= clic && f.t <= end).map((f) => f.dt)
      const long = window.__long.filter((l) => l.t >= clic && l.t <= end)
      return { clicToFin: fin - clic, clicToShown: Math.max(shown, fin) - clic, longTasks: long.length, longTotal: long.reduce((a, l) => a + l.d, 0), longMax: Math.max(0, ...long.map((l) => l.d)), frameMax: Math.max(0, ...rafs), rafCount: rafs.length }
    })()`)
    result.prep = { ...prep, revealed }
    const track = await loadTrack()
    await js(`(() => { const s = document.createElement('style'); s.textContent = 'body * { visibility: hidden !important } canvas { visibility: visible !important }'; document.head.append(s) })()`)
    result.views = []
    for (const s of views) {
      const here = pointAt(track, s)
      const ahead = pointAt(track, s + 45)
      const back = pointAt(track, s - 14)
      const eye = { x: back.x, y: heightAt(track, s - 14) + 4.5, z: back.z }
      const look = { x: ahead.x, y: heightAt(track, s + 45) + 2, z: ahead.z }
      const place = `(camera) => { camera.position.set(${eye.x}, ${eye.y}, ${eye.z}); camera.lookAt(${look.x}, ${look.y}, ${look.z}); camera.updateMatrixWorld() }`
      await js(`(() => { const place = ${place}; window.__decorCamera = place; for (const scene of window.__scenes) scene.onBeforeRender = (renderer, sc, camera) => place(camera) })()`)
      await sleep(2500) // l'adaptation de résolution (`pixels`) a ses fenêtres d'images : on la laisse se stabiliser
      const measured = await js(`new Promise((done) => {
        window.__cpu.length = 0
        const dts = []; let last = performance.now()
        const tick = (now) => { dts.push(now - last); last = now; if (dts.length < ${frames + 1}) requestAnimationFrame(tick); else done(dts.slice(1)) }
        requestAnimationFrame(tick)
      })`)
      const cpu = await js('window.__cpu.slice(-' + frames + ')')
      const info = await js(`(() => { const r = window.__r; const i = r.info; return { calls: i.render.calls, triangles: i.render.triangles, lines: i.render.lines, points: i.render.points, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures, ratio: r.getPixelRatio(), canvas: [r.domElement.width, r.domElement.height] } })()`)
      result.views.push({ s, frame: stats(measured), cpu: stats(cpu), ...info })
      if (shots) {
        const shot = await send('Page.captureScreenshot', { format: 'png' })
        writeFileSync(join(shots, `${circuit.slug}-${mode}-${label}-s${s}.png`), Buffer.from(shot.data, 'base64'))
      }
    }
    ws.close()
  } finally {
    killTree(chrome)
    chrome = null
    // Attend que le port de débogage soit libre (Chrome met quelques secondes à mourir) puis retire le profil jetable.
    for (let i = 0; i < 40 && (await fetch(`http://127.0.0.1:${CDP}/json/version`).then(() => true).catch(() => false)); i += 1) await sleep(500)
    for (let i = 0; i < 10; i += 1) {
      try { rmSync(dir, { recursive: true, force: true }); break } catch { await sleep(1000) }
    }
  }
  return result
}

try {
  server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', String(SITE)], { cwd: root, stdio: 'ignore' })
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`http://127.0.0.1:${SITE}/garage`).then((r) => r.ok).catch(() => false)) break
    await sleep(500)
  }
  const list = String(args.variants ?? 'none').split('|')
  const all = []
  for (let round = 1; round <= rounds; round += 1) {
    for (const [index, variant] of list.entries()) {
      const label = `${round}-${index}-${variant.replaceAll(',', '+')}`
      const run = await oneRun(variant, label)
      run.round = round
      all.push(run)
      writeFileSync(join(out, `${label}.json`), JSON.stringify(run, null, 2))
      const v = run.views.map((x) => `s${x.s}: ${x.frame.mean.toFixed(1)} ms p95 ${x.frame.p95.toFixed(1)} cpu ${x.cpu.mean.toFixed(1)} appels ${x.calls} tri ${x.triangles}`).join(' | ')
      console.log(`[${label}] clic→fin ${run.prep.clicToFin?.toFixed(0)} ms, clic→affichée ${run.prep.clicToShown?.toFixed(0)} ms, tâche max ${run.prep.longMax.toFixed(0)} ms | ${v} | console ${run.console.length}`)
    }
  }
  writeFileSync(join(out, 'tout.json'), JSON.stringify(all, null, 2))
} finally {
  clearTimeout(watchdog)
  stop()
}
