// Tunnel de Monaco en galerie (choix de Dylan, 2026-12-01, d'après une photo) : plafond plat, côté mer ouvert entre
// des piliers derrière un muret, paroi carrelée côté terre, deux files de luminaires le long des bords, et deux façades
// à ouverture rectangulaire. Bornes et cotes dans lib/tunnel.js. Le plafond projette son ombre : à
// l'intérieur, le soleil n'entre pas, et seuls les luminaires (des pièces lumineuses, pas de vraies lumières, pour ne
// pas recompiler les matériaux en cours de route) éclairent le plafond. Rien n'est dessiné hors de Monaco.

import { getScenery } from '@/lib/circuit-scenery'
import { cityPalette } from '@/lib/circuit-setting'
import { CITY } from '@/lib/city-layout'
import { indexAt, offsetPoint, pointAt } from '@/lib/drive-track'
import { seededRandom } from '@/lib/noise'
import { heightAt } from '@/lib/relief'
import { TUNNEL, galleryPillars, galleryProfile, getTunnel, roofPlan } from '@/lib/tunnel'
import { createBatch } from './drive-batch'
import { breakTiling, facadeAtlasTexture, masonryTexture, tunnelConcreteTexture, tunnelTileTexture } from './drive-textures'

const TILE = 6 // m par répétition de la texture
const RING_STEP = 5 // m entre deux anneaux de la galerie
const INNER = '#b3aea2'
const OUTER = '#c8bb9e'
const FRAME = '#d6c7a4'
// Dalle du toit du tunnel : teinte choisie par Claude, photos [À FOURNIR].
const STONE_DECK = '#cdbf9f'

export function buildTunnel(THREE, road, resources) {
  const group = new THREE.Group()
  const tunnel = getTunnel(road)
  if (!tunnel) return { group }
  // Béton noirci et carrelage (2026-12-15) : joints de coffrage, suie, coulures ; carreaux de 30 × 15 cm.
  const concrete = tunnelConcreteTexture(THREE)
  const tiles = tunnelTileTexture(THREE)
  resources.push(concrete, tiles)
  const material = (settings) => {
    const made = new THREE.MeshStandardMaterial(settings)
    resources.push(made)
    return made
  }
  const level = (s) => heightAt(road, s)

  // Pièces balayées le long de la route : des anneaux pris tous les RING_STEP m, reliés deux à deux, réunis par
  // matière (un seul objet par matière). `profile` : [écart, hauteur] ; deux points égaux qui se suivent font une arête
  // vive.
  const sweeps = new Map()
  function sweep(key, profile, { tint, dim = false, from = tunnel.from, to = tunnel.to, tile = TILE, lift = 0 }) {
    if (!sweeps.has(key)) sweeps.set(key, { positions: [], uvs: [], colours: [], indices: [] })
    const part = sweeps.get(key)
    const first = part.positions.length / 3
    const rings = []
    for (let s = from; s < to - 1e-6; s += RING_STEP) rings.push(s)
    rings.push(to)
    const around = profile.reduce((list, point, index) => [...list, index === 0 ? 0 : list[index - 1] + Math.hypot(point[0] - profile[index - 1][0], point[1] - profile[index - 1][1])], [])
    const colour = new THREE.Color()
    rings.forEach((s, ring) => {
      const index = indexAt(road, s)
      const base = level(s) + lift
      profile.forEach(([across, up], column) => {
        const spot = offsetPoint(road, index, across)
        part.positions.push(spot.x, base + up, spot.z)
        part.uvs.push(s / tile, around[column] / tile)
        // Plus sombre près du sol (poussière des pneus), clair au plafond.
        colour.set(tint).multiplyScalar(dim ? 0.62 + 0.38 * Math.min(1, Math.max(0, up / 4)) : 1)
        part.colours.push(colour.r, colour.g, colour.b)
      })
      if (ring > 0) {
        const width = profile.length
        for (let column = 0; column < width - 1; column += 1) {
          const a = first + (ring - 1) * width + column
          const b = first + ring * width + column
          part.indices.push(a, b, a + 1, a + 1, b, b + 1)
        }
      }
    })
  }
  function flush(key, settings) {
    const part = sweeps.get(key)
    if (!part) return null
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(part.uvs, 2))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(part.colours, 3))
    geometry.setIndex(part.indices)
    geometry.computeVertexNormals()
    resources.push(geometry)
    const mesh = new THREE.Mesh(geometry, material({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, ...settings }))
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const { height: ceiling, pillar, parapet, tile } = TUNNEL.gallery
  // Paroi carrelée côté terre (teinte d'après la photo), plafond de béton, muret côté mer.
  sweep('tiles', galleryProfile(0).slice(0, 2), { tint: tile, dim: true, tile: 1.2 })
  sweep('lining', galleryProfile(0).slice(1), { tint: INNER })
  sweep('shell', galleryProfile(TUNNEL.shell), { tint: OUTER })
  const edge = -(TUNNEL.half + 0.4)
  sweep('lining', [[edge, -0.5], [edge, parapet], [edge + 0.5, parapet], [edge + 0.5, -0.5]], { tint: INNER })
  // Chemin de câbles et conduite le long de la paroi carrelée, sous le plafond.
  const land = TUNNEL.half
  sweep('tray', [[land - 0.02, ceiling - 1.15], [land - 0.4, ceiling - 1.15], [land - 0.4, ceiling - 1.02]], { tint: '#7d8287' })
  sweep('tray', [[land - 0.02, ceiling - 0.55], [land - 0.18, ceiling - 0.55], [land - 0.18, ceiling - 0.4], [land - 0.02, ceiling - 0.4]], { tint: '#9a8f78' })
  flush('tiles', { map: tiles, roughness: 0.55 })
  const lining = flush('lining', { map: concrete })
  const shell = flush('shell', { map: concrete })
  for (const mesh of [lining, shell]) if (mesh) breakTiling(mesh.material)
  flush('tray', { roughness: 0.5, metalness: 0.4 })
  const posts = createBatch(THREE)
  for (const at of galleryPillars(road)) {
    const index = indexAt(road, at)
    const spot = offsetPoint(road, index, -(TUNNEL.half + 0.4 + pillar / 2))
    posts.box('pillar', { x: spot.x, y: 0, z: spot.z, rotation: pointAt(road, at).heading }, { w: pillar, h: ceiling + 2, d: pillar, y: level(at) + ceiling / 2 - 1 }, new THREE.Color(INNER))
  }
  posts.build(group, { pillar: { material: breakTiling(material({ vertexColors: true, map: concrete, roughness: 0.95 })), cast: true } }, resources)

  // Luminaires : deux files de barres claires au plafond.
  const batch = createBatch(THREE)
  const lamp = new THREE.Color('#fff2cc')
  const housing = new THREE.Color('#3b3f44')
  const fanGrey = new THREE.Color('#8d9297')
  const hollow = new THREE.Color('#121417')
  const exitGreen = new THREE.Color('#1f9e57')
  const sosOrange = new THREE.Color('#d8752a')
  const { every, inset } = TUNNEL.lamps
  const lampAcross = TUNNEL.half - inset
  for (let s = tunnel.from + every; s < tunnel.to - 2; s += every) {
    const index = indexAt(road, s)
    const ahead = offsetPoint(road, indexAt(road, s + 1), 0)
    const here = offsetPoint(road, index, 0)
    const rotation = Math.atan2(-(ahead.z - here.z), ahead.x - here.x)
    for (const side of [-1, 1]) {
      const spot = offsetPoint(road, index, side * lampAcross)
      batch.box('lamp', { x: spot.x, y: 0, z: spot.z, rotation }, { w: 1.9, h: 0.1, d: 0.34, y: level(s) + ceiling - 0.16 }, lamp)
      // Boîtier de métal autour du tube.
      batch.box('metal', { x: spot.x, y: 0, z: spot.z, rotation }, { w: 2.1, h: 0.14, d: 0.5, y: level(s) + ceiling - 0.07 }, housing)
    }
  }
  // Équipements (2026-12-15, jugement de Claude d'après des tunnels routiers, photos du tunnel Louis II [À FOURNIR]) :
  // ventilateurs par paires sous le plafond, panneaux verts d'issue de secours et niches d'appel orange côté terre.
  const fan = new THREE.CylinderGeometry(0.42, 0.42, 2.8, 16).rotateZ(Math.PI / 2)
  const fanMouth = new THREE.CylinderGeometry(0.35, 0.35, 2.82, 16, 1, true).rotateZ(Math.PI / 2)
  resources.push(fan, fanMouth)
  const frameAt = (s, across) => {
    const index = indexAt(road, s)
    const ahead = offsetPoint(road, indexAt(road, s + 1), 0)
    const here = offsetPoint(road, index, 0)
    const spot = offsetPoint(road, index, across)
    return { x: spot.x, y: 0, z: spot.z, rotation: Math.atan2(-(ahead.z - here.z), ahead.x - here.x) }
  }
  for (let s = tunnel.from + 45; s < tunnel.to - 30; s += 70) {
    for (const across of [-3.4, 3.4]) {
      const origin = frameAt(s, across)
      batch.add('metal', fan, origin, { y: level(s) + ceiling - 0.62 }, fanGrey)
      batch.add('hollow', fanMouth, origin, { y: level(s) + ceiling - 0.62 }, hollow)
      batch.box('metal', origin, { w: 0.1, h: 0.2, d: 0.1, x: -0.8, y: level(s) + ceiling - 0.1 }, housing)
      batch.box('metal', origin, { w: 0.1, h: 0.2, d: 0.1, x: 0.8, y: level(s) + ceiling - 0.1 }, housing)
    }
  }
  for (let s = tunnel.from + 20; s < tunnel.to - 10; s += 50) {
    const origin = frameAt(s, TUNNEL.half - 0.04)
    batch.box('lamp', origin, { w: 0.62, h: 0.3, d: 0.06, y: level(s) + 2.7 }, exitGreen)
    batch.box('lamp', origin, { w: 0.2, h: 0.14, d: 0.07, x: -0.12, y: level(s) + 2.7 }, lamp)
  }
  for (let s = tunnel.from + 45; s < tunnel.to - 20; s += 100) {
    const origin = frameAt(s, TUNNEL.half - 0.06)
    batch.box('metal', origin, { w: 1, h: 1.1, d: 0.12, y: level(s) + 2.2 }, sosOrange)
    batch.box('hollow', origin, { w: 0.6, h: 0.5, d: 0.13, y: level(s) + 2.3 }, hollow)
  }
  const lampMaterial = new THREE.MeshBasicMaterial({ vertexColors: true })
  resources.push(lampMaterial)
  batch.build(group, {
    lamp: { material: lampMaterial, cast: false, receive: false },
    metal: { material: material({ vertexColors: true, roughness: 0.55, metalness: 0.35 }), cast: true },
    hollow: { material: material({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), cast: false },
  }, resources)

  // Façades : un mur plein percé d'une ouverture rectangulaire (photo de l'entrée côté Portier), posé en travers de la route à chaque bout.
  const { half, height, depth } = TUNNEL.portal
  const frame = material({ map: concrete, color: FRAME, roughness: 0.95, side: THREE.DoubleSide })
  for (const s of [tunnel.from, tunnel.to]) {
    const index = indexAt(road, s)
    const centre = offsetPoint(road, index, 0)
    const right = offsetPoint(road, index, 1)
    const shape = new THREE.Shape([new THREE.Vector2(-half, -3), new THREE.Vector2(half, -3), new THREE.Vector2(half, height), new THREE.Vector2(-half, height)])
    const hole = [[-(TUNNEL.half + 1), -2], [TUNNEL.half, -2], [TUNNEL.half, ceiling], [-(TUNNEL.half + 1), ceiling]]
    shape.holes.push(new THREE.Path(hole.map(([across, up]) => new THREE.Vector2(across, up))))
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    geometry.translate(0, 0, -depth / 2)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE)
    resources.push(geometry)
    const wall = new THREE.Mesh(geometry, frame)
    wall.position.set(centre.x, level(s), centre.z)
    wall.rotation.y = Math.atan2(-(right.z - centre.z), right.x - centre.x)
    wall.castShadow = true
    wall.receiveShadow = true
    group.add(wall)
  }

  buildRoof()
  return { group }

  // Toit du tunnel (choix de Dylan, 2026-12-01) : la dalle plate, puis des immeubles. L'hôtel posé sur le tunnel
  // (lib/circuits/monaco.js) garde sa place : rien d'autre ne se pose sous lui.
  function buildRoof() {
    const hotel = getScenery(road).landmarks.find((landmark) => landmark.overhead)
    const skip = hotel ? [hotel.s - hotel.length / 2, hotel.s + hotel.length / 2] : null
    const plan = roofPlan(road, { skip, random: seededRandom(`toit:${road.key}`) })
    if (!plan) return
    const { half: deckHalf, top } = plan.deck
    const edge = (across, from, to) => [[across, from], [across, to]]
    // Dalle : deux flancs de pierre jusque sous le sol, et le dessus plat (arêtes vives).
    // Le flanc côté mer commence au-dessus du plafond : dessous, la galerie est ouverte.
    const seaFoot = TUNNEL.gallery.height + TUNNEL.shell
    sweep('deck', [...edge(-deckHalf, seaFoot, top), [-deckHalf, top], [deckHalf, top], ...edge(deckHalf, top, -2)], { tint: STONE_DECK, tile: 3 })
    const masonry = masonryTexture(THREE)
    // Façades en images de 4 × 4 travées toutes différentes (2026-12-16, comme les immeubles de la rue) ; le motif suit l'abscisse
    // de la route, deux immeubles voisins ne montrent donc pas les mêmes fenêtres.
    const facade = facadeAtlasTexture(THREE)
    resources.push(masonry, facade)
    const decor = createBatch(THREE)
    const colour = new THREE.Color()
    const random = seededRandom(`toit-rendu:${road.key}`)
    const frame = (s) => {
      const index = indexAt(road, s)
      return { index, base: level(s) + top, rotation: pointAt(road, s).heading }
    }

    // Immeubles qui suivent la courbe de la route, posés sur la dalle : façades à fenêtres des deux côtés, pignons aux
    // bouts, corniche, toit en terrasse.
    const palette = cityPalette(road)
    const depth = deckHalf - 0.4
    for (const block of plan.blocks) {
      const height = block.floors * CITY.bay
      const tint = palette.walls[Math.floor(random() * palette.walls.length)]
      const range = { from: block.from, to: block.to, lift: top }
      sweep('facade', [[-depth, 0], [-depth, height]], { tint, tile: CITY.bay, ...range })
      sweep('facade', [[depth, 0], [depth, height]], { tint, tile: CITY.bay, ...range })
      sweep('cornice', [[-depth - 0.3, height - 0.4], [-depth - 0.3, height], [-depth - 0.3, height], [depth + 0.3, height], [depth + 0.3, height], [depth + 0.3, height - 0.4]], { tint: colour.set(tint).multiplyScalar(0.88).getStyle(), ...range })
      for (const s of [block.from, block.to]) {
        const { index, base, rotation } = frame(s)
        const centre = offsetPoint(road, index, 0)
        decor.box('gable', { x: centre.x, y: 0, z: centre.z, rotation }, { w: 0.4, h: height, d: depth * 2, y: base + height / 2 }, colour.set(tint), CITY.bay)
      }
      // Local technique sur le toit.
      const { index, base, rotation } = frame((block.from + block.to) / 2)
      const centre = offsetPoint(road, index, 0)
      decor.box('roofbox', { x: centre.x, y: 0, z: centre.z, rotation }, { w: 4, h: 2.4, d: 4, y: base + height + 1.2 }, colour.set('#b9b2a4'))
    }
    flush('facade', { map: facade, roughness: 0.92 })
    flush('cornice', {})
    flush('deck', { map: masonry })
    decor.build(group, {
      roofbox: { material: material({ vertexColors: true, roughness: 0.9 }), cast: true },
      gable: { material: material({ vertexColors: true, roughness: 0.92, map: facade }), cast: true },
    }, resources)
  }
}
