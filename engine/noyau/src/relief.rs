// Relief d'une piste : portage de `buildRelief` et de l'échantillonnage (`sample`, `heightAt`) de lib/relief.js.
// Même ordre d'opérations que le JavaScript (voir l'en-tête de trace.rs).

const SMOOTHING_PASSES: usize = 12;
const BEND_REACH: f64 = 10.0;

#[derive(Clone, Debug)]
pub struct Relief {
    pub heights: Vec<f64>,
    pub grade: Vec<f64>,
    pub bend: Vec<f64>,
    pub min: f64,
    pub max: f64,
}

/// `at` du JavaScript : indice ramené dans la boucle, négatifs compris.
fn at(values: &[f64], index: i64) -> f64 {
    let n = values.len() as i64;
    values[(((index % n) + n) % n) as usize]
}

/// `buildRelief({ cumulative, length, points }, profile)` : `None` si le profil est inutilisable.
pub fn build_relief(cumulative: &[f64], length: f64, count: usize, profile: &[f64]) -> Option<Relief> {
    if profile.len() < 4 || profile.iter().any(|value| !value.is_finite()) {
        return None;
    }
    let spacing = length / count as f64;
    let size = profile.len() as f64;
    let mut heights: Vec<f64> = (0..count)
        .map(|index| {
            let position = (cumulative[index] / length) * size - 0.5;
            let first = position.floor();
            let share = position - first;
            at(profile, first as i64) * (1.0 - share) + at(profile, first as i64 + 1) * share
        })
        .collect();
    for _ in 0..SMOOTHING_PASSES {
        let current = heights;
        heights = (0..count as i64)
            .map(|index| (at(&current, index - 1) + 2.0 * current[index as usize] + at(&current, index + 1)) / 4.0)
            .collect();
    }
    let grade: Vec<f64> = (0..count as i64)
        .map(|index| (at(&heights, index + 1) - at(&heights, index - 1)) / (2.0 * spacing))
        .collect();
    let reach = 1.0_f64.max((BEND_REACH / spacing).round()) as i64;
    let bend = (0..count as i64)
        .map(|index| (at(&grade, index + reach) - at(&grade, index - reach)) / (2.0 * reach as f64 * spacing))
        .collect();
    let min = heights.iter().copied().fold(f64::INFINITY, f64::min);
    let max = heights.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    Some(Relief { heights, grade, bend, min, max })
}

/// `sample(track, values, s)` de lib/relief.js : valeur interpolée à l'abscisse `s`.
pub fn sample(cumulative: &[f64], length: f64, values: &[f64], s: f64) -> f64 {
    let count = values.len();
    let wrapped = ((s % length) + length) % length;
    let mut index = (count - 1).min(((wrapped / length) * count as f64).floor() as usize);
    while index > 0 && cumulative[index] > wrapped {
        index -= 1;
    }
    while index < count - 1 && cumulative[index + 1] <= wrapped {
        index += 1;
    }
    let span = cumulative[index + 1] - cumulative[index];
    let share = if span == 0.0 { 0.0 } else { (wrapped - cumulative[index]) / span };
    values[index] * (1.0 - share) + at(values, index as i64 + 1) * share
}
