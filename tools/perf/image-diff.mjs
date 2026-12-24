// Compare deux captures PNG pixel par pixel (8 bits, RGB ou RGBA, non entrelacées : celles de Chrome).
// Usage : node tools/perf/image-diff.mjs a.png b.png [--seuil 0]
// Rend : pixels qui diffèrent (au-delà du seuil par canal), part du total, écart moyen et maximal par canal, boîte englobante.
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

export function decodePng(path) {
  const file = readFileSync(path)
  let at = 8
  let header = null
  const parts = []
  while (at < file.length) {
    const length = file.readUInt32BE(at)
    const type = file.toString('latin1', at + 4, at + 8)
    const data = file.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') header = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] }
    if (type === 'IDAT') parts.push(data)
    at += 12 + length
  }
  if (!header || header.depth !== 8 || header.interlace !== 0 || ![2, 6].includes(header.color)) throw new Error(`PNG non géré : ${JSON.stringify(header)}`)
  const channels = header.color === 6 ? 4 : 3
  const stride = header.width * channels
  const raw = inflateSync(Buffer.concat(parts))
  const pixels = Buffer.alloc(stride * header.height)
  for (let row = 0; row < header.height; row += 1) {
    const filter = raw[row * (stride + 1)]
    const from = row * (stride + 1) + 1
    for (let i = 0; i < stride; i += 1) {
      const left = i >= channels ? pixels[row * stride + i - channels] : 0
      const up = row > 0 ? pixels[(row - 1) * stride + i] : 0
      const corner = row > 0 && i >= channels ? pixels[(row - 1) * stride + i - channels] : 0
      let value = raw[from + i]
      if (filter === 1) value += left
      else if (filter === 2) value += up
      else if (filter === 3) value += (left + up) >> 1
      else if (filter === 4) {
        const p = left + up - corner
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - corner)
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : corner
      }
      pixels[row * stride + i] = value & 255
    }
  }
  return { width: header.width, height: header.height, channels, pixels }
}

export function diffPng(pathA, pathB, threshold = 0) {
  const a = decodePng(pathA)
  const b = decodePng(pathB)
  if (a.width !== b.width || a.height !== b.height) return { size: false, a: [a.width, a.height], b: [b.width, b.height] }
  let differing = 0
  let sum = 0
  let max = 0
  const box = { x0: a.width, y0: a.height, x1: -1, y1: -1 }
  for (let y = 0; y < a.height; y += 1) {
    for (let x = 0; x < a.width; x += 1) {
      let worst = 0
      for (let c = 0; c < 3; c += 1) {
        const delta = Math.abs(a.pixels[(y * a.width + x) * a.channels + c] - b.pixels[(y * b.width + x) * b.channels + c])
        worst = Math.max(worst, delta)
        sum += delta
      }
      if (worst > threshold) {
        differing += 1
        box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y)
      }
      max = Math.max(max, worst)
    }
  }
  const total = a.width * a.height
  return { size: true, pixels: total, differing, share: differing / total, meanDelta: sum / (total * 3), maxDelta: max, box: differing ? box : null }
}

if (process.argv[1]?.endsWith('image-diff.mjs')) {
  const [a, b] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
  const flag = process.argv.indexOf('--seuil')
  console.log(JSON.stringify(diffPng(a, b, flag > 0 ? Number(process.argv[flag + 1]) : 0)))
}
