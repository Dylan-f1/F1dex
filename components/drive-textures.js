// Matières du décor de conduite, dessinées sur des canevas au moment de construire la piste (aucun fichier à
// télécharger). Les textures répétées se raccordent sans couture.

import { createNoise, fbm, seededRandom } from '@/lib/noise'

const ANISOTROPY = 8 // netteté du sol vu en rasant (plafonné par la carte graphique)
const SLICE_ROWS = 8 // lignes peintes par tranche
// Les dessins sont gardés d'un circuit à l'autre : les recalculer prendrait plusieurs dixièmes de seconde.
const drawings = new Map()

// Canevas et suite des tranches de son dessin. `draw` peut être un générateur : chaque `yield` rend la main, ce qui
// permet de préparer le dessin au repos sans figer la page.
function drawing(name, width, height, draw) {
  if (!drawings.has(name)) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const steps = (function* () {
      const slices = draw(canvas.getContext('2d'), width, height)
      if (slices) yield* slices
    })()
    drawings.set(name, { canvas, steps })
  }
  return drawings.get(name)
}

function toTexture(THREE, { canvas, steps }, { repeat = true } = {}) {
  while (!steps.next().done) continue // termine ce qui n'a pas été préparé
  const texture = new THREE.CanvasTexture(canvas)
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
  }
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = ANISOTROPY
  return texture
}

const canvasTexture = (THREE, name, width, height, draw, options) => toTexture(THREE, drawing(name, width, height, draw), options)

// Remplit le canevas pixel par pixel : `colourAt(u, v)` (u, v dans [0, 1[) renvoie [r, g, b].
function* paintPixels(context, width, height, colourAt) {
  const image = context.createImageData(width, height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const colour = colourAt(x / width, y / height)
      const at = (y * width + x) * 4
      image.data[at] = colour[0]
      image.data[at + 1] = colour[1]
      image.data[at + 2] = colour[2]
      image.data[at + 3] = 255
    }
    if (y % SLICE_ROWS === SLICE_ROWS - 1) yield
  }
  context.putImageData(image, 0, 0)
}

// Dessine un élément aux neuf positions voisines : ce qui dépasse d'un bord revient de l'autre.
function tiled(size, draw) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy)
}

function asphalt() {
  const noise = createNoise('asphalte')
  const random = seededRandom('granulats')
  return drawing('asphalte', 512, 512, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 6, v * 6, 4, 6)
      const grain = noise(u * 256, v * 256, 256)
      const value = 66 + (patch - 0.5) * 22 + (grain - 0.5) * 30
      return [value, value + 1, value + 4]
    })
    for (let stone = 0; stone < 5200; stone += 1) {
      const light = 55 + random() * 90
      context.fillStyle = `rgb(${light},${light},${light + 3})`
      context.fillRect(random() * width, random() * height, 1 + random() * 1.6, 1 + random() * 1.6)
      if (stone % 1000 === 999) yield
    }
  })
}

function grass() {
  const noise = createNoise('herbe')
  const random = seededRandom('brins')
  return drawing('herbe', 512, 512, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 5, v * 5, 4, 5)
      const grain = noise(u * 160, v * 160, 160)
      const shade = 0.78 + patch * 0.32 + (grain - 0.5) * 0.28
      return [78 * shade, 112 * shade, 46 * shade]
    })
    context.lineWidth = 1.4
    for (let blade = 0; blade < 5000; blade += 1) {
      const x = random() * width
      const y = random() * height
      const dx = (random() - 0.5) * 5
      const dy = -3 - random() * 6
      const tone = random()
      context.strokeStyle = tone > 0.82 ? 'rgba(168,168,92,0.55)' : tone > 0.4 ? 'rgba(112,150,62,0.6)' : 'rgba(46,76,30,0.6)'
      tiled(width, (ox, oy) => {
        context.beginPath()
        context.moveTo(x + ox, y + oy)
        context.lineTo(x + ox + dx, y + oy + dy)
        context.stroke()
      })
      if (blade % 200 === 199) yield
    }
  })
}

function gravel() {
  const random = seededRandom('gravier')
  return drawing('gravier', 256, 256, function* (context, width) {
    context.fillStyle = '#9c8d72'
    context.fillRect(0, 0, width, width)
    for (let stone = 0; stone < 2600; stone += 1) {
      const x = random() * width
      const y = random() * width
      const radius = 1.2 + random() * 3.2
      const tone = 0.62 + random() * 0.62
      tiled(width, (ox, oy) => {
        context.fillStyle = 'rgba(52,44,32,0.45)'
        context.beginPath()
        context.arc(x + ox + 1.2, y + oy + 1.4, radius, 0, Math.PI * 2)
        context.fill()
        context.fillStyle = `rgb(${172 * tone},${156 * tone},${126 * tone})`
        context.beginPath()
        context.arc(x + ox, y + oy, radius, 0, Math.PI * 2)
        context.fill()
      })
      if (stone % 100 === 99) yield
    }
  })
}

function concrete() {
  const noise = createNoise('beton')
  return drawing('beton', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 4, v * 4, 5, 4)
      const grain = noise(u * 128, v * 128, 128)
      const value = 214 + (patch - 0.5) * 60 + (grain - 0.5) * 24
      return [value, value - 2, value - 7]
    })
    context.fillStyle = 'rgba(60,60,60,0.28)'
    context.fillRect(0, 0, width, 2)
    context.fillRect(0, 0, 2, height)
  })
}

// Mur de soutènement en pierre de taille (Monaco) : quatre assises de blocs clairs décalés, joints sombres, grain.
// Répété tous les 3 m : une assise fait donc environ 0,75 m.
function masonry() {
  const noise = createNoise('pierre')
  const random = seededRandom('pierre-blocs')
  const courses = 4
  const blocks = Array.from({ length: courses }, () => {
    const count = 2 + Math.floor(random() * 2)
    return { count, shift: random(), tones: Array.from({ length: count + 1 }, () => random()) }
  })
  return drawing('pierre', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const course = Math.min(courses - 1, Math.floor(v * courses))
      const row = blocks[course]
      const along = (((u + row.shift / row.count) % 1) + 1) % 1
      const block = Math.floor(along * row.count)
      const edgeU = Math.min(along * row.count - block, block + 1 - along * row.count)
      const edgeV = Math.min(v * courses - course, course + 1 - v * courses)
      const joint = Math.min(edgeU / row.count * 12, edgeV * 12) < 0.22 ? 1 : 0
      const tone = 0.82 + row.tones[block] * 0.2 + (fbm(noise, u * 6, v * 6, 4, 6) - 0.5) * 0.2 + (noise(u * 160, v * 160, 160) - 0.5) * 0.08
      const value = joint ? 118 : 218 * tone
      return [value, value - 4, value - 14]
    })
  })
}

// Bouquet de feuilles sur fond transparent : plusieurs de ces plans, orientés au hasard, font un feuillage.
function leaves() {
  const random = seededRandom('feuilles')
  return drawing(
    'feuilles',
    256,
    256,
    (context, size) => {
      for (let leaf = 0; leaf < 330; leaf += 1) {
        const angle = random() * Math.PI * 2
        const distance = Math.sqrt(random()) * size * 0.42
        const light = random()
        context.fillStyle = `rgb(${44 + light * 74},${74 + light * 86},${24 + light * 40})`
        context.beginPath()
        context.ellipse(size / 2 + Math.cos(angle) * distance, size / 2 + Math.sin(angle) * distance, 7 + random() * 8, 3.5 + random() * 4, random() * Math.PI, 0, Math.PI * 2)
        context.fill()
      }
    },
  )
}

// Rameau de résineux : une tige et ses aiguilles, pointe vers la droite.
function needles() {
  const random = seededRandom('aiguilles')
  return drawing(
    'aiguilles',
    256,
    256,
    (context, size) => {
      context.lineCap = 'round'
      for (let needle = 0; needle < 620; needle += 1) {
        const along = random()
        const x = 6 + along * (size - 30)
        const spread = (1 - along * 0.75) * size * 0.34
        const y = size / 2 + (random() - 0.5) * spread
        const side = y < size / 2 ? -1 : 1
        const reach = 10 + (1 - along) * 34 * random() + 8
        const light = random()
        context.strokeStyle = `rgb(${24 + light * 46},${54 + light * 64},${30 + light * 36})`
        context.lineWidth = 2.2 + random() * 2
        context.beginPath()
        context.moveTo(x, y)
        context.lineTo(x + reach * 0.7, y + side * reach * (0.4 + random() * 0.55))
        context.stroke()
      }
      context.strokeStyle = '#3a2a1c'
      context.lineWidth = 5
      context.beginPath()
      context.moveTo(0, size / 2)
      context.lineTo(size - 24, size / 2)
      context.stroke()
    },
  )
}

// Grillage : fils en losanges sur fond transparent.
function fence() {
  return drawing('grillage', 128, 128, (context, size) => {
    context.strokeStyle = '#c4ccd4'
    context.lineWidth = 3.2
    for (let offset = -size; offset <= size * 2; offset += 32) {
      context.beginPath()
      context.moveTo(offset, 0)
      context.lineTo(offset + size, size)
      context.moveTo(offset, 0)
      context.lineTo(offset - size, size)
      context.stroke()
    }
  })
}

// Flanc d'une pile de trois pneus.
function tyres() {
  return drawing('pneus', 64, 128, (context, width, height) => {
    for (let tyre = 0; tyre < 3; tyre += 1) {
      const top = (tyre * height) / 3
      const shade = context.createLinearGradient(0, top, 0, top + height / 3)
      shade.addColorStop(0, '#0b0c0e')
      shade.addColorStop(0.28, '#30343a')
      shade.addColorStop(0.55, '#1c1f23')
      shade.addColorStop(1, '#08090a')
      context.fillStyle = shade
      context.fillRect(0, top, width, height / 3)
      context.fillStyle = 'rgba(255,255,255,0.06)'
      for (let groove = 0; groove < width; groove += 8) context.fillRect(groove, top + 14, 3, 16)
    }
  })
}

// Écran de télémétrie vu de loin : courbes et barres sur fond sombre, sans texte (rien à lire, rien d'inventé).
export function pitScreenTexture(THREE) {
  return canvasTexture(
    THREE,
    'ecran-stands',
    256,
    150,
    (context, width, height) => {
      context.fillStyle = '#0a0f18'
      context.fillRect(0, 0, width, height)
      context.strokeStyle = '#1e2a3d'
      context.lineWidth = 1
      for (let y = 18; y < height; y += 22) {
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(width, y)
        context.stroke()
      }
      ;[
        ['#5fd0ff', 30, 17, 0.11],
        ['#ffd100', 64, 12, 0.07],
        ['#f2f4f8', 92, 9, 0.16],
      ].forEach(([colour, base, swing, pace], trace) => {
        context.strokeStyle = colour
        context.lineWidth = 2.5
        context.beginPath()
        for (let x = 6; x <= width - 6; x += 4) {
          const y = base + Math.sin(x * pace + trace * 2) * swing * Math.cos(x * 0.023 + trace)
          if (x === 6) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.stroke()
      })
      for (let bar = 0; bar < 14; bar += 1) {
        const level = 8 + ((bar * 37) % 26)
        context.fillStyle = bar % 5 === 3 ? '#b138dd' : '#3d6ea8'
        context.fillRect(8 + bar * 17.5, height - 6 - level, 11, level)
      }
    },
    { repeat: false },
  )
}

// Panneau de la voie des stands : une ou deux lignes en gros, blanc sur fond sombre.
export function pitSignTexture(THREE, name, lines) {
  return canvasTexture(
    THREE,
    `stands-${name}-${lines.join('')}`,
    384,
    256,
    (context, width, height) => {
      context.fillStyle = '#111317'
      context.fillRect(0, 0, width, height)
      context.strokeStyle = '#f4f5f6'
      context.lineWidth = 12
      context.strokeRect(10, 10, width - 20, height - 20)
      context.fillStyle = '#f4f5f6'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      lines.forEach((text, line) => {
        context.font = `bold ${line === 0 ? 108 : 92}px "Arial Narrow", Arial, sans-serif`
        context.fillText(text, width / 2, (height * (line + 0.5 + (line ? -0.08 : 0.08))) / lines.length)
      })
    },
    { repeat: false },
  )
}

// Panneau de freinage : la distance en gros chiffres, barres rouges au-dessus.
export function boardTexture(THREE, bars, distance) {
  return canvasTexture(
    THREE,
    `panneau-${bars}`,
    256,
    224,
    (context, width, height) => {
      context.fillStyle = '#f4f5f6'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#da291c'
      for (let bar = 0; bar < bars; bar += 1) context.fillRect(width / 2 + (bar - (bars - 1) / 2) * 46 - 13, 18, 26, 70)
      context.fillStyle = '#111317'
      context.font = 'bold 104px "Arial Narrow", Arial, sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(String(distance), width / 2, 156)
      context.strokeStyle = '#111317'
      context.lineWidth = 8
      context.strokeRect(4, 4, width - 8, height - 8)
    },
    { repeat: false },
  )
}

// Panneau publicitaire : un emplacement de lib/ad-slots.js, texte empilé sur aplat, un filet d'accent au bas.
// `format` : suffixe du nom (un même emplacement sert à plusieurs formats), `width` : largeur du canevas en pixels.
export function adTexture(THREE, slot, ratio = 0.6, { format = '', width = 384 } = {}) {
  const height = Math.max(32, Math.round(width * ratio))
  return canvasTexture(
    THREE,
    `pub-${slot.id}${format}`,
    width,
    height,
    (context) => {
      context.fillStyle = slot.background
      context.fillRect(0, 0, width, height)
      const band = Math.max(4, Math.round(height * 0.06)) // 14 px pour un panneau de glissière, comme avant
      context.fillStyle = slot.accent
      context.fillRect(0, height - band, width, band)
      context.fillStyle = slot.colour
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      // Taille réglée sur la largeur mesurée : la police de secours (Arial) est plus large qu'Arial Narrow.
      context.font = 'bold 100px "Arial Narrow", Arial, sans-serif'
      const widest = Math.max(...slot.lines.map((line) => context.measureText(line).width))
      const size = Math.min((88 * width) / 384, ((height - band) / slot.lines.length) * 0.82, (100 * (width - 48)) / widest)
      context.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`
      slot.lines.forEach((line, at) => context.fillText(line, width / 2, ((height - band) * (at + 0.5)) / slot.lines.length))
    },
    { repeat: false },
  )
}

// Damier de la ligne d'arrivée : `columns` cases en travers, deux rangées.
export function checkerTexture(THREE, columns) {
  const texture = canvasTexture(
    THREE,
    `damier-${columns}`,
    columns * 16,
    32,
    (context) => {
      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < 2; row += 1) {
          context.fillStyle = (column + row) % 2 ? '#16181c' : '#e9ebee'
          context.fillRect(column * 16, row * 16, 16, 16)
        }
      }
    },
    { repeat: false },
  )
  texture.magFilter = THREE.NearestFilter
  return texture
}

// Assombrissement doux sous la voiture : sans lui, elle semble flotter quand le soleil est devant elle.
function contact() {
  return drawing(
    'contact',
    256,
    128,
    (context, width, height) => {
      // Noir dont l’opacité s’efface vers les bords, plus vite en travers qu’en long.
      const image = context.createImageData(width, height)
      const fade = (value, soft) => {
        const t = Math.max(0, Math.min(1, (1 - Math.abs(value * 2 - 1)) / soft))
        return t * t * (3 - 2 * t)
      }
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) image.data[(y * width + x) * 4 + 3] = 255 * fade((x + 0.5) / width, 0.34) * fade((y + 0.5) / height, 0.55)
      }
      context.putImageData(image, 0, 0)
    },
  )
}

// Une travée d'étage d'un immeuble de rue (3,2 m sur 3,2 m) : enduit clair, fenêtre à volets, appui de pierre. L'enduit
// est presque blanc : la couleur de chaque immeuble vient de la couleur des sommets, les volets en sont la version sombre.
function facade() {
  const noise = createNoise('enduit')
  return drawing('facade', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 3, v * 3, 4, 3)
      const grain = noise(u * 128, v * 128, 128)
      // Un peu plus sombre sous l'appui et vers le bas de la travée : l'eau a coulé.
      const value = 236 + (patch - 0.5) * 26 + (grain - 0.5) * 12 - v * 10
      return [value, value - 1, value - 4]
    })
    // Corniche de l'étage.
    context.fillStyle = 'rgba(70,60,48,0.22)'
    context.fillRect(0, height - 6, width, 6)
    context.fillStyle = 'rgba(255,255,255,0.35)'
    context.fillRect(0, 0, width, 3)
    // Volets : deux battants à lames, dans la teinte de l'enduit assombrie.
    for (const x of [46, 178]) {
      context.fillStyle = 'rgba(40,36,30,0.58)'
      context.fillRect(x, 44, 32, 150)
      context.strokeStyle = 'rgba(255,255,255,0.18)'
      context.lineWidth = 1.2
      for (let slat = 50; slat < 192; slat += 7) {
        context.beginPath()
        context.moveTo(x + 2, slat)
        context.lineTo(x + 30, slat)
        context.stroke()
      }
    }
    // Fenêtre : cadre, vitre qui reflète le ciel, croisillon.
    context.fillStyle = '#f2eee4'
    context.fillRect(80, 38, 96, 160)
    const glass = context.createLinearGradient(0, 46, 0, 190)
    glass.addColorStop(0, '#5e7487')
    glass.addColorStop(1, '#222d38')
    context.fillStyle = glass
    context.fillRect(88, 46, 80, 144)
    context.fillStyle = 'rgba(255,255,255,0.14)'
    context.beginPath()
    context.moveTo(88, 46)
    context.lineTo(128, 46)
    context.lineTo(88, 120)
    context.fill()
    context.fillStyle = '#f2eee4'
    context.fillRect(124, 46, 8, 144)
    context.fillRect(88, 106, 80, 7)
    // Appui de pierre et son ombre.
    context.fillStyle = '#cfc9ba'
    context.fillRect(72, 198, 112, 10)
    context.fillStyle = 'rgba(40,34,26,0.3)'
    context.fillRect(72, 208, 112, 6)
  })
}

// Rez-de-chaussée : soubassement de pierre et grande ouverture voûtée (porte, vitrine ou arcade).
function shop() {
  const noise = createNoise('soubassement')
  return drawing('rez', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 3, v * 3, 4, 3)
      const grain = noise(u * 128, v * 128, 128)
      const value = 214 + (patch - 0.5) * 30 + (grain - 0.5) * 14
      return [value, value - 2, value - 7]
    })
    context.fillStyle = 'rgba(60,50,40,0.16)'
    for (let course = 32; course < height; course += 32) context.fillRect(0, course, width, 2)
    context.fillStyle = '#f2eee4'
    context.beginPath()
    context.moveTo(40, 256)
    context.lineTo(40, 96)
    context.arc(128, 96, 88, Math.PI, 0)
    context.lineTo(216, 256)
    context.fill()
    context.fillStyle = '#2a2622'
    context.beginPath()
    context.moveTo(52, 256)
    context.lineTo(52, 98)
    context.arc(128, 98, 76, Math.PI, 0)
    context.lineTo(204, 256)
    context.fill()
    const light = context.createLinearGradient(0, 120, 0, 256)
    light.addColorStop(0, 'rgba(214,170,98,0)')
    light.addColorStop(1, 'rgba(214,170,98,0.5)')
    context.fillStyle = light
    context.fillRect(60, 120, 136, 136)
    context.fillStyle = 'rgba(40,34,26,0.3)'
    context.fillRect(0, 0, width, 5)
  })
}

// Une travée d'étage d'une tour (3,2 m sur 3,2 m) : mur-rideau, vitrage qui reflète le ciel entre de fins meneaux, allège
// opaque en bas. Clair : la teinte de chaque tour vient de la couleur des sommets (verre teinté). Dessin de Claude.
function tower() {
  return drawing('tour', 256, 256, function* (context, width, height) {
    const glass = context.createLinearGradient(0, 0, 0, height)
    glass.addColorStop(0, '#b9c6cf')
    glass.addColorStop(0.75, '#6f7f8b')
    glass.addColorStop(1, '#5d6b75')
    context.fillStyle = glass
    context.fillRect(0, 0, width, height)
    yield
    context.fillStyle = 'rgba(255,255,255,0.12)' // reflet en biais
    context.beginPath()
    context.moveTo(0, 150)
    context.lineTo(150, 0)
    context.lineTo(210, 0)
    context.lineTo(0, 210)
    context.fill()
    context.fillStyle = '#e8eaea' // allège et nez de dalle
    context.fillRect(0, 206, width, 50)
    context.fillStyle = 'rgba(0,0,0,0.18)'
    context.fillRect(0, 206, width, 3)
    context.fillStyle = '#dfe2e3' // meneaux
    for (const x of [0, 126, 252]) context.fillRect(x - 2, 0, 6, height)
  })
}

const once = { repeat: false }
export const asphaltTexture = (THREE) => toTexture(THREE, asphalt())
export const grassTexture = (THREE) => toTexture(THREE, grass())
export const gravelTexture = (THREE) => toTexture(THREE, gravel())
export const concreteTexture = (THREE) => toTexture(THREE, concrete())
export const masonryTexture = (THREE) => toTexture(THREE, masonry())
export const leafTexture = (THREE) => toTexture(THREE, leaves(), once)
export const needleTexture = (THREE) => toTexture(THREE, needles(), once)
export const fenceTexture = (THREE) => toTexture(THREE, fence())
export const tyreStackTexture = (THREE) => toTexture(THREE, tyres())
export const contactTexture = (THREE) => toTexture(THREE, contact(), once)
// Eau du port : bleu-vert profond, rides douces et quelques éclats clairs. Répétée tous les 30 m environ.
function water() {
  const noise = createNoise('eau')
  return drawing('eau', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const warp = fbm(noise, u * 3 + 5, v * 3 + 9, 3, 3)
      const ripple = fbm(noise, u * 8 + warp * 8, v * 14 + warp * 8, 4, 8)
      const glint = Math.max(0, ripple - 0.6) * 2.6
      return [34 + ripple * 34 + glint * 90, 98 + ripple * 52 + glint * 80, 124 + ripple * 48 + glint * 60]
    })
  })
}
export const waterTexture = (THREE) => toTexture(THREE, water())
export const facadeTexture = (THREE) => toTexture(THREE, facade())
export const shopTexture = (THREE) => toTexture(THREE, shop())
export const towerTexture = (THREE) => toTexture(THREE, tower())

// Préparation au repos de ces dessins, tranche par tranche : le premier « Conduire » n'a plus à les peindre.
export function* textureWarmUps() {
  for (const make of [asphalt, grass, gravel, concrete, masonry, leaves, needles, fence, tyres, contact, facade, shop, tower, water]) {
    yield* make().steps
    yield
  }
}
