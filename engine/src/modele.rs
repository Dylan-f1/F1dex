//! Lecture d'un `.glb` (crate `gltf`) en lots : un lot par primitive et par nœud qui la place, transformations du nœud
//! appliquées. C'est ce que three.js dessine : un appel de dessin par lot (sans compter les ombres).

use crate::maillage::{Lot, Maillage, Matiere};
use glam::Mat4;
use std::path::Path;

#[derive(Debug)]
pub struct Modele {
    pub lots: Vec<Lot>,
    /// Nombre de nœuds porteurs d'un maillage (= appels de dessin dans three.js avant fusion).
    pub noeuds_maillage: usize,
    pub matieres: usize,
}

pub fn lire_glb(chemin: &Path) -> Result<Modele, String> {
    let (doc, tampons, _images) = gltf::import(chemin).map_err(|e| format!("{} : {e}", chemin.display()))?;
    let mut lots = Vec::new();
    let mut noeuds_maillage = 0;
    let scene = doc.default_scene().or_else(|| doc.scenes().next()).ok_or("aucune scène dans le fichier")?;
    for noeud in scene.nodes() {
        parcourir(&noeud, Mat4::IDENTITY, &tampons, &mut lots, &mut noeuds_maillage)?;
    }
    Ok(Modele { lots, noeuds_maillage, matieres: doc.materials().len() })
}

fn parcourir(noeud: &gltf::Node, parent: Mat4, tampons: &[gltf::buffer::Data], lots: &mut Vec<Lot>, compte: &mut usize) -> Result<(), String> {
    let matrice = parent * Mat4::from_cols_array_2d(&noeud.transform().matrix());
    if let Some(mesh) = noeud.mesh() {
        *compte += 1;
        for primitive in mesh.primitives() {
            if primitive.mode() != gltf::mesh::Mode::Triangles {
                return Err(format!("primitive non triangulaire dans {:?}", mesh.name()));
            }
            let lecteur = primitive.reader(|b| Some(&tampons[b.index()]));
            let positions: Vec<[f32; 3]> = lecteur.read_positions().ok_or("primitive sans POSITION")?.collect();
            let normales: Vec<[f32; 3]> = lecteur.read_normals().map(|n| n.collect()).unwrap_or_else(|| vec![[0.0, 1.0, 0.0]; positions.len()]);
            let indices: Vec<u32> = match lecteur.read_indices() {
                Some(i) => i.into_u32().collect(),
                None => (0..positions.len() as u32).collect(),
            };
            let m = primitive.material();
            let pbr = m.pbr_metallic_roughness();
            let matiere = Matiere {
                nom: m.name().unwrap_or("sans-nom").to_string(),
                couleur: pbr.base_color_factor(),
                metal: pbr.metallic_factor(),
                rugosite: pbr.roughness_factor(),
            };
            // COLOR_0 (couleurs par sommet, écrites par `fusion-glb --couleurs`) : multipliées par la couleur de la matière,
            // comme le fait three.js avec `vertexColors`.
            let couleurs: Vec<[f32; 4]> = lecteur.read_colors(0).map(|c| c.into_rgba_f32().collect()).unwrap_or_else(|| vec![[1.0; 4]; positions.len()]);
            let source = Maillage { couleurs, positions, normales, indices };
            let mut maillage = Maillage::default();
            maillage.ajouter(&source, matrice);
            lots.push(Lot { nom: noeud.name().unwrap_or("?").to_string(), matiere, maillage });
        }
    }
    for enfant in noeud.children() {
        parcourir(&enfant, matrice, tampons, lots, compte)?;
    }
    Ok(())
}
