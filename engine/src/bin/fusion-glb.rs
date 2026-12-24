//! Fusionne les pièces d'un `.glb` pour réduire les appels de dessin.
//!
//! cargo run --release --bin fusion-glb -- <entrée.glb> <sortie.glb> [--stricte | --couleurs]
//!
//! --stricte (défaut) : réunit les pièces de matière identique, rendu inchangé.
//! --couleurs : réunit par métal et rugosité, couleur dans les sommets (COLOR_0), l'eau reste à part.

use paddock_engine::{fusion, modele};
use std::path::PathBuf;

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let chemins: Vec<&String> = args.iter().filter(|a| !a.starts_with("--")).collect();
    if chemins.len() != 2 {
        eprintln!("usage : fusion-glb <entrée.glb> <sortie.glb> [--stricte | --couleurs]");
        std::process::exit(2);
    }
    let regle = if args.iter().any(|a| a == "--couleurs") { fusion::Regle::Couleurs } else { fusion::Regle::Stricte };
    let entree = PathBuf::from(chemins[0]);
    let sortie = PathBuf::from(chemins[1]);
    let modele = modele::lire_glb(&entree).unwrap_or_else(|e| {
        eprintln!("lecture impossible : {e}");
        std::process::exit(1)
    });
    let triangles: usize = modele.lots.iter().map(|l| l.maillage.triangles()).sum();
    println!("entrée  : {} ({} nœuds à maillage, {} matières, {} lots, {} triangles)", entree.display(), modele.noeuds_maillage, modele.matieres, modele.lots.len(), triangles);
    for lot in &modele.lots {
        println!("  - {:<10} matière {:<10} {:>4} triangles", lot.nom, lot.matiere.nom, lot.maillage.triangles());
    }
    let lots = fusion::fusionner(&modele.lots, regle);
    let octets = fusion::ecrire_glb(&lots, regle == fusion::Regle::Couleurs, &sortie).unwrap_or_else(|e| {
        eprintln!("écriture impossible : {e}");
        std::process::exit(1)
    });
    let apres: usize = lots.iter().map(|l| l.maillage.triangles()).sum();
    println!("sortie  : {} ({:?}, {} lots, {} triangles, {} octets)", sortie.display(), regle, lots.len(), apres, octets);
    for lot in &lots {
        println!("  - {:<40} matière {:<30} {:>4} triangles", lot.nom, lot.matiere.nom, lot.maillage.triangles());
    }
    println!("appels de dessin (hors ombres) : {} -> {}", modele.lots.len(), lots.len());
}
