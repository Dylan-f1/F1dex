//! Aperçu hors écran : tracé de Monaco (exporté du jeu) et modèle de la Piscine, rendus avec wgpu en PNG.
//!
//! cargo run --release --bin apercu -- [--modele <fichier.glb>] [--sortie <dossier>] [--largeur 1280 --hauteur 720]
//!
//! Écrit `<sortie>/monaco-dessus.png` (tout le tracé) et `<sortie>/piscine.png` (vue oblique sur la Piscine), et affiche
//! carte graphique, appels de dessin, triangles et durées.

use glam::Vec3;
use paddock_engine::{maillage::Lot, modele, rendu, trace};
use std::path::PathBuf;
use std::time::Instant;

fn option(args: &[String], nom: &str) -> Option<String> {
    args.iter().position(|a| a == nom).and_then(|i| args.get(i + 1).cloned())
}

fn main() {
    if let Err(e) = lancer() {
        eprintln!("erreur : {e}");
        std::process::exit(1);
    }
}

fn lancer() -> Result<(), String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let racine = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let modele_chemin = option(&args, "--modele").map(PathBuf::from).unwrap_or_else(|| racine.join("../public/models/piscine-monaco.glb"));
    let sortie = option(&args, "--sortie").map(PathBuf::from).unwrap_or_else(|| racine.join("sortie"));
    let largeur: u32 = option(&args, "--largeur").and_then(|v| v.parse().ok()).unwrap_or(1280);
    let hauteur: u32 = option(&args, "--hauteur").and_then(|v| v.parse().ok()).unwrap_or(720);
    std::fs::create_dir_all(&sortie).map_err(|e| e.to_string())?;

    let debut = Instant::now();
    let trace = trace::lire(&racine.join("data/monaco.json"))?;
    let mut lots = trace::lots_piste(&trace);
    let site = trace.piscine.as_ref().ok_or("pas de piscine dans monaco.json")?;
    let modele = modele::lire_glb(&modele_chemin)?;
    let matrice = site.matrice();
    for lot in &modele.lots {
        let mut place = Lot { maillage: Default::default(), ..lot.clone() };
        place.maillage.ajouter(&lot.maillage, matrice);
        lots.push(place);
    }
    println!("scène : {} points de tracé ({:.0} m), piscine à s {} ({} lots du modèle {}), chargée en {:.1} ms", trace.points.len(), trace.longueur, site.s, modele.lots.len(), modele_chemin.display(), debut.elapsed().as_secs_f64() * 1000.0);

    let debut = Instant::now();
    let moteur = rendu::Rendu::nouveau()?;
    println!("initialisation wgpu : {:.1} ms", debut.elapsed().as_secs_f64() * 1000.0);

    let (min, max) = trace.points.iter().fold((Vec3::splat(f32::INFINITY), Vec3::splat(f32::NEG_INFINITY)), |(a, b), p| (a.min(*p), b.max(*p)));
    let centre = (min + max) / 2.0;
    let etendue = (max - min).max_element();
    let vues = [
        ("monaco-dessus.png", rendu::Camera { oeil: centre + Vec3::new(0.0, etendue * 1.15, etendue * 0.35), cible: centre, champ_deg: 45.0 }),
        ("piscine.png", rendu::Camera { oeil: site.position + Vec3::new(-70.0, 55.0, 70.0), cible: site.position, champ_deg: 50.0 }),
    ];
    for (rang, (nom, camera)) in vues.iter().enumerate() {
        let (pixels, m) = moteur.image(&lots, camera, largeur, hauteur)?;
        let chemin = sortie.join(nom);
        image::save_buffer(&chemin, &pixels, largeur, hauteur, image::ExtendedColorType::Rgba8).map_err(|e| e.to_string())?;
        println!("{} : {} ({}), {} appels de dessin, {} triangles, préparation {:.1} ms, image {:.1} ms{}", chemin.display(), m.carte, m.backend, m.appels_de_dessin, m.triangles, m.ms_preparation, m.ms_image, if rang == 0 { " (première image : mise en route du pilote comprise)" } else { "" });
    }
    Ok(())
}
