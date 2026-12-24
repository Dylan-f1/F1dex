// Piste résidente dans la mémoire du WASM : copie de l'objet piste du JS (points, abscisses, courbure, relief), sur
// laquelle tournent les noyaux de calcul lourds du décor. Chaque noyau reproduit une boucle précise de lib/ (citée)
// avec le même ordre d'opérations, pour donner exactement les mêmes décisions que le JavaScript.

use crate::relief::sample;
use crate::trace::{Point, hypot_js};

const INNER_EDGE_SHARE: f64 = 0.85; // lib/drive-track.js

/// `Math.hypot(dx, dz) < need`, avec la même réponse que le JavaScript mais sans calculer l'hypoténuse exacte quand
/// le carré tranche déjà nettement (écart relatif de 1e-9, très au-dessus des erreurs d'arrondi) : seuls les cas
/// limites passent par `hypot_js`, bit à bit comme V8.
#[inline]
fn plus_pres_que(dx: f64, dz: f64, need: f64) -> bool {
    let squared = dx * dx + dz * dz;
    let limit = need * need;
    if squared < limit * (1.0 - 1e-9) {
        return true;
    }
    if squared > limit * (1.0 + 1e-9) {
        return false;
    }
    hypot_js(dx, dz) < need
}

pub struct Piste {
    pub points: Vec<Point>,
    pub cumulative: Vec<f64>,
    pub curvature: Vec<f64>,
    pub length: f64,
    pub width: f64,
    pub spacing: f64,
    /// Altitudes du relief aux points, vide si la piste est plate.
    pub heights: Vec<f64>,
}

impl Piste {
    /// `offsetPoint(track, index, offset)` de lib/drive-track.js.
    pub fn offset_point(&self, index: usize, offset: f64) -> Point {
        let count = self.points.len();
        let here = self.points[index];
        let before = self.points[(index + count - 1) % count];
        let after = self.points[(index + 1) % count];
        let raw = hypot_js(after.x - before.x, after.z - before.z);
        // `|| 1` du JavaScript : 0 et NaN deviennent 1.
        let length = if raw == 0.0 || raw.is_nan() { 1.0 } else { raw };
        let normal_x = -(after.z - before.z) / length;
        let normal_z = (after.x - before.x) / length;
        let bend = self.curvature[index];
        let inner = bend * offset < 0.0;
        let applied = if inner { offset.signum() * offset.abs().min(INNER_EDGE_SHARE / bend.abs()) } else { offset };
        Point { x: here.x + normal_x * applied, z: here.z + normal_z * applied }
    }

    /// `blocked` de lib/circuit-features.js : un équipement le long de la normale en `index` passerait-il sur un
    /// autre tronçon ? `sign` = ±1 (côté), `need` = demi-largeur + marge.
    pub fn equipement_bloque(&self, index: usize, sign: f64, offsets: &[f64], clearance: f64) -> bool {
        let count = self.points.len();
        let clear_samples = (80.0 / self.spacing).ceil() as usize; // CLEAR_SPAN
        let need = self.width / 2.0 + clearance;
        for &offset in offsets {
            let spot = self.offset_point(index, sign * offset);
            for other in 0..count {
                let gap = other.abs_diff(index);
                if gap.min(count - gap) <= clear_samples {
                    continue;
                }
                let point = self.points[other];
                if plus_pres_que(point.x - spot.x, point.z - spot.z, need) {
                    return true;
                }
            }
        }
        false
    }

    /// Boucle intérieure de `blocked` de lib/pit-lane.js, pour un écart `p` : la voie passerait-elle sur un autre
    /// tronçon (plus loin que `p + 60` m le long de la piste) à moins de `need` m ?
    pub fn voie_bloquee(&self, index: usize, sign: f64, p: f64, need: f64) -> bool {
        let spot = self.offset_point(index, sign * p);
        for other in 0..self.points.len() {
            let gap = (self.cumulative[other] - self.cumulative[index]).abs();
            if gap.min(self.length - gap) <= p + 60.0 {
                continue;
            }
            let point = self.points[other];
            if plus_pres_que(point.x - spot.x, point.z - spot.z, need) {
                return true;
            }
        }
        false
    }

    fn height_at(&self, s: f64) -> f64 {
        if self.heights.is_empty() { 0.0 } else { sample(&self.cumulative, self.length, &self.heights, s) }
    }
}

// ---- Grille du terrain : boucle principale de `build` dans lib/terrain.js ----

const BUCKET: f64 = 40.0;
const OTHER_SECTION: f64 = 80.0;
const COARSE_STEP: usize = 16;
const NEAR: f64 = 30.0; // TERRAIN.near
const BLEND: f64 = 100.0; // TERRAIN.blend
const FLAT: f64 = 140.0; // TERRAIN.flat
const MARGIN: f64 = 260.0; // TERRAIN.margin
const STREET_REACH: f64 = 50.0; // STREET_GAP.reach
const STREET_RISE: f64 = 3.0; // STREET_GAP.rise

fn clamp01(value: f64) -> f64 {
    0.0_f64.max(1.0_f64.min(value))
}

fn smoothstep(from: f64, to: f64, value: f64) -> f64 {
    let t = clamp01((value - from) / (to - from));
    t * t * (3.0 - 2.0 * t)
}

/// Réglages de la grille, calculés côté JS (voir lib/terrain.js).
pub struct Grille {
    pub min_x: f64,
    pub min_z: f64,
    pub cell: f64,
    pub columns: usize,
    pub rows: usize,
    pub street: bool,
    /// Tunnel : abscisses [from, to] ; sans tunnel, from > to.
    pub tunnel_from: f64,
    pub tunnel_to: f64,
}

/// Valeur de chaque maille **avant** le port (bassin), les bords et l'abaissement `drop`, faits en JS ; et la distance
/// au point de piste le plus proche (dont le JS a besoin pour le port). Rangement : maille `row * columns + column`.
pub struct ResultatGrille {
    pub values: Vec<f64>,
    pub distances: Vec<f64>,
}

impl Piste {
    fn other_section(&self, a: usize, b: usize) -> bool {
        let gap = (self.cumulative[a] - self.cumulative[b]).abs();
        gap.min(self.length - gap) > OTHER_SECTION
    }

    /// `projectedHeight` de lib/terrain.js.
    fn projected_height(&self, index: usize, x: f64, z: f64) -> f64 {
        let count = self.points.len();
        let mut best_distance = f64::INFINITY;
        let mut best_s = self.cumulative[index];
        for from in [(index + count - 1) % count, index] {
            let a = self.points[from];
            let b = self.points[(from + 1) % count];
            let dx = b.x - a.x;
            let dz = b.z - a.z;
            let squared = dx * dx + dz * dz;
            let t = if squared == 0.0 { 0.0 } else { 0.0_f64.max(1.0_f64.min(((x - a.x) * dx + (z - a.z) * dz) / squared)) };
            let distance = hypot_js(x - a.x - dx * t, z - a.z - dz * t);
            if distance < best_distance {
                best_distance = distance;
                best_s = (self.cumulative[from] + (self.cumulative[from + 1] - self.cumulative[from]) * t) % self.length;
            }
        }
        self.height_at(best_s)
    }

    pub fn grille_terrain(&self, grille: &Grille) -> ResultatGrille {
        let points = &self.points;
        let cell = grille.cell;
        // bucketPoints : mêmes cases de 40 m, même ordre de visite (indices croissants dans chaque case). Une grille
        // dense remplace la table de hachage du JS (même contenu, accès direct).
        let case_of = |point: &Point| ((point.x / BUCKET).floor() as i64, (point.z / BUCKET).floor() as i64);
        let (mut min_cx, mut min_cz, mut max_cx, mut max_cz) = (i64::MAX, i64::MAX, i64::MIN, i64::MIN);
        for point in points.iter() {
            let (cx, cz) = case_of(point);
            min_cx = min_cx.min(cx);
            min_cz = min_cz.min(cz);
            max_cx = max_cx.max(cx);
            max_cz = max_cz.max(cz);
        }
        let span_x = (max_cx - min_cx + 1) as usize;
        let span_z = (max_cz - min_cz + 1) as usize;
        let mut buckets: Vec<Vec<usize>> = vec![Vec::new(); span_x * span_z];
        for (index, point) in points.iter().enumerate() {
            let (cx, cz) = case_of(point);
            buckets[(cx - min_cx) as usize * span_z + (cz - min_cz) as usize].push(index);
        }
        let bucket = |cx: i64, cz: i64| -> &[usize] {
            if cx < min_cx || cx > max_cx || cz < min_cz || cz > max_cz {
                return &[];
            }
            &buckets[(cx - min_cx) as usize * span_z + (cz - min_cz) as usize]
        };
        let coarse: Vec<(f64, f64, f64)> = points
            .iter()
            .enumerate()
            .filter(|(index, _)| index % COARSE_STEP == 0)
            .map(|(index, point)| (point.x, point.z, self.heights[index]))
            .collect();
        let corridor = self.width / 2.0 + cell;
        let reach = corridor.max(if grille.street { STREET_REACH } else { 0.0 });
        let in_tunnel = |index: usize| self.cumulative[index] >= grille.tunnel_from && self.cumulative[index] <= grille.tunnel_to;
        let rings = (BLEND / BUCKET).ceil() as i64;
        let base = self.base();

        let cells = grille.columns * grille.rows;
        let mut values = Vec::with_capacity(cells);
        let mut distances = Vec::with_capacity(cells);
        let mut close: Vec<(f64, usize)> = Vec::new();
        let mut wide: Vec<usize> = Vec::new();
        for row in 0..grille.rows {
            let z = grille.min_z + row as f64 * cell;
            for column in 0..grille.columns {
                let x = grille.min_x + column as f64 * cell;
                let mut nearest: Option<usize> = None;
                let mut squared_distance = BLEND * BLEND;
                close.clear();
                wide.clear();
                let cx = (x / BUCKET).floor() as i64;
                let cz = (z / BUCKET).floor() as i64;
                for dx in -rings..=rings {
                    for dz in -rings..=rings {
                        for &index in bucket(cx + dx, cz + dz) {
                            let ddx = points[index].x - x;
                            let ddz = points[index].z - z;
                            let squared = ddx * ddx + ddz * ddz;
                            if squared < squared_distance {
                                squared_distance = squared;
                                nearest = Some(index);
                            }
                            if squared < corridor * corridor {
                                close.push((squared, index));
                            }
                            if grille.street && squared < reach * reach {
                                wide.push(index);
                            }
                        }
                    }
                }
                let distance = squared_distance.sqrt();
                let mut low: Option<f64> = None;
                let mut near = 0.0;
                if let Some(nearest) = nearest {
                    near = self.projected_height(nearest, x, z);
                    let mut sections = vec![nearest];
                    // Tri stable par distance, comme Array.prototype.sort.
                    close.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));
                    for &(_, index) in close.iter() {
                        if sections.iter().all(|&other| self.other_section(other, index)) {
                            sections.push(index);
                            near = near.min(self.projected_height(index, x, z));
                        }
                    }
                    if grille.street {
                        let top = self.projected_height(nearest, x, z);
                        let a = points[nearest];
                        for &index in wide.iter() {
                            if self.heights[index] > top - STREET_RISE + 1.0 || in_tunnel(index) || !self.other_section(nearest, index) {
                                continue;
                            }
                            let b = points[index];
                            if (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z) <= 0.0
                                || (x - b.x) * (a.x - b.x) + (z - b.z) * (a.z - b.z) <= 0.0
                            {
                                continue;
                            }
                            let height = self.projected_height(index, x, z);
                            if height < top - STREET_RISE && low.is_none_or(|current| height < current) {
                                low = Some(height);
                            }
                        }
                        if let Some(low) = low {
                            near = near.min(low);
                        }
                    }
                }
                let far_share = if nearest.is_none() {
                    1.0
                } else if low.is_some() {
                    0.0
                } else {
                    smoothstep(NEAR, BLEND, distance)
                };
                let mut value = near * (1.0 - far_share);
                if far_share > 0.0 {
                    let mut sum = 0.0;
                    let mut weights = 0.0;
                    let mut closest = f64::INFINITY;
                    for &(sx, sz, h) in coarse.iter() {
                        let squared = (sx - x) * (sx - x) + (sz - z) * (sz - z);
                        closest = closest.min(squared);
                        let weight = 1.0 / ((squared + 400.0) * (squared + 400.0));
                        sum += h * weight;
                        weights += weight;
                    }
                    let flat_share = smoothstep(FLAT, MARGIN - 2.0 * cell, closest.sqrt());
                    value += ((sum / weights) * (1.0 - flat_share) + base * flat_share) * far_share;
                }
                values.push(value);
                distances.push(distance);
            }
        }
        ResultatGrille { values, distances }
    }

    /// Médiane basse des altitudes (`sorted[length >> 1]` de lib/terrain.js).
    pub fn base(&self) -> f64 {
        let mut sorted = self.heights.clone();
        sorted.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
        sorted[sorted.len() >> 1]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn raccourci_du_carre_donne_la_meme_reponse_que_hypot() {
        // Valeurs autour de la limite, dont des cas à un bit près.
        let need = 10.5_f64;
        for i in 0..20_000 {
            let angle = i as f64 * 0.001;
            for scale in [0.9, 0.999_999_999, 1.0, 1.000_000_001, 1.1] {
                let r = need * scale + (i % 7) as f64 * 1e-15;
                let (dx, dz) = (r * angle.cos(), r * angle.sin());
                assert_eq!(plus_pres_que(dx, dz, need), hypot_js(dx, dz) < need, "dx {dx} dz {dz}");
            }
        }
    }

    #[test]
    fn decalage_lateral_sur_une_droite() {
        let points: Vec<Point> = (0..10).map(|i| Point { x: i as f64, z: 0.0 }).collect();
        let piste = Piste {
            points,
            cumulative: (0..=10).map(f64::from).collect(),
            curvature: vec![0.0; 10],
            length: 10.0,
            width: 2.0,
            spacing: 1.0,
            heights: vec![],
        };
        // Avancer vers +x : la droite de la marche est +z (lib/drive-track.js, offsetPoint).
        assert_eq!(piste.offset_point(4, 3.0), Point { x: 4.0, z: 3.0 });
    }
}
