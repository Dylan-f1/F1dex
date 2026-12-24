// Dessin propre à Djeddah : une fonction par `kind` de repère de lib/circuits/djeddah.js. Seul l'agent de ce circuit
// modifie ce fichier (docs/CIRCUITS.md). Appelée par components/drive-landmarks.js avec `kit` (outils partagés : THREE,
// road, resources, batch, tone, footing, body, random, groundY, swappable, material, materials, shapes, BAY, FOUNDATION).
//
// Rien n'est dessiné pour `lagoon` (place de la lagune) ni pour `vacant` (terrain vague de la variante B) : leur emprise
// garde seulement la place libre, sur le sol sableux du profil. L'eau est un changement partagé.

const PAVING = '#d9d0bd' // dallage clair de la promenade (jugement de Claude, photo [À FOURNIR])
const LAWN = '#7f9a4c' // pelouse arrosée (jugement de Claude)
const TRUNK = '#8a7352'
const FROND = '#5b8a3a'
const HOTEL = '#e8e0cf' // enduit clair (jugement de Claude, photo [À FOURNIR])

export default function builders(kit) {
  const { batch, tone, footing, body, random, FOUNDATION } = kit

  // Point du repère local (x le long de la piste, z vers l'extérieur) d'une emprise, en coordonnées du monde.
  const toWorld = ({ x, z, rotation }, lx, lz) => ({
    x: x + lx * Math.cos(rotation) + lz * Math.sin(rotation),
    z: z - lx * Math.sin(rotation) + lz * Math.cos(rotation),
  })

  // Palmier dattier : stipe droit, couronne de palmes inclinées. Dessin de Claude.
  function palm(spot, height, rotation) {
    const origin = { x: spot.x, y: 0, z: spot.z, rotation }
    const top = spot.y + height
    batch.box('paint', origin, { w: 0.45, h: height, d: 0.45, y: spot.y + height / 2 }, tone(TRUNK, 0.2))
    for (let frond = 0; frond < 7; frond += 1) {
      const angle = (frond / 7) * Math.PI * 2 + random() * 0.4
      const lean = 0.45 + random() * 0.3
      batch.box(
        'leaf',
        { x: spot.x + Math.cos(angle) * 1.4, y: 0, z: spot.z - Math.sin(angle) * 1.4, rotation: angle },
        { w: 3.6, h: 0.08, d: 0.8, y: top - Math.sin(lean) * 0.4, tiltZ: -lean },
        tone(FROND, 0.3),
      )
    }
  }

  // Promenade de la corniche, du côté de la piste : une bande de dallage, puis une bande de pelouse plantée d'une rangée
  // de palmiers. Le reste de l'emprise (vers la mer) reste nu : c'est la place de l'eau, non dessinée.
  function corniche(landmark) {
    const { length, depth, rotation } = landmark
    const paving = 9
    const lawn = 11
    const band = paving + lawn
    const front = -depth / 2
    const centre = toWorld(landmark, 0, front + band / 2)
    const { low, high } = footing({ x: centre.x, z: centre.z, rotation, length, depth: band })
    const level = high + 0.08
    const base = low - FOUNDATION
    const origin = { x: landmark.x, y: 0, z: landmark.z, rotation }
    batch.box('ground', origin, { w: length, h: level - base, d: paving, z: front + paving / 2, y: (base + level) / 2 }, tone(PAVING, 0.04))
    batch.box('ground', origin, { w: length, h: level + 0.04 - base, d: lawn, z: front + paving + lawn / 2, y: (base + level + 0.04) / 2 }, tone(LAWN, 0.08))
    // Bordure de pierre entre le dallage et la pelouse.
    batch.box('paint', origin, { w: length, h: 0.3, d: 0.35, z: front + paving, y: level + 0.15 }, tone(PAVING, 0.1))
    const step = 14
    const count = Math.max(1, Math.floor((length - 6) / step))
    for (let i = 0; i < count; i += 1) {
      const along = (i - (count - 1) / 2) * step + (random() - 0.5) * 1.5
      const spot = toWorld(landmark, along, front + paving + lawn / 2)
      palm({ ...spot, y: level }, 7 + random() * 3, rotation)
    }
  }

  // Hôtel du yacht-club : volume bas et nu (rez-de-chaussée, étages, corniche), sans enseigne.
  function lowhotel(landmark) {
    const { x, z, rotation, length, depth, floors } = landmark
    const { low, high } = footing(landmark)
    body({ x, y: 0, z, rotation }, { length, depth, floors, base: low - FOUNDATION, high, wall: tone(HOTEL, 0.05) })
  }

  return { corniche, lowhotel }
}
