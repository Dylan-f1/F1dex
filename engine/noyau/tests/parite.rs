// Parité avec le JavaScript du jeu : la sortie de Rust doit être celle de lib/drive-track.js.
//
// Données : engine/noyau/tests/donnees/parite.json (7 circuits + fictif, ignoré par git) si elle existe, sinon
// engine/noyau/tests/reference/parite.json (Monaco, Suzuka + fictif, versionné). Les deux viennent de
// `node engine/scripts/exporter-parite.mjs` (depuis la racine du dépôt).
//
// Tolérance écrite (docs/SPEC-MOTEUR.md, section 7) :
// - nombres de points, d'abscisses et de courbures : **identiques** (un écart changerait tout le tracé) ;
// - `clockwise` : identique ;
// - positions, abscisses, longueur, pas, bornes, origine : écart absolu ≤ 1e-9 m ;
// - courbure : écart absolu ≤ 1e-9 1/m ;
// - relief (altitudes, pente, courbure verticale, min, max) : écart absolu ≤ 1e-9.

use paddock_noyau::relief::build_relief;
use paddock_noyau::trace::{Point, Track, build_circuit_track, build_drive_track};
use serde_json::Value;

const TOLERANCE: f64 = 1e-9;

fn donnees() -> Value {
    let racine = env!("CARGO_MANIFEST_DIR");
    let complet = format!("{racine}/tests/donnees/parite.json");
    let chemin = if std::path::Path::new(&complet).exists() { complet } else { format!("{racine}/tests/reference/parite.json") };
    println!("données de parité : {chemin}");
    let texte = std::fs::read_to_string(&chemin)
        .unwrap_or_else(|_| panic!("{chemin} manquant : lancer `node engine/scripts/exporter-parite.mjs` depuis la racine du dépôt"));
    serde_json::from_str(&texte).expect("parite.json illisible")
}

fn nombres(value: &Value) -> Vec<f64> {
    value.as_array().expect("tableau attendu").iter().map(|v| v.as_f64().expect("nombre")).collect()
}

/// Plus grand écart absolu entre deux tableaux de même longueur.
fn ecart(nom: &str, champ: &str, obtenu: &[f64], attendu: &[f64]) -> f64 {
    assert_eq!(obtenu.len(), attendu.len(), "{nom} : longueur de `{champ}` différente");
    obtenu.iter().zip(attendu).map(|(a, b)| (a - b).abs()).fold(0.0, f64::max)
}

fn comparer(nom: &str, track: &Track, profil: &Value, attendu: &Value) -> f64 {
    let points: Vec<f64> = track.points.iter().flat_map(|p| [p.x, p.z]).collect();
    let b = track.bounds;
    let origin: Vec<f64> = track.origin.map(|o| vec![o.x, o.z]).unwrap_or_default();
    assert_eq!(track.clockwise, attendu["clockwise"].as_bool().unwrap(), "{nom} : sens différent");
    let ecarts = [
        ecart(nom, "points", &points, &nombres(&attendu["points"])),
        ecart(nom, "cumulative", &track.cumulative, &nombres(&attendu["cumulative"])),
        ecart(nom, "curvature", &track.curvature, &nombres(&attendu["curvature"])),
        ecart(nom, "bounds", &[b.min_x, b.max_x, b.min_z, b.max_z, b.radius], &nombres(&attendu["bounds"])),
        ecart(nom, "origin", &origin, &nombres(&attendu["origin"])),
        (track.length - attendu["length"].as_f64().unwrap()).abs(),
        (track.spacing - attendu["spacing"].as_f64().unwrap()).abs(),
    ];
    let mut pire = ecarts.into_iter().fold(0.0, f64::max);
    // Relief (tranche 2), calculé sur les abscisses de Rust.
    let relief = if profil.is_null() { None } else { build_relief(&track.cumulative, track.length, track.points.len(), &nombres(profil)) };
    match (&relief, &attendu["relief"]) {
        (None, Value::Null) => {}
        (Some(r), a) if !a.is_null() => {
            for (champ, valeurs) in [("heights", &r.heights), ("grade", &r.grade), ("bend", &r.bend)] {
                pire = pire.max(ecart(nom, champ, valeurs, &nombres(&a[champ])));
            }
            pire = pire.max(ecart(nom, "bornes", &[r.min, r.max], &nombres(&a["bornes"])));
        }
        _ => panic!("{nom} : relief présent d'un seul côté"),
    }
    println!("{nom} : {} points, écart max {pire:e}", track.points.len());
    assert!(pire <= TOLERANCE, "{nom} : écart {pire:e} au-delà de {TOLERANCE:e}");
    pire
}

#[test]
fn circuits_identiques_au_js() {
    let donnees = donnees();
    let circuits = donnees["circuits"].as_array().unwrap();
    assert!(circuits.len() >= 2, "au moins Monaco et Suzuka sont attendus");
    for cas in circuits {
        let nom = cas["nom"].as_str().unwrap();
        let svg: Vec<[f64; 2]> = nombres(&cas["svg"]).chunks_exact(2).map(|p| [p[0], p[1]]).collect();
        let track = build_circuit_track(&svg).unwrap_or_else(|| panic!("{nom} : tracé refusé"));
        comparer(nom, &track, &cas["profil"], &cas["attendu"]);
    }
}

#[test]
fn fictif_identique_au_js() {
    let donnees = donnees();
    let cas = &donnees["fictif"];
    let controle: Vec<Point> =
        nombres(&cas["controle"]).chunks_exact(2).map(|p| Point { x: p[0], z: p[1] }).collect();
    comparer("fictif", &build_drive_track(&controle), &cas["profil"], &cas["attendu"]);
}
