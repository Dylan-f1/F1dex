// Résolution des imports `@/…` (alias de jsconfig.json) et des imports relatifs sans extension, pour importer en test
// un fichier de components/ comme le fait Next. Usage : `await import('../helpers/alias-loader.js')` puis import dynamique.
import { register } from 'node:module'

const hooks = `
let root
export function initialize(data) { root = data.root }
const hasExtension = (name) => /\\.[a-z]+$/.test(name)
export function resolve(specifier, context, next) {
  if (specifier.startsWith('@/')) {
    const path = specifier.slice(2)
    return next(new URL(hasExtension(path) ? path : path + '.js', root).href, context)
  }
  if (/^\\.\\.?\\//.test(specifier) && !hasExtension(specifier)) return next(specifier + '.js', context)
  return next(specifier, context)
}
`
register(`data:text/javascript,${encodeURIComponent(hooks)}`, { parentURL: import.meta.url, data: { root: new URL('../../', import.meta.url).href } })
