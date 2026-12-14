// Génération du tracé de conduite : portage de `lib/drive-track.js` (buildCircuitTrack, buildDriveTrack,
// finishTrack). Le relief (lib/relief.js) reste en JavaScript pour cette tranche.
//
// Règle de portage : chaque calcul suit **le même ordre d'opérations** que le JavaScript, pour que les arrondis
// flottants soient les mêmes. Un écart d'un bit sur une longueur peut changer `Math.round(total / spacing)`, donc
// le nombre de points, donc tout le tracé : les tests de parité vérifient d'abord les nombres de points.
//
// Repère : mètres, x vers la droite, z vers le bas (comme le SVG), voir l'en-tête de lib/drive-track.js.

pub const SAMPLE_SPACING: f64 = 2.5;
const DECIMETRES_PER_METRE: f64 = 10.0;
const SMOOTHING_PASSES: usize = 3;
const OVERLAP_HEADING: f64 = 10.0;
const OVERLAP_REACH: f64 = 60.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Point {
    pub x: f64,
    pub z: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bounds {
    pub min_x: f64,
    pub max_x: f64,
    pub min_z: f64,
    pub max_z: f64,
    pub radius: f64,
}

/// Tracé construit : mêmes champs que l'objet JS de `finishTrack`, sans `key`, `width` ni `relief` (ajoutés côté JS).
#[derive(Clone, Debug)]
pub struct Track {
    pub points: Vec<Point>,
    /// `points.len() + 1` valeurs : la dernière est la longueur du tour.
    pub cumulative: Vec<f64>,
    pub length: f64,
    pub spacing: f64,
    pub curvature: Vec<f64>,
    pub bounds: Bounds,
    pub clockwise: bool,
    /// Décalage retiré pour recentrer un vrai circuit ; `None` pour le circuit fictif.
    pub origin: Option<Point>,
}

/// `Math.hypot` de V8 pour deux valeurs (builtin Torque `MathHypot`) : normalisation par le plus grand, somme de
/// Kahan, puis `sqrt(somme) * max`. `f64::hypot` donne parfois un dernier bit différent : on reproduit V8.
pub fn hypot_js(a: f64, b: f64) -> f64 {
    if a.is_infinite() || b.is_infinite() {
        return f64::INFINITY;
    }
    if a.is_nan() || b.is_nan() {
        return f64::NAN;
    }
    let values = [a.abs(), b.abs()];
    let max = if values[1] > values[0] { values[1] } else { values[0] };
    if max == 0.0 {
        return 0.0;
    }
    let mut sum = 0.0_f64;
    let mut compensation = 0.0_f64;
    for value in values {
        let n = value / max;
        let summand = n * n - compensation;
        let preliminary = sum + summand;
        compensation = (preliminary - sum) - summand;
        sum = preliminary;
    }
    sum.sqrt() * max
}

fn distance(a: Point, b: Point) -> f64 {
    hypot_js(b.x - a.x, b.z - a.z)
}

fn wrap_angle(angle: f64) -> f64 {
    angle.sin().atan2(angle.cos())
}

fn drop_duplicates(points: &[Point]) -> Vec<Point> {
    let count = points.len();
    (0..count)
        .filter(|&index| distance(points[index], points[(index + 1) % count]) > 1e-6)
        .map(|index| points[index])
        .collect()
}

fn mix(p: Point, q: Point, weight: f64) -> Point {
    Point { x: p.x + (q.x - p.x) * weight, z: p.z + (q.z - p.z) * weight }
}

// Catmull-Rom centripète fermée (voir lib/drive-track.js).
fn centripetal_spline(control: &[Point], spacing: f64) -> Vec<Point> {
    let count = control.len();
    let mut points = Vec::new();
    let knot = |from: Point, to: Point| distance(from, to).powf(0.5);
    for index in 0..count {
        let p0 = control[(index + count - 1) % count];
        let p1 = control[index];
        let p2 = control[(index + 1) % count];
        let p3 = control[(index + 2) % count];
        let t1 = knot(p0, p1);
        let t2 = t1 + knot(p1, p2);
        let t3 = t2 + knot(p2, p3);
        let steps = 1.0_f64.max((distance(p1, p2) / spacing).ceil()) as usize;
        for step in 0..steps {
            let t = t1 + ((t2 - t1) * step as f64) / steps as f64;
            let a1 = mix(p0, p1, (t - 0.0) / t1);
            let a2 = mix(p1, p2, (t - t1) / (t2 - t1));
            let a3 = mix(p2, p3, (t - t2) / (t3 - t2));
            let b1 = mix(a1, a2, (t - 0.0) / t2);
            let b2 = mix(a2, a3, (t - t1) / (t3 - t1));
            points.push(mix(b1, b2, (t - t1) / (t2 - t1)));
        }
    }
    points
}

fn cumulative_closed(points: &[Point]) -> Vec<f64> {
    let count = points.len();
    let mut cumulative = Vec::with_capacity(count + 1);
    cumulative.push(0.0);
    for index in 1..=count {
        let from = points[index - 1];
        let to = points[index % count];
        cumulative.push(cumulative[index - 1] + distance(from, to));
    }
    cumulative
}

fn resample_closed(points: &[Point], spacing: f64) -> Vec<Point> {
    let cumulative = cumulative_closed(points);
    let total = cumulative[points.len()];
    // Math.round : les valeurs sont positives, `round` (demi vers l'extérieur) donne le même entier.
    let count = 8.0_f64.max((total / spacing).round()) as usize;
    let mut result = Vec::with_capacity(count);
    let mut segment = 0;
    for index in 0..count {
        let s = (total * index as f64) / count as f64;
        while cumulative[segment + 1] < s {
            segment += 1;
        }
        let span = cumulative[segment + 1] - cumulative[segment];
        let t = if span == 0.0 { 0.0 } else { (s - cumulative[segment]) / span };
        let a = points[segment];
        let b = points[(segment + 1) % points.len()];
        result.push(Point { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
    result
}

fn smooth_closed(points: Vec<Point>, passes: usize) -> Vec<Point> {
    let mut current = points;
    for _ in 0..passes {
        let count = current.len();
        current = (0..count)
            .map(|index| {
                let before = current[(index + count - 1) % count];
                let point = current[index];
                let after = current[(index + 1) % count];
                Point {
                    x: (before.x + 2.0 * point.x + after.x) / 4.0,
                    z: (before.z + 2.0 * point.z + after.z) / 4.0,
                }
            })
            .collect();
    }
    current
}

fn finish_track(raw: &[Point], smoothing: usize, origin: Option<Point>) -> Track {
    let spline = centripetal_spline(&drop_duplicates(raw), SAMPLE_SPACING);
    let points = resample_closed(
        &smooth_closed(resample_closed(&spline, SAMPLE_SPACING), smoothing),
        SAMPLE_SPACING,
    );
    let count = points.len();
    let cumulative = cumulative_closed(&points);
    let length = cumulative[count];
    let spacing = length / count as f64;

    let tangent: Vec<f64> = (0..count)
        .map(|index| {
            let before = points[(index + count - 2) % count];
            let after = points[(index + 2) % count];
            (-(after.z - before.z)).atan2(after.x - before.x)
        })
        .collect();
    let curvature = (0..count)
        .map(|index| wrap_angle(tangent[(index + 1) % count] - tangent[(index + count - 1) % count]) / (2.0 * spacing))
        .collect();

    // Math.min(...xs) : NaN impossible ici (entrées vérifiées), le repli f64::min convient.
    let fold = |pick: fn(f64, f64) -> f64, start: f64, axis: fn(&Point) -> f64| {
        points.iter().map(axis).fold(start, pick)
    };
    let min_x = fold(f64::min, f64::INFINITY, |p| p.x);
    let max_x = fold(f64::max, f64::NEG_INFINITY, |p| p.x);
    let min_z = fold(f64::min, f64::INFINITY, |p| p.z);
    let max_z = fold(f64::max, f64::NEG_INFINITY, |p| p.z);
    let radius = hypot_js(max_x.max(-min_x), max_z.max(-min_z));

    let mut area = 0.0;
    for index in 0..count {
        let point = points[index];
        let next = points[(index + 1) % count];
        area += point.x * next.z - next.x * point.z;
    }

    Track {
        points,
        cumulative,
        length,
        spacing,
        curvature,
        bounds: Bounds { min_x, max_x, min_z, max_z, radius },
        clockwise: area > 0.0,
        origin,
    }
}

/// Circuit fictif (`buildDriveTrack`) : points de contrôle en mètres, sans lissage.
pub fn build_drive_track(control: &[Point]) -> Track {
    finish_track(control, 0, None)
}

fn drop_overlap(points: &[Point]) -> &[Point] {
    let first = points[0];
    let Some(ahead) = points.iter().copied().find(|&point| distance(first, point) >= OVERLAP_HEADING) else {
        return points;
    };
    let overshoots = |point: Point| {
        (point.x - first.x) * (ahead.x - first.x) + (point.z - first.z) * (ahead.z - first.z) > 0.0
            && distance(first, point) < OVERLAP_REACH
    };
    let mut end = points.len();
    while end > 8 && overshoots(points[end - 1]) {
        end -= 1;
    }
    &points[..end]
}

/// Vrai circuit (`buildCircuitTrack`) : points SVG de `buildTrack` (lib/track.js), en dixièmes de mètre.
/// `None` si le tracé est inutilisable (moins de 8 points, valeur non finie), comme le `null` du JavaScript.
pub fn build_circuit_track(svg: &[[f64; 2]]) -> Option<Track> {
    if svg.len() < 8 {
        return None;
    }
    let raw: Vec<Point> = svg
        .iter()
        .map(|&[x, y]| Point { x: x / DECIMETRES_PER_METRE, z: y / DECIMETRES_PER_METRE })
        .collect();
    if raw.iter().any(|point| !point.x.is_finite() || !point.z.is_finite()) {
        return None;
    }
    let metres = drop_overlap(&raw);
    let fold = |pick: fn(f64, f64) -> f64, start: f64, axis: fn(&Point) -> f64| {
        metres.iter().map(axis).fold(start, pick)
    };
    let origin = Point {
        x: (fold(f64::min, f64::INFINITY, |p| p.x) + fold(f64::max, f64::NEG_INFINITY, |p| p.x)) / 2.0,
        z: (fold(f64::min, f64::INFINITY, |p| p.z) + fold(f64::max, f64::NEG_INFINITY, |p| p.z)) / 2.0,
    };
    let centred: Vec<Point> = metres
        .iter()
        .map(|point| Point { x: point.x - origin.x, z: point.z - origin.z })
        .collect();
    Some(finish_track(&centred, SMOOTHING_PASSES, Some(origin)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hypot_js_cas_limites() {
        assert_eq!(hypot_js(3.0, 4.0), 5.0);
        assert_eq!(hypot_js(0.0, 0.0), 0.0);
        assert_eq!(hypot_js(-3.0, 0.0), 3.0);
        assert!(hypot_js(f64::NAN, 1.0).is_nan());
        assert_eq!(hypot_js(f64::NAN, f64::INFINITY), f64::INFINITY);
    }

    #[test]
    fn trace_trop_court_ou_invalide() {
        assert!(build_circuit_track(&[[0.0, 0.0], [10.0, 0.0], [10.0, 10.0]]).is_none());
        assert!(build_circuit_track(&[[f64::NAN, 0.0]; 20]).is_none());
    }

    #[test]
    fn cercle_ferme_regulier() {
        let svg: Vec<[f64; 2]> = (0..64)
            .map(|i| {
                let a = i as f64 / 64.0 * std::f64::consts::TAU;
                [1000.0 * a.cos(), 1000.0 * a.sin()]
            })
            .collect();
        let track = build_circuit_track(&svg).expect("cercle utilisable");
        assert_eq!(track.cumulative.len(), track.points.len() + 1);
        assert!((track.length - 2.0 * std::f64::consts::PI * 100.0).abs() < 1.0);
        assert!((track.spacing - SAMPLE_SPACING).abs() < 0.05);
    }
}
