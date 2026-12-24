// Mesure « trop lisse ? » : quantité de détail local dans des zones d'une image (façades, sol…).
// node engine/scripts/detail-image.mjs <image> nom:x,y,l,h [nom:x,y,l,h …]   (zones en parts de l'image, 0 à 1)
//
// La zone est ramenée à l'échelle d'une image de 940 px de large, découpée en blocs de 16 px. Pour chaque bloc, écart
// type de la luminance (0-255). Résultat : médiane, et part des blocs « lisses » (écart type < 3). Du bruit ajouté
// ferait aussi monter ces chiffres : la mesure est nécessaire, pas suffisante ; l'œil tranche. Demande ffmpeg.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const LARGEUR = 940
const BLOC = 16
const LISSE = 3

export function lireGris(file, largeur = LARGEUR) {
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number)
  const hauteur = Math.round((h * largeur) / w)
  const data = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${largeur}:${hauteur}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 })
  return { data, largeur, hauteur }
}

export function detail({ data, largeur, hauteur }, [x, y, l, h]) {
  const ecarts = []
  const x1 = Math.floor((x + l) * largeur)
  const y1 = Math.floor((y + h) * hauteur)
  for (let by = Math.floor(y * hauteur); by + BLOC <= y1; by += BLOC) {
    for (let bx = Math.floor(x * largeur); bx + BLOC <= x1; bx += BLOC) {
      let somme = 0
      let carres = 0
      for (let j = 0; j < BLOC; j += 1) for (let i = 0; i < BLOC; i += 1) {
        const v = data[(by + j) * largeur + bx + i]
        somme += v
        carres += v * v
      }
      const n = BLOC * BLOC
      ecarts.push(Math.sqrt(Math.max(0, carres / n - (somme / n) ** 2)))
    }
  }
  ecarts.sort((a, b) => a - b)
  return { blocs: ecarts.length, mediane: +ecarts[Math.floor(ecarts.length / 2)].toFixed(1), lisses: Math.round((100 * ecarts.filter((e) => e < LISSE).length) / ecarts.length) }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, ...zones] = process.argv.slice(2)
  const image = lireGris(file)
  for (const zone of zones) {
    const [nom, rect] = zone.split(':')
    console.log(nom, JSON.stringify(detail(image, rect.split(',').map(Number))))
  }
}
