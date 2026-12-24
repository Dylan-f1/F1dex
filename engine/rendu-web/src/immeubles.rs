//! Immeubles de rue construits à partir des emprises calculées par le jeu (lib/city-layout.js) : mêmes places, mêmes
//! hauteurs, mêmes teintes ; en plus, bandeaux, corniches moulurées et balcons en vraie géométrie, d'après les photos
//! de Monaco (Beau Rivage, Massenet, départ). Rien ne dépasse au sol : ce sont les emprises qui arrêtent la voiture.

use crate::monde::{Classe, Lots, Maille, Sommet};
use glam::Vec3;

pub const TRAVEE: f32 = 3.2; // m, largeur d'une travée et hauteur d'un étage (CITY.bay)
const PENTE_TOIT: f32 = 0.42; // comme ROOF_PITCH de components/drive-city.js
const AVANCEE: f32 = 0.85; // m, profondeur d'un balcon
const GARDE: f32 = 1.0; // m, hauteur du garde-corps

/// Même fonction que `hachage` de shaders/bruit.wgsl.
pub fn hachage(x: u32, y: u32) -> u32 {
    let mut h = x.wrapping_mul(374_761_393).wrapping_add(y.wrapping_mul(668_265_263));
    h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
    h ^ (h >> 16)
}

/// Doit rester égal à `genre_travee` de shaders/scene.wgsl : 0 fenêtre, 1 volets clos, 2 porte-fenêtre à balcon.
pub fn genre_travee(graine: u32, colonne: u32, etage: u32) -> u32 {
    let h = hachage(graine, 977);
    let x = graine.wrapping_mul(32).wrapping_add(colonne);
    if graine != 0 {
        match h % 4 {
            1 if (colonne + h / 16) % 2 == 0 => return 2,
            2 if (etage + h / 16) % 3 == 0 => return 2,
            3 if hachage(x, etage) % 5 == 0 => return 2,
            _ => {}
        }
    }
    u32::from(hachage(x, etage + 31) % 100 < 17)
}

/// Un immeuble, tel que le pont JS l'envoie (16 nombres).
#[derive(Clone, Copy)]
pub struct Immeuble {
    pub x: f32,
    pub z: f32,
    pub rotation: f32,
    pub longueur: f32,
    pub profondeur: f32,
    pub etages: f32,
    pub bas: f32,
    pub haut: f32,
    pub mur: [f32; 3],
    pub toit: [f32; 3],
    pub pignon: bool,
}

impl Immeuble {
    pub const TAILLE: usize = 16;
    pub fn lire(v: &[f32]) -> Self {
        Self {
            x: v[0],
            z: v[1],
            rotation: v[2],
            longueur: v[3],
            profondeur: v[4],
            etages: v[5],
            bas: v[6],
            haut: v[7],
            mur: [v[8], v[9], v[10]],
            toit: [v[11], v[12], v[13]],
            pignon: v[14] > 0.5,
        }
    }
}

struct Repere {
    origine: Vec3,
    cos: f32,
    sin: f32,
}
impl Repere {
    fn point(&self, p: Vec3) -> Vec3 {
        self.origine + self.direction(p)
    }
    fn direction(&self, p: Vec3) -> Vec3 {
        Vec3::new(p.x * self.cos + p.z * self.sin, p.y, -p.x * self.sin + p.z * self.cos)
    }
}

/// Quadrilatère a, b, c, d dans le sens direct vu de dehors.
fn quad(m: &mut Maille, r: &Repere, p: [Vec3; 4], uv: [[f32; 2]; 4], couleur: [f32; 3], w: f32, a: f32) {
    let n = r.direction((p[1] - p[0]).cross(p[3] - p[0]).normalize_or_zero());
    let base = m.sommets.len() as u32;
    for i in 0..4 {
        m.sommets.push(Sommet::nouveau(r.point(p[i]), n, uv[i], couleur, w, a));
    }
    m.indices.extend([base, base + 1, base + 2, base, base + 2, base + 3]);
}

/// Boîte (min, max) ; `fond` : dessine aussi la face du dessous (visible depuis la rue).
fn boite(m: &mut Maille, r: &Repere, a: Vec3, b: Vec3, couleur: [f32; 3], rugosite: f32, fond: bool) {
    let v = |x, y, z| Vec3::new(x, y, z);
    let uv = [[0.0; 2]; 4];
    let mut f = |p| quad(m, r, p, uv, couleur, rugosite, 0.0);
    f([v(a.x, a.y, b.z), v(b.x, a.y, b.z), v(b.x, b.y, b.z), v(a.x, b.y, b.z)]);
    f([v(b.x, a.y, a.z), v(a.x, a.y, a.z), v(a.x, b.y, a.z), v(b.x, b.y, a.z)]);
    f([v(b.x, a.y, b.z), v(b.x, a.y, a.z), v(b.x, b.y, a.z), v(b.x, b.y, b.z)]);
    f([v(a.x, a.y, a.z), v(a.x, a.y, b.z), v(a.x, b.y, b.z), v(a.x, b.y, a.z)]);
    f([v(a.x, b.y, b.z), v(b.x, b.y, b.z), v(b.x, b.y, a.z), v(a.x, b.y, a.z)]);
    if fond {
        f([v(a.x, a.y, a.z), v(b.x, a.y, a.z), v(b.x, a.y, b.z), v(a.x, a.y, b.z)]);
    }
}

fn fois(c: [f32; 3], k: f32) -> [f32; 3] {
    [c[0] * k, c[1] * k, c[2] * k]
}

/// Construit tous les immeubles dans les lots de la scène (un lot par classe et par case de terrain).
pub fn construire(donnees: &[f32], lots: &mut Lots) -> usize {
    let liste: Vec<Immeuble> = donnees.chunks_exact(Immeuble::TAILLE).map(Immeuble::lire).collect();
    for (rang, im) in liste.iter().enumerate() {
        un_immeuble(im, rang as u32, lots);
    }
    liste.len()
}

fn un_immeuble(im: &Immeuble, rang: u32, lots: &mut Lots) {
    let r = Repere { origine: Vec3::new(im.x, 0.0, im.z), cos: im.rotation.cos(), sin: im.rotation.sin() };
    let (hx, hz) = (im.longueur / 2.0, im.profondeur / 2.0);
    let bas = im.bas - 0.4;
    let rez = im.haut + TRAVEE; // dessus du rez-de-chaussée
    let etages = (im.etages - 1.0).max(1.0);
    let sommet = rez + etages * TRAVEE;
    let pierre = [im.mur[0] * 0.5 + 0.4, im.mur[1] * 0.5 + 0.38, im.mur[2] * 0.5 + 0.34];

    // Quatre murs : [départ, direction, longueur], vus de dehors de gauche à droite.
    let coins = [Vec3::new(-hx, 0.0, hz), Vec3::new(hx, 0.0, hz), Vec3::new(hx, 0.0, -hz), Vec3::new(-hx, 0.0, -hz)];
    for face in 0..4u32 {
        let depart = coins[face as usize];
        let arrivee = coins[(face as usize + 1) % 4];
        let longueur = (arrivee - depart).length();
        let dir = (arrivee - depart) / longueur;
        let dehors = dir.cross(Vec3::Y); // à droite du sens de marche, donc vers la rue
        let dehors = Vec3::new(dehors.x, 0.0, dehors.z);
        let travees = (longueur / TRAVEE).round().max(1.0);
        // Identité de la façade sur 15 bits : huit dans la couleur, sept dans la normale (voir scene.wgsl).
        let graine = (rang * 4 + face + 1) & 0x7fff;
        let (a, w) = ((graine & 0xff) as f32 / 255.0, (graine >> 8) as f32 / 127.0);
        let y = |p: Vec3, h: f32| Vec3::new(p.x, h, p.z);
        let uv = |v0: f32, v1: f32| [[0.0, v0], [travees, v0], [travees, v1], [0.0, v1]];
        quad(
            lots.lot(Classe::Rez, im.x, im.z),
            &r,
            [y(depart, bas), y(arrivee, bas), y(arrivee, rez), y(depart, rez)],
            uv((bas - im.haut) / TRAVEE, 1.0),
            im.mur,
            w,
            a,
        );
        quad(
            lots.lot(Classe::Facade, im.x, im.z),
            &r,
            [y(depart, rez), y(arrivee, rez), y(arrivee, sommet), y(depart, sommet)],
            uv(0.0, etages),
            im.mur,
            w,
            a,
        );
        // Balcons sur les façades de rue (devant et derrière) : les côtés touchent souvent l'immeuble voisin.
        if face % 2 == 0 {
            let largeur = longueur / travees;
            for etage in 0..etages as u32 {
                let mut colonne = 0;
                while colonne < travees as u32 {
                    if genre_travee(graine, colonne, etage) != 2 {
                        colonne += 1;
                        continue;
                    }
                    // Portes-fenêtres voisines : un seul balcon filant.
                    let debut = colonne;
                    while colonne < travees as u32 && genre_travee(graine, colonne, etage) == 2 {
                        colonne += 1;
                    }
                    let g = debut as f32 * largeur + 0.45;
                    let d = colonne as f32 * largeur - 0.45;
                    balcon(lots, im, &r, depart, dir, dehors, g, d, rez + etage as f32 * TRAVEE, pierre);
                }
            }
        }
    }

    // Bandeau au-dessus du rez-de-chaussée, corniche à trois ressauts.
    let orne = lots.lot(Classe::Orne, im.x, im.z);
    let mut ceinture = |saillie: f32, y0: f32, y1: f32, c: [f32; 3]| {
        boite(orne, &r, Vec3::new(-hx - saillie, y0, -hz - saillie), Vec3::new(hx + saillie, y1, hz + saillie), c, 0.9, true);
    };
    ceinture(0.1, rez - 0.12, rez + 0.02, pierre);
    ceinture(0.16, rez + 0.02, rez + 0.12, pierre);
    ceinture(0.12, sommet - 0.2, sommet, pierre);
    ceinture(0.26, sommet, sommet + 0.16, pierre);
    ceinture(0.42, sommet + 0.16, sommet + 0.4, pierre);
    let toit = sommet + 0.4;
    if im.pignon {
        let faite = toit + hz * PENTE_TOIT;
        let (ox, oz) = (hx + 0.5, hz + 0.5);
        let egout = toit - 0.5 * PENTE_TOIT + 0.12;
        let t = lots.lot(Classe::Toit, im.x, im.z);
        let uv = [[0.0; 2]; 4];
        quad(t, &r, [Vec3::new(-ox, egout, oz), Vec3::new(ox, egout, oz), Vec3::new(ox, faite + 0.12, 0.0), Vec3::new(-ox, faite + 0.12, 0.0)], uv, im.toit, 0.9, 0.0);
        quad(t, &r, [Vec3::new(ox, egout, -oz), Vec3::new(-ox, egout, -oz), Vec3::new(-ox, faite + 0.12, 0.0), Vec3::new(ox, faite + 0.12, 0.0)], uv, im.toit, 0.9, 0.0);
        // Pignons, dans la teinte du mur (triangles écrits comme des quadrilatères aplatis).
        let o = lots.lot(Classe::Orne, im.x, im.z);
        for cote in [-1.0f32, 1.0] {
            let x = cote * hx;
            let (p0, p1) = (Vec3::new(x, toit, cote * hz), Vec3::new(x, toit, -cote * hz));
            let cime = Vec3::new(x, faite, 0.0);
            quad(o, &r, [p0, p1, cime, cime.lerp(p0, 0.001)], uv, im.mur, 0.93, 0.0);
        }
    } else {
        let o = lots.lot(Classe::Orne, im.x, im.z);
        boite(o, &r, Vec3::new(-hx, toit, -hz), Vec3::new(hx, toit + 0.12, hz), [0.34, 0.31, 0.27], 0.95, false);
        // Acrotère et son couronnement.
        let c = fois(im.mur, 0.92);
        for cote in [-1.0f32, 1.0] {
            let z = cote * (hz - 0.1);
            let x = cote * (hx - 0.1);
            boite(o, &r, Vec3::new(-hx, toit, z - 0.1), Vec3::new(hx, toit + 0.75, z + 0.1), c, 0.93, false);
            boite(o, &r, Vec3::new(-hx - 0.04, toit + 0.75, z - 0.15), Vec3::new(hx + 0.04, toit + 0.83, z + 0.15), pierre, 0.9, true);
            boite(o, &r, Vec3::new(x - 0.1, toit, -hz), Vec3::new(x + 0.1, toit + 0.75, hz), c, 0.93, false);
        }
        // Local technique, au même endroit que dans la version three.js.
        let (lx, lz) = ((im.longueur * 0.35).min(4.0) / 2.0, (im.profondeur * 0.4).min(4.0) / 2.0);
        let (cx, cz) = (im.longueur * 0.15, -im.profondeur * 0.1);
        boite(o, &r, Vec3::new(cx - lx, toit, cz - lz), Vec3::new(cx + lx, toit + 2.4, cz + lz), c, 0.93, false);
        boite(o, &r, Vec3::new(cx - lx - 0.15, toit + 2.4, cz - lz - 0.15), Vec3::new(cx + lx + 0.15, toit + 2.55, cz + lz + 0.15), pierre, 0.9, false);
    }
}

#[allow(clippy::too_many_arguments)]
fn balcon(lots: &mut Lots, im: &Immeuble, r: &Repere, depart: Vec3, dir: Vec3, dehors: Vec3, g: f32, d: f32, y: f32, pierre: [f32; 3]) {
    let p = |le_long: f32, sortie: f32, h: f32| {
        let q = depart + dir * le_long + dehors * sortie;
        Vec3::new(q.x, y + h, q.z)
    };
    // Dalle de pierre et deux consoles dessous.
    let dalle = lots.lot(Classe::Balcon, im.x, im.z);
    let bloc = |m: &mut Maille, g: f32, d: f32, s: f32, h0: f32, h1: f32| {
        let (a, b) = (p(g, 0.0, h0), p(d, s, h1));
        boite(m, r, a.min(b), a.max(b), pierre, 0.9, true);
    };
    bloc(dalle, g, d, AVANCEE, -0.14, 0.02);
    for c in [g + 0.22, d - 0.4] {
        bloc(dalle, c, c + 0.18, AVANCEE * 0.6, -0.46, -0.14);
    }
    let fer = lots.lot(Classe::Fer, im.x, im.z);
    let s = AVANCEE - 0.05;
    let mut panneau = |a: Vec3, b: Vec3| {
        let l = (b - a).length();
        let haut = Vec3::Y * GARDE;
        quad(fer, r, [a, b, b + haut, a + haut], [[0.0, 0.0], [l, 0.0], [l, 1.0], [0.0, 1.0]], [0.5; 3], 0.5, 0.0);
    };
    panneau(p(g, s, 0.02), p(d, s, 0.02));
    panneau(p(g, 0.0, 0.02), p(g, s, 0.02));
    panneau(p(d, s, 0.02), p(d, 0.0, 0.02));
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::monde::Lots;

    fn exemple(pignon: f32) -> Vec<f32> {
        vec![10.0, -20.0, 0.7, 16.0, 12.8, 6.0, 1.0, 1.5, 0.8, 0.6, 0.4, 0.5, 0.2, 0.1, pignon, 0.0]
    }

    /// Au sol, rien ne sort de l'emprise : c'est elle qui arrête la voiture.
    #[test]
    fn rien_ne_depasse_au_sol() {
        let mut lots = Lots::default();
        assert_eq!(construire(&exemple(0.0), &mut lots), 1);
        let (cos, sin) = (0.7f32.cos(), 0.7f32.sin());
        for maille in lots.mailles() {
            for s in &maille.sommets {
                let (dx, dz) = (s.position[0] - 10.0, s.position[2] + 20.0);
                let (lx, lz) = (dx * cos - dz * sin, dx * sin + dz * cos);
                let dehors = (lx.abs() - 8.0).max(lz.abs() - 6.4);
                assert!(dehors < 1.0, "sommet à {dehors} m de l'emprise");
                if s.position[1] < 1.5 + 2.6 {
                    assert!(dehors < 0.001, "au sol, {dehors} m hors de l'emprise");
                }
            }
        }
    }

    /// Les faces regardent dehors : vu du centre de l'immeuble, chaque mur a une normale qui s'éloigne.
    #[test]
    fn murs_tournes_vers_la_rue() {
        let mut lots = Lots::default();
        construire(&exemple(1.0), &mut lots);
        let m = lots.lot(Classe::Facade, 10.0, -20.0);
        assert_eq!(m.indices.len(), 4 * 6);
        for t in m.indices.chunks_exact(3) {
            let [a, b, c] = [0, 1, 2].map(|i| Vec3::from(m.sommets[t[i] as usize].position));
            let n = (b - a).cross(c - a);
            let vers = (a + b + c) / 3.0 - Vec3::new(10.0, 0.0, -20.0);
            assert!(n.dot(Vec3::new(vers.x, 0.0, vers.z)) > 0.0);
        }
    }

    #[test]
    fn genres_stables() {
        // Façade sans identité (repères dessinés par three.js) : jamais de porte-fenêtre à balcon.
        assert!((0..200).all(|i| genre_travee(0, i % 8, i / 8) != 2));
        // Sur beaucoup de façades, les trois genres existent.
        let mut vus = [0; 3];
        for g in 1..400 {
            vus[genre_travee(g, g % 7, g % 5) as usize] += 1;
        }
        assert!(vus.iter().all(|v| *v > 20), "{vus:?}");
    }
}
