// Dessin propre à Silverstone : une fonction par `kind` de repère de lib/circuits/silverstone.js. Seul l'agent de ce
// circuit modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés :
// THREE, road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY,
// FOUNDATION). Faits (tailles, niveaux, hauteurs, toits) : sources dans lib/circuits/silverstone.js. Tout le reste
// (profils, teintes, nombre de pièces) est un jugement de Claude, photos et coupes [À FOURNIR]. Volumes nus : aucune
// enseigne, aucun nom, aucun écran. Repère local : x le long de la piste, z vers l'extérieur (façade côté -z, vers la
// piste) ; rien ne dépasse de l'emprise au sol.

import circuit from '@/lib/circuits/silverstone'

// Choix de Dylan à faire (page de choix design/2026-12-14/vague2/silverstone/choix.html), un réglage par point, 'A' par
// défaut. `?silverstone=B` dans l'adresse essaie les trois en B sans rien changer (comme `?singapour=B`), à retirer
// après le choix.
// 1. Toit du Wing. A : aile pleine blanche, bord d'attaque épais côté voie, qui s'amincit vers l'arrière ;
//    B : lames grises espacées, profil plus bas.
export const WING_ROOF = 'A'
// 2. Toits des tribunes. A : toit seulement là où OSM en signale un (`roof: 'skillion'` : Hamilton A, Becketts) ;
//    B : toutes les tribunes couvertes.
export const STAND_ROOFS = 'A'
// 3. Bois et haies. A : masse sombre et serrée de feuillus ; B : feuillus plus clairs et mêlés, plus espacés, troncs visibles.
export const WOODS = 'A'
const trial = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('silverstone') === 'B'

// Teintes : jugement de Claude (photos Commons lues seulement, à confirmer par Dylan).
const WHITE = '#eceeec' // toit du Wing (A), structure claire
const SILVER = '#a7acb0' // lames du toit (B)
const GLASS = '#3f4d58' // vitrages sombres
const CONCRETE = '#b9b7b0'
const STEEL = '#7a828b'
const SEATS = '#8a9097' // gradins gris (sièges réels multicolores selon la tribune : [À FOURNIR])
const DOOR = '#596068' // portes des garages
const CLADDING = '#8d968f' // bardage des hangars
const RENDER = '#e3e0d8' // enduit clair (clubhouse, hôtel)
const BRICK = '#9c8a76' // couronnement de l'hôtel : jugement, photo [À FOURNIR]
const LEAF = { A: ['#3b5130', '#34492b', '#425a34'], B: ['#5b7040', '#6c7b46', '#4d6436', '#7a8550'] }
const BARK = '#4f4032'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, random, FOUNDATION } = kit
  const all = trial()
  const wingRoof = all ? 'B' : WING_ROOF
  const standRoofs = all ? 'B' : STAND_ROOFS
  const woods = all ? 'B' : WOODS
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const specs = new Map(circuit.landmarks.map((spec) => [spec.id, spec]))

  // Socle sous une emprise : du plus bas du sol à `top`.
  const plinth = (origin, landmark, low, top, colour, inset = 0) =>
    batch.box('paint', origin, { w: landmark.length - inset, h: top - (low - FOUNDATION), d: landmark.depth - inset, y: (low - FOUNDATION + top) / 2 }, colour)

  // Le Wing : 3 niveaux, 30 m au faîte (OSM). Rez-de-chaussée des garages (portes sombres vers la piste), deux étages
  // vitrés en retrait, puis le toit (variante 1). Bouts du bâtiment arrondis en vrai : ici droits, [À FOURNIR].
  function wing(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2
    const garages = high + 6
    const floors = high + 20 // haut du dernier niveau vitré
    const top = high + 30
    plinth(origin, landmark, low, garages, tone(CONCRETE, 0.03))
    for (let along = -length / 2 + 3; along < length / 2 - 3; along += 6) {
      batch.box('paint', origin, { w: 4.6, h: 4.4, d: 0.3, x: along + 1.5, z: front - 0.05 + 0.2, y: high + 2.2 }, tone(DOOR, 0.05))
    }
    // Étages : vitrage en léger retrait, dalles claires à chaque niveau.
    batch.box('paint', origin, { w: length - 2, h: floors - garages, d: depth - 4, z: 1.5, y: (garages + floors) / 2 }, tone(GLASS))
    for (const level of [garages, garages + 7, floors - 0.6]) {
      batch.box('paint', origin, { w: length, h: 0.6, d: depth - 1, z: 0.5, y: level + 0.3 }, tone(WHITE))
    }
    // Poteaux de la façade vitrée.
    for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 9) {
      batch.box('paint', origin, { w: 0.5, h: floors - garages, d: 0.5, x: along, z: front + 2, y: (garages + floors) / 2 }, tone(WHITE))
    }
    if (wingRoof === 'B') {
      // B : lames grises transversales, espacées, sur un profil bas incliné vers l'arrière.
      for (let along = -length / 2 + 2; along <= length / 2 - 2; along += 4) {
        batch.box('roof', origin, { w: 1.6, h: 0.8, d: depth - 1, x: along, y: floors + 4.5, tiltX: -0.12 }, tone(SILVER, 0.04))
      }
      batch.box('paint', origin, { w: length - 1, h: 3, d: depth - 6, z: 2, y: floors + 1.5 }, tone(STEEL))
      return
    }
    // A : profil d'aile, découpé en tronçons le long de la profondeur : épais et haut côté voie, mince à l'arrière.
    const pieces = 8
    const profile = (t) => ({ y: top - 1.6 - 7.5 * t ** 1.4, thick: 3.2 * (1 - t) + 0.5 })
    for (let piece = 0; piece < pieces; piece += 1) {
      const t0 = piece / pieces
      const t1 = (piece + 1) / pieces
      const a = profile(t0)
      const b = profile(t1)
      const z0 = front + 0.5 + (depth - 1) * t0
      const z1 = front + 0.5 + (depth - 1) * t1
      const span = Math.hypot(z1 - z0, b.y - a.y)
      batch.box('roof', origin, { w: length, h: (a.thick + b.thick) / 2, d: span + 0.2, z: (z0 + z1) / 2, y: (a.y + b.y) / 2, tiltX: -Math.atan2(b.y - a.y, z1 - z0) }, tone(WHITE))
    }
    // Mâts qui portent l'aile au-dessus des étages.
    for (let along = -length / 2 + 6; along <= length / 2 - 6; along += 18) {
      batch.box('paint', origin, { w: 0.8, h: top - floors - 3, d: 0.8, x: along, z: 0, y: (floors + top - 3) / 2 }, tone(STEEL))
    }
  }

  // Hôtel : 6 niveaux (OSM), toit plat. Enduit clair, bandeaux de fenêtres sombres sur les deux grandes faces, rez-de-chaussée
  // vitré. Pas de texture de façade du jeu (arcades, corniches : un immeuble ancien, pas un hôtel des années 2010).
  function hotel(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const storey = 3.3
    const top = high + floors * storey
    plinth(origin, landmark, low, top, tone(RENDER, 0.03), 0.6)
    batch.box('paint', origin, { w: length - 2, h: storey - 0.8, d: depth - 0.2, y: high + (storey - 0.8) / 2 + 0.2 }, tone(GLASS))
    for (let floor = 1; floor < floors; floor += 1) {
      batch.box('paint', origin, { w: length - 3, h: 1.5, d: depth - 0.2, y: high + floor * storey + 1.4 }, tone(GLASS))
    }
    batch.box('paint', origin, { w: length, h: 0.9, d: depth, y: top + 0.45 }, tone(BRICK, 0.04))
  }

  // Tribune : gradins qui montent vers l'arrière, mur du fond, joues, muret et grillage devant ; toit en appentis selon
  // la variante 2. Hauteur : 0,45 m par mètre de profondeur (jugement).
  function stand(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const front = -depth / 2 + 1
    const rise = depth * 0.45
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
    // Muret et grillage de sécurité devant la tribune (grillage : poteaux et lisses, transparence non dessinée).
    batch.box('paint', origin, { w: length, h: 1.2, d: 0.3, z: -depth / 2 + 0.3, y: high + 0.6 }, tone(CONCRETE))
    for (let along = -length / 2 + 0.5; along <= length / 2 - 0.5; along += 4) {
      batch.box('paint', origin, { w: 0.12, h: 4, d: 0.12, x: along, z: -depth / 2 + 0.2, y: high + 2 }, tone(STEEL))
    }
    batch.box('paint', origin, { w: length, h: 0.1, d: 0.1, z: -depth / 2 + 0.2, y: high + 4 }, tone(STEEL))
    const covered = specs.get(landmark.id).roof === 'skillion' || standRoofs === 'B'
    if (!covered) return
    // Toit en appentis : poteaux au fond, pan qui remonte vers la piste, jusqu'au bord avant de l'emprise.
    const roofBack = back + 4
    const roofFront = back + 6
    for (let along = -length / 2 + 1; along <= length / 2 - 1; along += 10) {
      batch.box('paint', origin, { w: 0.6, h: roofBack - back, d: 0.6, x: along, z: depth / 2 - 0.6, y: (back + roofBack) / 2 }, tone(STEEL))
    }
    const span = Math.hypot(depth, roofFront - roofBack)
    batch.box('roof', origin, { w: length, h: 0.5, d: span, y: (roofBack + roofFront) / 2, tiltX: Math.atan2(roofFront - roofBack, depth) }, tone(WHITE))
  }

  // Clubhouse : deux niveaux d'enduit clair, bandeau vitré à l'étage, toit plat débordant.
  function pavilion(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const top = high + floors * 3.6
    plinth(origin, landmark, low, top, tone(RENDER), 1.2)
    batch.box('paint', origin, { w: length - 1.4, h: 2, d: 0.3, z: -depth / 2 + 0.6, y: high + 5 }, tone(GLASS))
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: top + 0.25 }, tone(WHITE))
  }

  // Anciens stands : rangée basse de garages, portes vers la piste, toit plat (5 m : jugement).
  function garages(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const top = high + 5
    plinth(origin, landmark, low, top, tone(CONCRETE, 0.04))
    for (let along = -length / 2 + 2.5; along < length / 2 - 2; along += 5) {
      batch.box('paint', origin, { w: 4, h: 3.6, d: 0.2, x: along + 0.5, z: -depth / 2 - 0.05 + 0.15, y: high + 1.8 }, tone(DOOR, 0.06))
    }
    batch.box('paint', origin, { w: length, h: 0.5, d: depth, y: top + 0.25 }, tone(WHITE))
  }

  // Hangar bas en bardage, toit à faible pente (ou plat : `roof: 'flat'`). Hauteur : `height` du repère (jugement).
  function shed(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const spec = specs.get(landmark.id)
    const height = spec.height ?? 9
    const flat = spec.roof === 'flat'
    plinth(origin, landmark, low, high + height, tone(CLADDING, 0.06))
    if (flat) {
      batch.box('paint', origin, { w: length + 0.4, h: 0.8, d: depth + 0.4, y: high + height + 0.4 }, tone(CONCRETE))
      return
    }
    batch.add('roof', kit.shapes.gable(THREE, length - 0.6, depth - 0.6, Math.min(4, depth * 0.08), resources), origin, { y: high + height }, tone(SILVER, 0.05))
  }

  // Couronnes à l'échelle : une géométrie par rayon arrondi (quelques-unes seulement).
  const crowns = new Map()
  const crownOf = (r) => {
    const key = Math.round(r)
    if (!crowns.has(key)) crowns.set(key, own(new THREE.SphereGeometry(1, 7, 5).scale(key, key * 0.82, key)))
    return crowns.get(key)
  }
  function broadleaf(origin, lx, lz, y, r, palette, showTrunk) {
    const height = r * (showTrunk ? 1.25 : 0.85)
    batch.box('paint', origin, { w: 0.7, h: height, d: 0.7, x: lx, z: lz, y: y + height / 2 }, tone(BARK, 0.1))
    batch.add('leaf', crownOf(r), origin, { x: lx, z: lz, y: y + height + r * 0.6 }, tone(palette[Math.floor(random() * palette.length)], 0.14))
  }

  // Bois : lisière serrée sur deux rangs, cœur semé au hasard autour d'une grille (pas de sol propre : un rectangle de sous-bois
  // se voyait d'en haut comme une dalle). La lisière est ce qu'on voit de la piste.
  function woodland(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const palette = LEAF[woods]
    const sparse = woods === 'B'
    const edgeStep = sparse ? 17 : 12
    const rMin = sparse ? 5 : 6.5
    const rMax = sparse ? 9 : 10.5
    const plant = (lx, lz) => {
      const r = rMin + random() * (rMax - rMin)
      const cx = Math.max(-length / 2 + r, Math.min(length / 2 - r, lx))
      const cz = Math.max(-depth / 2 + r, Math.min(depth / 2 - r, lz))
      broadleaf(origin, cx, cz, high, r, palette, sparse)
    }
    for (const inset of [rMax, rMax * 2.6]) {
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
    const step = sparse ? 30 : 19
    for (let lx = -length / 2 + rMax * 4; lx < length / 2 - rMax * 4; lx += step) {
      for (let lz = -depth / 2 + rMax * 4; lz < depth / 2 - rMax * 4; lz += step) plant(lx + (random() - 0.5) * step * 1.1, lz + (random() - 0.5) * step * 1.1)
    }
  }

  // Haie : bande taillée de 2,4 m, arbres isolés pris dedans tous les 30 à 45 m.
  function hedgerow(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const palette = LEAF[woods]
    batch.box('leaf', origin, { w: length - 1, h: high + 2.4 - (low - FOUNDATION), d: 2.4, y: (low - FOUNDATION + high + 2.4) / 2 }, tone(palette[0], 0.08))
    const r = Math.min(5.5, depth / 2 - 0.3)
    for (let along = -length / 2 + r + random() * 10; along < length / 2 - r; along += 30 + random() * 15) {
      broadleaf(origin, along, 0, high, r * (0.8 + random() * 0.2), palette, true)
    }
  }

  return { wing, hotel, stand, pavilion, garages, shed, wood: woodland, hedge: hedgerow }
}
