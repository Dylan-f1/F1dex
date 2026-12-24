// Contrôle de la conduite en `?moteur=rust` dans Chrome (tranche 5) : départ, gaz, puis volant à fond jusqu'à sortir de la
// piste, en JS et en Rust ; relève les compteurs de contrôle (`__moteurPaddock.conduite` : images, états repoussés, questions
// de décor, repli), la vitesse affichée et la console. Aucune durée. Captures à 1440 et 375 px.
// node engine/scripts/conduite-chrome.mjs <racine> <port site> <port cdp> <dossier de sortie>
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const [root, SITE = '3102', CDP = '9102', OUT = 'conduite'] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const CAS = [['monaco', '22'], ['suzuka', '46']]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const killTree = (child) => child?.pid && spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
const server = spawn(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', SITE], { cwd: root, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(tmpdir(), `conduite-rust-${SITE}`)}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const stop = () => { killTree(chrome); killTree(server) }
const watchdog = setTimeout(() => { stop(); process.exit(1) }, 1200000)
const erreurs = []
const resultats = []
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
  const touche = (type, code) => js(`window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { code: ${JSON.stringify(code)}, key: ${JSON.stringify(code)}, bubbles: true, cancelable: true }))`)
  for (const [nom, key] of CAS) {
    for (const mode of ['js', 'rust']) {
      courant = `${nom}-${mode}`
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
      await send('Page.navigate', { url: `http://127.0.0.1:${SITE}/garage${mode === 'rust' ? '?moteur=rust' : ''}` })
      await sleep(500)
      await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
      await sleep(800)
      await js(`(() => { const s = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith('Circuit')).querySelector('select');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(key)}); s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
      await sleep(800)
      await js(`(${button('Conduire')}).click()`)
      await sleep(16000) // chargement de la scène, puis les cinq feux s'éteignent
      await touche('keydown', 'ArrowUp')
      await sleep(5000)
      const roulage = await js('document.body.innerText.replace(/\\s+/g, " ").slice(0, 600)')
      await send('Page.captureScreenshot', { format: 'png' }).then((s) => writeFileSync(join(OUT, `${nom}-${mode}-gaz-1440.png`), Buffer.from(s.data, 'base64')))
      await touche('keydown', 'ArrowRight') // volant à fond : sortie de piste, glissière ou herbe
      await sleep(7000)
      await touche('keyup', 'ArrowRight')
      await touche('keyup', 'ArrowUp')
      const compteurs = mode === 'rust' ? await js('window.__moteurPaddock?.conduite ?? null') : null
      const fin = await js('document.body.innerText.replace(/\\s+/g, " ").slice(0, 600)')
      await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true })
      await sleep(1500)
      await send('Page.captureScreenshot', { format: 'png' }).then((s) => writeFileSync(join(OUT, `${nom}-${mode}-375.png`), Buffer.from(s.data, 'base64')))
      resultats.push({ circuit: nom, mode, compteurs, hudApresGaz: roulage, hudApresSortie: fin })
      console.log(JSON.stringify({ circuit: nom, mode, compteurs }))
    }
  }
  resultats.push({ console: erreurs })
  console.log('erreurs / avertissements console :', erreurs.length)
} catch (e) {
  console.log('échec :', e.message)
} finally {
  writeFileSync(join(OUT, 'conduite.json'), JSON.stringify(resultats, null, 2))
  clearTimeout(watchdog)
  stop()
}
