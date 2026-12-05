// Fabrique le teaser vertical (1080×1920, 60 images/s) du jeu EN LIGNE, pour X et TikTok. Aucun texte par-dessus le jeu :
//   1. carte « flash info »      (tools/video/teaser-cards.html, jouée en direct)
//   2. extrait du jeu : le garage
//   3. cartes d'information plein écran
//   4. la petite course : départ et conduite par un pilote automatique sur le site déployé
// Chrome sans écran joue chaque séquence et enregistre l'écran ; ffmpeg assemble. Rien n'est publié : la vidéo et un brouillon
// de légende sont déposés dans le dossier de sortie, Dylan publie lui-même.
//
//   node tools/video/make-video.mjs [--site https://…] [--display adresse] [--out dossier] [--circuit Suzuka] [--speed 62] [--drive 17]
//
// Prérequis : Chrome, ffmpeg (winget install Gyan.FFmpeg), accès à Internet (site et polices). Vidéo muette : Chrome sans écran
// ne capture pas l'audio ; le son se choisit dans l'application au moment de publier.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, index, all) => (value.startsWith('--') ? [...pairs, [value.slice(2), all[index + 1]]] : pairs), []))
// Où l'on filme (doit répondre), et l'adresse affichée dans la vidéo et les légendes (peut être différente tant que le domaine n'est pas branché).
const SITE = args.site ?? 'https://paddock.speedtrack.dev'
const HOST = (args.display ?? 'paddock.speedtrack.dev').replace(/^https?:\/\//, '')
const OUT = args.out ?? join(homedir(), 'Videos', 'SpeedTrack')
const CIRCUIT = args.circuit ?? 'Suzuka'
const FIXTURE = { Suzuka: 'suzuka', 'Monte Carlo': 'monaco', Interlagos: 'interlagos' }[CIRCUIT]
if (!FIXTURE) throw new Error(`Circuit sans tracé local pour le pilote : ${CIRCUIT} (Suzuka, Monte Carlo ou Interlagos)`)
const TOP_SPEED = Number(args.speed ?? 60) // m/s, vitesse maximale du pilote automatique
const CORNER_GRIP = 18 // m/s² : accélération latérale visée en virage (profil de vitesse du pilote)
const BRAKING = 22 // m/s² : décélération visée avant un virage
const DRIVE = Number(args.drive ?? 19) // secondes de conduite après le départ
const SCALE = Number(args.scale ?? 1.5) // pixels de la page par pixel CSS : moins = capture plus légère, donc plus fluide
const QUALITY = Number(args.quality ?? 75) // JPEG de la capture
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const stamp = new Date().toISOString().slice(0, 10)
const work = join(OUT, `_travail-${stamp}`)
rmSync(work, { recursive: true, force: true })
mkdirSync(join(work, 'images'), { recursive: true })

// Contenu des cartes : uniquement ce que le site en ligne fait réellement.
const BREAKING = { mode: 'breaking', tag: 'Flash info', headline: ['Un jeu de F1', 'dans ton', 'navigateur'], ticker: ['Nouveau jeu', 'Formule 1', 'Gratuit', 'Sans téléchargement'], duration: 2300 }
const INFOS = {
  mode: 'infos',
  cards: [
    { kicker: 'Garage', title: ['10 écuries,', 'en 3D'], detail: 'Choisis ta monoplace de la saison 2025 et fais-la tourner.', duration: 1800 },
    { kicker: 'Circuits', title: ['24 circuits', 'du calendrier'], detail: 'Le tracé de chaque Grand Prix, à parcourir au volant.', duration: 1800 },
    { kicker: 'Course', title: ['Chrono, tours,', 'pneus, stands'], detail: 'Usure des pneus, arrêts aux stands, course en plusieurs tours.', duration: 1900 },
    { kicker: 'Gratuit', title: ['Sur PC', 'ou téléphone'], detail: 'Dans le navigateur, rien à installer.', url: HOST, fine: 'Projet indépendant, non affilié à la Formule 1.', duration: 2700 },
  ],
}

// ffmpeg : dans le PATH, sinon là où winget l'installe.
function findFfmpeg() {
  if (spawnSync('ffmpeg', ['-version']).status === 0) return 'ffmpeg'
  const base = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages')
  if (existsSync(base)) {
    for (const folder of readdirSync(base).filter((name) => name.startsWith('Gyan.FFmpeg'))) {
      const stack = [join(base, folder)]
      while (stack.length) {
        const current = stack.pop()
        for (const entry of readdirSync(current, { withFileTypes: true })) {
          if (entry.isDirectory()) stack.push(join(current, entry.name))
          else if (entry.name === 'ffmpeg.exe') return join(current, entry.name)
        }
      }
    }
  }
  throw new Error('ffmpeg introuvable : winget install Gyan.FFmpeg')
}
const FFMPEG = findFfmpeg()

// Trajectoire du pilote : la ligne centrale du circuit (tracé gardé dans tests/fixtures), et la vitesse à tenir en chaque point
// (limitée par la courbure, puis lissée en arrière pour freiner à temps).
const load = (path) => import(pathToFileURL(`${root}/${path}`).href)
const { buildCircuitTrack, pointAt } = await load('lib/car-drive.js')
const { buildTrack } = await load('lib/track.js')
const { CAR, maxSteerAngle } = await load('lib/car-physics.js')
const circuits = JSON.parse(readFileSync(`${root}/tests/fixtures/circuits.json`, 'utf8'))
const road = buildCircuitTrack(buildTrack(circuits[FIXTURE]).points, { key: circuits[FIXTURE].circuitKey })
const race = []
const STEP = 2
for (let s = 0; s < road.length; s += STEP) {
  const spot = pointAt(road, s)
  race.push([spot.x, spot.z])
}
const count = race.length
const turn = (i) => {
  const a = race[(i - 5 + count) % count]
  const b = race[i]
  const c = race[(i + 5) % count]
  const before = Math.atan2(b[1] - a[1], b[0] - a[0])
  const after = Math.atan2(c[1] - b[1], c[0] - b[0])
  return Math.abs(Math.atan2(Math.sin(after - before), Math.cos(after - before))) / Math.hypot(b[0] - a[0], b[1] - a[1])
}
const profile = race.map((_, i) => Math.min(TOP_SPEED, Math.sqrt(CORNER_GRIP / Math.max(turn(i), 1e-4))))
for (let pass = 0; pass < 2; pass += 1) {
  for (let i = count - 1; i >= 0; i -= 1) profile[i] = Math.min(profile[i], Math.sqrt(profile[(i + 1) % count] ** 2 + 2 * BRAKING * STEP))
}
const steerTable = Array.from({ length: 121 }, (_, v) => maxSteerAngle(v))

const PORT = 9500
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(work, 'chrome')}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', 'about:blank',
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const watchdog = setTimeout(() => { console.log('délai global dépassé'); chrome.kill(); process.exit(1) }, 420000)
let current = null // séquence en cours d'enregistrement
let counter = 0
try {
  let target
  for (let i = 0; i < 80 && !target; i += 1) {
    await sleep(250)
    target = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done) => ws.addEventListener('open', done))
  let id = 0
  const pending = new Map()
  const send = (method, params = {}) => new Promise((done, fail) => { const n = ++id; pending.set(n, (m) => (m.error ? fail(new Error(`${method} ${m.error.message}`)) : done(m.result))); ws.send(JSON.stringify({ id: n, method, params })) })
  const js = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value }
  const until = async (expression, timeout = 90000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await js(expression)) return true; await sleep(250) } return false }
  ws.addEventListener('message', (event) => {
    const m = JSON.parse(event.data)
    if (m.id) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Page.screencastFrame') {
      if (current) {
        const file = join(work, 'images', `${String(counter++).padStart(6, '0')}.jpg`)
        writeFileSync(file, Buffer.from(m.params.data, 'base64'))
        current.frames.push({ file, time: Math.max(0, m.params.metadata.timestamp - current.origin) })
      }
      send('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {})
    }
  })
  await send('Page.enable'); await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: SCALE, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; window.__scenes = []; window.__THREE_DEVTOOLS__ = new EventTarget(); window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => { if (e.detail.isScene) window.__scenes.push(e.detail) })" })

  // Enregistre ce que fait `body` ; renvoie les images avec leur instant (secondes depuis le début) et la durée totale.
  const record = async (label, body) => {
    const segment = { label, frames: [], origin: Date.now() / 1000 }
    current = segment
    await send('Page.startScreencast', { format: 'jpeg', quality: QUALITY, maxWidth: Math.round(540 * SCALE), maxHeight: Math.round(960 * SCALE), everyNthFrame: 1 })
    await body()
    await send('Page.stopScreencast')
    segment.length = Date.now() / 1000 - segment.origin
    current = null
    console.log(label.padEnd(8), segment.frames.length, 'images', segment.length.toFixed(1), 's')
    return segment
  }

  // 1 et 3 : cartes.
  const playCards = async (config) => {
    await send('Page.navigate', { url: `${pathToFileURL(join(here, 'teaser-cards.html')).href}?${config.mode}#${encodeURIComponent(JSON.stringify(config))}` })
    await until('typeof window.ready !== "undefined"')
    await js('window.ready')
    await sleep(400)
  }
  await playCards(BREAKING)
  const breaking = await record('flash', async () => { await js('window.play()'); await sleep(150) })
  await playCards(INFOS)
  const infos = await record('infos', async () => { await js('window.play()'); await sleep(150) })

  // 2 et 4 : le jeu.
  await send('Page.navigate', { url: `${SITE}/garage` })
  const button = (text) => `[...document.querySelectorAll('button')].filter((e) => e.getClientRects().length).find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}) || b.getAttribute('aria-label') === ${JSON.stringify(text)})`
  const tap = async (text) => {
    await js(`(${button(text)}).scrollIntoView({ block: 'nearest', behavior: 'instant' })`)
    await sleep(150)
    const point = await js(`(() => { const r = (${button(text)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const choose = (label, text) => js(`(() => {
    const field = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith(${JSON.stringify(label)}))
    const select = field.querySelector('select')
    const option = [...select.options].find((o) => o.textContent.includes(${JSON.stringify(text)}))
    if (!option) return 'absent'
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return option.textContent
  })()`)

  await until(`!!(${button('Conduire')}) && !(${button('Conduire')}).disabled`)
  await sleep(2500)
  await tap('Réglages de conduite')
  console.log('circuit', await choose('Circuit', CIRCUIT), '| course', await choose('Course', '3 tours'))
  await tap('Réglages de conduite')
  await until(`!(${button('Conduire')}).disabled && !document.body.innerText.includes('Chargement du tracé')`)
  await sleep(2500)
  await js('window.scrollTo(0, 0)')

  // 2 : le garage. Un coup d'œil à trois écuries, sans toucher au défilement de la page.
  const garage = await record('garage', async () => {
    await sleep(1300)
    for (const team of ['McLaren', 'Ferrari']) {
      await js(`(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(team)})); b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); b?.click() })()`)
      await sleep(1400)
    }
  })

  // 4 : la course. Le chargement n'est pas filmé : l'enregistrement commence quand les feux sont là.
  await tap('Conduire')
  await until('!!window.__scenes.length && !!document.querySelector(\'[aria-label="Visionneuse 3D"] [class*="text-[34px]"]\')')
  await sleep(500)
  const driving = await record('course', async () => {
    await until("!document.querySelector('[aria-label^=Feux], [aria-label^=Départ]')", 60000)
    await js(`(() => {
      const race = ${JSON.stringify(race)}, profile = ${JSON.stringify(profile.map((v) => Math.round(v * 10) / 10))}, steerTable = ${JSON.stringify(steerTable)}
      const held = {}
      const set = (code, on) => { if (!!held[code] === on) return; held[code] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })) }
      let index = -1, spread = 0
      window.__pilot = { on: true, maxError: 0, farOff: 0 }
      const loop = () => {
        const frame = document.querySelector('[aria-label="Visionneuse 3D"] > div')
        const gauge = frame?.querySelector('[class*="text-[34px]"]')
        if (!window.__pilot.on || !gauge) { for (const code of Object.keys(held)) set(code, false); if (gauge) requestAnimationFrame(loop); return }
        let car; window.__scenes.at(-1).traverse((o) => { if (o.name === 'pivot-avant-gauche') { let p = o; while (p.parent && !p.parent.isScene) p = p.parent; car = p } })
        const n = race.length
        let best = Infinity, found = index
        for (let k = index < 0 ? 0 : -6; k < (index < 0 ? n : 40); k += 1) {
          const i = ((index < 0 ? 0 : index) + k + n) % n
          const d = Math.hypot(race[i][0] - car.position.x, race[i][1] - car.position.z)
          if (d < best) { best = d; found = i }
        }
        index = found
        window.__pilot.maxError = Math.max(window.__pilot.maxError, best)
        if (best > 6) window.__pilot.farOff += 1
        const speed = Number(gauge.textContent) / 3.6
        const reach = 7 + 0.35 * speed
        const [x, z] = race[(index + Math.round(reach / ${STEP})) % n]
        const error = Math.atan2(Math.sin(Math.atan2(-(z - car.position.z), x - car.position.x) - car.rotation.y), Math.cos(Math.atan2(-(z - car.position.z), x - car.position.x) - car.rotation.y))
        const steer = Math.max(-1, Math.min(1, Math.atan2(${2 * CAR.wheelbase} * Math.sin(error), reach) / steerTable[Math.min(120, Math.round(speed))]))
        spread += Math.abs(steer)
        const press = spread >= 0.5
        if (press) spread -= 1
        set('ArrowLeft', press && steer > 0)
        set('ArrowRight', press && steer < 0)
        const wanted = profile[index]
        set('ArrowUp', speed < wanted)
        set('ArrowDown', speed > wanted + 2)
        requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    })()`)
    await sleep(DRIVE * 1000)
    await js('window.__pilot.on = false')
    await sleep(300)
  })
  console.log('pilote : écart maximal à l\'axe', (await js('window.__pilot.maxError')).toFixed(1), 'm, images à plus de 6 m :', await js('window.__pilot.farOff'))

  // Assemblage : flash info, garage, cartes, course.
  const sequence = [breaking, garage, infos, driving]
  const entries = []
  for (const part of sequence) {
    part.frames.forEach((frame, at) => {
      const end = part.frames[at + 1]?.time ?? part.length
      entries.push(`file '${frame.file.replaceAll('\\', '/')}'\nduration ${Math.max(0.001, end - frame.time).toFixed(4)}`)
    })
  }
  const lastFile = sequence.at(-1).frames.at(-1).file.replaceAll('\\', '/')
  writeFileSync(join(work, 'images.txt'), `${entries.join('\n')}\nfile '${lastFile}'\n`)
  const gaps = sequence.flatMap((part) => part.frames.slice(1).map((frame, at) => frame.time - part.frames[at].time)).sort((a, b) => a - b)
  const ms = (share) => Math.round(gaps[Math.floor(gaps.length * share)] * 1000)
  console.log('fluidité : écart médian', ms(0.5), 'ms, 90 %', ms(0.9), 'ms, 99 %', ms(0.99), 'ms | écarts > 50 ms :', gaps.filter((gap) => gap > 0.05).length, 'sur', gaps.length)

  const video = join(OUT, `speedtrack-teaser-${stamp}.mp4`)
  const run = spawnSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', join(work, 'images.txt'), '-vf', 'fps=60,scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', video], { encoding: 'utf8' })
  if (run.status !== 0) { console.log(run.stderr.slice(-1500)); throw new Error('ffmpeg a échoué') }

  const post = join(OUT, `speedtrack-teaser-${stamp}.txt`)
  writeFileSync(post, `BROUILLON DE LÉGENDES (à relire et adapter avant de publier ; rien n'est publié par le script)

=== TikTok : légende ===
Un jeu de F1 jouable directement dans ton navigateur. Garage 3D, circuits du calendrier, chrono, arrêts aux stands. Gratuit, sans téléchargement. Projet indépendant, je le construis en public.
Lien dans ma bio.
#f1 #formule1 #jeuvideo #indiedev #devlog

=== X : post ===
Je construis un jeu de F1 qui se joue directement dans le navigateur : garage 3D, circuits du calendrier, chrono, arrêts aux stands.
Gratuit, sans téléchargement. Essaie-le : https://${HOST}
Projet indépendant, non affilié à la F1.
#F1 #IndieDev #DevLog

Notes
- Sur TikTok, un lien dans la légende n'est pas cliquable : mets l'adresse dans ta bio (selon le type de compte, le lien en bio n'est pas toujours disponible) ou dans un commentaire épinglé.
- La vidéo est muette : ajoute un son depuis la bibliothèque de TikTok au moment de publier. Si ton compte est un compte pro, n'utilise que les sons de la bibliothèque commerciale.
- Garde 3 à 5 hashtags, pas plus.
`, 'utf8')
  console.log('vidéo', video)
  console.log('texte', post)
} finally {
  clearTimeout(watchdog)
  chrome.kill()
  setTimeout(() => process.exit(0), 300)
}
