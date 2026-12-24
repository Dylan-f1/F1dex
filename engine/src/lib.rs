//! Prototype de moteur pour SpeedTrack Paddock (voir `docs/SPEC-MOTEUR.md`).
//!
//! - `modele` : lecture d'un `.glb` (Sculta, Blender) en lots, un lot = un appel de dessin dans three.js.
//! - `fusion` : réunion des lots par matière et écriture d'un `.glb` allégé.
//! - `trace` : tracé de Monaco exporté du jeu, ruban de piste.
//! - `rendu` : rendu wgpu hors écran vers PNG (le même code visera WebGPU / WebGL2 en WASM).

pub mod fusion;
pub mod maillage;
pub mod modele;
pub mod rendu;
pub mod trace;
