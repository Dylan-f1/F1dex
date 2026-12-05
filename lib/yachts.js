// Silhouette des yachts du port de Monaco (choix de Dylan, 2026-12-01 : yachts à moteur profilés). Module pur, testé :
// il décrit les pièces dans le repère du bateau, components/drive-harbour.js les dessine.
//
// Repère : x le long du bateau (+x = l'étrave, à l'avant), y vers le haut depuis la ligne de flottaison, z en travers.
// Coque dont le pont remonte vers l'étrave, étages en retrait à façade inclinée, bandeau vitré, hardtop et arceau radar
// sur les plus grands. Proportions : jugement de Claude d'après l'allure générale de ces bateaux, pas d'après des plans ;
// photos du port [À FOURNIR].

export const YACHT = {
  draft: 0.35, // part de la coque sous l'eau
  bowRise: 0.45, // m de tonture en plus à l'étrave, par tranche de 10 m de longueur
}

// Bandeau vitré dans l'étage `block`, de `from` à `from + share` de sa hauteur, un peu en saillie (on le voit de
// chaque côté et à l'avant, sur la face inclinée).
function band(block, from, share) {
  const slope = block.rake / block.height
  return {
    kind: 'glass',
    aft: block.aft + 0.4,
    fore: block.fore - slope * block.height * from + 0.06,
    rake: slope * block.height * share,
    width: block.width + 0.08,
    bottom: block.bottom + block.height * from,
    height: block.height * share,
  }
}

// Pièces d'un yacht : { hull, blocks, posts }.
//   hull : { length, beam, below, aft, bow, entry, stern } : longueur, largeur, profondeur sous l'eau, hauteur du pont
//          à l'arrière et à l'étrave, part de la longueur où la coque commence à s'affiner, largeur du tableau arrière.
//   blocks : étages et vitrages, { kind, aft, fore, rake, width, bottom, height } (aft < fore, en x ; `rake` : recul
//          du haut de la face avant).
//   posts : montants (arceau radar), { kind, x, bottom, height, size }.
export function yachtParts(boat) {
  const { length, beam } = boat
  const half = length / 2
  const freeboard = Math.min(3.6, Math.max(1.4, length * 0.085))
  const hull = {
    length,
    beam,
    below: freeboard * YACHT.draft,
    aft: freeboard * (1 - YACHT.draft),
    bow: freeboard * (1 - YACHT.draft) + (YACHT.bowRise * length) / 10,
    entry: 0.35,
    stern: 0.88,
  }
  const blocks = []
  const posts = []
  // Un étage par tranche de taille, chacun plus court, plus étroit et plus en arrière.
  const decks = length < 17 ? 1 : length < 30 ? 2 : 3
  let bottom = hull.aft
  for (let level = 0; level < decks; level += 1) {
    const height = level === 0 ? 2.2 : 2
    const fore = half * (0.32 - level * 0.2)
    const aft = -half * (0.72 - level * 0.12)
    const width = beam * (0.82 - level * 0.1)
    const rake = height * (level === 0 ? 0.9 : 1.2)
    const deck = { kind: 'deck', aft, fore, rake, width, bottom, height }
    blocks.push(deck, band(deck, 0.42, 0.4))
    bottom += height
  }
  const top = blocks.filter((block) => block.kind === 'deck').at(-1)
  if (length >= 24) {
    // Hardtop au-dessus du dernier pont, et arceau radar.
    blocks.push({ kind: 'deck', aft: top.aft + 1, fore: top.fore - top.rake * 0.6, rake: 0.3, width: top.width * 0.92, bottom: bottom + 1.9, height: 0.25 })
    posts.push({ kind: 'arch', x: top.aft + 2, bottom, height: 2.9, size: 0.3 })
  } else {
    posts.push({ kind: 'arch', x: top.aft + (top.fore - top.aft) * 0.35, bottom, height: 1.4, size: 0.18 })
  }
  return { hull, blocks, posts }
}
