//! Maillage commun au prototype : sommets (position, normale, couleur) et triangles indexés, avec une matière.

use glam::{Mat4, Vec3};

/// Matière PBR minimale, celle que Sculta écrit (couleur de base, métal, rugosité, nom).
#[derive(Clone, Debug, PartialEq)]
pub struct Matiere {
    pub nom: String,
    pub couleur: [f32; 4],
    pub metal: f32,
    pub rugosite: f32,
}

#[derive(Clone, Debug, Default)]
pub struct Maillage {
    pub positions: Vec<[f32; 3]>,
    pub normales: Vec<[f32; 3]>,
    pub couleurs: Vec<[f32; 4]>,
    pub indices: Vec<u32>,
}

impl Maillage {
    pub fn triangles(&self) -> usize {
        self.indices.len() / 3
    }

    /// Ajoute `autre` transformé par `matrice` (positions et normales), avec une couleur par sommet.
    pub fn ajouter(&mut self, autre: &Maillage, matrice: Mat4) {
        let base = self.positions.len() as u32;
        let normale = matrice.inverse().transpose();
        // Une matrice de miroir (déterminant négatif) retourne le sens des triangles.
        let miroir = matrice.determinant() < 0.0;
        for (i, p) in autre.positions.iter().enumerate() {
            self.positions.push(matrice.transform_point3(Vec3::from(*p)).to_array());
            let n = autre.normales.get(i).copied().unwrap_or([0.0, 1.0, 0.0]);
            self.normales.push(normale.transform_vector3(Vec3::from(n)).normalize_or_zero().to_array());
            self.couleurs.push(autre.couleurs.get(i).copied().unwrap_or([1.0; 4]));
        }
        for tri in autre.indices.chunks_exact(3) {
            if miroir {
                self.indices.extend([base + tri[0], base + tri[2], base + tri[1]]);
            } else {
                self.indices.extend([base + tri[0], base + tri[1], base + tri[2]]);
            }
        }
    }

    pub fn bornes(&self) -> (Vec3, Vec3) {
        let mut min = Vec3::splat(f32::INFINITY);
        let mut max = Vec3::splat(f32::NEG_INFINITY);
        for p in &self.positions {
            min = min.min(Vec3::from(*p));
            max = max.max(Vec3::from(*p));
        }
        (min, max)
    }
}

/// Un lot à dessiner : un maillage et sa matière. Un lot = un appel de dessin.
#[derive(Clone, Debug)]
pub struct Lot {
    pub nom: String,
    pub matiere: Matiere,
    pub maillage: Maillage,
}
