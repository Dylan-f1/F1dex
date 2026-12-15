// Écran LED animé qui couvre une sphère (la Sphere de Las Vegas, 2026-12-15 : retour de Dylan 6.2, « elle doit afficher des
// trucs »). Une image 1024 × 512 peinte sur un canevas, redessinée une douzaine de fois par seconde : scènes abstraites,
// planète, lune, feux d'artifice, anneaux. Aucun logo, aucune marque, aucun texte : des formes et des couleurs franches.
//
// Correspondance avec SphereGeometry : u = 0,5 à 1 regarde le côté -z du repère local (vers la piste) ; chaque scène est
// peinte une fois dans une moitié carrée de 512 px (un demi-tour de sphère fait aussi bien 247 m de large que de haut :
// les pixels sont carrés à l'équateur) puis recopiée dans l'autre moitié : la même image des deux côtés, quel que soit
// l'endroit d'où on la regarde. Haut et bas sont assombris (l'image se pince aux pôles).
//
// La matière ne dépend pas de la lumière (MeshBasicMaterial) : l'écran reste lumineux la nuit, et se voit le jour. Pas de
// lumière en plus dans la scène. Redessiné seulement tant que la caméra est à portée, et une fois pour toutes si
// l'utilisateur demande moins d'animations (prefers-reduced-motion).
//
// Pour les captures et les essais : `?led=<secondes>` dans l'adresse fige la scène affichée à cet instant (0 à 8 : planète,
// 8 à 16 : rubans, 16 à 24 : lune, 24 à 32 : feux d'artifice, 32 à 40 : anneaux) ; sans lui, l'horloge de la page.

import { seededRandom } from '@/lib/noise'

const SIZE = 512 // px d'une moitié carrée
const SCENE = 8 // s par scène
const FADE = 1.1 // s de fondu entre deux scènes
const FRAME = 1 / 12 // s entre deux images
const RANGE = 1900 // m : au-delà, l'écran est dans la brume, on ne le redessine plus

const TAU = Math.PI * 2
const frozen = () => {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('led')
  return value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null
}
let locked
const clock = () => (locked === undefined ? (locked = frozen()) : locked) ?? performance.now() / 1000

// Étoiles fixes (même ciel à chaque passage).
const stars = (() => {
  const random = seededRandom('ecran-etoiles')
  return Array.from({ length: 110 }, () => ({ x: random() * SIZE, y: random() * SIZE, size: 0.8 + random() * 2.2, phase: random() * TAU, speed: 0.6 + random() * 1.8 }))
})()

function sky(context, top, bottom) {
  const fill = context.createLinearGradient(0, 0, 0, SIZE)
  fill.addColorStop(0, top)
  fill.addColorStop(1, bottom)
  context.fillStyle = fill
  context.fillRect(0, 0, SIZE, SIZE)
}

function starfield(context, t, strength = 1) {
  for (const star of stars) {
    const glint = 0.45 + 0.55 * Math.sin(t * star.speed + star.phase)
    context.fillStyle = `rgba(255,250,235,${(0.35 + 0.65 * glint) * strength})`
    context.fillRect(star.x, star.y, star.size, star.size)
  }
}

// Planète à bandes, ombrée, avec un anneau qui passe devant et derrière. Les bandes défilent doucement.
function planet(context, t) {
  sky(context, '#05030f', '#1a0733')
  starfield(context, t)
  const cx = SIZE / 2
  const cy = SIZE / 2
  const radius = 168
  const ring = (front) => {
    context.save()
    context.beginPath()
    context.rect(0, front ? cy : 0, SIZE, SIZE)
    context.clip()
    context.translate(cx, cy)
    context.rotate(-0.38)
    context.scale(1, 0.26)
    for (const [r, width, colour] of [[250, 16, '#2ee6d6'], [226, 9, '#f6f0d8'], [206, 20, '#1fb7e8'], [284, 7, '#ff5fa2']]) {
      context.strokeStyle = colour
      context.lineWidth = width
      context.beginPath()
      context.arc(0, 0, r, 0, TAU)
      context.stroke()
    }
    context.restore()
  }
  ring(false)
  context.save()
  context.beginPath()
  context.arc(cx, cy, radius, 0, TAU)
  context.clip()
  const bands = ['#ff8a1f', '#ffc247', '#ff5a36', '#ffd9a0', '#e63a68', '#ff9b3a', '#ffcf5c', '#f0562f']
  const shift = (t * 9) % (bands.length * 44)
  for (let band = -1; band < bands.length + 3; band += 1) {
    context.fillStyle = bands[((band % bands.length) + bands.length) % bands.length]
    context.fillRect(cx - radius, cy - radius + band * 44 - (shift % 44), radius * 2, 45)
  }
  const shade = context.createRadialGradient(cx - 70, cy - 60, 20, cx + 20, cy + 10, radius * 1.25)
  shade.addColorStop(0, 'rgba(255,255,255,0.18)')
  shade.addColorStop(0.55, 'rgba(60,0,40,0)')
  shade.addColorStop(1, 'rgba(8,0,24,0.82)')
  context.fillStyle = shade
  context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
  context.restore()
  ring(true)
}

// Rubans qui ondulent, couleurs franches ajoutées les unes aux autres : un motif abstrait de lumière.
function waves(context, t) {
  context.fillStyle = '#040612'
  context.fillRect(0, 0, SIZE, SIZE)
  context.globalCompositeOperation = 'lighter'
  const colours = ['#ff2d75', '#ff9a1a', '#ffe53b', '#27e0a0', '#22b8ff', '#7a4dff', '#ff2d75']
  colours.forEach((colour, band) => {
    context.strokeStyle = colour
    context.globalAlpha = 0.8
    context.lineWidth = 22
    context.beginPath()
    for (let x = 0; x <= SIZE; x += 8) {
      const phase = (x / SIZE) * TAU // une période exacte sur la moitié : la couture reste invisible
      const y = SIZE * (0.22 + band * 0.093) + Math.sin(phase * 2 + t * 1.1 + band * 0.8) * 34 + Math.sin(phase + t * 0.7 - band) * 26
      if (x === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.stroke()
  })
  context.globalAlpha = 1
  context.globalCompositeOperation = 'source-over'
}

// Pleine lune à cratères sur un ciel bleu nuit, avec son halo et une étoile filante de temps en temps.
function moon(context, t) {
  sky(context, '#030a1d', '#10285a')
  starfield(context, t, 0.9)
  const cx = SIZE / 2
  const cy = SIZE / 2 - 6
  const halo = context.createRadialGradient(cx, cy, 120, cx, cy, 290)
  halo.addColorStop(0, 'rgba(190,215,255,0.5)')
  halo.addColorStop(1, 'rgba(190,215,255,0)')
  context.fillStyle = halo
  context.fillRect(0, 0, SIZE, SIZE)
  context.save()
  context.beginPath()
  context.arc(cx, cy, 160, 0, TAU)
  context.clip()
  const face = context.createRadialGradient(cx - 40, cy - 40, 10, cx, cy, 175)
  face.addColorStop(0, '#fffbe8')
  face.addColorStop(0.7, '#e3dec6')
  face.addColorStop(1, '#a9a58f')
  context.fillStyle = face
  context.fillRect(cx - 170, cy - 170, 340, 340)
  const random = seededRandom('ecran-lune')
  for (let crater = 0; crater < 22; crater += 1) {
    const angle = random() * TAU
    const reach = Math.sqrt(random()) * 135
    const x = cx + Math.cos(angle) * reach
    const y = cy + Math.sin(angle) * reach
    const size = 7 + random() * 24
    context.fillStyle = `rgba(110,104,88,${0.2 + random() * 0.22})`
    context.beginPath()
    context.arc(x, y, size, 0, TAU)
    context.fill()
    context.strokeStyle = 'rgba(255,255,245,0.35)'
    context.lineWidth = 1.6
    context.beginPath()
    context.arc(x - 1, y - 1, size, Math.PI * 0.9, Math.PI * 1.7)
    context.stroke()
  }
  context.restore()
  const fall = (t * 0.5) % 1
  if (fall < 0.4) {
    const run = fall / 0.4
    context.strokeStyle = `rgba(255,255,255,${1 - run})`
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(60 + run * 190, 60 + run * 90)
    context.lineTo(60 + run * 190 - 70, 60 + run * 90 - 36)
    context.stroke()
  }
}

// Feux d'artifice : gerbes de particules qui montent, éclatent et retombent ; couleurs franches.
function fireworks(context, t) {
  context.fillStyle = '#02030a'
  context.fillRect(0, 0, SIZE, SIZE)
  const colours = ['#ff2e63', '#ffd400', '#19e3ff', '#7dff3a', '#ff7a00', '#c04bff', '#ffffff']
  const random = seededRandom('ecran-feux')
  context.globalCompositeOperation = 'lighter'
  for (let burst = 0; burst < 7; burst += 1) {
    const length = 2.6 + (burst % 3) * 0.4 // s : une gerbe dure moins de 3,4 s
    const origin = random() * 40
    const age = (((t + origin) % (length + 0.8)) + length + 0.8) % (length + 0.8) // la gerbe repart de zéro après une pause
    const x = 70 + random() * (SIZE - 140)
    const y = 130 + random() * 170
    const colour = colours[burst % colours.length]
    const second = colours[(burst + 3) % colours.length]
    if (age > length) continue
    const rise = 0.55 // s : la fusée monte avant d'éclater
    if (age < rise) {
      const climb = age / rise
      context.fillStyle = '#fff3c4'
      context.fillRect(x - 3, SIZE * 0.92 - (SIZE * 0.92 - y) * climb, 6, 26)
      continue
    }
    const since = age - rise
    const life = length - rise
    // Chaque étincelle est un trait arrondi qui rejoint sa position d'un instant plus tôt : une traînée, pas un carré.
    const place = (particle, at) => {
      const angle = (particle / 72) * TAU + (burst % 2) * 0.2
      const speed = 70 + ((particle * 37) % 11) * 8
      const reach = speed * at * (1 - at / (life * 2.6))
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + 46 * at * at]
    }
    const fade = Math.max(0, 1 - since / life)
    context.lineCap = 'round'
    for (let particle = 0; particle < 72; particle += 1) {
      const [px, py] = place(particle, since)
      const [bx, by] = place(particle, Math.max(0, since - 0.16))
      context.strokeStyle = particle % 3 === 0 ? second : colour
      context.globalAlpha = fade * 0.3
      context.lineWidth = 15
      context.beginPath()
      context.moveTo(bx, by)
      context.lineTo(px, py)
      context.stroke()
      context.globalAlpha = Math.min(1, fade * 1.6)
      context.lineWidth = 6 * (0.5 + fade * 0.5)
      context.beginPath()
      context.moveTo(bx, by)
      context.lineTo(px, py)
      context.stroke()
    }
    context.lineCap = 'butt'
    context.globalAlpha = 1
  }
  context.globalCompositeOperation = 'source-over'
}

// Anneaux qui s'élargissent depuis le centre et changent de teinte, sur un fond de points : un écran de veille de stade.
function rings(context, t) {
  context.fillStyle = '#05060f'
  context.fillRect(0, 0, SIZE, SIZE)
  context.globalCompositeOperation = 'lighter'
  const cx = SIZE / 2
  const cy = SIZE / 2
  for (let ring = 0; ring < 9; ring += 1) {
    const age = (t * 0.5 + ring / 9) % 1
    context.strokeStyle = `hsl(${Math.round(((t * 40 + ring * 40) % 360))} 100% 58%)`
    context.globalAlpha = 1 - age * 0.85
    context.lineWidth = 6 + age * 26
    context.beginPath()
    context.arc(cx, cy, 14 + age * 250, 0, TAU)
    context.stroke()
  }
  context.globalAlpha = 0.5
  context.fillStyle = '#7cf3ff'
  for (let row = 0; row < 16; row += 1) for (let column = 0; column < 16; column += 1) context.fillRect(column * 32 + 14, row * 32 + 14, 3, 3)
  context.globalAlpha = 1
  context.globalCompositeOperation = 'source-over'
}

const SCENES = [planet, waves, moon, fireworks, rings]

// Image de la scène à l'instant `t` (secondes), fondue avec la suivante en fin de scène. `spare` : second canevas, où la
// scène suivante est peinte avant d'être fondue (chaque scène règle son propre `globalAlpha`).
function paint(half, spare, t) {
  const index = Math.floor(t / SCENE)
  const local = t - index * SCENE
  SCENES[index % SCENES.length](half, t)
  const into = local - (SCENE - FADE)
  if (into > 0) {
    SCENES[(index + 1) % SCENES.length](spare.getContext('2d'), t)
    half.globalAlpha = into / FADE
    half.drawImage(spare, 0, 0)
    half.globalAlpha = 1
  }
  // Haut et bas assombris : l'image se pince aux pôles, et la boule y rejoint sa structure.
  for (const [from, to, alpha] of [[0, 0.16, 0.88], [0.84, 1, 0.92]]) {
    const dark = half.createLinearGradient(0, from * SIZE, 0, to * SIZE)
    dark.addColorStop(from === 0 ? 0 : 1, `rgba(0,0,0,${alpha})`)
    dark.addColorStop(from === 0 ? 1 : 0, 'rgba(0,0,0,0)')
    half.fillStyle = dark
    half.fillRect(0, from * SIZE, SIZE, (to - from) * SIZE)
  }
}

// `centre` : { x, y, z } du centre de la boule dans le monde (pour ne redessiner que de près). Renvoie la matière et la
// fonction à appeler à chaque image avec la caméra.
export function createLedScreen(THREE, resources, centre) {
  const halfCanvas = document.createElement('canvas')
  halfCanvas.width = halfCanvas.height = SIZE
  const half = halfCanvas.getContext('2d')
  const spare = document.createElement('canvas')
  spare.width = spare.height = SIZE
  const canvas = document.createElement('canvas')
  canvas.width = SIZE * 2
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  const draw = (t) => {
    paint(half, spare, t)
    context.drawImage(halfCanvas, 0, 0)
    context.drawImage(halfCanvas, SIZE, 0)
  }
  const first = clock()
  draw(first)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
  resources.push(texture, material)
  const calm = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let last = first
  return {
    material,
    update(camera) {
      if (calm) return
      const now = clock()
      if (Math.abs(now - last) < FRAME) return
      const dx = camera.position.x - centre.x
      const dy = camera.position.y - centre.y
      const dz = camera.position.z - centre.z
      if (dx * dx + dy * dy + dz * dz > RANGE * RANGE) return
      last = now
      draw(now)
      texture.needsUpdate = true
    },
  }
}
