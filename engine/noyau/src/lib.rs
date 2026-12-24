// Noyau logique de SpeedTrack Paddock (mode hybride) : calculs purs en Rust, compilés en WASM ; three.js garde le
// dessin. Frontière JS/WASM : des nombres et des Float64Array à plat, jamais d'objets JS (voir docs/SPEC-MOTEUR.md,
// section 7). Le chargeur côté jeu est lib/moteur-rust.js.

pub mod conduite;
pub mod geometrie;
pub mod piste;
pub mod relief;
pub mod trace;
pub mod voiture;

use geometrie::{Polygone, Voisins, Zone};
use piste::{Grille, Piste};
use relief::Relief;
use trace::{Point, Track};
use voiture::{Commandes, EtatVoiture, Sol, Surface};
use wasm_bindgen::prelude::*;

/// Tracé construit, gardé dans la mémoire du WASM. Le JS lit ses tableaux (copies) puis appelle `free()`.
#[wasm_bindgen]
pub struct Trace {
    inner: Track,
    relief: Option<Relief>,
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

    /// Relief (lib/relief.js) : `false` si la piste est plate ou le profil inutilisable.
    #[wasm_bindgen(getter)]
    pub fn relief(&self) -> bool {
        self.relief.is_some()
    }

    pub fn relief_heights(&self) -> Vec<f64> {
        self.relief.as_ref().map(|r| r.heights.clone()).unwrap_or_default()
    }

    pub fn relief_grade(&self) -> Vec<f64> {
        self.relief.as_ref().map(|r| r.grade.clone()).unwrap_or_default()
    }

    pub fn relief_bend(&self) -> Vec<f64> {
        self.relief.as_ref().map(|r| r.bend.clone()).unwrap_or_default()
    }

    /// [min, max] du relief, ou tableau vide.
    pub fn relief_bornes(&self) -> Vec<f64> {
        self.relief.as_ref().map(|r| vec![r.min, r.max]).unwrap_or_default()
    }

    /// [x, z] du décalage retiré, ou tableau vide pour le circuit fictif.
    pub fn origin(&self) -> Vec<f64> {
        self.inner.origin.map(|o| vec![o.x, o.z]).unwrap_or_default()
    }
}

fn pairs(flat: &[f64]) -> Vec<[f64; 2]> {
    flat.chunks_exact(2).map(|pair| [pair[0], pair[1]]).collect()
}

fn avec_relief(inner: Track, profil: Option<Vec<f64>>) -> Trace {
    let relief = profil.and_then(|profil| relief::build_relief(&inner.cumulative, inner.length, inner.points.len(), &profil));
    Trace { inner, relief }
}

/// `buildCircuitTrack` : `svg` = points SVG à plat [x0, y0, x1, y1, …] (dixièmes de mètre), `relief` = profil
/// d'altitudes (lib/relief-data.js) ou `undefined`. `undefined` si le tracé est inutilisable.
#[wasm_bindgen]
pub fn construire_circuit(svg: &[f64], relief: Option<Vec<f64>>) -> Option<Trace> {
    if svg.len() % 2 != 0 {
        return None;
    }
    trace::build_circuit_track(&pairs(svg)).map(|inner| avec_relief(inner, relief))
}

/// `buildDriveTrack` : `controle` = points de contrôle à plat [x0, z0, …] en mètres.
#[wasm_bindgen]
pub fn construire_fictif(controle: &[f64], relief: Option<Vec<f64>>) -> Option<Trace> {
    if controle.len() < 6 || controle.len() % 2 != 0 {
        return None;
    }
    let points: Vec<Point> = pairs(controle).into_iter().map(|[x, z]| Point { x, z }).collect();
    Some(avec_relief(trace::build_drive_track(&points), relief))
}

/// Piste résidente : copie de l'objet piste du JS, sur laquelle tournent les noyaux du décor (lib/noyau.js).
#[wasm_bindgen]
pub struct PisteNoyau {
    inner: Piste,
    voisins: Voisins,
}

#[wasm_bindgen]
impl PisteNoyau {
    /// `points` à plat [x0, z0, …] ; `heights` = altitudes du relief aux points, vide si la piste est plate.
    #[wasm_bindgen(constructor)]
    pub fn new(points: &[f64], cumulative: Vec<f64>, curvature: Vec<f64>, length: f64, width: f64, spacing: f64, heights: Vec<f64>) -> PisteNoyau {
        let points: Vec<Point> = points.chunks_exact(2).map(|p| Point { x: p[0], z: p[1] }).collect();
        let voisins = Voisins::new(&points, 40.0); // CELL de lib/circuit-scenery.js
        PisteNoyau { inner: Piste { points, cumulative, curvature, length, width, spacing, heights }, voisins }
    }

    /// `makeNearest(track)(x, z, limit)` de lib/circuit-scenery.js.
    pub fn plus_proche(&self, x: f64, z: f64, limit: f64) -> f64 {
        self.voisins.plus_proche(x, z, limit)
    }

    /// `blocked` de lib/circuit-features.js.
    pub fn equipement_bloque(&self, index: usize, sign: f64, offsets: &[f64], clearance: f64) -> bool {
        self.inner.equipement_bloque(index, sign, offsets, clearance)
    }

    /// Boucle intérieure de `blocked` de lib/pit-lane.js.
    pub fn voie_bloquee(&self, index: usize, sign: f64, p: f64, need: f64) -> bool {
        self.inner.voie_bloquee(index, sign, p, need)
    }

    /// Boucle principale de la grille du terrain (lib/terrain.js) : `columns * rows` valeurs, puis autant de
    /// distances. Sans tunnel : `tunnel_from > tunnel_to`.
    #[allow(clippy::too_many_arguments)]
    pub fn grille_terrain(&self, min_x: f64, min_z: f64, cell: f64, columns: usize, rows: usize, street: bool, tunnel_from: f64, tunnel_to: f64) -> Vec<f64> {
        let grille = Grille { min_x, min_z, cell, columns, rows, street, tunnel_from, tunnel_to };
        let mut resultat = self.inner.grille_terrain(&grille);
        resultat.values.append(&mut resultat.distances);
        resultat.values
    }
}

/// Version du noyau, pour vérifier dans la console que le bon `.wasm` est chargé.
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Polygone résident (port, tunnel) : `inPolygon` et `edgeDistance` de lib/harbour.js.
#[wasm_bindgen]
pub struct PolygoneNoyau {
    inner: Polygone,
}

#[wasm_bindgen]
impl PolygoneNoyau {
    /// `sommets` à plat [x0, z0, x1, z1, …].
    #[wasm_bindgen(constructor)]
    pub fn new(sommets: &[f64]) -> PolygoneNoyau {
        PolygoneNoyau { inner: Polygone { sommets: sommets.chunks_exact(2).map(|p| (p[0], p[1])).collect() } }
    }

    pub fn dedans(&self, x: f64, z: f64) -> bool {
        self.inner.dedans(x, z)
    }

    pub fn distance_bord(&self, x: f64, z: f64) -> f64 {
        self.inner.distance_bord(x, z)
    }
}

/// Repères d'une voie des stands : `nearLane` de lib/pit-lane.js.
#[wasm_bindgen]
pub struct ZoneNoyau {
    inner: Zone,
}

#[wasm_bindgen]
impl ZoneNoyau {
    /// `reperes` à plat [x0, z0, half0, x1, …].
    #[wasm_bindgen(constructor)]
    pub fn new(reperes: &[f64]) -> ZoneNoyau {
        ZoneNoyau { inner: Zone { reperes: reperes.chunks_exact(3).map(|p| (p[0], p[1], p[2])).collect() } }
    }

    pub fn proche(&self, x: f64, z: f64, margin: f64) -> bool {
        self.inner.proche(x, z, margin)
    }
}

// --- Tranche 5, étape 1 : un pas de `stepCar` (lib/car-physics.js), pour la parité en boucle ouverte. ---------------

/// `etat` = [x, z, cap, u, v, r, volant, rapport, régime, délai de changement, fx, côté, pédale] ;
/// `entrees` = [gaz, frein, volant, aides (0 high, 1 normal, 2 off), adhérence, traînée, roulement, pneus, pente avant,
/// pente gauche, charge]. Rend le nouvel état, dans le même ordre.
#[wasm_bindgen]
pub fn pas_voiture(etat: &[f64], entrees: &[f64], dt: f64) -> Vec<f64> {
    let voiture = EtatVoiture {
        x: etat[0],
        z: etat[1],
        heading: etat[2],
        u: etat[3],
        v: etat[4],
        r: etat[5],
        steer: etat[6],
        gear: etat[7] as u32,
        rpm: etat[8],
        shift: etat[9],
        fx: etat[10],
        side: etat[11],
        brake_pedal: etat[12],
    };
    let commandes = Commandes { throttle: entrees[0], brake: entrees[1], steer: entrees[2], assist: entrees[3] as usize };
    let surface = Surface { grip: entrees[4], drag: entrees[5], rolling: entrees[6], tyre: entrees[7] };
    let sol = Sol { forward: entrees[8], left: entrees[9], load: entrees[10] };
    let n = voiture::step_car(&voiture, &commandes, &surface, dt, &sol);
    vec![n.x, n.z, n.heading, n.u, n.v, n.r, n.steer, n.gear as f64, n.rpm, n.shift, n.fx, n.side, n.brake_pedal]
}
