// Assemblage du décor (components/drive-batch.js) : répétition d'une texture sur une boîte. Un `tile` en nombre répète le motif
// tous les `tile` mètres dans les deux sens ; un `tile` en `[largeur, hauteur]` (2026-12-16, rez-de-chaussée à arcades dont
// l'arche doit faire exactement la hauteur de l'étage) donne un pas à chaque sens ; `shift` décale le motif.

import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createBatch } from '../components/drive-batch.js'

// UV des sommets d'une face de la boîte : celles dont la normale est (0, 0, ±1).
function frontFaceUv(tile, shift) {
  const batch = createBatch(THREE)
  batch.box('mur', { x: 0, y: 0, z: 0, rotation: 0 }, { w: 8.4, h: 5.4, d: 4.2 }, undefined, tile, shift)
  const group = new THREE.Group()
  batch.build(group, { mur: { material: new THREE.MeshBasicMaterial() } }, [])
  const { uv, normal } = group.children[0].geometry.attributes
  const faces = []
  for (let vertex = 0; vertex < uv.count; vertex += 1) {
    if (Math.abs(normal.getZ(vertex)) > 0.5) faces.push([uv.getX(vertex), uv.getY(vertex)])
  }
  const us = faces.map(([u]) => u)
  const vs = faces.map(([, v]) => v)
  return { u: [Math.min(...us), Math.max(...us)], v: [Math.min(...vs), Math.max(...vs)] }
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} au lieu de ${expected}`)

test('tile en nombre : le même pas dans les deux sens (comportement d’avant)', () => {
  const { u, v } = frontFaceUv(4.2, null)
  near(u[0], 0)
  near(u[1], 8.4 / 4.2)
  near(v[0], 0)
  near(v[1], 5.4 / 4.2)
})

test('tile en [largeur, hauteur] : l’arche fait exactement la hauteur, les travées gardent 4,2 m', () => {
  const { u, v } = frontFaceUv([4.2, 5.4], null)
  near(u[1] - u[0], 2) // deux travées de large
  near(v[1] - v[0], 1) // une seule hauteur d'arche
})

test('shift décale le motif d’un nombre entier de travées', () => {
  const { u, v } = frontFaceUv([4.2, 5.4], [3, 0])
  near(u[0], 3)
  near(u[1], 5)
  near(v[0], 0)
})

test('sans tile : les UV de la boîte sont gardés tels quels', () => {
  const { u, v } = frontFaceUv(0, null)
  near(u[0], 0)
  near(u[1], 1)
  near(v[0], 0)
  near(v[1], 1)
})
