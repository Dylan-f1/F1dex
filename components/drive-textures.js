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

// Nom du dessin d'un canevas (null s'il ne vient pas d'ici) : le dessin en Rust reconnaît ainsi les matières (lib/rendu-scene.js).
export function drawingName(canvas) {
  for (const [name, made] of drawings) if (made.canvas === canvas) return name
  return null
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
      // Plages jaunies (herbe sèche, piétinée) et plages plus sombres (trèfle, herbe drue), à deux échelles.
      const dry = Math.max(0, fbm(noise, u * 3 + 11, v * 3 + 4, 3, 3) - 0.56) * 3.2
      const lush = Math.max(0, 0.42 - fbm(noise, u * 9 + 2, v * 9 + 7, 2, 9)) * 2.4
      return [(78 + dry * 70 - lush * 20) * shade, (112 + dry * 38 - lush * 12) * shade, (46 + dry * 26 - lush * 16) * shade]
    })
    // Terre à nu et petits cailloux entre les touffes.
    for (let speck = 0; speck < 900; speck += 1) {
      const x = random() * width
      const y = random() * height
      context.fillStyle = random() < 0.7 ? 'rgba(98,78,52,0.5)' : 'rgba(170,162,140,0.55)'
      tiled(width, (ox, oy) => context.fillRect(x + ox, y + oy, 1.5 + random() * 2, 1.5 + random() * 2))
      if (speck % 300 === 299) yield
    }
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

// Carrelage du tunnel de Monaco (paroi côté terre) : carreaux de 30 × 15 cm (4 × 8 par répétition de 1,2 m), joints
// gris, un ton par carreau, quelques carreaux plus sombres ou fendus, et la crasse grasse des pots d'échappement qui
// voile le tout. Blanc cassé : la teinte vient de la couleur des sommets (TUNNEL.gallery.tile).
function tunnelTiles() {
  const noise = createNoise('carrelage')
  const random = seededRandom('carrelage-pose')
  const across = 4
  const down = 8
  const tones = Array.from({ length: across * down }, () => (random() < 0.08 ? -0.6 - random() * 0.4 : random() - 0.5))
  const cracked = tones.map(() => random() < 0.06)
  return drawing('carrelage', 512, 512, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const cu = u * across
      const cv = v * down
      const column = Math.floor(cu)
      const row = Math.floor(cv)
      const eu = cu - column
      const ev = cv - row
      const joint = eu < 0.03 || eu > 0.97 || ev < 0.05 || ev > 0.95
      const tone = tones[row * across + column]
      const grime = fbm(noise, u * 3, v * 3, 4, 3)
      const grain = noise(u * 256, v * 256, 256)
      // Reflet du vernis, plus clair au milieu du carreau.
      const glaze = (1 - Math.abs(eu - 0.5) * 2) * (1 - Math.abs(ev - 0.5) * 2) * 10
      const value = 238 + tone * 16 + glaze - Math.max(0, grime - 0.45) * 90 + (grain - 0.5) * 8
      return joint ? [value - 80, value - 80, value - 78] : [value, value - 2, value - 6]
    })
    context.strokeStyle = 'rgba(70,64,56,0.55)'
    context.lineWidth = 1.2
    tones.forEach((_, at) => {
      if (!cracked[at]) return
      const x = (at % across) * (width / across)
      const y = Math.floor(at / across) * (height / down)
      context.beginPath()
      context.moveTo(x + random() * 30, y)
      context.lineTo(x + 40 + random() * 40, y + 30 + random() * 30)
      context.lineTo(x + 70 + random() * 50, y + height / down)
      context.stroke()
    })
  })
}

// Béton du tunnel (plafond, coque, piliers) : joints de coffrage tous les 1,5 m, plaques de suie plus denses par
// endroits, coulures d'eau. Répété tous les 6 m.
function tunnelConcrete() {
  const noise = createNoise('beton-tunnel')
  const random = seededRandom('beton-tunnel-coulures')
  return drawing('beton-tunnel', 512, 512, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 4, v * 4, 5, 4)
      const soot = fbm(noise, u * 2 + 9.1, v * 2 + 3.7, 4, 2)
      const grain = noise(u * 256, v * 256, 256)
      const value = 205 + (patch - 0.5) * 50 + (grain - 0.5) * 22 - Math.max(0, soot - 0.42) * 170
      return [value, value - 3, value - 8]
    })
    context.fillStyle = 'rgba(40,38,36,0.45)'
    for (let k = 0; k < 4; k += 1) context.fillRect((k * width) / 4, 0, 2, height)
    context.fillRect(0, 0, width, 2)
    context.fillRect(0, height / 2, width, 1)
    // Coulures qui partent des joints.
    for (let k = 0; k < 14; k += 1) {
      const x = Math.floor(random() * 4) * (width / 4) + 3 + random() * 10
      const top = random() * height
      const fade = context.createLinearGradient(0, top, 0, top + 60 + random() * 120)
      fade.addColorStop(0, 'rgba(48,44,38,0.35)')
      fade.addColorStop(1, 'rgba(48,44,38,0)')
      context.fillStyle = fade
      context.fillRect(x, top, 3 + random() * 6, 180)
    }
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


// Mur de bord de piste en béton (villes, 2026-12-15) : une longueur de 5 m sur 1,25 m de haut (deux blocs de 2,5 m, joint
// au milieu et à la fin), béton clair et grenu, bas sali par la poussière et la gomme, traces de pneus et rayures,
// couvre-joint en haut. Presque blanc : le rouge et le blanc de la peinture viennent de la couleur des sommets, la saleté
// reste sombre par-dessus (une peinture neuve est trop propre). Dessin de Claude.
function barrier() {
  const noise = createNoise('mur-beton')
  const random = seededRandom('mur-beton-traces')
  return drawing('mur-beton', 1024, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 16, v * 4, 4, 16)
      const grain = noise(u * 512, v * 128, 512)
      const dirt = Math.pow(Math.max(0, v - 0.62) / 0.38, 1.6) // v : 0 en haut du canevas, 1 au pied du mur // poussière et gomme projetées par les roues
      const value = 246 + (patch - 0.5) * 26 + (grain - 0.5) * 16 - dirt * 62
      return [value, value - 1, value - 3]
    })
    // Joints entre blocs : un bloc fait 2,5 m, donc un joint à 0 et un au milieu.
    for (const x of [0, width / 2]) {
      context.fillStyle = 'rgba(30,28,26,0.55)'
      context.fillRect(x - 2, 0, 4, height)
      context.fillStyle = 'rgba(255,255,255,0.22)'
      context.fillRect(x + 2, 0, 2, height)
    }
    yield
    // Couvre-joint : liseré sombre sous le sommet, bord clair.
    context.fillStyle = 'rgba(40,38,34,0.3)'
    context.fillRect(0, 26, width, 3)
    context.fillStyle = 'rgba(255,255,255,0.3)'
    context.fillRect(0, 0, width, 5)
    // Traces de pneus : rayures noires et obliques, plus denses près du pied.
    for (let mark = 0; mark < 26; mark += 1) {
      const x = random() * width
      const y = height * (0.42 + random() * 0.5)
      const run = 26 + random() * 120
      context.strokeStyle = `rgba(18,16,16,${0.16 + random() * 0.3})`
      context.lineWidth = 2 + random() * 6
      context.beginPath()
      context.moveTo(x, y)
      context.lineTo(x + run, y - run * (0.02 + random() * 0.14))
      context.stroke()
    }
    yield
    // Rayures claires (frottements) et éclats.
    for (let scratch = 0; scratch < 40; scratch += 1) {
      const x = random() * width
      const y = random() * height * 0.9
      context.strokeStyle = `rgba(120,118,112,${0.2 + random() * 0.25})`
      context.lineWidth = 1 + random() * 1.4
      context.beginPath()
      context.moveTo(x, y)
      context.lineTo(x + 8 + random() * 40, y + (random() - 0.5) * 8)
      context.stroke()
    }
    // Quelques coulures d'eau sous le sommet.
    for (let drip = 0; drip < 18; drip += 1) {
      const x = random() * width
      const long = 14 + random() * 70
      const streak = context.createLinearGradient(0, 30, 0, 30 + long)
      streak.addColorStop(0, 'rgba(70,64,56,0.22)')
      streak.addColorStop(1, 'rgba(70,64,56,0)')
      context.fillStyle = streak
      context.fillRect(x, 30, 2 + random() * 3, long)
    }
  })
}

// Une travée d'étage en pierre (3,2 m sur 3,2 m) : pierre claire ou granit à assises régulières, haute fenêtre étroite sans
// volets dans un encadrement saillant (linteau, appui), corniche en haut de la travée. Presque blanche : la teinte de
// chaque immeuble vient de la couleur des sommets (pierre miel, crème, gris). Façade « pierre et hautes fenêtres » de
// Singapour et de Bakou (choix de Dylan du 2026-12-15). Dessin de Claude.
function stoneFacade() {
  const noise = createNoise('pierre-facade')
  const random = seededRandom('pierre-facade-blocs')
  const courses = 8 // assises de 0,4 m
  const tones = Array.from({ length: courses * 3 }, () => random())
  return drawing('pierre-facade', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const course = Math.floor(v * courses)
      const edge = Math.abs((v * courses) % 1)
      const shift = (course % 2) * 0.5
      const blockU = (((u * 2 + shift) % 1) + 1) % 1
      const joint = edge < 0.05 || blockU < 0.025 || blockU > 0.975
      const block = tones[(course * 3 + Math.floor(u * 2 + shift)) % tones.length]
      const patch = fbm(noise, u * 4, v * 4, 4, 4)
      const grain = noise(u * 128, v * 128, 128)
      const value = 232 + (block - 0.5) * 22 + (patch - 0.5) * 20 + (grain - 0.5) * 14 - v * 8
      const shade = joint ? value - 46 : value
      return [shade, shade - 2, shade - 6]
    })
    yield
    // Corniche : moulure saillante en haut de la travée (clair dessus, ombre dessous).
    context.fillStyle = 'rgba(255,255,255,0.5)'
    context.fillRect(0, 0, width, 5)
    context.fillStyle = 'rgba(250,246,238,0.96)'
    context.fillRect(0, 5, width, 14)
    context.fillStyle = 'rgba(40,34,26,0.34)'
    context.fillRect(0, 19, width, 8)
    context.fillStyle = 'rgba(40,34,26,0.14)'
    context.fillRect(0, 27, width, 6)
    // Encadrement : montants et linteau saillants, un peu plus clairs, avec leur ombre à droite et dessous.
    const frame = { x: 94, y: 56, w: 68, h: 150 }
    context.fillStyle = 'rgba(40,34,26,0.3)'
    context.fillRect(frame.x - 8 + 5, frame.y - 10 + 5, frame.w + 16, frame.h + 24)
    context.fillStyle = '#f1ece1'
    context.fillRect(frame.x - 8, frame.y - 10, frame.w + 16, frame.h + 24)
    // Vitrage : haute fenêtre, ciel reflété en haut, sombre en bas, un meneau et une traverse haute.
    const glass = context.createLinearGradient(0, frame.y, 0, frame.y + frame.h)
    glass.addColorStop(0, '#68798a')
    glass.addColorStop(1, '#1f2832')
    context.fillStyle = glass
    context.fillRect(frame.x, frame.y, frame.w, frame.h)
    context.fillStyle = 'rgba(255,255,255,0.13)'
    context.beginPath()
    context.moveTo(frame.x, frame.y)
    context.lineTo(frame.x + frame.w * 0.7, frame.y)
    context.lineTo(frame.x, frame.y + frame.h * 0.5)
    context.fill()
    context.fillStyle = '#ece7da'
    context.fillRect(frame.x + frame.w / 2 - 2, frame.y, 4, frame.h)
    context.fillRect(frame.x, frame.y + frame.h * 0.24, frame.w, 4)
    // Appui saillant et son ombre.
    context.fillStyle = '#e3ddcd'
    context.fillRect(frame.x - 12, frame.y + frame.h + 14, frame.w + 24, 8)
    context.fillStyle = 'rgba(40,34,26,0.32)'
    context.fillRect(frame.x - 12, frame.y + frame.h + 22, frame.w + 24, 6)
  })
}

// Rez-de-chaussée en pierre : soubassement à bossages (joints creusés), haute vitrine rectangulaire à linteau et
// entablement, sans arcade. Même teinte par les sommets que la travée. Dessin de Claude.
function stoneShop() {
  const noise = createNoise('pierre-rez')
  return drawing('pierre-rez', 256, 256, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const course = Math.floor(v * 6)
      const edge = (v * 6) % 1
      const patch = fbm(noise, u * 4, v * 4, 4, 4)
      const grain = noise(u * 128, v * 128, 128)
      const value = 224 + (patch - 0.5) * 24 + (grain - 0.5) * 14 - (course % 2) * 4
      return [edge < 0.07 ? value - 52 : value, edge < 0.07 ? value - 54 : value - 2, edge < 0.07 ? value - 58 : value - 7]
    })
    yield
    context.fillStyle = 'rgba(40,34,26,0.3)'
    context.fillRect(50 + 5, 44 + 5, 164, 212)
    context.fillStyle = '#f1ece1'
    context.fillRect(46, 40, 164, 216)
    context.fillStyle = '#1f2630'
    context.fillRect(62, 62, 132, 194)
    const light = context.createLinearGradient(0, 100, 0, 256)
    light.addColorStop(0, 'rgba(214,170,98,0)')
    light.addColorStop(1, 'rgba(214,170,98,0.55)')
    context.fillStyle = light
    context.fillRect(62, 100, 132, 156)
    context.fillStyle = '#ece7da'
    context.fillRect(126, 62, 4, 194)
    context.fillStyle = '#e3ddcd'
    context.fillRect(40, 30, 176, 12) // entablement
    context.fillStyle = 'rgba(40,34,26,0.34)'
    context.fillRect(40, 42, 176, 6)
    context.fillStyle = 'rgba(40,34,26,0.3)'
    context.fillRect(0, 0, width, 5)
  })
}

// --- Façades variées des immeubles de ville (2026-12-15, Dylan : « trop lisse, pas représentatif de la réalité ») -----
// Une image de 4 × 4 travées (ATLAS) au lieu d'une travée répétée : chaque fenêtre a ses volets, son rideau, son balcon,
// son climatiseur, ses coulures. La texture est répétée au quart (`repeat` 1/4), comme l'image des fenêtres allumées de
// drive-night.js : les vitres restent aux mêmes places dans chaque travée, donc la nuit tombe toujours sur une vitre.
// Chaque immeuble décale le motif d'un nombre entier de travées (drive-city.js). Dessins de Claude.
const ATLAS = 4
const BAY = 256

// Coulure grise qui descend d'un appui sur `long` px.
function streak(context, x, y, width, long, alpha) {
  const fade = context.createLinearGradient(0, y, 0, y + long)
  fade.addColorStop(0, `rgba(58,52,44,${alpha})`)
  fade.addColorStop(1, 'rgba(58,52,44,0)')
  context.fillStyle = fade
  context.fillRect(x, y, width, long)
}

// Vitre (mêmes places que PANES de drive-night.js) : ciel reflété, ou pièce sombre, ou rideau clair, avec un reflet en biais.
function pane(context, random, x, y, w, h) {
  const kind = random()
  const glass = context.createLinearGradient(0, y, 0, y + h)
  if (kind < 0.45) {
    glass.addColorStop(0, '#6f8597')
    glass.addColorStop(1, '#25303b')
  } else if (kind < 0.75) {
    glass.addColorStop(0, '#3a4148')
    glass.addColorStop(1, '#16191c')
  } else {
    glass.addColorStop(0, '#5a6670')
    glass.addColorStop(1, '#2b3138')
  }
  context.fillStyle = glass
  context.fillRect(x, y, w, h)
  if (kind >= 0.75) {
    // Rideau : voile clair qui descend d'une tringle, plus ou moins tiré.
    const drawn = 0.35 + random() * 0.6
    context.fillStyle = random() < 0.5 ? 'rgba(232,224,206,0.72)' : 'rgba(214,196,168,0.7)'
    context.fillRect(x, y, w * drawn, h)
    context.fillStyle = 'rgba(120,104,84,0.25)'
    for (let fold = x + 6; fold < x + w * drawn; fold += 9) context.fillRect(fold, y, 2, h)
  }
  context.fillStyle = `rgba(255,255,255,${0.06 + random() * 0.12})`
  context.beginPath()
  context.moveTo(x, y)
  context.lineTo(x + w * 0.55, y)
  context.lineTo(x, y + h * 0.5)
  context.fill()
}

// Enduit de toute l'image : grain, plages, et une teinte un peu différente par travée (ravalements faits à des dates
// différentes).
function* plaster(context, size, noise, tones) {
  yield* paintPixels(context, size, size, (u, v) => {
    const cell = tones[Math.floor(v * ATLAS) * ATLAS + Math.floor(u * ATLAS)]
    const patch = fbm(noise, u * 6, v * 6, 3, 6)
    const grain = noise(u * 256, v * 256, 256)
    const value = 234 + (patch - 0.5) * 30 + (grain - 0.5) * 14 + cell * 10
    return [value, value - 1, value - 5]
  })
}

function facadeAtlas() {
  const noise = createNoise('facade-atlas')
  const random = seededRandom('facade-atlas-travees')
  const tones = Array.from({ length: ATLAS * ATLAS }, () => random() - 0.5)
  return drawing('facade-atlas', BAY * ATLAS, BAY * ATLAS, function* (context, size) {
    yield* plaster(context, size, noise, tones)
    for (let row = 0; row < ATLAS; row += 1) {
      for (let column = 0; column < ATLAS; column += 1) {
        const ox = column * BAY
        const oy = row * BAY
        // Corniche de l'étage.
        context.fillStyle = 'rgba(70,60,48,0.24)'
        context.fillRect(ox, oy + BAY - 6, BAY, 6)
        context.fillStyle = 'rgba(255,255,255,0.32)'
        context.fillRect(ox, oy, BAY, 3)
        // Encadrement de pierre ou d'enduit lisse.
        context.fillStyle = '#efe9dc'
        context.fillRect(ox + 80, oy + 38, 96, 160)
        pane(context, random, ox + 88, oy + 46, 80, 144)
        context.fillStyle = '#efe9dc'
        context.fillRect(ox + 124, oy + 46, 8, 144)
        context.fillRect(ox + 88, oy + 106, 80, 7)
        // Volets : ouverts (de part et d'autre), à moitié rabattus (sur le bord de la fenêtre), ou absents.
        const shutters = random()
        const slats = (x, y, w, h) => {
          context.fillStyle = 'rgba(40,36,30,0.6)'
          context.fillRect(x, y, w, h)
          context.strokeStyle = 'rgba(255,255,255,0.16)'
          context.lineWidth = 1.2
          for (let slat = y + 6; slat < y + h - 2; slat += 7) {
            context.beginPath()
            context.moveTo(x + 2, slat)
            context.lineTo(x + w - 2, slat)
            context.stroke()
          }
        }
        if (shutters < 0.55) for (const x of [46, 178]) slats(ox + x, oy + 44, 32, 150)
        else if (shutters < 0.75) {
          slats(ox + 60, oy + 44, 28, 150)
          slats(ox + 168, oy + 44, 28, 150)
        }
        // Appui, et sa coulure sous chaque coin.
        context.fillStyle = '#d2ccbd'
        context.fillRect(ox + 72, oy + 198, 112, 10)
        context.fillStyle = 'rgba(40,34,26,0.32)'
        context.fillRect(ox + 72, oy + 208, 112, 6)
        const dirt = 0.12 + random() * 0.22
        streak(context, ox + 74 + random() * 8, oy + 214, 6 + random() * 6, 30 + random() * 40, dirt)
        streak(context, ox + 166 + random() * 8, oy + 214, 6 + random() * 6, 24 + random() * 40, dirt)
        // Balcon : dalle, garde-corps à barreaux devant le bas de la fenêtre.
        if (random() < 0.32) {
          context.fillStyle = 'rgba(40,34,26,0.35)'
          context.fillRect(ox + 52, oy + 214, 152, 10)
          context.fillStyle = '#e4ded0'
          context.fillRect(ox + 52, oy + 204, 152, 10)
          context.fillStyle = 'rgba(34,32,30,0.85)'
          context.fillRect(ox + 54, oy + 150, 148, 4)
          for (let bar = ox + 58; bar < ox + 200; bar += 9) context.fillRect(bar, oy + 150, 2.4, 54)
          if (random() < 0.5) {
            // Pots de fleurs sur le balcon.
            for (let pot = 0; pot < 3; pot += 1) {
              const px = ox + 64 + random() * 120
              context.fillStyle = '#9a5a3a'
              context.fillRect(px, oy + 188, 14, 16)
              context.fillStyle = random() < 0.5 ? '#4f7a3a' : '#6b8f3c'
              context.beginPath()
              context.arc(px + 7, oy + 184, 10, 0, Math.PI * 2)
              context.fill()
            }
          }
        } else if (random() < 0.3) {
          // Climatiseur sous la fenêtre, sa grille et la trace d'eau de condensation.
          const ax = ox + (random() < 0.5 ? 92 : 128)
          context.fillStyle = 'rgba(30,28,26,0.3)'
          context.fillRect(ax + 3, oy + 218, 40, 26)
          context.fillStyle = '#d9d9d4'
          context.fillRect(ax, oy + 215, 40, 26)
          context.fillStyle = 'rgba(60,60,60,0.55)'
          for (let grille = 0; grille < 5; grille += 1) context.fillRect(ax + 4, oy + 219 + grille * 4, 22, 1.5)
          context.beginPath()
          context.arc(ax + 32, oy + 228, 6, 0, Math.PI * 2)
          context.fill()
          streak(context, ax + 18, oy + 241, 3, 15, 0.35)
        }
      }
      yield
    }
    // Descente d'eau pluviale sur le bord d'une travée sur quatre, de haut en bas.
    for (let column = 0; column < ATLAS; column += 1) {
      if (random() < 0.5) continue
      const x = column * BAY + 6
      context.fillStyle = 'rgba(70,66,60,0.55)'
      context.fillRect(x, 0, 7, size)
      context.fillStyle = 'rgba(255,255,255,0.18)'
      context.fillRect(x + 1, 0, 2, size)
    }
  })
}

// Tour : mur-rideau dont les vitres changent d'une travée à l'autre (stores baissés à des hauteurs différentes, bureaux
// sombres, reflet plus ou moins fort), et quelques panneaux opaques.
function towerAtlas() {
  const random = seededRandom('tour-atlas')
  return drawing('tour-atlas', BAY * ATLAS, BAY * ATLAS, function* (context, size) {
    for (let row = 0; row < ATLAS; row += 1) {
      for (let column = 0; column < ATLAS; column += 1) {
        const ox = column * BAY
        const oy = row * BAY
        for (const [x, y, w, h] of [[4, 0, 120, 204], [130, 0, 120, 204]]) {
          const glass = context.createLinearGradient(0, oy + y, 0, oy + y + h)
          const light = 0.82 + random() * 0.3
          glass.addColorStop(0, `rgb(${185 * light},${198 * light},${207 * light})`)
          glass.addColorStop(0.75, `rgb(${111 * light},${127 * light},${139 * light})`)
          glass.addColorStop(1, `rgb(${93 * light},${107 * light},${117 * light})`)
          context.fillStyle = glass
          context.fillRect(ox + x, oy + y, w, h)
          const blind = random()
          if (blind < 0.45) {
            // Store à lames baissé jusqu'à une hauteur au hasard.
            const down = h * (0.2 + random() * 0.75)
            context.fillStyle = 'rgba(226,224,214,0.62)'
            context.fillRect(ox + x, oy + y, w, down)
            context.fillStyle = 'rgba(120,118,110,0.3)'
            for (let slat = oy + y + 4; slat < oy + y + down; slat += 5) context.fillRect(ox + x, slat, w, 1)
          } else if (blind < 0.6) {
            context.fillStyle = 'rgba(20,26,32,0.4)' // bureau sombre derrière la vitre
            context.fillRect(ox + x, oy + y, w, h)
          }
        }
        context.fillStyle = `rgba(255,255,255,${0.06 + random() * 0.12})` // reflet en biais
        context.beginPath()
        context.moveTo(ox, oy + 150)
        context.lineTo(ox + 150, oy)
        context.lineTo(ox + 210, oy)
        context.lineTo(ox, oy + 210)
        context.fill()
        context.fillStyle = '#e8eaea' // allège et nez de dalle
        context.fillRect(ox, oy + 206, BAY, 50)
        context.fillStyle = 'rgba(0,0,0,0.18)'
        context.fillRect(ox, oy + 206, BAY, 3)
        context.fillStyle = 'rgba(70,74,78,0.22)' // salissure sous le nez de dalle
        context.fillRect(ox, oy + 240, BAY, 16)
        context.fillStyle = '#dfe2e3' // meneaux
        for (const x of [0, 126, 252]) context.fillRect(ox + x - 2, oy, 6, BAY)
      }
      yield
    }
  })
}

// Pierre : assises, hautes fenêtres à encadrement saillant, avec rideaux, balconnets de fer et coulures variés.
function stoneAtlas() {
  const noise = createNoise('pierre-atlas')
  const random = seededRandom('pierre-atlas-travees')
  const courses = 8
  const tones = Array.from({ length: ATLAS * courses * 8 }, () => random())
  return drawing('pierre-atlas', BAY * ATLAS, BAY * ATLAS, function* (context, size) {
    yield* paintPixels(context, size, size, (u, v) => {
      const rows = courses * ATLAS
      const course = Math.floor(v * rows)
      const edge = (v * rows) % 1
      const shift = (course % 2) * 0.5
      const blockU = (((u * 8 + shift) % 1) + 1) % 1
      const joint = edge < 0.05 || blockU < 0.025 || blockU > 0.975
      const block = tones[(course * 8 + Math.floor(u * 8 + shift)) % tones.length]
      const patch = fbm(noise, u * 6, v * 6, 3, 6)
      const grain = noise(u * 256, v * 256, 256)
      const value = 232 + (block - 0.5) * 24 + (patch - 0.5) * 24 + (grain - 0.5) * 14
      const shade = joint ? value - 44 : value
      return [shade, shade - 2, shade - 6]
    })
    for (let row = 0; row < ATLAS; row += 1) {
      for (let column = 0; column < ATLAS; column += 1) {
        const ox = column * BAY
        const oy = row * BAY
        context.fillStyle = 'rgba(255,255,255,0.5)'
        context.fillRect(ox, oy, BAY, 5)
        context.fillStyle = 'rgba(250,246,238,0.96)'
        context.fillRect(ox, oy + 5, BAY, 14)
        context.fillStyle = 'rgba(40,34,26,0.34)'
        context.fillRect(ox, oy + 19, BAY, 8)
        const frame = { x: ox + 94, y: oy + 56, w: 68, h: 150 }
        context.fillStyle = 'rgba(40,34,26,0.3)'
        context.fillRect(frame.x - 3, frame.y - 5, frame.w + 16, frame.h + 24)
        context.fillStyle = '#f1ece1'
        context.fillRect(frame.x - 8, frame.y - 10, frame.w + 16, frame.h + 24)
        pane(context, random, frame.x, frame.y, frame.w, frame.h)
        context.fillStyle = '#ece7da'
        context.fillRect(frame.x + frame.w / 2 - 2, frame.y, 4, frame.h)
        context.fillRect(frame.x, frame.y + frame.h * 0.24, frame.w, 4)
        context.fillStyle = '#e3ddcd'
        context.fillRect(frame.x - 12, frame.y + frame.h + 14, frame.w + 24, 8)
        context.fillStyle = 'rgba(40,34,26,0.32)'
        context.fillRect(frame.x - 12, frame.y + frame.h + 22, frame.w + 24, 6)
        streak(context, frame.x - 10 + random() * 6, frame.y + frame.h + 28, 5 + random() * 5, 14 + random() * 22, 0.12 + random() * 0.2)
        streak(context, frame.x + frame.w + random() * 6, frame.y + frame.h + 28, 5 + random() * 5, 14 + random() * 22, 0.12 + random() * 0.2)
        if (random() < 0.35) {
          // Balconnet de fer forgé devant le bas de la fenêtre.
          context.fillStyle = 'rgba(28,28,30,0.9)'
          context.fillRect(frame.x - 6, frame.y + frame.h - 34, frame.w + 12, 3)
          context.fillRect(frame.x - 6, frame.y + frame.h + 10, frame.w + 12, 3)
          for (let bar = frame.x - 4; bar < frame.x + frame.w + 6; bar += 7) context.fillRect(bar, frame.y + frame.h - 34, 2, 46)
        }
      }
      yield
    }
  })
}

// Rez-de-chaussée : quatre boutiques côte à côte (une par colonne de l'image) : porte voûtée, vitrine sous un store
// rayé, café à grandes baies sous un bandeau sombre, boutique à devanture de bois. Vitrine toujours au même endroit
// (PANES.shop de drive-night.js). Pas de texte ni d'enseigne de marque.
function shopAtlas() {
  const noise = createNoise('rez-atlas')
  const random = seededRandom('rez-atlas-boutiques')
  const awnings = [['#8c2f2a', '#efe6d2'], ['#2f5d46', '#efe6d2'], ['#2d3f66', '#e9e4d6'], ['#a8742c', '#f1ead8']]
  return drawing('rez-atlas', BAY * ATLAS, BAY, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const patch = fbm(noise, u * 12, v * 3, 3, 12)
      const grain = noise(u * 512, v * 128, 512)
      const dirt = Math.pow(Math.max(0, v - 0.8) / 0.2, 2) * 34 // pied du mur sali
      const value = 214 + (patch - 0.5) * 30 + (grain - 0.5) * 14 - dirt
      return [value, value - 2, value - 7]
    })
    for (let column = 0; column < ATLAS; column += 1) {
      const ox = column * BAY
      context.fillStyle = 'rgba(60,50,40,0.16)'
      for (let course = 32; course < height; course += 32) context.fillRect(ox, course, BAY, 2)
      const kind = column
      const glow = () => {
        const light = context.createLinearGradient(0, 120, 0, 256)
        light.addColorStop(0, 'rgba(214,170,98,0)')
        light.addColorStop(1, 'rgba(214,170,98,0.45)')
        context.fillStyle = light
        context.fillRect(ox + 60, 120, 136, 136)
      }
      if (kind === 0) {
        // Porte voûtée (l'ancien rez-de-chaussée).
        context.fillStyle = '#f2eee4'
        context.beginPath()
        context.moveTo(ox + 40, 256)
        context.lineTo(ox + 40, 96)
        context.arc(ox + 128, 96, 88, Math.PI, 0)
        context.lineTo(ox + 216, 256)
        context.fill()
        context.fillStyle = '#2a2622'
        context.beginPath()
        context.moveTo(ox + 52, 256)
        context.lineTo(ox + 52, 98)
        context.arc(ox + 128, 98, 76, Math.PI, 0)
        context.lineTo(ox + 204, 256)
        context.fill()
        glow()
      } else {
        // Devanture : cadre, vitrine, soubassement.
        const wood = kind === 3
        context.fillStyle = wood ? '#4a3424' : '#2c2a28'
        context.fillRect(ox + 36, 70, 184, 186)
        pane(context, random, ox + 60, 120, 136, 112)
        context.fillStyle = wood ? '#5a4030' : '#3a3734'
        context.fillRect(ox + 60, 232, 136, 24)
        context.fillRect(ox + 124, 120, 6, 112)
        glow()
        if (kind === 1) {
          // Store rayé déroulé au-dessus de la vitrine, ombre portée dessous.
          const [dark, light] = awnings[Math.floor(random() * awnings.length)]
          for (let stripe = 0; stripe < 8; stripe += 1) {
            context.fillStyle = stripe % 2 ? light : dark
            context.fillRect(ox + 30 + stripe * 24.5, 78, 24.5, 34)
          }
          context.fillStyle = dark
          for (let scallop = 0; scallop < 8; scallop += 1) {
            context.beginPath()
            context.arc(ox + 42 + scallop * 24.5, 112, 12, 0, Math.PI)
            context.fill()
          }
          context.fillStyle = 'rgba(20,16,12,0.35)'
          context.fillRect(ox + 36, 124, 184, 14)
        } else {
          // Bandeau d'enseigne sans texte.
          context.fillStyle = kind === 2 ? '#1f2a26' : '#6b4a2e'
          context.fillRect(ox + 36, 74, 184, 36)
          context.fillStyle = 'rgba(255,255,255,0.18)'
          context.fillRect(ox + 36, 74, 184, 3)
        }
      }
      context.fillStyle = 'rgba(40,34,26,0.3)'
      context.fillRect(ox, 0, BAY, 5)
      yield
    }
  })
}

// Rez-de-chaussée des grands bâtiments de Monaco (Café de Paris, Hôtel de Paris, hôtels ; 2026-12-16) : socle à bossages
// (joints creusés, un ton par pierre, pied sali) et quatre arcades différentes, une par colonne de l'image : arcade ouverte à
// claveau, porte vitrée à imposte en éventail, baie de café sous un rideau, arcade fermée par une grille de fer. Sans texte
// ni enseigne. Presque blanc : la teinte de chaque bâtiment vient de la couleur des sommets. Dessin de Claude.
function arcadeAtlas() {
  const noise = createNoise('arcade-atlas')
  const random = seededRandom('arcade-atlas-baies')
  const courses = 8
  const tones = Array.from({ length: courses * 8 }, () => random())
  return drawing('arcade-atlas', BAY * ATLAS, BAY, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const row = Math.floor(v * courses)
      const edge = (v * courses) % 1
      const along = u * 8 + (row % 2) * 0.5
      const blockU = along % 1
      const joint = edge < 0.06 || blockU < 0.03 || blockU > 0.97
      const tone = tones[row * 8 + (Math.floor(along) % 8)]
      const patch = fbm(noise, u * 12, v * 3, 3, 12)
      const grain = noise(u * 512, v * 128, 512)
      const dirt = Math.pow(Math.max(0, v - 0.78) / 0.22, 2) * 38 // pied du mur sali
      const value = 218 + (tone - 0.5) * 22 + (patch - 0.5) * 26 + (grain - 0.5) * 14 - dirt
      return joint ? [value - 46, value - 48, value - 54] : [value, value - 2, value - 7]
    })
    yield
    const arch = (ox, grow) => {
      context.beginPath()
      context.moveTo(ox + 52 - grow, 256)
      context.lineTo(ox + 52 - grow, 98)
      context.arc(ox + 128, 98, 76 + grow, Math.PI, 0)
      context.lineTo(ox + 204 + grow, 256)
      context.closePath()
    }
    for (let column = 0; column < ATLAS; column += 1) {
      const ox = column * BAY
      // Encadrement saillant : ombre, pierre claire, claveaux (joints radiaux) et clef.
      context.fillStyle = 'rgba(40,34,26,0.28)'
      context.save()
      context.translate(5, 4)
      arch(ox, 12)
      context.fill()
      context.restore()
      context.fillStyle = '#f2eee4'
      arch(ox, 12)
      context.fill()
      context.strokeStyle = 'rgba(70,62,50,0.45)'
      context.lineWidth = 1.6
      for (let step = 1; step < 12; step += 1) {
        const angle = Math.PI + (step * Math.PI) / 12
        context.beginPath()
        context.moveTo(ox + 128 + Math.cos(angle) * 76, 98 + Math.sin(angle) * 76)
        context.lineTo(ox + 128 + Math.cos(angle) * 88, 98 + Math.sin(angle) * 88)
        context.stroke()
      }
      context.fillStyle = '#f7f3ea'
      context.beginPath()
      context.moveTo(ox + 116, 4)
      context.lineTo(ox + 140, 4)
      context.lineTo(ox + 136, 24)
      context.lineTo(ox + 120, 24)
      context.fill()
      context.fillStyle = 'rgba(70,62,50,0.4)'
      context.fillRect(ox + 28, 96, 24, 4) // impost
      context.fillRect(ox + 204, 96, 24, 4)
      // Ouverture.
      context.save()
      arch(ox, 0)
      context.clip()
      context.fillStyle = '#2a2622'
      context.fillRect(ox + 40, 20, 176, 240)
      if (column === 1) {
        // Porte vitrée à deux battants, imposte en éventail, poignées de laiton.
        const glass = context.createLinearGradient(0, 100, 0, 256)
        glass.addColorStop(0, '#4a5c69')
        glass.addColorStop(1, '#1c2630')
        context.fillStyle = glass
        context.fillRect(ox + 52, 100, 152, 156)
        context.strokeStyle = '#d8d1c0'
        context.lineWidth = 4
        context.beginPath()
        context.moveTo(ox + 128, 22)
        context.lineTo(ox + 128, 256)
        context.moveTo(ox + 52, 190)
        context.lineTo(ox + 204, 190)
        context.stroke()
        context.lineWidth = 2.4
        for (let rib = 1; rib < 8; rib += 1) {
          const angle = Math.PI + (rib * Math.PI) / 8
          context.beginPath()
          context.moveTo(ox + 128, 98)
          context.lineTo(ox + 128 + Math.cos(angle) * 76, 98 + Math.sin(angle) * 76)
          context.stroke()
        }
        context.fillStyle = '#b89a58'
        context.fillRect(ox + 116, 200, 4, 22)
        context.fillRect(ox + 136, 200, 4, 22)
      } else if (column === 2) {
        // Baie de café : vitre qui reflète le ciel, rideau court tiré sur la moitié basse, bord festonné.
        const glass = context.createLinearGradient(0, 100, 0, 256)
        glass.addColorStop(0, '#6a8091')
        glass.addColorStop(0.5, '#2b3640')
        glass.addColorStop(1, '#1b232b')
        context.fillStyle = glass
        context.fillRect(ox + 52, 100, 152, 156)
        context.fillStyle = 'rgba(236,228,208,0.86)'
        context.fillRect(ox + 52, 160, 152, 96)
        context.beginPath()
        for (let scallop = 0; scallop < 8; scallop += 1) context.arc(ox + 61 + scallop * 19, 160, 9.5, 0, Math.PI)
        context.fill()
        context.fillStyle = 'rgba(120,104,84,0.3)'
        for (let fold = ox + 58; fold < ox + 204; fold += 11) context.fillRect(fold, 160, 2, 96)
        context.fillStyle = '#3a3835'
        context.fillRect(ox + 52, 156, 152, 4) // tringle
      } else if (column === 3) {
        // Arcade fermée d'une grille de fer forgé : barreaux, traverse, volutes.
        context.fillStyle = 'rgba(214,170,98,0.2)'
        context.fillRect(ox + 52, 130, 152, 126)
        context.strokeStyle = '#17181a'
        context.lineWidth = 3
        for (let bar = ox + 58; bar < ox + 204; bar += 10) {
          context.beginPath()
          context.moveTo(bar, 100)
          context.lineTo(bar, 256)
          context.stroke()
        }
        context.lineWidth = 4
        context.beginPath()
        context.moveTo(ox + 52, 196)
        context.lineTo(ox + 204, 196)
        context.moveTo(ox + 52, 112)
        context.lineTo(ox + 204, 112)
        context.stroke()
        context.lineWidth = 2.4
        for (let curl = 0; curl < 3; curl += 1) {
          context.beginPath()
          context.arc(ox + 78 + curl * 50, 154, 12, 0, Math.PI * 1.6)
          context.stroke()
        }
      } else {
        const light = context.createLinearGradient(0, 120, 0, 256)
        light.addColorStop(0, 'rgba(214,170,98,0)')
        light.addColorStop(1, 'rgba(214,170,98,0.5)')
        context.fillStyle = light
        context.fillRect(ox + 52, 120, 152, 136)
      }
      context.restore()
      // Seuil, coulures sous les retombées de l'arc.
      context.fillStyle = '#d9d3c4'
      context.fillRect(ox + 36, 247, 184, 9)
      context.fillStyle = 'rgba(40,34,26,0.32)'
      context.fillRect(ox + 36, 247, 184, 2)
      streak(context, ox + 28 + random() * 8, 100, 6 + random() * 6, 50 + random() * 70, 0.12 + random() * 0.18)
      streak(context, ox + 214 + random() * 8, 100, 6 + random() * 6, 50 + random() * 70, 0.12 + random() * 0.18)
      context.fillStyle = 'rgba(40,34,26,0.3)'
      context.fillRect(ox, 0, BAY, 5)
      yield
    }
  })
}

// Mur de soutènement en pierre de taille (rues de Monaco, mur du quai ; 2026-12-16) : 3 m sur 3 m, six assises de hauteurs
// différentes (0,36 à 0,64 m), blocs de longueurs différentes, joints creusés, arêtes ébréchées, grain piqueté, quelques blocs
// refaits plus clairs ou noircis, taches de ruissellement, lichen, trous de drainage. Clair : la teinte vient des sommets
// (`retaining` de drive-road.js). Ne se pose que sur un mur (pas de casse de répétition : elle tournerait les assises). Le bas du
// canevas est le niveau de la piste. Dessin de Claude.
function ashlar() {
  const noise = createNoise('assises')
  const random = seededRandom('assises-blocs')
  const METRES = 3
  const heights = [0.5, 0.42, 0.6, 0.48, 0.36, 0.64]
  let top = 0
  const rows = heights.map((height) => {
    const widths = []
    let total = 0
    while (total < METRES - 0.4) {
      const width = 0.6 + random() * 0.9
      widths.push(width)
      total += width
    }
    let x = 0
    const blocks = widths.map((width) => {
      const made = { x0: x, x1: x + (width * METRES) / total, tone: 0.9 + random() * 0.2, repaired: random() < 0.08, dark: random() < 0.07 }
      x = made.x1
      return made
    })
    const row = { top, bottom: top + height, blocks }
    top += height
    return row
  })
  return drawing('assises', 512, 512, function* (context, size) {
    yield* paintPixels(context, size, size, (u, v) => {
      const x = u * METRES
      const y = v * METRES
      let row = rows[rows.length - 1]
      for (const candidate of rows) {
        if (y < candidate.bottom) {
          row = candidate
          break
        }
      }
      let block = row.blocks[row.blocks.length - 1]
      for (const candidate of row.blocks) {
        if (x < candidate.x1) {
          block = candidate
          break
        }
      }
      const fromTop = y - row.top
      const fromBottom = row.bottom - y
      const edge = Math.min(x - block.x0, block.x1 - x, fromTop, fromBottom)
      const grain = noise(u * 300, v * 300, 300)
      if (edge < 0.014) {
        const mortar = 104 + grain * 34
        return [mortar, mortar - 3, mortar - 11]
      }
      const patch = fbm(noise, u * 5, v * 5, 4, 5)
      const pit = noise(u * 420 + 3, v * 420 + 9, 420) > 0.8 ? 26 : 0
      const grime = Math.max(0, fbm(noise, u * 2 + 5, v * 2 + 1, 3, 2) - 0.5) * 110
      let value = 206 * block.tone + (patch - 0.5) * 34 + (grain - 0.5) * (block.repaired ? 8 : 18) - pit - grime
      if (block.repaired) value += 16
      if (block.dark) value -= 24
      if (fromTop < 0.05) value += 12 // arête du haut éclairée
      if (fromBottom < 0.05) value -= 16 // arête du bas dans l'ombre
      return [value, value - 4, value - 14]
    })
    yield
    // Arêtes ébréchées : petits éclats sombres aux angles de quelques blocs.
    context.fillStyle = 'rgba(70,64,54,0.6)'
    const scale = size / METRES
    for (const row of rows) {
      for (const block of row.blocks) {
        if (random() < 0.6) continue
        const corner = random() < 0.5 ? block.x0 : block.x1
        const rim = random() < 0.5 ? row.top : row.bottom
        if (rim === 0 || rim === METRES) continue // pas sur la couture de la répétition : les éclats se répéteraient en rang
        const bite = (0.03 + random() * 0.05) * scale
        tiled(size, (ox, oy) => {
          context.beginPath()
          context.moveTo(corner * scale + ox, rim * scale + oy)
          context.lineTo(corner * scale + ox + (corner === block.x0 ? bite : -bite), rim * scale + oy)
          context.lineTo(corner * scale + ox, rim * scale + oy + (rim === row.top ? bite : -bite))
          context.fill()
        })
      }
    }
    // Trous de drainage (barbacanes) au milieu de la troisième assise, avec leur trace qui descend.
    for (const at of [0.9, 2.15]) {
      const px = at * scale
      const py = ((rows[2].top + rows[2].bottom) / 2) * scale
      streak(context, px - 5, py, 11, 70, 0.34)
      context.fillStyle = '#16140f'
      context.beginPath()
      context.ellipse(px, py, 7, 5, 0, 0, Math.PI * 2)
      context.fill()
    }
    // Ruissellement : de longues coulures grises qui partent du haut d'une assise.
    for (let run = 0; run < 14; run += 1) {
      const y = random() * size * 0.7
      streak(context, random() * size, y, 3 + random() * 9, Math.min(size - y, 60 + random() * 190), 0.1 + random() * 0.2)
    }
    yield
    // Lichen et mousse : taches vert-gris douces.
    for (let patch = 0; patch < 16; patch += 1) {
      const x = random() * size
      const y = random() * size
      const radius = 8 + random() * 24
      const lichen = context.createRadialGradient(x, y, 0, x, y, radius)
      lichen.addColorStop(0, `rgba(96,112,70,${0.2 + random() * 0.18})`)
      lichen.addColorStop(1, 'rgba(96,112,70,0)')
      tiled(size, (ox, oy) => {
        context.fillStyle = lichen
        context.save()
        context.translate(ox, oy)
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        context.restore()
      })
    }
  })
}

// Quai du port (2026-12-16) : 7,5 m sur 7,5 m, grandes dalles de béton de 2,5 m à joints de dilatation (bitume noir), un ton par
// dalle, fissures fines, taches d'huile et d'eau (ni plaque de réfection ni caniveau : un élément reconnaissable se répéterait en file). Presque clair : la teinte
// vient de la couleur des sommets. Pas de casse de répétition (les joints se doubleraient), d'où l'image grande. Dessin de Claude.
function quay() {
  const noise = createNoise('quai')
  const random = seededRandom('quai-dalles')
  const size = 768
  const slab = size / 3
  const tones = Array.from({ length: 9 }, () => random() - 0.5)
  return drawing('quai', size, size, function* (context) {
    yield* paintPixels(context, size, size, (u, v) => {
      const tone = tones[Math.floor(v * 3) * 3 + Math.floor(u * 3)]
      const patch = fbm(noise, u * 6, v * 6, 3, 6)
      const grain = noise(u * 300, v * 300, 300)
      const wear = Math.max(0, fbm(noise, u * 3 + 4, v * 3 + 2, 3, 3) - 0.55) * 60
      const value = 212 + tone * 24 + (patch - 0.5) * 36 + (grain - 0.5) * 22 - wear
      return [value, value - 2, value - 8]
    })
    yield
    // Joints de dilatation : trait de bitume, liseré clair de chaque côté.
    for (let joint = 0; joint < 3; joint += 1) {
      const at = joint * slab
      for (const [x, y, w, h] of [[at - 2, 0, 4, size], [0, at - 2, size, 4]]) {
        tiled(size, (ox, oy) => {
          context.fillStyle = 'rgba(28,26,24,0.72)'
          context.fillRect(x + ox, y + oy, w, h)
        })
      }
      for (const [x, y, w, h] of [[at + 2, 0, 1.5, size], [0, at + 2, size, 1.5]]) {
        context.fillStyle = 'rgba(255,255,255,0.18)'
        context.fillRect(x, y, w, h)
      }
    }
    // Fissures fines dans quelques dalles.
    context.strokeStyle = 'rgba(40,38,34,0.55)'
    context.lineWidth = 1.3
    for (let crack = 0; crack < 7; crack += 1) {
      let x = random() * size
      let y = random() * size
      context.beginPath()
      context.moveTo(x, y)
      for (let step = 0; step < 7; step += 1) {
        x += (random() - 0.4) * 38
        y += (random() - 0.4) * 38
        context.lineTo(x, y)
      }
      context.stroke()
    }
    yield
    // Taches : huile (sombres, nettes), eau séchée (claires et larges).
    for (let stain = 0; stain < 26; stain += 1) {
      const x = random() * size
      const y = random() * size
      const radius = 8 + random() * 40
      const oil = random() < 0.4
      const blot = context.createRadialGradient(x, y, 0, x, y, radius)
      blot.addColorStop(0, oil ? `rgba(26,24,22,${0.22 + random() * 0.25})` : `rgba(70,64,56,${0.08 + random() * 0.14})`)
      blot.addColorStop(1, 'rgba(40,36,32,0)')
      tiled(size, (ox, oy) => {
        context.fillStyle = blot
        context.save()
        context.translate(ox, oy)
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        context.restore()
      })
    }
  })
}

// Bordure de granit du quai (2026-12-16) : 2 m sur 0,5 m, deux pierres d'un mètre, mouchetures de quartz et de mica, joints
// serrés, éclats au bord qui donne sur l'eau, traces de gomme des défenses et des amarres. Dessin de Claude.
function kerb() {
  const noise = createNoise('bordure')
  const random = seededRandom('bordure-pierres')
  return drawing('bordure', 512, 128, function* (context, width, height) {
    yield* paintPixels(context, width, height, (u, v) => {
      const stone = Math.floor(u * 2)
      const fleck = noise(u * 420, v * 105, 420)
      const patch = fbm(noise, u * 4, v * 2, 3, 4)
      const value = 176 + (stone ? 8 : -6) + (patch - 0.5) * 30 + (fleck - 0.5) * 70
      return [value, value - 1, value - 4]
    })
    context.fillStyle = 'rgba(24,22,20,0.7)'
    for (const x of [0, width / 2]) context.fillRect(x - 2, 0, 4, height)
    context.fillStyle = 'rgba(255,255,255,0.2)'
    for (const x of [0, width / 2]) context.fillRect(x + 2, 0, 2, height)
    // Éclats le long du bord de l'eau (bas du canevas) et traces noires de défenses.
    context.fillStyle = 'rgba(40,36,32,0.55)'
    for (let chip = 0; chip < 16; chip += 1) {
      const x = random() * width
      context.beginPath()
      context.moveTo(x, height)
      context.lineTo(x + 6 + random() * 10, height)
      context.lineTo(x + 3 + random() * 5, height - 4 - random() * 8)
      context.fill()
    }
    context.strokeStyle = 'rgba(18,18,18,0.4)'
    context.lineWidth = 5
    for (let mark = 0; mark < 5; mark += 1) {
      const x = random() * width
      context.beginPath()
      context.moveTo(x, 20 + random() * 80)
      context.lineTo(x + 24 + random() * 40, 30 + random() * 70)
      context.stroke()
    }
  })
}

// Toit de tuiles canal des immeubles de ville (2026-12-16) : 2,4 m sur 2,4 m, seize rangs de 15 cm, tuiles de 30 cm posées en
// quinconce, chacune avec son ton, son dégradé (claire en haut, ombrée en bas), l'ombre du rang du dessus, quelques tuiles
// noircies ou couvertes de lichen. Presque neutre : la teinte de chaque toit vient de la couleur des sommets (`roofs`). Le
// toit de Monaco, jusque-là d'une seule couleur plate, montre ainsi ses tuiles. Dessin de Claude.
function roofTiles() {
  const random = seededRandom('tuiles-canal')
  const noise = createNoise('tuiles-patine')
  return drawing('tuiles', 512, 512, function* (context, width, height) {
    const rows = 16
    const columns = 8
    const rowHeight = height / rows
    const tileWidth = width / columns
    context.fillStyle = '#6a625a'
    context.fillRect(0, 0, width, height)
    for (let row = 0; row < rows; row += 1) {
      for (let column = -1; column <= columns; column += 1) {
        const x = column * tileWidth + (row % 2) * (tileWidth / 2)
        const y = row * rowHeight
        const tone = 0.8 + random() * 0.22 - (random() < 0.06 ? 0.22 : 0)
        const value = 232 * tone
        context.fillStyle = `rgb(${Math.round(value)},${Math.round(value - 5)},${Math.round(value - 12)})`
        context.fillRect(x + 1, y, tileWidth - 1, rowHeight + 1)
        // Dégradé du rang : le haut est recouvert par le rang du dessus (ombre), le bas dépasse et prend la lumière.
        const shade = context.createLinearGradient(0, y, 0, y + rowHeight)
        shade.addColorStop(0, 'rgba(20,12,6,0.42)')
        shade.addColorStop(0.35, 'rgba(20,12,6,0.05)')
        shade.addColorStop(1, 'rgba(255,248,236,0.2)')
        context.fillStyle = shade
        context.fillRect(x + 1, y, tileWidth - 1, rowHeight)
        // Galbe de la tuile canal : la gorge au milieu est sombre, les bords relevés clairs.
        const crown = context.createLinearGradient(x, 0, x + tileWidth, 0)
        crown.addColorStop(0, 'rgba(255,248,236,0.16)')
        crown.addColorStop(0.5, 'rgba(20,12,6,0.18)')
        crown.addColorStop(1, 'rgba(255,248,236,0.12)')
        context.fillStyle = crown
        context.fillRect(x + 1, y, tileWidth - 1, rowHeight)
        context.fillStyle = 'rgba(24,14,8,0.4)'
        context.fillRect(x, y, 1.6, rowHeight)
      }
      if (row % 4 === 3) yield
    }
    // Patine : lichen (vert-gris) et suie (brun sombre) en plages douces, plus quelques taches claires de fientes et de chaux.
    for (let patch = 0; patch < 26; patch += 1) {
      const x = random() * width
      const y = random() * height
      const radius = 14 + random() * 44
      const lichen = random() < 0.5
      const blot = context.createRadialGradient(x, y, 0, x, y, radius)
      blot.addColorStop(0, lichen ? `rgba(96,112,70,${0.16 + random() * 0.2})` : `rgba(36,28,22,${0.16 + random() * 0.18})`)
      blot.addColorStop(1, 'rgba(40,40,40,0)')
      tiled(width, (ox, oy) => {
        context.fillStyle = blot
        context.save()
        context.translate(ox, oy)
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        context.restore()
      })
    }
    // Voile sale à grande échelle, pour que le motif de tuiles ne se répète pas régulièrement.
    const image = context.getImageData(0, 0, width, height)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const veil = (fbm(noise, (x / width) * 3, (y / height) * 3, 3, 3) - 0.5) * 46
        const at = (y * width + x) * 4
        image.data[at] += veil
        image.data[at + 1] += veil
        image.data[at + 2] += veil
      }
      if (y % 64 === 63) yield
    }
    context.putImageData(image, 0, 0)
  })
}

// Sol des villes (7 m, GRASS_TILE de drive-terrain.js) : dalles de 0,8 × 0,6 m posées en quinconce, une teinte par
// dalle, joints sombres, taches d'huile et de pluie, chewing-gums, fissures, une plaque d'égout. Presque blanc : la
// teinte vient de la couleur des sommets (palette `ground` de la ville). Dessin de Claude.
function pavement() {
  const noise = createNoise('dalles')
  const random = seededRandom('dalles-pose')
  const size = 1024
  const across = 9 // dalles par répétition en largeur (7 m / 0,78 m)
  const down = 12 // rangs par répétition (7 m / 0,58 m)
  const tones = Array.from({ length: across * down }, () => random())
  return drawing('dalles', size, size, function* (context) {
    yield* paintPixels(context, size, size, (u, v) => {
      const rowAt = v * down
      const row = Math.floor(rowAt)
      const shifted = u * across + (row % 2) * 0.5
      const column = Math.floor(shifted)
      const edgeU = shifted - column
      const edgeV = rowAt - row
      const joint = edgeU < 0.035 || edgeU > 0.965 || edgeV < 0.045 || edgeV > 0.955
      const tone = tones[(row * across + (((column % across) + across) % across)) % tones.length]
      const patch = fbm(noise, u * 5, v * 5, 4, 5)
      const grain = noise(u * 400, v * 400, 400)
      const value = 222 + (tone - 0.5) * 26 + (patch - 0.5) * 34 + (grain - 0.5) * 20
      return joint ? [value - 70, value - 72, value - 74] : [value, value - 2, value - 6]
    })
    // Taches : huile et eau séchée, bords flous.
    for (let stain = 0; stain < 34; stain += 1) {
      const x = random() * size
      const y = random() * size
      const radius = 10 + random() * 46
      const blot = context.createRadialGradient(x, y, 0, x, y, radius)
      const alpha = 0.08 + random() * 0.18
      blot.addColorStop(0, `rgba(40,36,32,${alpha})`)
      blot.addColorStop(1, 'rgba(40,36,32,0)')
      tiled(size, (ox, oy) => {
        context.fillStyle = blot
        context.save()
        context.translate(ox, oy)
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        context.restore()
      })
    }
    yield
    // Chewing-gums écrasés et petits éclats.
    for (let dot = 0; dot < 260; dot += 1) {
      context.fillStyle = random() < 0.7 ? 'rgba(70,66,60,0.45)' : 'rgba(250,248,240,0.5)'
      context.beginPath()
      context.arc(random() * size, random() * size, 1.5 + random() * 3, 0, Math.PI * 2)
      context.fill()
    }
    // Fissures : lignes brisées sombres.
    context.strokeStyle = 'rgba(50,46,40,0.5)'
    context.lineWidth = 1.4
    for (let crack = 0; crack < 9; crack += 1) {
      let x = random() * size
      let y = random() * size
      context.beginPath()
      context.moveTo(x, y)
      for (let step = 0; step < 6; step += 1) {
        x += (random() - 0.5) * 40
        y += (random() - 0.5) * 40
        context.lineTo(x, y)
      }
      context.stroke()
    }
    yield
    // Plaque d'égout en fonte (0,7 m) : cercle, nervures, rouille sur le bord.
    // 2026-12-16 : plus petite (0,5 m) et moins sombre : posée une fois par répétition de 7 m, elle se voyait en semis de points
    // réguliers vue d'en haut.
    const mx = 300
    const my = 640
    context.fillStyle = 'rgba(30,26,22,0.4)'
    context.beginPath()
    context.arc(mx, my, 38, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#6a6761'
    context.beginPath()
    context.arc(mx, my, 34, 0, Math.PI * 2)
    context.fill()
    context.strokeStyle = 'rgba(30,30,30,0.5)'
    context.lineWidth = 2.4
    for (let rib = -26; rib <= 26; rib += 8) {
      context.beginPath()
      context.moveTo(mx - 29, my + rib)
      context.lineTo(mx + 29, my + rib)
      context.stroke()
    }
    context.strokeStyle = 'rgba(122,74,42,0.4)'
    context.lineWidth = 3
    context.beginPath()
    context.arc(mx, my, 33, 0, Math.PI * 2)
    context.stroke()
  })
}

// Mélange deux échelles d'une même texture répétée (la seconde tournée et 2,7 fois plus grande) selon un bruit doux,
// et module un peu la clarté à grande échelle : le motif ne se voit plus revenir tous les 7 m. Calcul dans le shader,
// aucune image en plus. Pour le sol (herbe, dalles, gravier).
export function breakTiling(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        float tileHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tileNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 s = f * f * (3.0 - 2.0 * f);
          return mix(mix(tileHash(i), tileHash(i + vec2(1.0, 0.0)), s.x), mix(tileHash(i + vec2(0.0, 1.0)), tileHash(i + vec2(1.0, 1.0)), s.x), s.y);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 tileA = vMapUv;
          vec2 tileB = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.37 + vec2(0.31, 0.17);
          float tileMix = smoothstep(0.3, 0.7, tileNoise(vMapUv * 0.21));
          vec4 sampledDiffuseColor = mix(texture2D(map, tileA), texture2D(map, tileB), tileMix);
          sampledDiffuseColor.rgb *= 0.86 + 0.28 * tileNoise(vMapUv * 0.06 + 7.3);
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      )
  }
  material.customProgramCacheKey = () => 'casse-la-repetition'
  return material
}

// Image répétée au quart : une répétition de la boîte (une travée) montre une case de l'image.
function atlasTexture(THREE, made, rows = ATLAS) {
  const texture = toTexture(THREE, made)
  texture.repeat.set(1 / ATLAS, 1 / rows)
  return texture
}
export const facadeAtlasTexture = (THREE) => atlasTexture(THREE, facadeAtlas())
export const towerAtlasTexture = (THREE) => atlasTexture(THREE, towerAtlas())
export const stoneAtlasTexture = (THREE) => atlasTexture(THREE, stoneAtlas())
export const shopAtlasTexture = (THREE) => atlasTexture(THREE, shopAtlas(), 1)
export const arcadeAtlasTexture = (THREE) => atlasTexture(THREE, arcadeAtlas(), 1)
export const ATLAS_SIZE = ATLAS

const once = { repeat: false }
export const asphaltTexture = (THREE) => toTexture(THREE, asphalt())
export const grassTexture = (THREE) => toTexture(THREE, grass())
export const gravelTexture = (THREE) => toTexture(THREE, gravel())
export const concreteTexture = (THREE) => toTexture(THREE, concrete())
export const pavementTexture = (THREE) => toTexture(THREE, pavement())
export const tunnelTileTexture = (THREE) => toTexture(THREE, tunnelTiles())
export const tunnelConcreteTexture = (THREE) => toTexture(THREE, tunnelConcrete())
export const masonryTexture = (THREE) => toTexture(THREE, masonry())
export const ashlarTexture = (THREE) => toTexture(THREE, ashlar())
export const quayTexture = (THREE) => toTexture(THREE, quay())
export const kerbTexture = (THREE) => toTexture(THREE, kerb())
export const roofTilesTexture = (THREE) => toTexture(THREE, roofTiles())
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
export const barrierTexture = (THREE) => toTexture(THREE, barrier())
export const stoneFacadeTexture = (THREE) => toTexture(THREE, stoneFacade())
export const stoneShopTexture = (THREE) => toTexture(THREE, stoneShop())

// Préparation au repos de ces dessins, tranche par tranche : le premier « Conduire » n'a plus à les peindre.
export function* textureWarmUps() {
  for (const make of [asphalt, grass, gravel, concrete, masonry, leaves, needles, fence, tyres, contact, facade, shop, tower, water, barrier, stoneFacade, stoneShop, facadeAtlas, towerAtlas, stoneAtlas, shopAtlas, arcadeAtlas, ashlar, quay, kerb, roofTiles, pavement, tunnelTiles, tunnelConcrete]) {
    yield* make().steps
    yield
  }
}
