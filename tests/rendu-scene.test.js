// Dessin en Rust (`?rendu=rust`) : le pont échoue en silence, alors ces tests échouent à sa place dès qu'un groupe du décor ou un
// dessin de matière est ajouté au jeu sans être connu de lib/rendu-scene.js. Les sources sont lues sans three.js.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CLASSE, COUCHE, DESSINS, ECARTES, PARTIES, cadrage, classer, oublis } from '../lib/rendu-scene.js'

const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const matiere = (reglages) => ({ map: null, side: 0, roughness: 0.9, metalness: 0, transparent: false, name: '', emissive: { getHex: () => 0 }, ...reglages })
const avecDessin = { map: {} }

test('chaque groupe du décor passe par `parties` et figure dans PARTIES', () => {
  const code = source('components/drive-mode.js')
  const bloc = code.match(/const parties = \{([\s\S]*?)\n {4}\}/)
  assert.ok(bloc, '`parties` introuvable dans buildVisuals')
  const roles = [...bloc[1].matchAll(/^\s*(\w+):/gm)].map(([, role]) => role)
  assert.deepEqual(roles.sort(), Object.keys(PARTIES).sort())
  // Un seul ajout au groupe du décor, et il prend tout `parties` : rien ne peut y entrer par un autre chemin.
  const visuals = code.slice(code.indexOf('function buildVisuals'), code.indexOf('parties,\n'.replace('\n', code.includes('\r\n') ? '\r\n' : '\n')))
  const ajouts = [...visuals.matchAll(/(?<![\w.])group\.add\(([^\n]*)\)/g)].map(([, quoi]) => quoi)
  assert.deepEqual(ajouts, ['...Object.values(parties)'])
  // Tout ce qui est construit avec un `.group` est donné à `parties`.
  for (const [, nom] of visuals.matchAll(/const (\w+) = build\w+\(/g)) assert.match(bloc[1], new RegExp(`\\b${nom}\\.(group|mesh)\\b`), `${nom} n'est pas dans parties`)
})

test('un groupe inconnu ou un rôle inconnu est signalé', () => {
  const [a, b] = [{ name: 'a' }, { name: 'b', type: 'Group' }]
  assert.deepEqual(oublis([a], { piste: a }), [])
  assert.deepEqual(oublis([a, b], { piste: a }), ['b'])
  assert.deepEqual(oublis([a], { inventee: a }), ['inventee'])
})

test('chaque dessin de matière du jeu a sa règle', () => {
  const noms = [...source('components/drive-textures.js').matchAll(/drawing\(\s*'([^']+)'/g)].map(([, nom]) => nom)
  assert.ok(noms.length >= 20, 'lecture des dessins cassée')
  for (const nom of noms) assert.ok(Object.hasOwn(DESSINS, nom), `dessin « ${nom} » absent de DESSINS`)
  for (const nom of Object.keys(DESSINS)) assert.ok(noms.includes(nom), `« ${nom} » n'existe plus dans drive-textures.js`)
})

test('les objets écartés disent pourquoi, et portent sur un groupe connu', () => {
  for (const [cle, raison] of Object.entries(ECARTES)) {
    assert.ok(Object.hasOwn(PARTIES, cle.split('|')[0]), cle)
    assert.ok(raison.length > 20)
  }
})

test('classement des matières', () => {
  const classe = (reglages, contexte) => classer(matiere(reglages), { partie: 'ville', ...contexte })
  assert.equal(classe(avecDessin, { dessin: 'facade-atlas' }).classe, CLASSE.facade)
  assert.equal(classe(avecDessin, { dessin: 'arcade-atlas' }).classe, CLASSE.rez)
  assert.equal(classe(avecDessin, { dessin: 'tuiles' }).classe, CLASSE.toit)
  assert.equal(classe(avecDessin, { dessin: 'tour-atlas' }).classe, CLASSE.simple)
  assert.equal(classe(avecDessin, { dessin: 'quai' }).classe, CLASSE.simple)
  assert.equal(classe(avecDessin, { dessin: null }).classe, CLASSE.simple, 'image à part : gardée telle quelle')
  // Fenêtres allumées : l'image du jeu, sinon la ville de nuit serait éteinte.
  assert.equal(classe({ ...avecDessin, emissiveMap: {} }, { dessin: 'facade-atlas' }).classe, CLASSE.simple)
  // Le sol des villes compte comme sol, sinon hauteurs et occlusion sont fausses.
  const dalles = classe(avecDessin, { partie: 'piste', dessin: 'dalles' })
  assert.deepEqual([dalles.classe, dalles.couche, dalles.sol], [CLASSE.sol, COUCHE.dalles, true])
  assert.equal(classe({}).couche, COUCHE.enduit)
  assert.equal(classe({ name: 'lisse', roughness: 1 }).classe, CLASSE.simple)
  assert.equal(classe({ isMeshBasicMaterial: true }).classe, CLASSE.nu)
})

test('cadrage : la répétition de la texture suit, neutre sans texture', () => {
  assert.deepEqual(cadrage(null), [1, 1, 0, 0])
  assert.deepEqual(cadrage({ repeat: { x: 0.25, y: 1 }, offset: { x: 0, y: 0.5 } }), [0.25, 1, 0, 0.5])
})
