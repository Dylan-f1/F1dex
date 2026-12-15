// Banc JS contre Rust dans Chrome sans écran (carte graphique du PC, d3d11), sur la copie Projet-Front-rust.
// node engine/scripts/banc-chrome.mjs <racine du projet> <port site> <port cdp> <sortie.json>
import { spawn, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const [root, SITE = '3410', CDP = '9410', OUT = 'banc.json'] = process.argv.slice(2)
const CIRCUITS = [['22', 'Monaco'], ['46', 'Suzuka'], ['7', 'Spa'], ['61', 'Singapour'], ['152', 'Las Vegas'], ['10', 'Melbourne']]
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const sleep = (ms) => new Promise((d) => setTimeout(d, ms))
const killTree = (c) => c?.pid && spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F'], { stdio: 'ignore' })

const server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', SITE], { cwd: root, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(tmpdir(), `banc-rust-${SITE}`)}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const stop = () => { killTree(chrome); killTree(server) }
const watchdog = setTimeout(() => { console.log('délai dépassé'); stop(); process.exit(1) }, 1500000)
const results = []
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
  await new Promise((d) => ws.addEventListener('open', d))
  let id = 0
  const pending = new Map()
  const errors = []
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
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
  const until = async (expr, timeout = 120000) => {
    const end = Date.now() + timeout
    while (Date.now() < end) { if (await js(expr).catch(() => false)) return true; await sleep(250) }
    return false
  }
  await send('Page.enable'); await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen' })
  const button = (t) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(t)}))`
  for (const [key, name] of CIRCUITS) {
    for (const mode of ['js', 'rust']) {
      const query = mode === 'rust' ? '?moteur=rust' : ''
      await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage${query}` })
      await sleep(500)
      await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
      await sleep(1000)
      await js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(key)}); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
      await sleep(1500)
      const r = { circuit: name, mode }
      // Clic « Conduire » → 10 images d'affilée sous 40 ms : temps d'attente du joueur, puis 5 s d'images à l'arrêt.
      r.conduire = await js(`new Promise((done) => {
        const t0 = performance.now(); let last = t0, streak = 0, first = 0, ready = 0; const frames = []
        ;(${button('Conduire')}).click()
        const tick = (now) => {
          const dt = now - last; last = now
          if (!ready) { if (dt < 40) { if (!streak) first = now; streak += 1 } else streak = 0
            if (streak >= 10) ready = first - t0 }
          else frames.push(dt)
          if (ready && now - t0 - ready > 5000) {
            frames.sort((a, b) => a - b)
            const mean = frames.reduce((a, b) => a + b, 0) / frames.length
            return done({ attenteMs: Math.round(ready), imageMoyMs: +mean.toFixed(2), imageP95Ms: +frames[Math.floor(frames.length * 0.95)].toFixed(2), images: frames.length })
          }
          if (now - t0 > 120000) return done({ attenteMs: null })
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })`)
      if (mode === 'rust') {
        await until(`window.__moteurPaddock?.mesures?.some((m) => m.circuit === ${JSON.stringify(key)})`, 30000)
        r.chargementMs = await js('window.__moteurPaddock.chargementMs')
        r.trace = await js('window.__moteurPaddock.banc(30)')
        r.decor = []
        for (let k = 0; k < 3; k += 1) r.decor.push(await js('window.__moteurPaddock.bancDecor()'))
        await sleep(500)
      }
      console.log(JSON.stringify(r))
      results.push(r)
    }
  }
  results.push({ erreursConsole: errors })
} catch (e) {
  console.log('échec :', e.message)
} finally {
  writeFileSync(OUT, JSON.stringify(results, null, 2))
  clearTimeout(watchdog)
  stop()
}
