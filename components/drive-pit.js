// Voie des stands à l'écran : revêtement, lignes, muret, panneaux, emplacement du box avec ses bras, son feu et son
// équipe. La géométrie vient de lib/pit-lane.js : on touche le muret là où on le voit.

import { offsetPoint, pointAt, indexAt } from '@/lib/drive-track'
import { LIFT, POSES, WHEEL_SPOTS, crewMode, crewTargets, idleTargets, stopFrame, STOP_TIMES } from '@/lib/pit-crew'
import { playerGarage } from '@/lib/pit-garage'
import { PIT_LANE, getPitLane, laneInner, laneOuter, relOf } from '@/lib/pit-lane'
import { PIT_RULES } from '@/lib/pit-stop'
import { heightAt } from '@/lib/relief'
import { createBatch } from './drive-batch'
import { buildPitBack } from './drive-pit-back'
import { WHEEL, createCrew } from './drive-crew'
import { asphaltTexture, concreteTexture, pitSignTexture } from './drive-textures'

const ASPHALT_TILE = 6 // m
const SIGN_AHEAD = 70 // m avant l'entrée : panneau « STANDS »
// Bras au-dessus de l'emplacement : hauteur, demi-longueur le long de la voie, écart des deux rails à son axe.
const ARMS = { height: 3.35, ends: 3.3, rail: 1.25 }
const MEET = 2.5 // m : l'équipe qui attend se décale d'autant, au plus, vers la voiture qui arrive
const CREW_REACH = 250 // m : au-delà, l'équipe n'est plus dessinée
const LAMP = { off: '#2a1210', busy: '#ff2a1c', go: '#36d44a' }
const GO_SECONDS = 2.5 // feu vert après l'arrêt

export function buildPit(THREE, road, resources) {
  const group = new THREE.Group()
  const lane = getPitLane(road)
  if (!lane) {
    const idle = (state) => ({ lift: 0, mounted: true, compound: state.tyre.compound })
    return { group, update: idle, reset() {}, setColours() {} }
  }
  const edge = road.width / 2
  // Mesures en travers de cette voie (lib/pit-lane.js). `garagesBetween` : garages entre la piste et la voie (Monaco).
  const dims = lane.dims
  const garagesBetween = dims.garages === 'between'
  const count = road.points.length
  const level = (index) => road.relief?.heights[index] ?? 0
  const keep = (thing) => {
    resources.push(thing)
    return thing
  }
  const material = (settings) => keep(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...settings }))
  const flat = (settings, offset) =>
    material({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -offset, polygonOffsetUnits: -offset, ...settings })
  const colour = (hex) => new THREE.Color(hex)

  // Échantillons de la piste entre deux abscisses comptées depuis la ligne de départ.
  function samples(from, to) {
    const first = indexAt(road, from)
    const length = (indexAt(road, to) - first + count) % count
    return Array.from({ length: length + 1 }, (_, step) => (first + step) % count)
  }

  // Bande qui suit la piste de `from` à `to`. `section(rel)` : suite de points [écart à l'axe côté stands, hauteur au
  // dessus de la piste, couleur] en travers.
  function ribbon(from, to, surface, section) {
    const positions = []
    const uvs = []
    const colours = []
    const indices = []
    let columns = 0
    samples(from, to).forEach((index, row) => {
      const rel = relOf(road, road.cumulative[index])
      const across = section(rel)
      columns = across.length
      for (const [p, height, tint] of across) {
        const spot = offsetPoint(road, index, lane.sign * p)
        positions.push(spot.x, level(index) + height, spot.z)
        uvs.push((p + height) / ASPHALT_TILE, road.cumulative[index] / ASPHALT_TILE)
        colours.push(tint.r, tint.g, tint.b)
      }
      if (row === 0) return
      for (let column = 0; column < columns - 1; column += 1) {
        const a = (row - 1) * columns + column
        const c = row * columns + column
        indices.push(a, a + 1, c, a + 1, c + 1, c)
      }
    })
    if (indices.length === 0) return
    const geometry = keep(new THREE.BufferGeometry())
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, surface)
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // ---------------------------------------------------------------- Revêtement et lignes
  const asphalt = flat({ map: keep(asphaltTexture(THREE)) }, 1)
  const concrete = keep(concreteTexture(THREE))
  const apron = flat({ map: concrete }, 2)
  const paint = flat({ roughness: 0.75 }, 5)
  const white = colour('#ffffff')
  const line = colour('#e4e7e8')
  const yellow = colour('#d9b21c')
  const inner = (rel) => laneInner(road, lane, rel)
  ribbon(lane.entry, lane.exit, apron, (rel) => [
    [edge, 0.014, white],
    [inner(rel), 0.014, white],
  ])
  // Matières aux couleurs de l’écurie, changées sans reconstruire le décor.
  const kitMain = material({ roughness: 0.6, emissive: '#2b303a', emissiveIntensity: 0.14 })
  const kitAccent = material({ roughness: 0.6, emissive: '#c9ced6', emissiveIntensity: 0.14 })
  const garage = playerGarage(road)
  // De la voie au fond des garages : du béton, pas de l’herbe. Sous le bâtiment, il suit la pente de la route.
  // (Garages entre la piste et la voie : le béton de la piste à la voie les porte déjà.)
  if (garage && !garagesBetween) {
    ribbon(lane.building.from - road.spacing, lane.building.to + road.spacing, apron, () => [
      [edge + dims.width, 0.012, white],
      [edge + dims.width + 1.2 + 8.4, 0.012, white],
    ])
  }
  const grey = colour('#c9ccd2')
  ribbon(lane.entry, lane.exit, asphalt, (rel) => [
    [inner(rel), 0.016, grey],
    [laneOuter(road, lane, rel), 0.016, grey],
  ])
  const stripe = (from, to, at, width, tint) =>
    ribbon(from, to, paint, (rel) => {
      const p = typeof at === 'function' ? at(rel) : at
      return [
        [p, 0.035, tint],
        [p + width, 0.035, tint],
      ]
    })
  stripe(lane.entry, lane.exit, (rel) => Math.max(edge, laneOuter(road, lane, rel) - 0.35), 0.18, line)
  stripe(lane.wallStart, lane.wallEnd, edge + dims.boxLine, 0.15, line)
  // Bord de la route d'entrée et de sortie, côté piste.
  const entryEdge = garagesBetween ? (rel) => inner(rel) + 0.1 : edge + 0.1
  stripe(lane.entry, lane.wallStart, entryEdge, 0.18, yellow)
  stripe(lane.wallEnd, lane.exit, entryEdge, 0.18, yellow)

  // Emplacement du box.
  const boxFrom = lane.box - PIT_RULES.boxHalf
  const boxTo = lane.box + PIT_RULES.boxHalf
  // Les emplacements sont côté garages : au-delà de la ligne (modèle générique), ou entre la façade et elle.
  const boxNear = garagesBetween ? edge + dims.apron + 0.6 : edge + dims.boxLine + 0.35
  const boxFar = garagesBetween ? edge + dims.boxLine - 0.55 : edge + dims.width - 0.8
  stripe(boxFrom, boxTo, boxNear, 0.2, yellow)
  stripe(boxFrom, boxTo, boxFar, 0.2, yellow)

  // ---------------------------------------------------------------- Muret
  const wallMaterial = material({ name: 'muret', map: concrete, roughness: 0.85 }) // nom lu par lib/rendu-scene.js
  const stone = colour('#d3d4d0')
  const red = colour('#c8241b')
  // Garages entre la piste et la voie : pas de muret (les garages en tiennent lieu), mais un mur bas côté port, là
  // où la voiture le touche (pitContact de lib/pit-lane.js, bord extérieur le long des garages).
  const axis = garagesBetween ? edge + dims.width + 0.4 : edge + dims.wall
  const wallHalf = garagesBetween ? 0.25 : dims.wallHalf
  const thickness = (rel) => wallHalf * Math.max(0.05, Math.min(1, Math.min(rel - lane.wallStart, lane.wallEnd - rel) / dims.wallEase))
  const foot = road.relief ? -0.4 : -0.05
  const top = PIT_LANE.wallHeight
  ribbon(lane.wallStart, lane.wallEnd, wallMaterial, (rel) => [
    [axis - thickness(rel), foot, stone],
    [axis - thickness(rel), top, stone],
    [axis - thickness(rel), top, red],
    [axis + thickness(rel), top, red],
    [axis + thickness(rel), top, stone],
    [axis + thickness(rel), foot, stone],
  ])

  // Monaco : côté piste des garages (barrière, grillage, dos du bâtiment : components/drive-pit-back.js).
  if (garagesBetween) buildPitBack(THREE, road, lane, group, resources)

  // ---------------------------------------------------------------- Pièces posées : lignes en travers, panneaux, box
  const batch = createBatch(THREE)
  const metal = material({ roughness: 0.45, metalness: 0.3 })
  const painted = flat({ roughness: 0.7 }, 5)
  const steel = colour('#6f7884')
  const dark = colour('#22272f')
  // Repère local à l'abscisse `rel` : x dans le sens de la marche, z vers la droite.
  const at = (rel, p) => {
    const spot = pointAt(road, rel)
    const offset = p * lane.sign
    return { x: spot.x + Math.sin(spot.heading) * offset, y: heightAt(road, rel), z: spot.z + Math.cos(spot.heading) * offset, rotation: spot.heading }
  }
  const across = (rel, from, to, width, tint) =>
    batch.box('mark', at(rel, (from + to) / 2), { w: width, h: 0.01, d: to - from, y: 0.036 }, tint)
  // Début et fin de la limitation de vitesse.
  for (const rel of [lane.wallStart, lane.wallEnd]) across(rel, edge + dims.apron, edge + dims.width, 0.55, line)
  for (const rel of [boxFrom, boxTo]) across(rel, boxNear, boxFar + 0.2, 0.2, yellow)
  across(lane.box, boxNear, boxFar, 0.35, line) // repère d'arrêt

  const face = keep(new THREE.PlaneGeometry(1.8, 1.2).rotateY(-Math.PI / 2)) // visible des voitures qui arrivent
  const pale = flat({ roughness: 0.6, emissive: '#aeb4bd', emissiveIntensity: 0.28 }, 3)
  const materials = {
    metal: { material: metal, cast: true },
    mark: { material: painted },
    pale: { material: pale },
    kitMain: { material: kitMain },
    kitAccent: { material: kitAccent },
  }
  const arrow = lane.side === 'right' ? '→' : '←'
  const signs = [
    ['stands', ['STANDS', arrow], lane.entry - SIGN_AHEAD, edge + 2.6],
    ['entree', ['STANDS', arrow], lane.entry, edge + 3.2],
    ['limite', ['80', 'km/h'], lane.wallStart, edge + dims.width + 0.8],
  ]
  for (const [name, lines, rel, p] of signs) {
    const texture = keep(pitSignTexture(THREE, name, lines))
    materials[name] = { material: material({ map: texture, roughness: 0.6 }) }
    const origin = at(rel, p)
    for (const z of [-0.6, 0.6]) batch.box('metal', origin, { w: 0.08, h: 1.5, d: 0.08, y: 0.45, z }, steel)
    batch.box('metal', origin, { w: 0.09, h: 1.26, d: 1.86, x: 0.02, y: 1.75 }, dark)
    batch.add(name, face, origin, { x: -0.035, y: 1.75 })
  }

  // Bras au-dessus de l'emplacement : deux mâts contre la façade (là où la voiture ne passe pas), deux traverses,
  // deux rails d'où pendent les flexibles, et un bandeau aux couleurs de l'écurie qui porte le feu.
  // `toward` : +1 si les garages sont au-delà de l'emplacement (en s'écartant de la piste), −1 s'ils sont entre.
  const boxAxis = edge + dims.box
  const toward = garage ? garage.garage * lane.sign : 1
  const mast = garage ? boxAxis + toward * (garage.facade - 0.1) : edge + dims.width + 0.45
  const reach = toward * (mast - (boxAxis - toward * (ARMS.rail + 0.15)))
  const { height: high, ends } = ARMS
  for (const end of [-ends, ends]) {
    const foot = at(lane.box + end, mast)
    batch.box('metal', foot, { w: 0.16, h: high + 0.5, d: 0.16, y: (high - 0.3) / 2 }, steel)
    batch.box('metal', foot, { w: 0.12, h: 0.14, d: reach, y: high, z: (-lane.sign * toward * reach) / 2 }, steel)
    batch.strut('metal', foot, 0, [high - 0.9, 0], [high, -lane.sign * toward * 0.9], 0.08, steel)
  }
  for (const side of [-ARMS.rail, ARMS.rail]) {
    batch.box('metal', at(lane.box, boxAxis + side), { w: ends * 2, h: 0.1, d: 0.14, y: high }, dark)
  }
  const fascia = at(lane.box + ends, boxAxis)
  batch.box('kitMain', fascia, { w: 0.16, h: 0.42, d: ARMS.rail * 2 + 0.3, y: high - 0.2 }, white)
  batch.box('kitAccent', fascia, { w: 0.17, h: 0.07, d: ARMS.rail * 2 + 0.3, y: high - 0.45 }, white)
  batch.box('metal', fascia, { w: 0.12, h: 0.22, d: 1.2, y: high - 0.62 }, dark)
  // Le sol clair des deux garages de la voiture, incliné comme la route, avec un filet de l’écurie au seuil.
  if (garage) {
    const sill = boxAxis + toward * garage.facade
    const middle = lane.box + garage.centre
    const span = garage.width
    const tiltZ = Math.atan2(heightAt(road, middle + span / 2) - heightAt(road, middle - span / 2), span)
    batch.box('pale', at(middle, sill + toward * 3.2), { w: span, h: 0.02, d: 6.2, y: 0.01, tiltZ }, white)
    batch.box('kitAccent', at(middle, sill + toward * 0.71), { w: span, h: 0.012, d: 0.22, y: 0.026, tiltZ }, white)
  }
  batch.build(group, materials, resources)

  const lampGeometry = keep(new THREE.BoxGeometry(0.06, 0.14, 1.05))
  const lampMaterial = keep(new THREE.MeshBasicMaterial({ color: LAMP.off }))
  const lamp = new THREE.Mesh(lampGeometry, lampMaterial)
  lamp.position.set(fascia.x - Math.cos(fascia.rotation) * 0.08, fascia.y + high - 0.62, fascia.z + Math.sin(fascia.rotation) * 0.08)
  lamp.rotation.y = fascia.rotation
  group.add(lamp)

  // ---------------------------------------------------------------- Équipe
  const crew = createCrew(THREE, resources)
  group.add(crew.group)
  const waiting = garage && idleTargets(garage.facade, garage.centre, garage.garage)
  const roadY = heightAt(road, lane.box)
  // Du repère d'une voiture (`ahead` vers l'avant, `right` vers la droite) à la scène.
  const toWorld = (frame, ahead, right) => ({
    x: frame.x + ahead * Math.cos(frame.heading) + right * Math.sin(frame.heading),
    z: frame.z - ahead * Math.sin(frame.heading) + right * Math.cos(frame.heading),
  })
  // Un point de la scène vu de l'emplacement : { ahead (le long de la voie), inside (passé la façade) }.
  function fromBox(x, z) {
    const dx = x - garage.box.x
    const dz = z - garage.box.z
    const cos = Math.cos(garage.box.heading)
    const sin = Math.sin(garage.box.heading)
    return { ahead: dx * cos - dz * sin, inside: (dx * sin + dz * cos) * garage.garage > garage.facade }
  }
  // Sol sous les pieds : la voie, ou le sol du garage passé la façade.
  function ground(x, z) {
    const { ahead, inside } = fromBox(x, z)
    return heightAt(road, lane.box + ahead) + (inside ? 0.02 : 0)
  }
  // Point devant un mécanicien, à `reach` mètres, à `up` mètres de ses pieds.
  const hands = (figure, reach, up) => ({
    x: figure.x + Math.cos(figure.yaw) * reach,
    y: figure.y + up,
    z: figure.z - Math.sin(figure.yaw) * reach,
    yaw: figure.yaw,
  })
  const between = (from, to, share) => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    z: from.z + (to.z - from.z) * share,
    yaw: from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * share,
  })

  let released = -Infinity // instant (s) de la fin du dernier arrêt
  let busy = false
  let clock = 0
  let stop = null // { frame : la voiture à l'arrêt, removed : la gomme déposée }

  // Après un arrêt, ce qu'un mécanicien tient ne disparaît qu'une fois rentré au garage.
  function stillOut(place) {
    const figure = crew.figure(place)
    return stop !== null && figure !== undefined && !fromBox(figure.x, figure.z).inside
  }

  // Roues, pistolets, flexibles et crics, tenus par ceux qui s'en servent.
  function equip(state, { mode, t, now, spots, origin, targets, still }) {
    spots.forEach((wheel, index) => {
      const side = Math.sign(wheel.z) || 1
      const hub = { ...toWorld(origin, wheel.x, wheel.z), y: roadY + WHEEL.radius + now.lift, yaw: origin.heading }
      // Une roue tenue se porte à plat devant soi, l'axe vers soi.
      const held = (figure) => {
        const spot = hands(crew.figure(figure), 0.5, 0.74)
        return { ...spot, yaw: spot.yaw + Math.PI / 2 }
      }
      let old = null
      let fresh = null
      if (mode === 'release' || (mode === 'idle' && stillOut(index * 3 + 1))) old = held(index * 3 + 1)
      else if (mode === 'service' && t >= STOP_TIMES.wheelsOff) old = between(hub, held(index * 3 + 1), now.oldOut)
      if (mode === 'ready') fresh = held(index * 3 + 2)
      else if (mode === 'service' && t < STOP_TIMES.wheelsOn) fresh = between(held(index * 3 + 2), hub, now.newIn)
      crew.wheel(index, old, stop?.removed)
      crew.wheel(index + 4, fresh, state.nextCompound)

      const anchor = { ...toWorld(garage.box, wheel.x, side * ARMS.rail), y: roadY + high - 0.05 }
      let gun = null
      if (mode !== 'idle' || stillOut(index * 3)) {
        const gunner = crew.figure(index * 3)
        if (mode === 'service' && now.gun) {
          const nut = toWorld(origin, wheel.x, wheel.z + side * (WHEEL.width / 2 + 0.2))
          const shake = still ? 0 : (Math.random() - 0.5) * 0.014
          gun = { x: nut.x + shake, y: hub.y + shake, z: nut.z - shake, yaw: gunner.yaw }
        } else if (mode === 'service' && t >= STOP_TIMES.gunsDone) {
          // Le bras droit levé : fini.
          gun = hands(gunner, 0.06, 1.72)
          gun.x += Math.sin(gunner.yaw) * 0.25
          gun.z += Math.cos(gunner.yaw) * 0.25
        } else gun = hands(gunner, 0.42, 0.66)
      }
      crew.gun(index, gun)
      crew.hose(index, anchor, gun ?? { x: anchor.x, y: anchor.y - 0.95, z: anchor.z })
    })
    const ends = [spots[0].x + 0.85, spots[spots.length - 1].x - 0.85]
    ends.forEach((end, index) => {
      const place = spots.length * 3 + index
      if (mode === 'idle' && !stillOut(place)) {
        crew.jack(index, null)
        return
      }
      const handle = hands(crew.figure(place), 0.48, 0.82 - (now.lift / LIFT) * 0.3)
      const tip =
        targets[place].pose === POSES.lever
          ? { ...toWorld(origin, end, 0), y: roadY + 0.2 + now.lift }
          : hands(crew.figure(place), 1.5, 0.12)
      crew.jack(index, handle, tip)
    })
    crew.flush()
  }

  return {
    group,
    setColours({ main, accent }) {
      for (const [surface, colour_] of [[kitMain, main], [kitAccent, accent]]) {
        surface.color.set(colour_)
        surface.emissive.set(colour_)
      }
      crew.setColours({ main, accent })
    },
    // Nouvelle course : l'équipe repart du garage.
    reset() {
      released = -Infinity
      busy = false
      stop = null
      crew.reset()
    },
    // À chaque image : le feu et l'équipe suivent l'arrêt en cours. `wheels` : places des roues dans le repère de la
    // voiture. Renvoie ce que la voiture doit montrer : { lift (m), mounted (roues posées), compound (leur gomme) }.
    update(state, dt, { still = false, wheels = WHEEL_SPOTS } = {}) {
      clock += dt
      const servicing = state.pit.service > 0
      const t = servicing ? PIT_RULES.service - state.pit.service : 0
      if (busy && !servicing) released = clock
      busy = servicing
      lampMaterial.color.set(servicing ? LAMP.busy : clock - released < GO_SECONDS ? LAMP.go : LAMP.off)
      if (servicing) stop = { frame: { x: state.x, z: state.z, heading: state.heading }, removed: state.tyre.compound }
      const mode = crewMode(state.pit, lane.box - relOf(road, state.s), clock - released)
      const now = stopFrame(mode === 'service' ? t : mode === 'release' ? PIT_RULES.service : 0)
      const shown = servicing
        ? { lift: now.lift, mounted: now.mounted, compound: now.fresh ? state.nextCompound : state.tyre.compound }
        : { lift: 0, mounted: true, compound: state.tyre.compound }
      if (!garage) return shown
      crew.group.visible = Math.hypot(state.x - garage.box.x, state.z - garage.box.z) < CREW_REACH
      if (!crew.group.visible) {
        crew.reset()
        return shown
      }
      const spots = wheels.length === 4 ? wheels : WHEEL_SPOTS
      let origin = mode === 'service' || mode === 'release' ? stop.frame : garage.box
      if (mode === 'ready') {
        // La voiture n'arrive pas forcément dans l'axe : l'équipe se place sur sa ligne.
        const aside = (state.x - origin.x) * Math.sin(origin.heading) + (state.z - origin.z) * Math.cos(origin.heading)
        origin = { ...toWorld(origin, 0, Math.max(-MEET, Math.min(MEET, aside))), heading: origin.heading }
      }
      const local = mode === 'idle' ? waiting : crewTargets(spots, mode, t, garage.garage, lane.box - relOf(road, state.s))
      const targets = local.map(({ x, z, face, pose, quick }) => ({ ...toWorld(origin, x, z), yaw: origin.heading + face, pose, quick }))
      if (mode === 'idle') {
        // Les porteurs rentrent avec la roue déposée dans les bras.
        for (let wheel = 0; wheel < spots.length; wheel += 1) {
          if (stillOut(wheel * 3 + 1)) targets[wheel * 3 + 1].pose = POSES.carry
        }
      }
      crew.update(targets, dt, still, ground)
      equip(state, { mode, t, now, spots, origin, targets, still })
      return shown
    },
  }
}
