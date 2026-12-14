// Noyau logique de SpeedTrack Paddock (mode hybride) : calculs purs en Rust, compilés en WASM ; three.js garde le
// dessin. Frontière JS/WASM : des nombres et des Float64Array à plat, jamais d'objets JS (voir docs/SPEC-MOTEUR.md,
// section 7). Le chargeur côté jeu est lib/moteur-rust.js.

pub mod trace;

use trace::{Point, Track};
use wasm_bindgen::prelude::*;

/// Tracé construit, gardé dans la mémoire du WASM. Le JS lit ses tableaux (copies) puis appelle `free()`.
#[wasm_bindgen]
pub struct Trace {
    inner: Track,
}

#[wasm_bindgen]
impl Trace {
    /// Points à plat : [x0, z0, x1, z1, …].
    pub fn points(&self) -> Vec<f64> {
        self.inner.points.iter().flat_map(|point| [point.x, point.z]).collect()
    }

    /// Abscisses curvilignes : `points().length / 2 + 1` valeurs, la dernière est la longueur du tour.
    pub fn cumulative(&self) -> Vec<f64> {
        self.inner.cumulative.clone()
    }

    pub fn curvature(&self) -> Vec<f64> {
        self.inner.curvature.clone()
    }

    #[wasm_bindgen(getter)]
    pub fn length(&self) -> f64 {
        self.inner.length
    }

    #[wasm_bindgen(getter)]
    pub fn spacing(&self) -> f64 {
        self.inner.spacing
    }

    #[wasm_bindgen(getter)]
    pub fn clockwise(&self) -> bool {
        self.inner.clockwise
    }

    /// [minX, maxX, minZ, maxZ, radius].
    pub fn bounds(&self) -> Vec<f64> {
        let b = self.inner.bounds;
        vec![b.min_x, b.max_x, b.min_z, b.max_z, b.radius]
    }

    /// [x, z] du décalage retiré, ou tableau vide pour le circuit fictif.
    pub fn origin(&self) -> Vec<f64> {
        self.inner.origin.map(|o| vec![o.x, o.z]).unwrap_or_default()
    }
}

fn pairs(flat: &[f64]) -> Vec<[f64; 2]> {
    flat.chunks_exact(2).map(|pair| [pair[0], pair[1]]).collect()
}

/// `buildCircuitTrack` : `svg` = points SVG à plat [x0, y0, x1, y1, …] (dixièmes de mètre). `undefined` si inutilisable.
#[wasm_bindgen]
pub fn construire_circuit(svg: &[f64]) -> Option<Trace> {
    if svg.len() % 2 != 0 {
        return None;
    }
    trace::build_circuit_track(&pairs(svg)).map(|inner| Trace { inner })
}

/// `buildDriveTrack` : `controle` = points de contrôle à plat [x0, z0, …] en mètres.
#[wasm_bindgen]
pub fn construire_fictif(controle: &[f64]) -> Option<Trace> {
    if controle.len() < 6 || controle.len() % 2 != 0 {
        return None;
    }
    let points: Vec<Point> = pairs(controle).into_iter().map(|[x, z]| Point { x, z }).collect();
    Some(Trace { inner: trace::build_drive_track(&points) })
}

/// Version du noyau, pour vérifier dans la console que le bon `.wasm` est chargé.
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
