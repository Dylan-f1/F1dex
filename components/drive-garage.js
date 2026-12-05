// Les deux garages de la voiture, meublés (leur sol clair est posé avec la voie, dans drive-pit.js) : mur aux couleurs de l'écurie, écrans, trains de pneus sous
// couvertures chauffantes, servantes, aileron de rechange, éclairage. Tout est à l'intérieur de l'emprise du bâtiment,
// que la voiture ne peut pas atteindre. Repère du tronçon : x le long du bâtiment, z négatif vers la piste.

import { pitScreenTexture } from './drive-textures'

// Matières propres à ces garages. Elles s'éclairent un peu d'elles-mêmes : l'intérieur resterait noir sous le soleil.
export function createGarageMaterials(THREE, resources) {
  const keep = (thing) => {
    resources.push(thing)
    return thing
  }
  const lit = (colour, glow) => {
    const material = keep(new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: glow, roughness: 0.75, vertexColors: true }))
    return material
  }
  const screen = keep(pitScreenTexture(THREE))
  const materials = {
    ownMain: { material: lit('#2b303a', 0.55) },
    ownAccent: { material: lit('#c9ced6', 0.45) },
    ownFloor: { material: lit('#c3c8d0', 0.5) },
    ownGear: { material: lit('#23262e', 0.18) },
    lamp: { material: keep(new THREE.MeshBasicMaterial({ color: '#f4f6ff', vertexColors: true })) },
    screen: { material: keep(new THREE.MeshBasicMaterial({ map: screen, vertexColors: true })) },
  }
  const plane = keep(new THREE.PlaneGeometry(0.92, 0.54).rotateY(Math.PI)) // face à la piste
  const tyre = keep(new THREE.CylinderGeometry(0.37, 0.37, 0.42, 16).rotateX(Math.PI / 2))
  const strap = keep(new THREE.CylinderGeometry(0.378, 0.378, 0.1, 16, 1, true).rotateX(Math.PI / 2))
  return {
    materials,
    plane,
    tyre,
    strap,
    setColours({ main, accent }) {
      for (const [name, colour] of [['ownMain', main], ['ownAccent', accent]]) {
        materials[name].material.color.set(colour)
        materials[name].material.emissive.set(colour)
      }
    },
  }
}

// `side` : 0 pour le premier des deux garages, 1 pour le second. `room` : { front, back (mur du fond), ground
// (hauteur sous plafond) }.
export function furnishGarage(batch, kit, origin, { x, width, side, room }) {
  const { front, back, ground } = room
  const box = (material, part) => batch.box(material, origin, part)
  const depth = back - front
  // Mur du fond : panneau de l'écurie, filet clair et bandeau d'accent.
  box('ownMain', { w: width, h: ground - 1, d: 0.05, x, y: (ground - 1) / 2 + 0.1, z: back - 0.03 })
  box('lamp', { w: width, h: 0.035, d: 0.03, x, y: ground - 0.86, z: back - 0.07 })
  box('ownAccent', { w: width, h: 0.3, d: 0.04, x, y: ground - 0.68, z: back - 0.05 })
  // Doublage clair de la cloison extérieure.
  box('ownFloor', { w: 0.04, h: ground - 0.15, d: depth - 0.7, x: x + (side === 0 ? -1 : 1) * (width / 2 - 0.1), y: (ground - 0.15) / 2 + 0.08, z: front + 0.6 + (depth - 0.7) / 2 })
  // Deux écrans au-dessus d'un meuble à tiroirs.
  for (const at of [-0.55, 0.55]) {
    box('ownGear', { w: 1.02, h: 0.64, d: 0.07, x: x + at, y: 1.92, z: back - 0.1 })
    batch.add('screen', kit.plane, origin, { x: x + at, y: 1.92, z: back - 0.145 })
  }
  box('ownAccent', { w: 2.3, h: 0.82, d: 0.55, x, y: 0.51, z: back - 0.4 })
  box('ownGear', { w: 2.36, h: 0.06, d: 0.62, x, y: 0.95, z: back - 0.4 })
  for (const height of [0.32, 0.52, 0.72]) box('ownGear', { w: 2.2, h: 0.025, d: 0.02, x, y: height, z: back - 0.685 })
  // Contre la cloison extérieure : à gauche le râtelier de pneus, à droite l'aileron de rechange.
  const wall = x + (side === 0 ? -1 : 1) * (width / 2 - 0.62)
  if (side === 0) {
    for (const post of [-0.45, 0.45]) {
      for (const z of [back - 2.9, back - 1.1]) box('ownGear', { w: 0.06, h: 2, d: 0.06, x: wall + post, y: 1.05, z })
    }
    for (const height of [0.5, 1.36]) {
      box('ownGear', { w: 0.98, h: 0.05, d: 1.9, x: wall, y: height - 0.4, z: back - 2 })
      for (const z of [back - 2.5, back - 1.5]) {
        batch.add('ownGear', kit.tyre, origin, { x: wall, y: height, z, tiltY: Math.PI / 2 })
        batch.add('ownAccent', kit.strap, origin, { x: wall, y: height, z, tiltY: Math.PI / 2 })
      }
    }
  } else {
    for (const z of [back - 2.7, back - 1.3]) box('ownGear', { w: 0.08, h: 0.8, d: 0.08, x: wall, y: 0.5, z })
    box('ownGear', { w: 0.55, h: 0.06, d: 2, x: wall, y: 0.93, z: back - 2 })
    box('ownMain', { w: 0.3, h: 0.05, d: 1.9, x: wall - 0.1, y: 1.08, z: back - 2, tiltZ: 0.25 })
    for (const z of [back - 2.98, back - 1.02]) box('ownAccent', { w: 0.6, h: 0.34, d: 0.05, x: wall, y: 1.08, z })
  }
  // Rampes au plafond et chemin de câbles.
  for (const at of [-1.25, 1.25]) box('lamp', { w: 0.14, h: 0.05, d: depth - 1.4, x: x + at, y: ground - 0.06, z: front + depth / 2 })
  box('ownGear', { w: width, h: 0.12, d: 0.3, x, y: ground - 0.12, z: back - 1 })
}
