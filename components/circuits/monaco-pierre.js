// Pierre du Casino de Monaco (2026-12-16, option C de Dylan : « le Casino reste en code, plus de détail »). Trois images
// dessinées sur des canevas au chargement, comme components/drive-textures.js (aucun fichier à télécharger), mais ici
// seulement avec des aplats, des dégradés et des points : pas de bruit calculé pixel par pixel, donc rien à préparer au
// repos. Presque blanches : la teinte (crème) vient de la couleur des sommets, l'usure reste sombre par-dessus.
//   - `stone`  : étages des ailes et des tours, 4 × 2 travées de 256 px (une travée = 4,2 m ou 5,5 m selon le `tile` du
//                dessin), chacune avec sa fenêtre : linteau à clé, fronton triangulaire, fronton cintré ou plein cintre,
//                stores blancs baissés à des hauteurs différentes, balconnets, appuis, coulures.
//   - `base`   : rez-de-chaussée à bossages, 4 arcades de 256 px, une par travée : ouverte, vitrée, aveugle ou grillagée.
//   - `ashlar` : mur plein (avant-corps, piliers d'angle, étage des tours), 512 px, se raccorde sans couture.
// Assises de 0,525 m (32 px), joints creusés, blocs de teintes un peu différentes, chanfrein clair en haut, ombre à droite
// et dessous, salissures sous les corniches et les appuis, rapiéçages, éclats, rayures d'eau. Ni texte ni logo.
// Formes, proportions et teintes : jugement de Claude d'après la photo de la place (Commons, Puig Vilado, CC BY-SA 3.0),
// à valider par Dylan.

import { seededRandom } from '@/lib/noise'

const CELL = 256
const COURSE = 32 // px d'une assise
const LIGHT = '#efe9da' // pierre des encadrements, plus claire que le mur
const SHADOW = 'rgba(40,34,26,0.3)'
const ANISOTROPY = 8

const canvasOf = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function toTexture(THREE, canvas, repeat) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(...repeat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = ANISOTROPY
  return texture
}

// Assises de pierre sur toute l'image : chaque rangée est coupée en blocs dont les largeurs font exactement la largeur de
// l'image, donc les joints se raccordent d'un bord à l'autre. `deep` : force des joints.
function ashlar(context, random, width, height, { block, base, deep }) {
  for (let y = 0; y < height; y += COURSE) {
    const count = Math.max(2, Math.round(width / block))
    const weights = Array.from({ length: count }, () => 0.72 + random() * 0.56)
    const shades = Array.from({ length: count }, () => (random() - 0.5) * 16)
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    // Une rangée sur deux décalée d'un demi-bloc ; le dernier bloc repasse par le bord de l'image avec la même teinte.
    let x = (y / COURSE) % 2 ? -(width / count) * 0.5 : 0
    for (let at = 0; at < count + 1; at += 1) {
      const w = (weights[at % count] / total) * width
      const shade = shades[at % count]
      context.fillStyle = `rgb(${Math.round(base[0] + shade)},${Math.round(base[1] + shade)},${Math.round(base[2] + shade * 1.15)})`
      context.fillRect(x, y, w, COURSE)
      context.fillStyle = 'rgba(255,255,255,0.24)' // chanfrein clair en haut du bloc
      context.fillRect(x, y, w, 1.5)
      context.fillStyle = `rgba(62,52,38,${deep})` // joint creusé : dessous et à droite
      context.fillRect(x, y + COURSE - 2.5, w, 2.5)
      context.fillRect(x + w - 2, y, 2, COURSE)
      x += w
    }
  }
}

// Dessine `draw(dx, dy)` aux neuf positions voisines : ce qui dépasse d'un bord revient de l'autre.
function wrapped(width, height, draw) {
  for (const dx of [-width, 0, width]) for (const dy of [-height, 0, height]) draw(dx, dy)
}

// Taches douces : plages d'enduit repris, façade lavée par la pluie, ou salie.
function blotches(context, random, width, height, count, { dark = 0.1, light = 0.08, size = [50, 130] } = {}) {
  for (let spot = 0; spot < count; spot += 1) {
    const x = random() * width
    const y = random() * height
    const radius = size[0] + random() * (size[1] - size[0])
    const colour = random() < 0.6 ? `rgba(86,72,52,${dark * (0.4 + random() * 0.6)})` : `rgba(255,252,240,${light * (0.4 + random() * 0.6)})`
    wrapped(width, height, (dx, dy) => {
      const glow = context.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius)
      glow.addColorStop(0, colour)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      context.fillStyle = glow
      context.fillRect(x + dx - radius, y + dy - radius, radius * 2, radius * 2)
    })
  }
}

// Grain fin sur toute l'image, par-dessus les fenêtres et les arcades.
function grain(context, random, width, height) {
  const dots = Math.round(width * height * 0.022)
  for (let dot = 0; dot < dots; dot += 1) {
    context.fillStyle = random() < 0.55 ? `rgba(48,40,30,${0.04 + random() * 0.07})` : `rgba(255,255,255,${0.05 + random() * 0.08})`
    const size = random() < 0.85 ? 1 : 2
    context.fillRect(random() * width, random() * height, size, size)
  }
}

// Usure du mur, avant les fenêtres : pièces rapportées (quelques blocs refaits, un peu plus clairs ou plus sombres que
// leurs voisins) et éclats.
function wear(context, random, width, height, { patches = 1 } = {}) {
  for (let patch = 0; patch < Math.round((width * height) / 65536 * 6 * patches); patch += 1) {
    const x = random() * width
    const y = Math.floor(random() * (height / COURSE)) * COURSE
    context.fillStyle = random() < 0.5 ? 'rgba(255,250,232,0.14)' : 'rgba(70,58,40,0.10)'
    context.fillRect(x, y, 50 + random() * 70, COURSE)
  }
  for (let chip = 0; chip < Math.round((width * height) / 65536 * 14); chip += 1) {
    const x = random() * width
    const y = random() * height
    context.fillStyle = 'rgba(52,44,32,0.34)'
    context.fillRect(x, y, 2 + random() * 3, 1.5 + random() * 2)
    context.fillStyle = 'rgba(255,255,255,0.28)'
    context.fillRect(x, y - 1.5, 3 + random() * 3, 1)
  }
}

// Coulure d'eau qui descend de `y` sur `long` px.
function streak(context, x, y, width, long, alpha) {
  const fade = context.createLinearGradient(0, y, 0, y + long)
  fade.addColorStop(0, `rgba(56,48,38,${alpha})`)
  fade.addColorStop(1, 'rgba(56,48,38,0)')
  context.fillStyle = fade
  context.fillRect(x, y, width, long)
}

// Rythme vertical d'une travée (256 px) : bandeau d'étage 0–27, tête de la fenêtre 30–60, vitre 70–198, appui 204–219.
// Contour de la vitre d'une travée (en plein cintre pour `kind % 4 === 3`) : 100 px de large, soit 1,6 m pour 4,2 m de travée.
function glassPath(context, ox, oy, kind) {
  context.beginPath()
  if (kind % 4 === 3) {
    context.moveTo(ox + 78, oy + 198)
    context.lineTo(ox + 78, oy + 122)
    context.arc(ox + 128, oy + 122, 50, Math.PI, 0)
    context.lineTo(ox + 178, oy + 198)
  } else context.rect(ox + 78, oy + 70, 100, 128)
  context.closePath()
}

// Contour de l'encadrement : `grow` px de plus que la vitre de chaque côté.
function framePath(context, ox, oy, kind, grow, shift = 0) {
  context.beginPath()
  if (kind % 4 === 3) {
    context.moveTo(ox + 78 - grow + shift, oy + 204 + shift)
    context.lineTo(ox + 78 - grow + shift, oy + 122 + shift)
    context.arc(ox + 128 + shift, oy + 122 + shift, 50 + grow, Math.PI, 0)
    context.lineTo(ox + 178 + grow + shift, oy + 204 + shift)
  } else context.rect(ox + 78 - grow + shift, oy + 60 + shift, 100 + grow * 2, 144)
  context.closePath()
}

// Une travée d'étage : encadrement saillant, tête propre à la travée, vitre, store, meneaux, appui, balconnet, coulures.
function bay(context, random, ox, oy, kind) {
  const head = kind % 4 // 0 linteau à clé, 1 fronton triangulaire, 2 fronton cintré, 3 plein cintre
  // Ombre portée de l'encadrement (vers le bas et la droite), puis l'encadrement lui-même.
  context.fillStyle = SHADOW
  framePath(context, ox, oy, kind, 16, 5)
  context.fill()
  context.fillStyle = LIGHT
  framePath(context, ox, oy, kind, 16)
  context.fill()
  // Tête : fronton saillant, ombre dessous.
  if (head === 0) {
    context.fillStyle = '#f6f1e3'
    context.fillRect(ox + 56, oy + 44, 144, 15)
    context.fillStyle = SHADOW
    context.fillRect(ox + 56, oy + 59, 144, 5)
    context.fillStyle = '#e4dcc8' // clé
    context.beginPath()
    context.moveTo(ox + 118, oy + 59)
    context.lineTo(ox + 138, oy + 59)
    context.lineTo(ox + 134, oy + 78)
    context.lineTo(ox + 122, oy + 78)
    context.fill()
  } else if (head === 1) {
    context.fillStyle = SHADOW
    context.beginPath()
    context.moveTo(ox + 54, oy + 65)
    context.lineTo(ox + 128, oy + 34)
    context.lineTo(ox + 206, oy + 65)
    context.fill()
    context.fillStyle = '#f6f1e3'
    context.beginPath()
    context.moveTo(ox + 52, oy + 60)
    context.lineTo(ox + 128, oy + 30)
    context.lineTo(ox + 204, oy + 60)
    context.fill()
    context.fillStyle = '#d9d0ba' // tympan en creux
    context.beginPath()
    context.moveTo(ox + 80, oy + 57)
    context.lineTo(ox + 128, oy + 39)
    context.lineTo(ox + 176, oy + 57)
    context.fill()
  } else if (head === 2) {
    context.fillStyle = SHADOW
    context.beginPath()
    context.moveTo(ox + 54, oy + 65)
    context.quadraticCurveTo(ox + 128, oy + 22, ox + 206, oy + 65)
    context.fill()
    context.fillStyle = '#f6f1e3'
    context.beginPath()
    context.moveTo(ox + 52, oy + 60)
    context.quadraticCurveTo(ox + 128, oy + 18, ox + 204, oy + 60)
    context.fill()
    context.fillStyle = '#d9d0ba'
    context.beginPath()
    context.moveTo(ox + 80, oy + 57)
    context.quadraticCurveTo(ox + 128, oy + 32, ox + 176, oy + 57)
    context.fill()
  } else {
    context.fillStyle = '#e4dcc8' // clé de l'arc
    context.beginPath()
    context.moveTo(ox + 116, oy + 50)
    context.lineTo(ox + 140, oy + 50)
    context.lineTo(ox + 135, oy + 76)
    context.lineTo(ox + 121, oy + 76)
    context.fill()
  }
  // Vitre : ciel reflété, pièce sombre ou rideau.
  const kindOfGlass = random()
  const glass = context.createLinearGradient(0, oy + 70, 0, oy + 198)
  if (kindOfGlass < 0.45) {
    glass.addColorStop(0, '#74899a')
    glass.addColorStop(1, '#2a3641')
  } else if (kindOfGlass < 0.8) {
    glass.addColorStop(0, '#3d444b')
    glass.addColorStop(1, '#181b1f')
  } else {
    glass.addColorStop(0, '#6a6f68')
    glass.addColorStop(1, '#3a3d3a')
  }
  context.fillStyle = glass
  glassPath(context, ox, oy, kind)
  context.fill()
  context.save()
  glassPath(context, ox, oy, kind)
  context.clip()
  // Store blanc baissé d'une hauteur différente à chaque travée (ou aucun).
  const blind = random()
  if (blind < 0.62) {
    const down = 24 + random() * 100
    context.fillStyle = 'rgba(240,236,224,0.94)'
    context.fillRect(ox + 78, oy + 70, 100, down)
    context.fillStyle = 'rgba(120,108,88,0.28)'
    for (let slat = oy + 76; slat < oy + 70 + down; slat += 6) context.fillRect(ox + 78, slat, 100, 1)
    context.fillStyle = 'rgba(70,60,44,0.4)'
    context.fillRect(ox + 78, oy + 70 + down - 3, 100, 3)
  }
  // Reflet en biais.
  context.fillStyle = `rgba(255,255,255,${0.05 + random() * 0.1})`
  context.beginPath()
  context.moveTo(ox + 78, oy + 70)
  context.lineTo(ox + 140, oy + 70)
  context.lineTo(ox + 78, oy + 150)
  context.fill()
  context.restore()
  // Meneau et traverse.
  context.fillStyle = '#ece6d6'
  context.fillRect(ox + 126, oy + 70, 4, 128)
  context.fillRect(ox + 78, oy + 112, 100, 4)
  // Appui saillant, son ombre et ses deux coulures.
  context.fillStyle = '#e6dfcc'
  context.fillRect(ox + 56, oy + 204, 144, 9)
  context.fillStyle = SHADOW
  context.fillRect(ox + 56, oy + 213, 144, 6)
  const dirt = 0.1 + random() * 0.22
  streak(context, ox + 60 + random() * 10, oy + 219, 5 + random() * 7, 26 + random() * 40, dirt)
  streak(context, ox + 184 + random() * 10, oy + 219, 5 + random() * 7, 20 + random() * 40, dirt)
  // Balconnet à balustres devant le bas de la fenêtre, sur une travée sur trois.
  if (random() < 0.34) {
    context.fillStyle = SHADOW
    context.fillRect(ox + 44, oy + 219, 168, 8)
    context.fillStyle = '#e8e1ce'
    context.fillRect(ox + 44, oy + 209, 168, 10)
    context.fillStyle = '#ddd5c0'
    context.fillRect(ox + 48, oy + 156, 160, 6)
    for (let post = ox + 52; post < ox + 206; post += 10) {
      context.fillStyle = '#e6dfcc'
      context.fillRect(post, oy + 162, 5, 47)
      context.fillStyle = 'rgba(40,34,26,0.25)'
      context.fillRect(post + 4, oy + 162, 1.5, 47)
    }
  }
}

// Une arcade du rez-de-chaussée (256 px = 5,65 m de large, 5,4 m de haut) : voussoirs, clé saillante, et selon `kind` une
// ouverture éclairée, une porte vitrée, une niche aveugle ou une grille.
function arcade(context, random, ox, kind) {
  const springing = 112 // px depuis le haut : naissance de l'arc
  const cx = ox + 128
  const outer = 90
  const inner = 74
  // Anneau de l'archivolte, plus clair que le mur.
  context.fillStyle = SHADOW
  context.beginPath()
  context.moveTo(cx - outer + 4, 256)
  context.lineTo(cx - outer + 4, springing + 4)
  context.arc(cx + 4, springing + 4, outer, Math.PI, 0)
  context.lineTo(cx + outer + 4, 256)
  context.fill()
  context.fillStyle = '#ece6d6'
  context.beginPath()
  context.moveTo(cx - outer, 256)
  context.lineTo(cx - outer, springing)
  context.arc(cx, springing, outer, Math.PI, 0)
  context.lineTo(cx + outer, 256)
  context.fill()
  // Voussoirs : traits qui rayonnent depuis la naissance de l'arc.
  context.strokeStyle = 'rgba(60,50,38,0.5)'
  context.lineWidth = 1.6
  for (let step = 1; step < 12; step += 1) {
    const angle = Math.PI + (step / 12) * Math.PI
    context.beginPath()
    context.moveTo(cx + Math.cos(angle) * inner, springing + Math.sin(angle) * inner)
    context.lineTo(cx + Math.cos(angle) * outer, springing + Math.sin(angle) * outer)
    context.stroke()
  }
  // Ouverture.
  const opening = () => {
    context.beginPath()
    context.moveTo(cx - inner, 256)
    context.lineTo(cx - inner, springing)
    context.arc(cx, springing, inner, Math.PI, 0)
    context.lineTo(cx + inner, 256)
    context.closePath()
  }
  if (kind === 2) {
    // Niche aveugle : la pierre du mur, creusée, ombrée en haut.
    context.fillStyle = '#d6cdb6'
    opening()
    context.fill()
    const shade = context.createLinearGradient(0, springing - inner, 0, 256)
    shade.addColorStop(0, 'rgba(40,34,26,0.45)')
    shade.addColorStop(0.5, 'rgba(40,34,26,0.1)')
    shade.addColorStop(1, 'rgba(40,34,26,0)')
    context.fillStyle = shade
    opening()
    context.fill()
  } else {
    context.fillStyle = kind === 1 ? '#2a3640' : '#201d1a'
    opening()
    context.fill()
    context.save()
    opening()
    context.clip()
    if (kind === 0) {
      const light = context.createLinearGradient(0, springing, 0, 256)
      light.addColorStop(0, 'rgba(214,170,98,0)')
      light.addColorStop(1, 'rgba(214,170,98,0.5)')
      context.fillStyle = light
      context.fillRect(cx - inner, springing, inner * 2, 256 - springing)
    } else if (kind === 1) {
      // Porte vitrée à deux vantaux : montants, traverse haute, reflet.
      context.fillStyle = 'rgba(255,255,255,0.12)'
      context.beginPath()
      context.moveTo(cx - inner, springing)
      context.lineTo(cx - 10, springing)
      context.lineTo(cx - inner, springing + 110)
      context.fill()
      context.fillStyle = '#8f9a8f'
      context.fillRect(cx - 2, springing, 4, 256 - springing)
      context.fillRect(cx - inner, springing + 10, inner * 2, 4)
      for (const x of [cx - inner, cx + inner - 6]) context.fillRect(x, springing, 6, 256 - springing)
    } else {
      // Grille de fer : barreaux et lisse haute.
      context.fillStyle = 'rgba(20,18,16,0.9)'
      for (let bar = cx - inner + 6; bar < cx + inner; bar += 11) context.fillRect(bar, springing - 40, 3, 256 - springing + 40)
      context.fillRect(cx - inner, springing + 6, inner * 2, 4)
      const glow = context.createLinearGradient(0, springing, 0, 256)
      glow.addColorStop(0, 'rgba(214,170,98,0)')
      glow.addColorStop(1, 'rgba(214,170,98,0.22)')
      context.fillStyle = glow
      context.fillRect(cx - inner, springing, inner * 2, 256 - springing)
    }
    context.restore()
  }
  // Clé saillante au sommet de l'arc.
  context.fillStyle = '#f3eddd'
  context.beginPath()
  context.moveTo(cx - 12, springing - outer - 6)
  context.lineTo(cx + 12, springing - outer - 6)
  context.lineTo(cx + 9, springing - inner + 4)
  context.lineTo(cx - 9, springing - inner + 4)
  context.fill()
  context.fillStyle = SHADOW
  context.fillRect(cx - 9, springing - inner + 4, 18, 4)
}

// Étages des ailes et des tours : 4 × 2 travées.
function stoneImage(random) {
  const canvas = canvasOf(CELL * 4, CELL * 2)
  const context = canvas.getContext('2d')
  ashlar(context, random, canvas.width, canvas.height, { block: 96, base: [238, 233, 218], deep: 0.26 })
  blotches(context, random, canvas.width, canvas.height, 26, { dark: 0.13, light: 0.1 })
  wear(context, random, canvas.width, canvas.height)
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const ox = column * CELL
      const oy = row * CELL
      bay(context, random, ox, oy, row * 4 + column)
      // Corniche en haut de la travée (c'est le bandeau d'étage) : dessus clair, ombre dessous, suie au-dessus.
      const soot = context.createLinearGradient(0, oy, 0, oy + 70)
      soot.addColorStop(0, 'rgba(56,48,36,0.2)')
      soot.addColorStop(1, 'rgba(56,48,36,0)')
      context.fillStyle = soot
      context.fillRect(ox, oy, CELL, 70)
      context.fillStyle = 'rgba(255,255,255,0.45)'
      context.fillRect(ox, oy, CELL, 3)
      context.fillStyle = 'rgba(248,244,232,0.95)'
      context.fillRect(ox, oy + 3, CELL, 11)
      context.fillStyle = 'rgba(40,34,26,0.34)'
      context.fillRect(ox, oy + 14, CELL, 7)
      context.fillStyle = 'rgba(40,34,26,0.12)'
      context.fillRect(ox, oy + 21, CELL, 6)
    }
  }
  grain(context, random, canvas.width, canvas.height)
  return canvas
}

// Rez-de-chaussée : assises à bossages (joints plus creusés), 4 arcades, bas sali par la poussière de la rue.
function baseImage(random) {
  const canvas = canvasOf(CELL * 4, CELL)
  const context = canvas.getContext('2d')
  ashlar(context, random, canvas.width, canvas.height, { block: 112, base: [226, 220, 205], deep: 0.4 })
  blotches(context, random, canvas.width, canvas.height, 14, { dark: 0.14, light: 0.08, size: [40, 100] })
  wear(context, random, canvas.width, canvas.height)
  for (let column = 0; column < 4; column += 1) arcade(context, random, column * CELL, column)
  const dust = context.createLinearGradient(0, CELL - 60, 0, CELL)
  dust.addColorStop(0, 'rgba(60,50,38,0)')
  dust.addColorStop(1, 'rgba(60,50,38,0.3)')
  context.fillStyle = dust
  context.fillRect(0, CELL - 60, canvas.width, 60)
  grain(context, random, canvas.width, canvas.height)
  return canvas
}

// Mur plein : assises, taches, rayures d'eau verticales (descentes de gouttières et ruissellement).
function ashlarImage(random) {
  const canvas = canvasOf(512, 512)
  const context = canvas.getContext('2d')
  ashlar(context, random, 512, 512, { block: 128, base: [237, 231, 215], deep: 0.28 })
  blotches(context, random, 512, 512, 18, { dark: 0.15, light: 0.1, size: [60, 150] })
  wear(context, random, 512, 512, { patches: 1.4 })
  for (let run = 0; run < 14; run += 1) streak(context, random() * 512, random() * 220, 4 + random() * 12, 120 + random() * 220, 0.05 + random() * 0.09)
  grain(context, random, 512, 512)
  return canvas
}

// Les trois textures du Casino. `stone` et `base` se répètent au quart (une répétition de la boîte montre une travée) ;
// `ashlar` se répète entière. À libérer avec le reste du décor (`resources`).
export function casinoTextures(THREE) {
  const random = seededRandom('casino-pierre')
  return {
    stone: toTexture(THREE, stoneImage(random), [1 / 4, 1 / 2]),
    base: toTexture(THREE, baseImage(random), [1 / 4, 1]),
    ashlar: toTexture(THREE, ashlarImage(random), [1, 1]),
  }
}
