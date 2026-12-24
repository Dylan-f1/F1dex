// Dessin propre à Singapour : une fonction par `kind` de repère de lib/circuits/singapour.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
// Faits (hauteurs, colonnes, matériaux) : sources dans lib/circuits/singapour.js. Tout le reste (proportions, teintes,
// nombre de pièces) est un jugement de Claude, photos et plans [À FOURNIR]. Aucune enseigne, aucun écran allumé.

// Essai de choix (comme `?casino=` à Monaco), à retirer après le choix de Dylan : `?singapour=B` change le dessin des
// coques de l'Esplanade. A (par défaut) : pare-soleil triangulaires en relief ; B : coques lisses, facettes visibles.
const variant = () => (typeof window === 'undefined' ? 'A' : new URLSearchParams(window.location.search).get('singapour') === 'B' ? 'B' : 'A')

// Modèle du Flyer (choix A de Dylan, 2026-12-14), source scripts/models/singapore-flyer.sculta. Régénérer :
// npx -y sculta-3d eval --strict --scene --out public/models/singapour-flyer.glb scripts/models/singapore-flyer.sculta
const FLYER_MODEL_URL = '/models/singapour-flyer.glb'

const LAWN = '#5d7c3c' // gazon tondu (jugement de Claude)
const WHITE_STUCCO = '#ebe6d8' // façades coloniales blanches (City Hall, Cour suprême) : jugement d'après le souvenir du lieu
const COPPER = '#6a9283' // dôme de l'ancienne Cour suprême, cuivre patiné : jugement, photo [À FOURNIR]
const GRANITE = '#c4bcac' // Fullerton : « grey Aberdeen granite » (Wikipédia en), teinte claire : jugement
const ALUMINIUM = '#a8a69d' // pare-soleil de l'Esplanade (aluminium, Wikipédia en) ; teinte : jugement
const GLASS = '#6f7f86'
const TOWER_GLASS = '#93a3ab' // Marina Bay Sands : jugement
const STEEL = '#e4e7e8'

export default function builders(kit) {
  const { THREE, resources, batch, tone, footing, swappable, FOUNDATION, BAY } = kit
  const own = (geometry) => {
    resources.push(geometry)
    return geometry
  }
  const look = variant()
  const flyer = swappable(FLYER_MODEL_URL)

  // Singapore Flyer (Wikipédia : 165 m de haut, roue de 150 m, 28 cabines, terminal de trois étages). Roue dans le plan
  // de la rue, deux pieds en A, terminal bas vitré. Orientation, teintes et terminal : jugement de Claude.
  // Modèle Sculta posé à `high` (le plus haut du sol sous l'emprise) ; le socle, qui suit le terrain, reste en code. Tant
  // que le modèle n'est pas là, ou s'il ne charge pas, la roue en code (`flyer.batch`) reste affichée.
  function wheel(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const steel = tone(STEEL)
    const radius = 75
    const hub = high + 165 - radius
    const concrete = tone('#d9dcdc')
    const wheelBatch = flyer.batch
    flyer.site = { x, z, rotation, y: high, radius: 170 } // `radius` : du pied au haut de la roue (retrait avec la distance)
    batch.box('paint', origin, { w: length, h: high - low + FOUNDATION, d: depth, y: (low - FOUNDATION + high) / 2 }, concrete)
    wheelBatch.box('paint', origin, { w: length, h: 12, d: depth, y: high + 6 }, concrete)
    wheelBatch.box('water', origin, { w: length + 0.2, h: 3, d: depth + 0.2, y: high + 8 }, tone('#6f8796')) // bandeau vitré
    const rim = own(new THREE.TorusGeometry(radius, 1.1, 8, 96))
    for (const side of [-1.6, 1.6]) wheelBatch.add('paint', rim, origin, { y: hub, z: side }, steel)
    for (let spoke = 0; spoke < 28; spoke += 1) {
      const angle = (spoke / 28) * Math.PI * 2
      wheelBatch.box('paint', origin, { w: radius, h: 0.35, d: 0.35, x: Math.cos(angle) * radius / 2, y: hub + Math.sin(angle) * radius / 2, tiltZ: angle }, steel)
      wheelBatch.box('water', origin, { w: 4.2, h: 3.4, d: 4.2, x: Math.cos(angle) * (radius + 2.6), y: hub + Math.sin(angle) * (radius + 2.6) }, tone('#9fb3bf'))
    }
    for (const lean of [-1, 1]) {
      const footX = lean * 34
      const span = Math.hypot(footX, hub - high - 12)
      wheelBatch.box('paint', origin, { w: 2.2, h: span, d: 2.2, x: footX / 2, z: 5, y: (high + 12 + hub) / 2, tiltZ: Math.atan2(footX, hub - high - 12) }, steel)
    }
  }

  // Socle de terre sous une emprise plate (pelouse, parc) : du plus bas du sol à `high`.
  function lawn(origin, landmark, low, high, colour = LAWN) {
    const { length, depth } = landmark
    batch.box('ground', origin, { w: length, h: high - low + FOUNDATION + 0.15, d: depth, y: (low - FOUNDATION + high + 0.15) / 2 }, tone(colour, 0.06))
  }

  // Arbre à large couronne (arbre de pluie, courant dans les parcs du centre : jugement de Claude, espèce à confirmer).
  const crown = own(new THREE.SphereGeometry(1, 9, 6).scale(7, 3.4, 7))
  function rainTree(origin, lx, lz, y) {
    const scale = 0.8 + kit.random() * 0.35
    batch.box('paint', origin, { w: 0.8, h: 6 * scale, d: 0.8, x: lx, z: lz, y: y + 3 * scale }, tone('#5b4a3a', 0.1))
    batch.add('leaf', crown, origin, { x: lx, z: lz, y: y + 6 * scale + 2.4 }, tone('#3f6a32', 0.18))
  }

  // Padang : pelouse ouverte, lisse barrière blanche basse sur le pourtour, rangée d'arbres du côté opposé à la piste
  // (Connaught Drive). Barrière, arbres : jugement de Claude ; clubs aux deux bouts : [À FOURNIR], pas dessinés.
  function padang(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    lawn(origin, landmark, low, high)
    const white = tone('#f2f0ea')
    const inset = 4
    for (const [w, d, lx, lz] of [[length - 2 * inset, 0.12, 0, -depth / 2 + inset], [length - 2 * inset, 0.12, 0, depth / 2 - inset - 10], [0.12, depth - 2 * inset - 10, -length / 2 + inset, -5], [0.12, depth - 2 * inset - 10, length / 2 - inset, -5]]) {
      batch.box('paint', origin, { w, h: 0.12, d, x: lx, z: lz, y: high + 1 }, white)
    }
    for (let lx = -length / 2 + inset; lx <= length / 2 - inset; lx += 6) {
      for (const lz of [-depth / 2 + inset, depth / 2 - inset - 10]) batch.box('paint', origin, { w: 0.14, h: 1, d: 0.14, x: lx, z: lz, y: high + 0.5 }, white)
    }
    for (let lx = -length / 2 + 8; lx <= length / 2 - 8; lx += 17) rainTree(origin, lx, depth / 2 - 5, high)
  }

  // National Gallery Singapore. Au nord (premier rencontré, local -x quand le repère est à droite) l'ancien City Hall :
  // 18 colonnes corinthiennes de trois étages face au Padang ; au sud l'ancienne Cour suprême : rotonde à dôme, colonnes.
  // Hauteurs, longueurs et teinte : jugement de Claude.
  function gallery(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const front = -depth / 2
    const north = landmark.side === 'right' ? -1 : 1 // le nord est à l'arrière du sens de course (piste vers le sud)
    const split = length * 0.05 * north
    const hall = { from: north < 0 ? -length / 2 : split, to: north < 0 ? split : length / 2 }
    const court = { from: north < 0 ? split + 3 : -length / 2, to: north < 0 ? length / 2 : split - 3 }
    const podium = 3.2
    const columnHeight = 13.2 // « three-storey-high » : jugement 4,4 m par étage
    const top = high + podium + columnHeight + 5.5
    const stucco = tone(WHITE_STUCCO, 0.04)
    batch.box('paint', origin, { w: length, h: high + podium - base, d: depth, y: (base + high + podium) / 2 }, tone('#d9d3c3'))
    // City Hall : corps en retrait derrière la colonnade, entablement, attique.
    const hallLength = hall.to - hall.from
    const hallX = (hall.from + hall.to) / 2
    batch.box('facade', origin, { w: hallLength, h: top - high - podium, d: depth - 9, x: hallX, z: 4.5, y: (high + podium + top) / 2 }, stucco, BAY)
    const column = own(new THREE.CylinderGeometry(0.75, 0.85, columnHeight, 10))
    for (let i = 0; i < 18; i += 1) {
      const lx = hall.from + 6 + ((hallLength - 12) * i) / 17
      batch.add('paint', column, origin, { x: lx, z: front + 2.5, y: high + podium + columnHeight / 2 }, stucco)
    }
    batch.box('paint', origin, { w: hallLength, h: 3.2, d: 5, x: hallX, z: front + 2.5, y: high + podium + columnHeight + 1.6 }, stucco) // entablement
    batch.box('paint', origin, { w: hallLength - 6, h: 2.3, d: 3, x: hallX, z: front + 3.5, y: top - 1.15 }, stucco) // attique
    batch.box('paint', origin, { w: hallLength + 0.6, h: 0.6, d: depth - 8.4, x: hallX, z: 4.5, y: top + 0.3 }, tone('#d5cfbf')) // toit plat
    // Perron devant la colonnade.
    batch.box('paint', origin, { w: hallLength * 0.6, h: podium, d: 6, x: hallX, z: front + 1, y: high + podium / 2 - 0.4 }, tone('#cfc8b6'))
    // Cour suprême : corps, portique central à colonnes, tambour et dôme.
    const courtLength = court.to - court.from
    const courtX = (court.from + court.to) / 2
    batch.box('facade', origin, { w: courtLength, h: top - high - podium, d: depth - 4, x: courtX, z: 2, y: (high + podium + top) / 2 }, stucco, BAY)
    for (let i = 0; i < 8; i += 1) {
      const lx = courtX - 18 + (36 * i) / 7
      batch.add('paint', column, origin, { x: lx, z: front + 1.2, y: high + podium + columnHeight / 2 }, stucco)
    }
    batch.box('paint', origin, { w: 40, h: 3.2, d: 3.6, x: courtX, z: front + 1.4, y: high + podium + columnHeight + 1.6 }, stucco)
    batch.box('paint', origin, { w: courtLength + 0.6, h: 0.6, d: depth - 3.4, x: courtX, z: 2, y: top + 0.3 }, tone('#d5cfbf')) // toit plat
    const drum = own(new THREE.CylinderGeometry(11, 11, 7, 20))
    batch.add('paint', drum, origin, { x: courtX, z: 6, y: top + 3.5 }, stucco)
    batch.add('roof', kit.shapes.dome(THREE, 11.6, resources), origin, { x: courtX, z: 6, y: top + 7 }, tone(COPPER))
    batch.box('paint', origin, { w: 2.2, h: 3, d: 2.2, x: courtX, z: 6, y: top + 7 + 11.6 + 1.5 }, tone(COPPER)) // lanternon
  }

  // Civilian War Memorial : quatre piliers identiques de 70 m (Wikipédia en), effilés, blancs, sur une pelouse. Section,
  // écartement et teinte : jugement de Claude.
  function memorial(landmark) {
    const { x, z, rotation } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    lawn(origin, landmark, low, high)
    const pillar = own(new THREE.CylinderGeometry(0.9, 2.4, 70, 4, 1).rotateY(Math.PI / 4))
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      batch.add('paint', pillar, origin, { x: a * 4.5, z: b * 4.5, y: high + 35 }, tone('#f1efe9'))
    }
    batch.box('paint', origin, { w: 16, h: 0.6, d: 16, y: high + 0.3 }, tone('#d8d4ca'))
  }

  // The Fullerton Hotel : 37 m de haut ; soubassement lourd, colonnade dorique sur deux étages, étages au-dessus, portique
  // sur l'entrée (Wikipédia en). Granit gris clair. Proportions : jugement de Claude.
  function fullerton(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const front = -depth / 2
    const stone = tone(GRANITE, 0.04)
    const plinth = high + 8
    const colonnade = plinth + 9
    const roof = high + 37
    batch.box('shop', origin, { w: length, h: plinth - base, d: depth, y: (base + plinth) / 2 }, stone, BAY)
    batch.box('facade', origin, { w: length - 6, h: colonnade - plinth, d: depth - 6, y: (plinth + colonnade) / 2 }, tone('#b3ab9b'), BAY)
    const column = own(new THREE.CylinderGeometry(0.7, 0.8, colonnade - plinth, 10))
    // Colonnes sur la façade vers la piste et sur les deux côtés (l'arrière ne se voit pas de la piste).
    const middle = (plinth + colonnade) / 2
    for (let i = 0; i <= 20; i += 1) batch.add('paint', column, origin, { x: -length / 2 + 1.5 + ((length - 3) * i) / 20, z: front + 1.5, y: middle }, stone)
    for (let i = 1; i <= 12; i += 1) {
      const lz = front + 1.5 + ((depth - 3) * i) / 12
      for (const sign of [-1, 1]) batch.add('paint', column, origin, { x: sign * (length / 2 - 1.5), z: lz, y: middle }, stone)
    }
    batch.box('paint', origin, { w: length, h: 2, d: depth, y: colonnade + 1 }, stone) // entablement
    batch.box('facade', origin, { w: length - 2, h: roof - colonnade - 4, d: depth - 2, y: (colonnade + 2 + roof - 2) / 2 }, stone, BAY)
    batch.box('paint', origin, { w: length + 1, h: 1.6, d: depth + 1, y: roof - 1.2 }, stone) // corniche
    // Portique d'entrée au milieu de la façade vers la piste : six hautes colonnes, entablement, fronton.
    const tall = own(new THREE.CylinderGeometry(0.9, 1, roof - plinth, 10))
    for (let i = 0; i < 6; i += 1) batch.add('paint', tall, origin, { x: -12 + (24 * i) / 5, z: front + 0.9, y: (plinth + roof) / 2 }, stone)
    batch.box('paint', origin, { w: 28, h: 2.4, d: 3.6, z: front + 1.6, y: roof + 1.2 }, stone)
    batch.add('roof', kit.shapes.gable(THREE, 28, 3.6, 3.2, resources), origin, { z: front + 1.6, y: roof + 2.4 }, tone('#b9b19f'))
  }

  // Esplanade – Theatres on the Bay : deux coques de verre arrondies couvertes de plus de 7 000 pare-soleil triangulaires
  // en aluminium (Wikipédia en), posées sur un socle bas. Tailles des coques [À FOURNIR] : jugement de Claude.
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const euler = new THREE.Euler()
  const shade = own(new THREE.ConeGeometry(2.1, 2.2, 3, 1))
  function shell(origin, cx, base, rx, ry, rz) {
    const dome = own(new THREE.SphereGeometry(1, look === 'B' ? 18 : 28, look === 'B' ? 7 : 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, ry, rz))
    if (look === 'B') {
      // B : coque lisse aux facettes visibles, teinte d'aluminium.
      const facets = own(dome.toNonIndexed())
      facets.computeVertexNormals()
      batch.add('roof', facets, origin, { x: cx, y: base }, tone(ALUMINIUM))
      return
    }
    batch.add('water', dome, origin, { x: cx, y: base }, tone(GLASS))
    // A : pare-soleil en relief, répartis à pas à peu près constant sur la coque.
    const step = 4.6
    for (let ring = 1; (ring * step) / Math.max(rx, rz) < Math.PI / 2 - 0.05; ring += 1) {
      const polar = (ring * step) / Math.max(rx, rz)
      const around = Math.max(1, Math.round((2 * Math.PI * Math.sin(polar) * (rx + rz)) / 2 / step))
      for (let i = 0; i < around; i += 1) {
        const azimuth = (i / around) * Math.PI * 2 + ring * 0.37
        const px = Math.sin(polar) * Math.cos(azimuth)
        const py = Math.cos(polar)
        const pz = Math.sin(polar) * Math.sin(azimuth)
        normal.set(px / rx, py / ry, pz / rz).normalize()
        euler.setFromQuaternion(turn.setFromUnitVectors(up, normal))
        batch.add('roof', shade, origin, { x: cx + px * rx + normal.x * 0.9, y: base + py * ry + normal.y * 0.9, z: pz * rz + normal.z * 0.9, tiltX: euler.x, tiltY: euler.y, tiltZ: euler.z }, tone(ALUMINIUM, 0.08))
      }
    }
  }
  function esplanade(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const podium = high + 1.2 // promenade basse au bord de l'eau (jugement)
    batch.box('paint', origin, { w: length, h: podium - low + FOUNDATION, d: depth, y: (low - FOUNDATION + podium) / 2 }, tone('#cbc7bd'))
    // Deux coques côte à côte le long de la piste : la plus grande, puis l'autre ; entre elles un bâtiment bas.
    shell(origin, -length * 0.24, podium, 48, 34, Math.min(44, depth / 2 - 4))
    shell(origin, length * 0.27, podium, 44, 30, Math.min(40, depth / 2 - 6))
    batch.box('facade', origin, { w: 30, h: 12, d: depth * 0.5, x: length * 0.015, y: podium + 6 }, tone('#9aa0a0'), BAY)
  }

  // The Float@Marina Bay : plate-forme posée sur l'eau de la baie, au bord de Raffles Avenue (tribune et scène pendant le
  // Grand Prix, en travaux depuis 2023). Dessin : plateau gris, bassin derrière ; dimensions et tribune : [À FOURNIR],
  // jugement de Claude. L'eau ne couvre que l'emprise : la baie entière est un changement partagé.
  function float(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    batch.box('paint', origin, { w: length, h: high - low + FOUNDATION - 0.6, d: depth, y: (low - FOUNDATION + high - 0.6) / 2 }, tone('#7d8a8c'))
    batch.box('water', origin, { w: length, h: 0.2, d: depth * 0.45, z: depth * 0.275, y: high - 0.5 }, tone('#4f6f7d'))
    batch.box('paint', origin, { w: length - 4, h: 0.8, d: depth * 0.5, z: -depth * 0.22, y: high + 0.1 }, tone('#9c9e98'))
  }

  // Marina Bay Sands : trois tours de 55 étages à deux jambes (l'une, courbe, appuyée sur l'autre), réunies en haut par
  // le SkyPark de 340 m à 200 m de haut, porte-à-faux de 66,5 m au bout nord (Wikipédia en). Largeur des tours, écart,
  // largeur du SkyPark, bout du porte-à-faux (ici à +x local) : jugement de Claude.
  function mbs(landmark) {
    const { x, z, rotation, length, depth } = landmark
    const { low, high } = footing(landmark)
    const origin = { x, y: 0, z, rotation }
    const base = low - FOUNDATION
    const deck = high + 194 // dessous du SkyPark (« at a height of 200 m » : dessus)
    const glass = tone(TOWER_GLASS, 0.03)
    const from = -length / 2 + 20
    const to = length / 2 - 66.5 - 20
    const legDepth = depth * 0.3
    for (let tower = 0; tower < 3; tower += 1) {
      const tx = from + ((to - from) * tower) / 2
      // Jambe droite, côté piste.
      batch.box('facade', origin, { w: 36, h: deck - base, d: legDepth, x: tx, z: -depth / 2 + legDepth / 2, y: (base + deck) / 2 }, glass, BAY)
      // Jambe courbe : part de l'arrière de l'emprise et rejoint la première en haut, en tronçons.
      const pieces = 10
      for (let i = 0; i < pieces; i += 1) {
        const t0 = i / pieces
        const t1 = (i + 1) / pieces
        const lean = (t) => depth / 2 - legDepth / 2 - (depth - 2 * legDepth) * Math.sin((t * Math.PI) / 2)
        const y0 = base + (deck - base) * t0
        const y1 = base + (deck - base) * t1
        batch.box('facade', origin, { w: 36, h: y1 - y0 + 0.4, d: legDepth, x: tx, z: (lean(t0) + lean(t1)) / 2, y: (y0 + y1) / 2 }, glass, BAY)
      }
    }
    // SkyPark : plateau long, bord blanc, dessous clair.
    batch.box('paint', origin, { w: length, h: 6, d: 38, z: -depth / 2 + 19, y: deck + 3 }, tone('#d8dad7'))
    batch.box('leaf', origin, { w: length * 0.7, h: 1.2, d: 26, x: -length * 0.1, z: -depth / 2 + 19, y: deck + 6.6 }, tone('#4f7340', 0.1)) // jardins du toit
  }

  return { wheel, padang, gallery, memorial, fullerton, esplanade, float, mbs }
}
