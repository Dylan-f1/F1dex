// Dessin propre à Suzuka : une fonction par `kind` de repère de lib/circuits/suzuka.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (emprises, hauteur de la roue) : sources dans lib/circuits/suzuka.js. Tout le reste (profils,
// teintes, nombre de pièces) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune enseigne,
// aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers la piste) ;
// rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/suzuka'

// Choix de Dylan à faire (page de choix design/2026-12-14/vague2/suzuka/choix.html), un réglage par point, 'A' par défaut.
// `?suzuka=B` dans l'adresse essaie les quatre en B sans rien changer (comme `?silverstone=B`), à retirer après le choix.
// 1. Bâtiment des stands. A : toit plat, bandeau de loges vitrées continu au dernier niveau ;
//    B : même volume, auvent en porte-à-faux vers la piste au-dessus des loges.
export const PITS_ROOF = 'A'
// 2. Toits des tribunes. A : seules les tribunes principales (V1, V2) couvertes ; B : toutes à ciel ouvert.
export const STAND_ROOFS = 'A'
// 3. Grande roue. A : structure et nacelles blanches ; B : structure blanche, nacelles de quatre couleurs alternées.
export const WHEEL = 'A'
// 4. Bois. A : feuillus et conifères mêlés, serrés, à plat ; B : les mêmes sur une butte basse dans l'emprise (les
//    vraies collines au-delà de 140 m sont un changement partagé, voir le rapport).
export const WOODS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('suzuka') === 'B'

// Teintes : jugement de Claude (onboard 2025 regardé seulement, à confirmer par Dylan).
const WHITE = '#e9ebe8'
const GLASS = '#3d4a55'
const CONCRETE = '#bcb9b1'
const STEEL = '#7b838c'
const SEATS = '#6d7f93' // gradins (couleur réelle des sièges : [À FOURNIR])
const DOOR = '#5a6169' // portes des garages
const RENDER = '#dcd8cf' // enduit clair (bureaux, loges)
const PAVILION = ['#d9cbb4', '#c9b79a', '#d7d2c4', '#bfae94'] // pavillons du parc : teintes sourdes, aucune couleur de marque
const PAVILION_ROOF = ['#8a6f5a', '#6f7a82', '#7d6a58']
const GONDOLAS = { A: [WHITE], B: ['#c4473a', '#e0b13c', '#3e6e9e', '#4f8a5a'] }
// Collines de Mie au printemps : cèdres et cyprès sombres, feuillus plus clairs, quelques teintes sèches (onboard t 14, 22,
// 66 à 70 : arbres mêlés).
const CONIFER = ['#2d4529', '#33492c', '#28402a']
const BROADLEAF = ['#566a3a', '#62703f', '#4c6235', '#757a48']
const BARK = '#4a3d30'
const MOUND = '#8c8a58' // butte (variante B) : herbe sèche, jugement

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, FOUNDATION } = kit
  const all = trial()
  const pitsRoof = all ? 'B' : PITS_ROOF
  const standRoofs = all ? 'B' : STAND_ROOFS
  const wheelStyle = all ? 'B' : WHEEL
  const woods = all ? 'B' : WOODS
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Bâtiment des stands : garages au rez-de-chaussée (portes sombres vers la piste), étage de service, loges vitrées au
  // dernier niveau, toit plat ; variante 1 B : auvent en porte-à-faux. 15 m au total (jugement).
  function pits(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const height = specs.get(landmark.id).height ?? 15
    const garages = high + 5.5
    const service = garages + 4
    const top = high + height
    plinth(origin, landmark, low, service, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.8, h: 4.2, d: 0.3, x: along + 1.5, z: front + 0.1, y: high + 2.1 }, tone(DOOR, 0.05))
    }
    // Loges : vitrage en léger retrait entre deux dalles claires.
    batch.box('paint', origin, { w: length - 1, h: top - service - 0.8, d: depth - 3, z: 1.2, y: (service + top - 0.8) / 2 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.6, d: depth, y: service + 0.3 }, tone(WHITE))
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 8) {
      batch.box('paint', origin, { w: 0.4, h: top - service - 0.8, d: 0.4, x: along, z: front + 1.6, y: (service + top - 0.8) / 2 }, tone(WHITE))
    }
    if (pitsRoof === 'B') {
      // Auvent : dalle mince qui couvre toute l'emprise, plus haute côté piste, poteaux à l'arrière.
      batch.box('roof', origin, { w: length, h: 0.5, d: depth - 0.2, y: top + 0.4, tiltX: 0.06 }, tone(WHITE))
      batch.box('paint', origin, { w: length, h: 1.2, d: 0.4, z: front + 0.2, y: top + 1.2 }, tone(WHITE))
      return
    }
    batch.box('paint', origin, { w: length, h: 0.8, d: depth, y: top - 0.4 }, tone(WHITE))
  }

  // Bureaux, loges : volume bas d'enduit clair, bandeaux vitrés à chaque niveau, toit plat.
  function offices(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? floors * 3.5
    const storey = height / floors
    const top = high + height
    plinth(origin, landmark, low, top, tone(RENDER, 0.03), 0.6)
    for (let floor = 0; floor < floors; floor += 1) {
      batch.box('paint', origin, { w: length - 2, h: storey * 0.45, d: depth - 0.2, y: high + floor * storey + storey * 0.55 }, tone(GLASS))
    }
    batch.box('paint', origin, { w: length, h: 0.6, d: depth, y: top + 0.3 }, tone(WHITE))
  }

  // Tribune : gradins qui montent vers l'arrière, mur du fond, joues, muret et grillage devant ; toit en appentis selon
  // la variante 2. Hauteur : 0,45 m par mètre de profondeur, 0,6 pour les tribunes principales (jugement).
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const main = specs.get(landmark.id).rows === 'main'
    const front = -depth / 2 + 1
    const rise = depth * (main ? 0.6 : 0.45)
    const steps = Math.max(5, Math.round((depth - 2) / 1.6))
    const run = (depth - 2) / steps
    plinth(origin, landmark, low, high + 0.3, tone(CONCRETE, 0.03))
    for (let step = 0; step < steps; step += 1) {
      const y = high + 1.2 + (rise * (step + 1)) / steps
      batch.box('paint', origin, { w: length - 1, h: y - high, d: run, z: front + run * (step + 0.5), y: (high + y) / 2 }, tone(step % 2 ? SEATS : CONCRETE, 0.02))
    }
    const back = high + 1.2 + rise
    batch.box('paint', origin, { w: length, h: back + 1.4 - high, d: 0.5, z: depth / 2 - 0.25, y: (high + back + 1.4) / 2 }, tone(CONCRETE))
    for (const end of [-1, 1]) batch.box('paint', origin, { w: 0.5, h: back - high, d: depth - 1, x: end * (length / 2 - 0.25), z: 0.5, y: (high + back) / 2 }, tone(CONCRETE))
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: high + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: high + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: high + 4 }, tone(STEEL))
    if (!main || standRoofs === 'B') return
    // Toit en appentis : poteaux au fond, pan qui remonte vers la piste, jusqu'au bord avant de l'emprise.
    const roofBack = back + 4
    const roofFront = back + 6
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: roofBack - back, d: 0.6, x: along, z: depth / 2 - 0.6, y: (back + roofBack) / 2 }, tone(STEEL))
    }
    const span = Math.hypot(depth, roofFront - roofBack)
    batch.box('roof', origin, { w: length, h: 0.5, d: span, y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofFront - roofBack, depth) }, tone(WHITE))
  }

  // Grande roue : plan de la roue le long de la piste (x local), deux jantes, rayons, nacelles, deux paires de pieds en A
  // de part et d'autre, socle bas. Diamètre tiré de la longueur de l'emprise, moyeu à `height − rayon` (hauteur 50 m :
  // jugement, voir lib/circuits/suzuka.js).
  function wheel(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const height = specs.get(landmark.id).height ?? 50
    const radius = Math.min(length / 2 - 1.5, height / 2 - 1)
    const hub = high + height - radius - 1.5
    const structure = tone(WHITE)
    const base = high + 0.4
    plinth(origin, { length: length * 0.6, depth: depth - 2 }, low, base, tone(CONCRETE), 0)
    // Jantes : 48 segments par jante, deux jantes à ±1,2 m.
    const segments = 48
    const chord = 2 * radius * Math.sin(Math.PI / segments) + 0.15
    for (const side of [-1.2, 1.2]) {
      for (let i = 0; i < segments; i += 1) {
        const angle = ((i + 0.5) / segments) * Math.PI * 2
        batch.box('paint', origin, { w: chord, h: 0.6, d: 0.5, x: Math.cos(angle) * radius, y: hub + Math.sin(angle) * radius, z: side, tiltZ: angle + Math.PI / 2 }, structure)
      }
      // Rayons.
      for (let i = 0; i < 16; i += 1) {
        const angle = (i / 16) * Math.PI * 2
        batch.box('paint', origin, { w: radius, h: 0.18, d: 0.18, x: (Math.cos(angle) * radius) / 2, y: hub + (Math.sin(angle) * radius) / 2, z: side, tiltZ: angle }, structure)
      }
    }
    // Moyeu.
    batch.box('paint', origin, { w: 2.4, h: 2.4, d: 4, y: hub }, tone(STEEL))
    // Nacelles : suspendues sous la jante, au milieu des deux jantes.
    const colours = GONDOLAS[wheelStyle]
    const cabins = 32
    for (let i = 0; i < cabins; i += 1) {
      const angle = (i / cabins) * Math.PI * 2
      batch.box('paint', origin, { w: 2, h: 2.3, d: 1.9, x: Math.cos(angle) * radius, y: hub + Math.sin(angle) * radius - 1.6, z: 0 }, tone(colours[i % colours.length], 0.04))
    }
    // Pieds en A : du sol, à ±(rayon × 0,45) le long de x, jusqu'au moyeu, de chaque côté (z ±3,5 au sol, ±2 en haut).
    const spread = radius * 0.45
    const legHeight = hub - base
    const lean = Math.atan2(spread, legHeight)
    const legLength = Math.hypot(spread, legHeight)
    for (const sideZ of [-1, 1]) {
      for (const sideX of [-1, 1]) {
        batch.box('paint', origin, { w: 0.9, h: legLength, d: 0.9, x: (sideX * spread) / 2, y: base + legHeight / 2, z: sideZ * 2.8, tiltZ: sideX * lean }, structure)
      }
    }
  }

  // Arbres : couronnes à l'échelle (une géométrie par taille arrondie), feuillus en boules, conifères en cônes.
  const crowns = new Map()
  const crownOf = (r) => {
    const key = `b${Math.round(r)}`
    if (!crowns.has(key)) crowns.set(key, own(new THREE.SphereGeometry(1, 7, 5).scale(Math.round(r), Math.round(r) * 0.82, Math.round(r))))
    return crowns.get(key)
  }
  const coneOf = (r) => {
    const key = `c${Math.round(r)}`
    if (!crowns.has(key)) crowns.set(key, own(new THREE.ConeGeometry(Math.round(r), Math.round(r) * 3.2, 7, 1)))
    return crowns.get(key)
  }
  function tree(origin, lx, lz, y, r) {
    if (random() < 0.45) {
      const trunk = r * 0.9
      batch.box('paint', origin, { w: 0.6, h: trunk, d: 0.6, x: lx, z: lz, y: y + trunk / 2 }, tone(BARK, 0.1))
      batch.add('leaf', coneOf(r * 0.8), origin, { x: lx, z: lz, y: y + trunk + Math.round(r * 0.8) * 1.6 }, tone(CONIFER[Math.floor(random() * CONIFER.length)], 0.12))
      return
    }
    const trunk = r * 0.85
    batch.box('paint', origin, { w: 0.7, h: trunk, d: 0.7, x: lx, z: lz, y: y + trunk / 2 }, tone(BARK, 0.1))
    batch.add('leaf', crownOf(r), origin, { x: lx, z: lz, y: y + trunk + r * 0.6 }, tone(BROADLEAF[Math.floor(random() * BROADLEAF.length)], 0.14))
  }

  // Bois : lisière serrée sur deux rangs, cœur semé autour d'une grille. Variante 4 B : sur une butte basse (demi-ellipsoïde
  // inscrite dans l'emprise, 8 % de son petit côté, 22 m au plus : jugement).
  function woodland(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const rise = woods === 'B' ? Math.min(22, Math.min(length, depth) * 0.08) : 0
    const a = length / 2
    const b = depth / 2
    const groundAt = (lx, lz) => high + rise * Math.sqrt(Math.max(0, 1 - (lx / a) ** 2 - (lz / b) ** 2))
    if (rise > 0) {
      const mound = own(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(a, rise, b))
      batch.add('ground', mound, origin, { y: high - 0.3 }, tone(MOUND))
    }
    const rMin = 4.5
    const rMax = 8
    const plant = (lx, lz) => {
      const r = rMin + random() * (rMax - rMin)
      const cx = Math.max(-a + r, Math.min(a - r, lx))
      const cz = Math.max(-b + r, Math.min(b - r, lz))
      tree(origin, cx, cz, groundAt(cx, cz) - 0.3, r)
    }
    const edgeStep = 10
    for (const inset of [rMax, rMax * 2.4]) {
      const w = length - 2 * inset
      const d = depth - 2 * inset
      if (w <= 0 || d <= 0) continue
      const perimeter = 2 * (w + d)
      for (let at = random() * edgeStep; at < perimeter; at += edgeStep * (0.8 + random() * 0.4)) {
        let lx
        let lz
        if (at < w) { lx = -w / 2 + at; lz = -d / 2 } else if (at < w + d) { lx = w / 2; lz = -d / 2 + at - w } else if (at < 2 * w + d) { lx = w / 2 - (at - w - d); lz = d / 2 } else { lx = -w / 2; lz = d / 2 - (at - 2 * w - d) }
        plant(lx + (random() - 0.5) * 4, lz + (random() - 0.5) * 4)
      }
    }
    const step = 17
    for (let lx = -a + rMax * 4; lx < a - rMax * 4; lx += step) {
      for (let lz = -b + rMax * 4; lz < b - rMax * 4; lz += step) plant(lx + (random() - 0.5) * step * 1.1, lz + (random() - 0.5) * step * 1.1)
    }
  }

  // Parc d'attractions : pavillons bas à deux pans semés sur une grille lâche, allées laissées libres, arbres entre eux.
  // Aucun manège dessiné faute de source (hauteurs absentes d'OSM) : [À FOURNIR].
  function park(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const cell = 34
    for (let lx = -length / 2 + cell / 2; lx <= length / 2 - cell / 2; lx += cell) {
      for (let lz = -depth / 2 + cell / 2; lz <= depth / 2 - cell / 2; lz += cell) {
        const pick = random()
        if (pick < 0.45) {
          const w = 12 + random() * 12
          const d = 9 + random() * 9
          const h = 4 + random() * 4
          const px = lx + (random() - 0.5) * (cell - w - 2)
          const pz = lz + (random() - 0.5) * (cell - d - 2)
          batch.box('paint', origin, { w, h: h + 0.6, d, x: px, z: pz, y: high + h / 2 - 0.3 }, tone(PAVILION[Math.floor(random() * PAVILION.length)], 0.05))
          batch.add('roof', kit.shapes.gable(THREE, w, d, Math.min(3, d * 0.25), resources), origin, { x: px, z: pz, y: high + h }, tone(PAVILION_ROOF[Math.floor(random() * PAVILION_ROOF.length)], 0.05))
        } else if (pick < 0.8) {
          for (let k = 0; k < 2; k += 1) tree(origin, lx + (random() - 0.5) * (cell - 12), lz + (random() - 0.5) * (cell - 12), high - 0.3, 3.5 + random() * 2.5)
        }
      }
    }
  }

  return { pits, offices, stand, wheel, wood: woodland, park }
}
