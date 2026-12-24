//! Fusion des lots d'un modèle pour réduire les appels de dessin, et écriture d'un `.glb`.
//!
//! Deux règles :
//! - `Stricte` : réunit les lots dont la matière est identique (couleur, métal, rugosité). Rendu inchangé.
//! - `Couleurs` : réunit les lots de même métal et même rugosité (arrondie au 0,05) en mettant la couleur dans les
//!   sommets (`COLOR_0`, que le `GLTFLoader` de three.js lit en `vertexColors`). L'eau (matière nommée `eau`) reste à
//!   part, car le jeu lui retire l'ombre portée par son nom (`components/drive-landmarks.js`). C'est la règle de
//!   `components/drive-batch.js` (une matière, couleurs par sommet).

use crate::maillage::{Lot, Maillage, Matiere};
use glam::Mat4;
use serde_json::{Value, json};
use std::path::Path;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Regle {
    Stricte,
    Couleurs,
}

const EAU: &str = "eau";

pub fn fusionner(lots: &[Lot], regle: Regle) -> Vec<Lot> {
    let mut groupes: Vec<(String, Lot)> = Vec::new();
    for lot in lots {
        let m = &lot.matiere;
        let cle = match regle {
            Regle::Stricte => format!("{:?}|{}|{}", m.couleur, m.metal, m.rugosite),
            Regle::Couleurs => {
                let r = (m.rugosite * 20.0).round() / 20.0;
                let eau = if m.nom == EAU { EAU } else { "" };
                format!("{}|{}|{}", m.metal, r, eau)
            }
        };
        let couleur = lot.matiere.couleur;
        let mut source = lot.maillage.clone();
        if regle == Regle::Couleurs {
            source.couleurs = vec![couleur; source.positions.len()];
        }
        match groupes.iter_mut().find(|(c, _)| *c == cle) {
            Some((_, groupe)) => {
                groupe.maillage.ajouter(&source, Mat4::IDENTITY);
                if !groupe.nom.split('+').any(|n| n == lot.nom) {
                    groupe.nom = format!("{}+{}", groupe.nom, lot.nom);
                }
                if groupe.matiere.nom != EAU && !groupe.matiere.nom.split('+').any(|n| n == m.nom) {
                    groupe.matiere.nom = format!("{}+{}", groupe.matiere.nom, m.nom);
                }
            }
            None => {
                let mut maillage = Maillage::default();
                maillage.ajouter(&source, Mat4::IDENTITY);
                let matiere = match regle {
                    Regle::Stricte => m.clone(),
                    Regle::Couleurs => Matiere { couleur: [1.0; 4], rugosite: (m.rugosite * 20.0).round() / 20.0, ..m.clone() },
                };
                groupes.push((cle, Lot { nom: lot.nom.clone(), matiere, maillage }));
            }
        }
    }
    groupes.into_iter().map(|(_, lot)| lot).collect()
}

/// Écrit les lots en `.glb` (un nœud, un maillage, une primitive par lot). `couleurs_sommets` ajoute `COLOR_0`.
pub fn ecrire_glb(lots: &[Lot], couleurs_sommets: bool, chemin: &Path) -> Result<usize, String> {
    let mut binaire: Vec<u8> = Vec::new();
    let mut vues = Vec::new();
    let mut accesseurs = Vec::new();
    let mut maillages = Vec::new();
    let mut noeuds = Vec::new();
    let mut matieres = Vec::new();

    let pousser = |octets: &[u8], cible: u32, binaire: &mut Vec<u8>, vues: &mut Vec<Value>| -> usize {
        while binaire.len() % 4 != 0 {
            binaire.push(0);
        }
        vues.push(json!({ "buffer": 0, "byteOffset": binaire.len(), "byteLength": octets.len(), "target": cible }));
        binaire.extend_from_slice(octets);
        vues.len() - 1
    };

    for (i, lot) in lots.iter().enumerate() {
        let m = &lot.maillage;
        let (min, max) = m.bornes();
        let vue = pousser(bytemuck::cast_slice(&m.positions), 34962, &mut binaire, &mut vues);
        accesseurs.push(json!({ "bufferView": vue, "componentType": 5126, "count": m.positions.len(), "type": "VEC3", "min": min.to_array(), "max": max.to_array() }));
        let pos = accesseurs.len() - 1;
        let vue = pousser(bytemuck::cast_slice(&m.normales), 34962, &mut binaire, &mut vues);
        accesseurs.push(json!({ "bufferView": vue, "componentType": 5126, "count": m.normales.len(), "type": "VEC3" }));
        let nor = accesseurs.len() - 1;
        let mut attributs = json!({ "POSITION": pos, "NORMAL": nor });
        if couleurs_sommets {
            let vue = pousser(bytemuck::cast_slice(&m.couleurs), 34962, &mut binaire, &mut vues);
            accesseurs.push(json!({ "bufferView": vue, "componentType": 5126, "count": m.couleurs.len(), "type": "VEC4" }));
            attributs["COLOR_0"] = json!(accesseurs.len() - 1);
        }
        let vue = pousser(bytemuck::cast_slice(&m.indices), 34963, &mut binaire, &mut vues);
        accesseurs.push(json!({ "bufferView": vue, "componentType": 5125, "count": m.indices.len(), "type": "SCALAR" }));
        let ind = accesseurs.len() - 1;
        let mat = &lot.matiere;
        matieres.push(json!({
            "name": mat.nom,
            "pbrMetallicRoughness": { "baseColorFactor": mat.couleur, "metallicFactor": mat.metal, "roughnessFactor": mat.rugosite }
        }));
        maillages.push(json!({ "name": lot.nom, "primitives": [{ "attributes": attributs, "indices": ind, "material": i, "mode": 4 }] }));
        noeuds.push(json!({ "name": lot.nom, "mesh": i }));
    }
    while binaire.len() % 4 != 0 {
        binaire.push(0);
    }
    let document = json!({
        "asset": { "version": "2.0", "generator": "paddock-engine fusion (prototype)" },
        "scene": 0,
        "scenes": [{ "nodes": (0..lots.len()).collect::<Vec<_>>() }],
        "nodes": noeuds,
        "meshes": maillages,
        "materials": matieres,
        "accessors": accesseurs,
        "bufferViews": vues,
        "buffers": [{ "byteLength": binaire.len() }],
    });
    let mut texte = serde_json::to_vec(&document).map_err(|e| e.to_string())?;
    while texte.len() % 4 != 0 {
        texte.push(b' ');
    }
    let total = 12 + 8 + texte.len() + 8 + binaire.len();
    let mut sortie = Vec::with_capacity(total);
    sortie.extend_from_slice(b"glTF");
    sortie.extend_from_slice(&2u32.to_le_bytes());
    sortie.extend_from_slice(&(total as u32).to_le_bytes());
    sortie.extend_from_slice(&(texte.len() as u32).to_le_bytes());
    sortie.extend_from_slice(b"JSON");
    sortie.extend_from_slice(&texte);
    sortie.extend_from_slice(&(binaire.len() as u32).to_le_bytes());
    sortie.extend_from_slice(b"BIN\0");
    sortie.extend_from_slice(&binaire);
    std::fs::write(chemin, &sortie).map_err(|e| format!("{} : {e}", chemin.display()))?;
    Ok(sortie.len())
}
