// Plafond de résolution adaptatif : le rendu part du rapport de pixels demandé par l'écran (au plus 2, comme avant) et
// descend d'un cran quand les images dépassent le budget. Il ne remonte pas (pas d'oscillation, pas de saccade de plus).
// Module pur, testé avec `node --test`.

export const PIXEL_BUDGET = {
  frames: 45, // images par fenêtre de mesure
  slow: 22, // ms : au-dessus, en moyenne sur la fenêtre, on baisse d'un cran (60 images/s = 16,7 ms)
  ignore: 100, // ms : une image plus longue (onglet caché, changement de circuit) n'est pas une mesure
  ceiling: 2, // rapport de pixels maximal (celui d'avant)
  steps: [2, 1.5, 1.25, 1], // crans, du plus net au plus léger
}

// Les crans utilisables pour un écran de rapport `deviceRatio` : du plafond de l'écran vers le bas.
export function pixelSteps(deviceRatio, budget = PIXEL_BUDGET) {
  const top = Math.min(deviceRatio, budget.ceiling)
  return [top, ...budget.steps.filter((step) => step < top)]
}

// `push(dt)` (dt en ms, à chaque image) rend le nouveau rapport quand il faut changer de cran, sinon null.
export function createPixelBudget(deviceRatio, budget = PIXEL_BUDGET) {
  const steps = pixelSteps(deviceRatio, budget)
  let index = 0
  let sum = 0
  let count = 0
  return {
    get ratio() {
      return steps[index]
    },
    push(dt) {
      if (dt > budget.ignore || index === steps.length - 1) return null
      sum += dt
      count += 1
      if (count < budget.frames) return null
      const mean = sum / count
      sum = 0
      count = 0
      if (mean <= budget.slow) return null
      index += 1
      return steps[index]
    },
  }
}
