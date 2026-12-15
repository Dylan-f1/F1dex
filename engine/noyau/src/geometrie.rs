// Requêtes de points du décor de Monaco (tranche 4 bis) : polygones du port et du tunnel (lib/harbour.js `inPolygon`,
// `edgeDistance`), zone de la voie des stands (lib/pit-lane.js `nearLane`) et point de piste le plus proche
// (lib/circuit-scenery.js `makeNearest`). Mêmes calculs, même ordre que le JavaScript.

use crate::trace::{Point, hypot_js};

pub struct Polygone {
    pub sommets: Vec<(f64, f64)>,
}

impl Polygone {
    /// `inPolygon` : lancer de rayon.
    pub fn dedans(&self, x: f64, z: f64) -> bool {
        let p = &self.sommets;
        let mut inside = false;
        let mut j = p.len() - 1;
        for i in 0..p.len() {
            let (xi, zi) = p[i];
            let (xj, zj) = p[j];
            if (zi > z) != (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi {
                inside = !inside;
            }
            j = i;
        }
        inside
    }

    /// `edgeDistance` : distance au bord.
    pub fn distance_bord(&self, x: f64, z: f64) -> f64 {
        let p = &self.sommets;
        let mut best = f64::INFINITY;
        let mut j = p.len() - 1;
        for i in 0..p.len() {
            let (ax, az) = p[j];
            let (bx, bz) = p[i];
            let along = (bx - ax, bz - az);
            let squared = along.0 * along.0 + along.1 * along.1;
            let t = if squared == 0.0 { 0.0 } else { 0.0_f64.max(1.0_f64.min(((x - ax) * along.0 + (z - az) * along.1) / squared)) };
            best = best.min(hypot_js(x - ax - along.0 * t, z - az - along.1 * t));
            j = i;
        }
        best
    }
}

/// Repères de la voie des stands : `nearLane(lane, x, z, margin)`.
pub struct Zone {
    pub reperes: Vec<(f64, f64, f64)>, // x, z, half
}

impl Zone {
    pub fn proche(&self, x: f64, z: f64, margin: f64) -> bool {
        self.reperes.iter().any(|&(sx, sz, half)| hypot_js(sx - x, sz - z) < half + margin)
    }
}

/// Grille de recherche du point de piste le plus proche (`makeNearest`, cases de 40 m).
pub struct Voisins {
    cell: f64,
    min_cx: i64,
    min_cz: i64,
    span_x: i64,
    span_z: i64,
    cases: Vec<Vec<Point>>,
}

impl Voisins {
    pub fn new(points: &[Point], cell: f64) -> Voisins {
        let case_of = |p: &Point| ((p.x / cell).floor() as i64, (p.z / cell).floor() as i64);
        let (mut min_cx, mut min_cz, mut max_cx, mut max_cz) = (i64::MAX, i64::MAX, i64::MIN, i64::MIN);
        for p in points {
            let (cx, cz) = case_of(p);
            min_cx = min_cx.min(cx);
            min_cz = min_cz.min(cz);
            max_cx = max_cx.max(cx);
            max_cz = max_cz.max(cz);
        }
        let span_x = max_cx - min_cx + 1;
        let span_z = max_cz - min_cz + 1;
        let mut cases = vec![Vec::new(); (span_x * span_z) as usize];
        for p in points {
            let (cx, cz) = case_of(p);
            cases[((cx - min_cx) * span_z + (cz - min_cz)) as usize].push(*p);
        }
        Voisins { cell, min_cx, min_cz, span_x, span_z, cases }
    }

    /// Distance au point de ligne centrale le plus proche si elle est sous `limit` (moins 1,3 m, au moins 0), sinon
    /// l'infini.
    pub fn plus_proche(&self, x: f64, z: f64, limit: f64) -> f64 {
        let reach = (limit / self.cell).ceil() as i64;
        let cx = (x / self.cell).floor() as i64;
        let cz = (z / self.cell).floor() as i64;
        let mut best = f64::INFINITY;
        for dx in -reach..=reach {
            let gx = cx + dx - self.min_cx;
            if gx < 0 || gx >= self.span_x {
                continue;
            }
            for dz in -reach..=reach {
                let gz = cz + dz - self.min_cz;
                if gz < 0 || gz >= self.span_z {
                    continue;
                }
                for p in &self.cases[(gx * self.span_z + gz) as usize] {
                    best = best.min(hypot_js(p.x - x, p.z - z));
                }
            }
        }
        if best < limit { 0.0_f64.max(best - 1.3) } else { f64::INFINITY }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn carre_dedans_dehors_et_bord() {
        let carre = Polygone { sommets: vec![(0.0, 0.0), (10.0, 0.0), (10.0, 10.0), (0.0, 10.0)] };
        assert!(carre.dedans(5.0, 5.0));
        assert!(!carre.dedans(15.0, 5.0));
        assert_eq!(carre.distance_bord(5.0, 5.0), 5.0);
        assert_eq!(carre.distance_bord(13.0, 14.0), 5.0);
    }

    #[test]
    fn voisin_le_plus_proche() {
        let points: Vec<Point> = (0..100).map(|i| Point { x: i as f64 * 2.5, z: 0.0 }).collect();
        let voisins = Voisins::new(&points, 40.0);
        assert_eq!(voisins.plus_proche(10.0, 20.0, 50.0), 20.0 - 1.3);
        assert_eq!(voisins.plus_proche(10.0, 80.0, 50.0), f64::INFINITY);
    }
}
