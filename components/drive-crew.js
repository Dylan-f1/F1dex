// Mécaniciens à l'écran : personnages articulés (casque à visière, combinaison, gants, bottes) et leur matériel (roues,
// pistolets, crics). Chaque pièce du corps est un seul objet instancié pour toute l'équipe : une poignée d'appels de
// dessin, quel que soit le nombre de mécaniciens. Places et gestes : lib/pit-crew.js.

import { BODY, CREW_SIZE, POSES, hipHeight, mixPoses } from '@/lib/pit-crew'

// Rapprochement par seconde et vitesse de pointe : arrivée en douceur, et une nouvelle consigne reprend là où on est.
const MOVE = { normal: { rate: 8, speed: 6.5 }, quick: { rate: 16, speed: 12 } }
const POSE_RATE = 13
const WALK = { from: 0.4, full: 2.2, stride: 3.4 } // m/s, m/s, radians de pas par mètre
const SHOULDER = { height: 0.47, half: 0.25 }
const UPPER_ARM = 0.29
export const WHEEL = { radius: 0.36, width: 0.4 }
const BANDS = { SOFT: '#c8241b', MEDIUM: '#c9a417', HARD: '#e6e8ea' } // comme sur la voiture

export function createCrew(THREE, resources) {
  const group = new THREE.Group()
  const keep = (thing) => {
    resources.push(thing)
    return thing
  }
  const surface = (colour, settings) => keep(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85, ...settings }))
  const GLOW = 0.14 // les combinaisons restent lisibles dans l'ombre du garage
  const materials = {
    suit: surface('#2b303a', { emissive: '#2b303a', emissiveIntensity: GLOW }),
    accent: surface('#c9ced6', { roughness: 0.5, emissive: '#c9ced6', emissiveIntensity: GLOW }),
    black: surface('#15171b', { roughness: 0.7 }),
    shell: surface('#2b303a', { roughness: 0.28, metalness: 0.15, emissive: '#2b303a', emissiveIntensity: GLOW }),
    visor: surface('#0b0e14', { roughness: 0.15, metalness: 0.6 }),
    rubber: surface('#15171a', { roughness: 0.92 }),
    band: surface('#ffffff', { roughness: 0.7 }),
    steel: surface('#8b94a1', { roughness: 0.4, metalness: 0.5 }),
  }
  const capsule = (radius, length, drop) => new THREE.CapsuleGeometry(radius, length, 3, 8).translate(0, -drop, 0)
  // Pièces d'un mécanicien : chaque membre pend sous son articulation.
  const PARTS = {
    pelvis: [capsule(0.125, 0.1, 0).rotateX(Math.PI / 2), 'suit', 1],
    torso: [new THREE.CylinderGeometry(0.205, 0.145, 0.5, 10).scale(0.72, 1, 1.12).translate(0, 0.27, 0), 'suit', 1],
    shoulders: [capsule(0.085, 0.34, 0).rotateX(Math.PI / 2).translate(0, SHOULDER.height + 0.02, 0), 'accent', 1],
    helmet: [new THREE.SphereGeometry(0.135, 14, 10).translate(0, 0.72, 0), 'shell', 1],
    stripe: [new THREE.TorusGeometry(0.132, 0.014, 4, 14, Math.PI).translate(0, 0.72, 0), 'accent', 1],
    // Visière : une bande de sphère tournée vers l'avant (+x).
    visor: [new THREE.SphereGeometry(0.139, 12, 4, Math.PI - 0.95, 1.9, 1.22, 0.5).translate(0, 0.72, 0), 'visor', 1],
    thigh: [capsule(0.085, 0.3, 0.21), 'suit', 2],
    shin: [capsule(0.068, 0.32, 0.21), 'suit', 2],
    boot: [new THREE.BoxGeometry(0.25, 0.1, 0.13).translate(0.05, -BODY.shin, 0), 'black', 2],
    upperArm: [capsule(0.062, 0.2, 0.14), 'suit', 2],
    forearm: [capsule(0.052, 0.2, 0.13), 'suit', 2],
    glove: [new THREE.SphereGeometry(0.062, 8, 6).translate(0, -0.29, 0), 'black', 2],
  }
  const instanced = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(keep(geometry), materials[material], count)
    mesh.castShadow = true
    mesh.frustumCulled = false // toute l'équipe est autour du box : on la masque en bloc quand on est loin
    keep(mesh)
    group.add(mesh)
    return mesh
  }
  const meshes = Object.fromEntries(Object.entries(PARTS).map(([name, [geometry, material, each]]) => [name, instanced(geometry, material, CREW_SIZE * each)]))

  // Matériel : huit roues (quatre déposées, quatre neuves), quatre pistolets, deux crics.
  const tyres = instanced(new THREE.CylinderGeometry(WHEEL.radius, WHEEL.radius, WHEEL.width, 24).rotateX(Math.PI / 2), 'rubber', 8)
  const rings = [1, -1].map((side) => new THREE.RingGeometry(0.235, 0.27, 24).rotateY(side > 0 ? 0 : Math.PI).translate(0, 0, side * (WHEEL.width / 2 + 0.003)))
  const bands = rings.map((ring) => instanced(ring, 'band', 8))
  const hubs = instanced(new THREE.CylinderGeometry(0.13, 0.13, WHEEL.width + 0.02, 12).rotateX(Math.PI / 2), 'steel', 8)
  const guns = instanced(new THREE.BoxGeometry(0.34, 0.13, 0.11), 'accent', 4)
  const barrels = instanced(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8).rotateZ(Math.PI / 2).translate(0.24, 0, 0), 'steel', 4)
  const jackBars = instanced(new THREE.BoxGeometry(1, 0.07, 0.07), 'steel', 2)
  const jackFeet = instanced(new THREE.BoxGeometry(0.24, 0.1, 0.62), 'black', 2)
  const hoses = instanced(new THREE.CylinderGeometry(0.022, 0.022, 1, 5), 'black', 4)
  hoses.castShadow = false
  const compoundColour = new THREE.Color()

  const matrix = new THREE.Matrix4()
  const part = new THREE.Matrix4()
  const root = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  const tilt = new THREE.Quaternion()
  const Y = new THREE.Vector3(0, 1, 0)
  const Z = new THREE.Vector3(0, 0, 1)
  const position = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  const stretch = new THREE.Vector3()
  const gone = new THREE.Matrix4().makeScale(0, 0, 0)

  // Pièce posée à (x, y, z) dans le repère du mécanicien, tournée de `angle` autour de son axe gauche-droite.
  function set(mesh, index, x, y, z, angle) {
    part.compose(position.set(x, y, z), tilt.setFromAxisAngle(Z, angle), one)
    mesh.setMatrixAt(index, matrix.multiplyMatrices(root, part))
  }

  function draw(index, figure) {
    const [lean, armL, elbowL, armR, elbowR, legL, kneeL, legR, kneeR] = figure.pose
    const hip = hipHeight(figure.pose)
    root.compose(position.set(figure.x, figure.y, figure.z), turn.setFromAxisAngle(Y, figure.yaw), one)
    set(meshes.pelvis, index, 0, hip, 0, 0)
    for (const name of ['torso', 'shoulders', 'helmet', 'stripe', 'visor']) set(meshes[name], index, 0, hip, 0, -lean)
    const shoulderX = Math.sin(lean) * SHOULDER.height
    const shoulderY = hip + Math.cos(lean) * SHOULDER.height
    ;[
      [-1, armL, elbowL, legL, kneeL],
      [1, armR, elbowR, legR, kneeR],
    ].forEach(([side, arm, elbow, leg, knee], limb) => {
      const at = index * 2 + limb
      const z = side * SHOULDER.half
      set(meshes.upperArm, at, shoulderX, shoulderY, z, arm)
      const elbowX = shoulderX + Math.sin(arm) * UPPER_ARM
      const elbowY = shoulderY - Math.cos(arm) * UPPER_ARM
      set(meshes.forearm, at, elbowX, elbowY, z, arm + elbow)
      set(meshes.glove, at, elbowX, elbowY, z, arm + elbow)
      const side11 = side * 0.11
      set(meshes.thigh, at, 0, hip, side11, leg)
      const kneeX = Math.sin(leg) * BODY.thigh
      const kneeY = hip - Math.cos(leg) * BODY.thigh
      set(meshes.shin, at, kneeX, kneeY, side11, leg - knee)
      set(meshes.boot, at, kneeX, kneeY, side11, leg - knee)
    })
  }

  let figures = null // { x, y, z, yaw, pose, step } : la position affichée

  return {
    group,
    // `main` : couleur de la combinaison ; `accent` : épaules, casque et pistolets.
    setColours({ main, accent }) {
      for (const [material, colour] of [[materials.suit, main], [materials.shell, main], [materials.accent, accent]]) {
        material.color.set(colour)
        material.emissive.set(colour)
      }
    },
    // Rapproche chacun de sa consigne [{ x, z, yaw, pose, quick }]. `ground(x, z)` : hauteur du sol sous les pieds.
    // `still` : sans marche ni transition (mouvement réduit demandé par la personne).
    update(targets, dt, still, ground) {
      const first = figures === null
      figures ??= targets.map((target) => ({ ...target, step: 0 }))
      targets.forEach((target, index) => {
        const figure = figures[index]
        const move = target.quick ? MOVE.quick : MOVE.normal
        let share = 1
        let walking = 0
        if (!still && !first) {
          const dx = target.x - figure.x
          const dz = target.z - figure.z
          const distance = Math.hypot(dx, dz)
          const travel = Math.min(distance * (1 - Math.exp(-move.rate * dt)), move.speed * dt)
          share = distance > 1e-4 ? travel / distance : 1
          const speed = dt > 0 ? travel / dt : 0
          walking = Math.max(0, Math.min(1, (speed - WALK.from) / (WALK.full - WALK.from)))
          figure.step += travel * WALK.stride
        }
        figure.x += (target.x - figure.x) * share
        figure.z += (target.z - figure.z) * share
        figure.y = ground(figure.x, figure.z)
        const blend = still || first ? 1 : 1 - Math.exp(-POSE_RATE * dt)
        // Le corps se tourne vers sa consigne, même en marchant.
        figure.yaw += Math.atan2(Math.sin(target.yaw - figure.yaw), Math.cos(target.yaw - figure.yaw)) * blend
        figure.pose = mixPoses(figure.pose, target.pose, blend)
        let shown = figure.pose
        if (walking > 0) {
          const swing = Math.sin(figure.step)
          const stride = [0.15, -swing * 0.5, 0.35, swing * 0.5, 0.35, swing * 0.55, 0.15 + Math.max(0, -Math.cos(figure.step)) * 0.9, -swing * 0.55, 0.15 + Math.max(0, Math.cos(figure.step)) * 0.9]
          // Les bras qui portent une roue ne balancent pas.
          if (target.pose === POSES.carry) stride.splice(1, 4, ...figure.pose.slice(1, 5))
          shown = mixPoses(figure.pose, stride, walking)
        }
        draw(index, { ...figure, pose: shown })
      })
      for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true
    },
    // Position affichée d'un mécanicien.
    figure: (index) => figures?.[index],
    // Oublie les positions : à la prochaine image, chacun est directement à sa place.
    reset() {
      figures = null
    },
    // Roue numéro `index` (0 à 7) : null pour la cacher. `yaw` : cap de son axe (celui de la voiture sur le moyeu).
    wheel(index, spot, compound) {
      if (spot) root.compose(position.set(spot.x, spot.y, spot.z), turn.setFromAxisAngle(Y, spot.yaw), one)
      for (const mesh of [tyres, hubs, ...bands]) mesh.setMatrixAt(index, spot ? root : gone)
      if (compound) for (const mesh of bands) mesh.setColorAt(index, compoundColour.set(BANDS[compound] ?? BANDS.MEDIUM))
    },
    gun(index, spot) {
      if (spot) root.compose(position.set(spot.x, spot.y, spot.z), turn.setFromAxisAngle(Y, spot.yaw), one)
      for (const mesh of [guns, barrels]) mesh.setMatrixAt(index, spot ? root : gone)
    },
    // Cric : une barre entre la poignée `from` et le patin `to` ({ x, y, z }).
    jack(index, from, to) {
      if (!from) {
        for (const mesh of [jackBars, jackFeet]) mesh.setMatrixAt(index, gone)
        return
      }
      const dx = to.x - from.x
      const dz = to.z - from.z
      const flat = Math.hypot(dx, dz)
      const yaw = Math.atan2(-dz, dx)
      turn.setFromAxisAngle(Y, yaw).multiply(tilt.setFromAxisAngle(Z, Math.atan2(to.y - from.y, flat)))
      position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)
      jackBars.setMatrixAt(index, root.compose(position, turn, stretch.set(Math.hypot(flat, to.y - from.y), 1, 1)))
      jackFeet.setMatrixAt(index, root.compose(position.set(to.x, to.y, to.z), turn.setFromAxisAngle(Y, yaw), one))
    },
    // Flexible d'un pistolet : du bras au-dessus de l'emplacement (`from`) jusqu'à `to`.
    hose(index, from, to) {
      position.set(to.x - from.x, to.y - from.y, to.z - from.z)
      const length = position.length()
      turn.setFromUnitVectors(Y, position.divideScalar(length || 1))
      position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)
      hoses.setMatrixAt(index, root.compose(position, turn, stretch.set(1, length, 1)))
    },
    // À appeler après les roues, pistolets, flexibles et crics de l'image.
    flush() {
      for (const mesh of [tyres, hubs, ...bands, guns, barrels, jackBars, jackFeet, hoses]) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    },
  }
}
