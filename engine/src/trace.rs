//! Tracé de Monaco exporté du jeu (`engine/data/monaco.json`, voir `engine/scripts/exporter-monaco.mjs`) et ruban
//! de piste construit à partir de la ligne centrale. Repère du jeu : mètres, x à droite, z vers le bas de la carte,
//! y vers le haut (comme three.js).

use crate::maillage::{Lot, Maillage, Matiere};
use glam::{Mat4, Vec3};
use serde_json::Value;
use std::path::Path;

pub struct Site {
    pub position: Vec3,
    pub rotation: f32,
    pub s: f64,
}

pub struct Trace {
    pub points: Vec<Vec3>,
    pub largeur: f32,
    pub longueur: f64,
    pub piscine: Option<Site>,
}

pub fn lire(chemin: &Path) -> Result<Trace, String> {
    let texte = std::fs::read_to_string(chemin).map_err(|e| format!("{} : {e} (lancer d'abord node engine/scripts/exporter-monaco.mjs)", chemin.display()))?;
    let v: Value = serde_json::from_str(&texte).map_err(|e| e.to_string())?;
    let nombre = |x: &Value| x.as_f64().unwrap_or(0.0) as f32;
    let points = v["points"]
        .as_array()
        .ok_or("champ points absent")?
        .iter()
        .map(|p| Vec3::new(nombre(&p[0]), nombre(&p[1]), nombre(&p[2])))
        .collect();
    let piscine = v["piscine"].as_object().map(|p| Site {
        position: Vec3::new(nombre(&p["x"]), nombre(&p["y"]), nombre(&p["z"])),
        rotation: nombre(&p["rotation"]),
        s: p["s"].as_f64().unwrap_or(0.0),
    });
    Ok(Trace { points, largeur: v["width"].as_f64().unwrap_or(13.0) as f32, longueur: v["length"].as_f64().unwrap_or(0.0), piscine })
}

impl Site {
    /// Même pose que `scene.position` / `scene.rotation.y` dans `components/drive-landmarks.js`.
    pub fn matrice(&self) -> Mat4 {
        Mat4::from_translation(self.position) * Mat4::from_rotation_y(self.rotation)
    }
}

/// Ruban de piste (asphalte) et bordures blanches, plus un sol plat sous l'ensemble.
pub fn lots_piste(trace: &Trace) -> Vec<Lot> {
    let n = trace.points.len();
    let mut asphalte = Maillage::default();
    let mut bord = Maillage::default();
    let demi = trace.largeur / 2.0;
    let haut = Vec3::Y;
    let mut gauches = Vec::with_capacity(n);
    for i in 0..n {
        let avant = trace.points[(i + 1) % n];
        let arriere = trace.points[(i + n - 1) % n];
        let mut tangente = avant - arriere;
        tangente.y = 0.0;
        gauches.push(haut.cross(tangente).normalize_or_zero());
    }
    let bande = |m: &mut Maillage, de: f32, a: f32, dy: f32, couleur: [f32; 4]| {
        let base = m.positions.len() as u32;
        for i in 0..n {
            let p = trace.points[i] + Vec3::Y * dy;
            m.positions.push((p + gauches[i] * de).to_array());
            m.positions.push((p + gauches[i] * a).to_array());
            m.normales.extend([[0.0, 1.0, 0.0]; 2]);
            m.couleurs.extend([couleur; 2]);
        }
        for i in 0..n as u32 {
            let j = (i + 1) % n as u32;
            let (a0, a1, b0, b1) = (base + 2 * i, base + 2 * i + 1, base + 2 * j, base + 2 * j + 1);
            // Les deux faces : le sens du tracé (horaire ou non) ne doit pas faire disparaître le ruban.
            m.indices.extend([a0, b0, a1, a1, b0, b1, a0, a1, b0, a1, b1, b0]);
        }
    };
    bande(&mut asphalte, -demi, demi, 0.05, [0.22, 0.22, 0.24, 1.0]);
    bande(&mut bord, demi, demi + 0.6, 0.07, [0.9, 0.9, 0.9, 1.0]);
    bande(&mut bord, -demi - 0.6, -demi, 0.07, [0.9, 0.9, 0.9, 1.0]);

    let mut min = Vec3::splat(f32::INFINITY);
    let mut max = Vec3::splat(f32::NEG_INFINITY);
    for p in &trace.points {
        min = min.min(*p);
        max = max.max(*p);
    }
    let marge = 150.0;
    let y = min.y - 0.5;
    let sol = Maillage {
        positions: vec![[min.x - marge, y, min.z - marge], [max.x + marge, y, min.z - marge], [max.x + marge, y, max.z + marge], [min.x - marge, y, max.z + marge]],
        normales: vec![[0.0, 1.0, 0.0]; 4],
        couleurs: vec![[0.42, 0.47, 0.40, 1.0]; 4],
        indices: vec![0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3],
    };
    let matiere = |nom: &str| Matiere { nom: nom.into(), couleur: [1.0; 4], metal: 0.0, rugosite: 0.9 };
    vec![
        Lot { nom: "sol".into(), matiere: matiere("sol"), maillage: sol },
        Lot { nom: "asphalte".into(), matiere: matiere("asphalte"), maillage: asphalte },
        Lot { nom: "bordures".into(), matiere: matiere("bordure"), maillage: bord },
    ]
}
