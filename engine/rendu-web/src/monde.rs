//! Scène côté processeur : ce que le pont JS envoie, rangé en lots (un appel de dessin chacun). Aucun appel à la carte
//! graphique ici : ce module se teste en natif.

use bytemuck::{Pod, Zeroable};
use glam::{Mat4, Vec3};
use std::collections::BTreeMap;

pub const CASE: f32 = 160.0; // m, côté d'une case de terrain

/// Classe de matière : une variante de shader. Les numéros sont ceux de shaders/scene.wgsl et components/rendu-pont.js.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug)]
#[repr(u32)]
pub enum Classe {
    Simple = 0,
    Route = 1,
    Sol = 2,
    Vibreur = 3,
    Glissiere = 4,
    Mur = 5,
    Facade = 6,
    Rez = 7,
    Toit = 8,
    Voiture = 9,
    Nu = 10,
    Eau = 11,
    Fer = 12,
    // Deux sortes de murs d'enduit propres aux immeubles construits ici : la seconde n'est dessinée que de près.
    Orne = 13,
    Balcon = 14,
    /// Disques de lumière tournés vers l'œil (projecteurs de nuit), ajoutés à l'image.
    Halo = 15,
}

impl Classe {
    pub fn lire(n: u32) -> Self {
        use Classe::*;
        [Simple, Route, Sol, Vibreur, Glissiere, Mur, Facade, Rez, Toit, Voiture, Nu, Eau, Fer, Orne, Balcon, Halo].get(n as usize).copied().unwrap_or(Simple)
    }
    /// Variante du shader.
    pub fn shader(self) -> u32 {
        match self {
            Classe::Orne | Classe::Balcon => Classe::Mur as u32,
            c => c as u32,
        }
    }
}

/// 28 octets. Couleur en racine carrée (précision dans les sombres), divisée par deux (les teintes dépassent 1).
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
pub struct Sommet {
    pub position: [f32; 3],
    pub normale: [i8; 4],
    pub uv: [f32; 2],
    pub couleur: [u8; 4],
}

impl Sommet {
    /// `w` : quatrième valeur de la normale (rugosité), `a` : quatrième de la couleur (métal), de 0 à 1.
    pub fn nouveau(p: Vec3, n: Vec3, uv: [f32; 2], couleur: [f32; 3], w: f32, a: f32) -> Self {
        let s = |v: f32| (v.clamp(-1.0, 1.0) * 127.0).round() as i8;
        let c = |v: f32| ((v.max(0.0) * 0.5).sqrt().min(1.0) * 255.0).round() as u8;
        Self {
            position: p.to_array(),
            normale: [s(n.x), s(n.y), s(n.z), s(w)],
            uv,
            couleur: [c(couleur[0]), c(couleur[1]), c(couleur[2]), (a.clamp(0.0, 1.0) * 255.0).round() as u8],
        }
    }
}

/// Hachage court pour réunir les sommets identiques : celui de la bibliothèque standard prend trop de temps au chargement.
#[derive(Clone, Copy, Default)]
pub struct Rapide;
pub struct Melange(u64);
impl std::hash::BuildHasher for Rapide {
    type Hasher = Melange;
    fn build_hasher(&self) -> Melange {
        Melange(0)
    }
}
impl std::hash::Hasher for Melange {
    fn finish(&self) -> u64 {
        self.0 ^ (self.0 >> 29)
    }
    fn write(&mut self, octets: &[u8]) {
        for mot in octets.chunks(4) {
            let mot = mot.iter().rev().fold(0u64, |n, o| (n << 8) | u64::from(*o));
            self.0 = (self.0.rotate_left(5) ^ mot).wrapping_mul(0x517c_c1b7_2722_0a95);
        }
    }
}

#[derive(Default, Clone)]
pub struct Maille {
    pub sommets: Vec<Sommet>,
    pub indices: Vec<u32>,
}

impl Maille {
    pub fn sphere(&self) -> (Vec3, f32) {
        sphere(self.sommets.iter().map(|s| Vec3::from(s.position)))
    }
}

/// Sphère autour du milieu de la boîte englobante.
pub fn sphere(points: impl Iterator<Item = Vec3> + Clone) -> (Vec3, f32) {
    let (mut bas, mut haut) = (Vec3::splat(f32::INFINITY), Vec3::splat(f32::NEG_INFINITY));
    for p in points.clone() {
        bas = bas.min(p);
        haut = haut.max(p);
    }
    if bas.x > haut.x {
        return (Vec3::ZERO, 0.0);
    }
    let centre = (bas + haut) / 2.0;
    (centre, points.map(|p| (p - centre).length_squared()).fold(0.0, f32::max).sqrt())
}

/// Lots des immeubles : un par classe et par case.
#[derive(Default)]
pub struct Lots {
    lots: BTreeMap<(Classe, i32, i32), Maille>,
}

impl Lots {
    pub fn lot(&mut self, classe: Classe, x: f32, z: f32) -> &mut Maille {
        self.lots.entry((classe, (x / CASE).floor() as i32, (z / CASE).floor() as i32)).or_default()
    }
    #[cfg(test)]
    pub fn mailles(&self) -> impl Iterator<Item = &Maille> {
        self.lots.values()
    }
    pub fn prendre(self) -> impl Iterator<Item = (Classe, Maille)> {
        self.lots.into_iter().map(|((c, _, _), m)| (c, m))
    }
}

/// Instance : matrice 3 × 4 en lignes, teinte, graine.
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
pub struct Instance {
    pub lignes: [[f32; 4]; 3],
    pub teinte: [f32; 4],
}

impl Instance {
    pub fn nouvelle(m: &Mat4, teinte: [f32; 3], graine: f32) -> Self {
        let t = m.transpose();
        Self { lignes: [t.x_axis.to_array(), t.y_axis.to_array(), t.z_axis.to_array()], teinte: [teinte[0], teinte[1], teinte[2], graine] }
    }
}

/// Plans du champ de vision (côtés seulement, le lointain est géré par la portée).
pub struct Champ([glam::Vec4; 4]);

impl Champ {
    pub fn nouveau(m: &Mat4) -> Self {
        let t = m.transpose();
        Self([t.w_axis + t.x_axis, t.w_axis - t.x_axis, t.w_axis + t.y_axis, t.w_axis - t.y_axis].map(|p| p / p.truncate().length()))
    }
    pub fn voit(&self, centre: Vec3, rayon: f32) -> bool {
        self.0.iter().all(|p| p.truncate().dot(centre) + p.w > -rayon)
    }
}

/// Projection à profondeur inversée, lointain à l'infini : précision presque uniforme avec une profondeur flottante.
pub fn perspective(champ_vertical: f32, aspect: f32, pres: f32) -> Mat4 {
    let f = 1.0 / (champ_vertical / 2.0).tan();
    Mat4::from_cols_array(&[f / aspect, 0.0, 0.0, 0.0, 0.0, f, 0.0, 0.0, 0.0, 0.0, 0.0, -1.0, 0.0, 0.0, pres, 0.0])
}

/// Projection parallèle vue depuis `vers` (direction opposée au regard), carré de demi-côté `demi`, profondeur 0 à 1.
pub fn parallele(centre: Vec3, vers: Vec3, demi: glam::Vec2, profondeur: f32) -> Mat4 {
    let z = vers.normalize();
    let aide = if z.y.abs() > 0.99 { Vec3::NEG_Z } else { Vec3::Y };
    let x = aide.cross(z).normalize();
    let y = z.cross(x);
    let c = [x.dot(centre), y.dot(centre), z.dot(centre)];
    let (sx, sy, sz) = (1.0 / demi.x, 1.0 / demi.y, -0.5 / profondeur);
    Mat4::from_cols_array(&[
        x.x * sx, y.x * sy, z.x * sz, 0.0,
        x.y * sx, y.y * sy, z.y * sz, 0.0,
        x.z * sx, y.z * sy, z.z * sz, 0.0,
        -c[0] * sx, -c[1] * sy, 0.5 - c[2] * sz, 1.0,
    ])
}

/// Demi-côtés et demi-profondeur, vus depuis `vers`, d'une boîte de demi-tailles `boite` centrée sur l'origine. Mêmes axes que
/// `parallele`.
pub fn cadre(vers: Vec3, boite: Vec3) -> (glam::Vec2, f32) {
    let z = vers.normalize();
    let aide = if z.y.abs() > 0.99 { Vec3::NEG_Z } else { Vec3::Y };
    let x = aide.cross(z).normalize();
    let demi = |axe: Vec3| axe.abs().dot(boite);
    (glam::Vec2::new(demi(x), demi(z.cross(x))), demi(z))
}

/// Même chose que `parallele`, calée sur un pas de `demi * 2 / points` pour que les bords d'ombre ne scintillent pas quand elle bouge.
pub fn parallele_calee(centre: Vec3, vers: Vec3, demi: f32, profondeur: f32, points: f32) -> Mat4 {
    let z = vers.normalize();
    let x = Vec3::Y.cross(z).normalize();
    let y = z.cross(x);
    let pas = demi * 2.0 / points;
    let cale = |axe: Vec3| axe * (((centre.dot(axe) / pas).round() * pas) - centre.dot(axe));
    parallele(centre + cale(x) + cale(y), vers, glam::Vec2::splat(demi), profondeur)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projection_inversee() {
        let m = perspective(1.0, 1.6, 0.5);
        let z = |d: f32| {
            let c = m * glam::Vec4::new(0.0, 0.0, -d, 1.0);
            c.z / c.w
        };
        assert!((z(0.5) - 1.0).abs() < 1e-6);
        assert!(z(4000.0) > 0.0 && z(4000.0) < z(100.0));
    }

    #[test]
    fn projection_parallele() {
        let centre = Vec3::new(40.0, 10.0, -7.0);
        let vers = Vec3::new(0.3, 0.6, -0.5).normalize();
        let m = parallele(centre, vers, glam::Vec2::new(30.0, 30.0), 100.0);
        assert!((m.transform_point3(centre) - Vec3::new(0.0, 0.0, 0.5)).length() < 1e-5);
        // Plus près du soleil : profondeur plus petite.
        assert!(m.transform_point3(centre + vers * 20.0).z < 0.5);
        let dessus = parallele(Vec3::ZERO, Vec3::Y, glam::Vec2::new(10.0, 20.0), 50.0);
        // x du monde vers la droite, z du monde vers le bas de l'image : même repère que `plan` dans les shaders.
        let p = dessus.transform_point3(Vec3::new(10.0, 0.0, 20.0));
        assert!((p.x - 1.0).abs() < 1e-5 && (p.y + 1.0).abs() < 1e-5, "{p}");
    }

    #[test]
    fn cadre_au_plus_juste() {
        let vers = Vec3::new(0.3, 0.6, -0.5).normalize();
        let boite = Vec3::new(900.0, 70.0, 500.0);
        let (demi, profondeur) = cadre(vers, boite);
        let m = parallele(Vec3::ZERO, vers, demi, profondeur);
        let mut plus_loin = Vec3::ZERO;
        for i in 0..8 {
            let signe = |b: i32| if i & b == 0 { -1.0 } else { 1.0 };
            let p = m.transform_point3(boite * Vec3::new(signe(1), signe(2), signe(4)));
            assert!(p.x.abs() < 1.0001 && p.y.abs() < 1.0001 && p.z > -0.0001 && p.z < 1.0001, "{p}");
            plus_loin = plus_loin.max(p.abs());
        }
        // Rien ne dépasse, et rien n'est perdu sur les bords.
        assert!(plus_loin.x > 0.999 && plus_loin.y > 0.999, "{plus_loin}");
    }

    #[test]
    fn champ_de_vision() {
        let c = Champ::nouveau(&perspective(1.0, 1.0, 0.5));
        assert!(c.voit(Vec3::new(0.0, 0.0, -10.0), 1.0));
        assert!(!c.voit(Vec3::new(30.0, 0.0, -10.0), 1.0));
        assert!(!c.voit(Vec3::new(0.0, 0.0, 30.0), 1.0));
    }

    #[test]
    fn instance_en_lignes() {
        let m = Mat4::from_translation(Vec3::new(1.0, 2.0, 3.0));
        let i = Instance::nouvelle(&m, [1.0; 3], 0.0);
        assert_eq!([i.lignes[0][3], i.lignes[1][3], i.lignes[2][3]], [1.0, 2.0, 3.0]);
    }
}
