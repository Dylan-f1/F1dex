//! Dessin de la conduite en Rust (wgpu), prototype derrière `/garage?rendu=rust`. Voir docs/SPEC-RENDU.md.
//!
//! Vu du JS (components/rendu-pont.js) : `ouvrir(canvas, …)`, `inventaire`, `terminer`, puis `texture`, `matiere`, `maillage`, `objet` pour décrire
//! la scène une fois, `finir` pour l'envoyer et cuire ombres et occlusion, puis `image` à chaque image.

pub mod gpu;
pub mod immeubles;
pub mod monde;
pub mod scene;

use glam::Vec3;
use gpu::{Fabrique, Genre, Gpu};
use monde::{Classe, Maille, Sommet};
use scene::{Alpha, Chantier, Lumieres, Matiere, Programmes, Scene, Tailles};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Rendu {
    gpu: Gpu,
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    moteur: String,
    minuterie: bool,
    programmes: Programmes,
    /// Matières peintes au chargement, gardées d'un circuit à l'autre.
    peintes: [wgpu::Texture; 4],
    octets_fixes: [u64; 6],
    chantier: Option<Chantier>,
    scene: Option<Scene>,
    /// Première erreur de la carte graphique : elle n'arrête rien d'elle-même, le pont revient alors à three.js.
    panne: Arc<Mutex<Option<String>>>,
    finie: Arc<AtomicBool>,
}

fn erreur(e: impl std::fmt::Display) -> JsValue {
    JsError::new(&e.to_string()).into()
}

/// Carte graphique ouverte, avant ses programmes. wgpu ne sait les créer qu'en bloquant la carte (une quinzaine de secondes la
/// première fois, page figée) ; le navigateur sait les compiler à côté. Le pont appelle donc `inventaire` pour connaître les
/// programmes, les fait compiler, puis `terminer`, qui redemande les mêmes dans le même ordre et les reçoit prêts.
#[wasm_bindgen]
pub struct Ouverture {
    device: wgpu::Device,
    queue: wgpu::Queue,
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    moteur: String,
    minuterie: bool,
    panne: Arc<Mutex<Option<String>>>,
}

#[wasm_bindgen]
impl Ouverture {
    pub fn inventaire(&self) {
        Fabrique::nouvelle(&self.device);
        Programmes::nouveau(&self.device, self.config.format);
    }

    /// `taille_route`, `taille_matieres` : côté, en points, de l'asphalte et des autres matières.
    pub fn terminer(self, taille_route: u32, taille_matieres: u32) -> Rendu {
        let Self { device, queue, surface, config, moteur, minuterie, panne } = self;
        let gpu = Gpu::nouveau(device, queue);
        let programmes = Programmes::nouveau(&gpu.device, config.format);
        let peintes = gpu.matieres(taille_route, taille_matieres);
        gpu.genre.set(Genre::Images);
        Rendu { octets_fixes: gpu.octets.get(), gpu, programmes, peintes, surface, config, moteur, minuterie, chantier: Some(Chantier::default()), scene: None, panne, finie: Arc::default() }
    }
}

/// Ouvre la carte graphique sur le canevas. WebGPU seulement : sans lui, le pont laisse three.js dessiner.
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub async fn ouvrir(canvas: web_sys::HtmlCanvasElement, minuterie: bool) -> Result<Ouverture, JsValue> {
    let mut description = wgpu::InstanceDescriptor::new_without_display_handle();
    description.backends = wgpu::Backends::BROWSER_WEBGPU;
    let instance = wgpu::Instance::new(description);
    let (largeur, hauteur) = (canvas.width().max(1), canvas.height().max(1));
    let surface = instance.create_surface(wgpu::SurfaceTarget::Canvas(canvas)).map_err(erreur)?;
    let adaptateur = instance
        .request_adapter(&wgpu::RequestAdapterOptions { power_preference: wgpu::PowerPreference::HighPerformance, compatible_surface: Some(&surface), ..Default::default() })
        .await
        .map_err(erreur)?;
    let info = adaptateur.get_info();
    let minuterie = minuterie && adaptateur.features().contains(wgpu::Features::TIMESTAMP_QUERY);
    let (device, queue) = adaptateur
        .request_device(&wgpu::DeviceDescriptor {
            label: Some("paddock"),
            required_features: if minuterie { wgpu::Features::TIMESTAMP_QUERY } else { wgpu::Features::empty() },
            required_limits: wgpu::Limits::default().using_resolution(adaptateur.limits()),
            ..Default::default()
        })
        .await
        .map_err(erreur)?;
    let panne: Arc<Mutex<Option<String>>> = Arc::default();
    let note = panne.clone();
    device.on_uncaptured_error(Arc::new(move |e| {
        if let Ok(mut p) = note.lock() {
            p.get_or_insert(e.to_string());
        }
    }));
    // Le shader sort déjà des valeurs d'écran : il faut un format sans conversion sRGB.
    let possibles = surface.get_capabilities(&adaptateur);
    let format = possibles.formats.iter().copied().find(|f| matches!(f, wgpu::TextureFormat::Bgra8Unorm | wgpu::TextureFormat::Rgba8Unorm)).ok_or_else(|| erreur("aucun format d'image utilisable"))?;
    let config = wgpu::SurfaceConfiguration {
        format,
        alpha_mode: wgpu::CompositeAlphaMode::Opaque,
        ..surface.get_default_config(&adaptateur, largeur, hauteur).ok_or_else(|| erreur("surface incompatible"))?
    };
    surface.configure(&device, &config);
    let moteur = format!("WebGPU {}", info.name).trim().to_string();
    Ok(Ouverture { device, queue, surface, config, moteur, minuterie, panne })
}

#[wasm_bindgen]
impl Rendu {
    #[wasm_bindgen(getter)]
    pub fn moteur(&self) -> String {
        self.moteur.clone()
    }

    fn chantier(&mut self) -> Result<&mut Chantier, JsValue> {
        self.chantier.as_mut().ok_or_else(|| erreur("scène déjà terminée"))
    }

    pub fn texture(&mut self, largeur: u32, hauteur: u32, pixels: &[u8], repete: bool) -> Result<u32, JsValue> {
        let texture = self.gpu.image(largeur, hauteur, pixels);
        let c = self.chantier()?;
        c.textures.push((texture, repete));
        Ok(c.textures.len() as u32 - 1)
    }

    /// Nouvelle image d'une texture déjà envoyée (écran animé), aux mêmes dimensions.
    pub fn repeindre(&self, texture: u32, pixels: &[u8]) {
        if let Some(scene) = &self.scene {
            scene.repeindre(&self.gpu, texture as usize, pixels);
        }
    }

    /// `texture`, `lueur` : numéros rendus par `texture`, ou -1. `alpha` : 0 opaque, 1 découpé, 2 mélangé. `valeurs` : les 40 nombres de `Matiere` (shaders/scene.wgsl).
    #[allow(clippy::too_many_arguments)]
    pub fn matiere(&mut self, classe: u32, alpha: u32, double: bool, ordre: i32, texture: i32, lueur: i32, valeurs: &[f32]) -> Result<u32, JsValue> {
        let valeurs = valeurs.try_into().map_err(|_| erreur("matière : 40 nombres attendus"))?;
        let alpha = [Alpha::Opaque, Alpha::Decoupe, Alpha::Melange][alpha.min(2) as usize];
        let c = self.chantier()?;
        let [texture, lueur] = [texture, lueur].map(|t| usize::try_from(t).ok());
        if [texture, lueur].iter().flatten().any(|t| *t >= c.textures.len()) {
            return Err(erreur("matière : texture inconnue"));
        }
        c.matieres.push(Matiere { classe: Classe::lire(classe), alpha, double, ordre, texture, lueur, valeurs });
        Ok(c.matieres.len() as u32 - 1)
    }

    /// Sommets à plat. `uvs` et `couleurs` peuvent être vides ; `teinte`, `rugosite`, `metal` : réunis dans les sommets.
    #[allow(clippy::too_many_arguments)]
    pub fn maillage(&mut self, positions: &[f32], normales: &[f32], uvs: &[f32], couleurs: &[f32], indices: &[u32], teinte: &[f32], rugosite: f32, metal: f32) -> Result<u32, JsValue> {
        let nombre = positions.len() / 3;
        if normales.len() != nombre * 3 || teinte.len() != 3 || indices.iter().any(|i| *i as usize >= nombre) {
            return Err(erreur("maillage incohérent"));
        }
        let trois = |v: &[f32], i: usize| [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
        let sommets = (0..nombre)
            .map(|i| {
                let c = if couleurs.len() == nombre * 3 { trois(couleurs, i) } else { [1.0; 3] };
                let uv = if uvs.len() == nombre * 2 { [uvs[i * 2], uvs[i * 2 + 1]] } else { [0.0; 2] };
                let c = [c[0] * teinte[0], c[1] * teinte[1], c[2] * teinte[2]];
                Sommet::nouveau(Vec3::from(trois(positions, i)), Vec3::from(trois(normales, i)), uv, c, rugosite, metal)
            })
            .collect();
        let c = self.chantier()?;
        c.mailles.push(Maille { sommets, indices: indices.to_vec() });
        Ok(c.mailles.len() as u32 - 1)
    }

    /// `drapeaux` : 1 mobile, 2 porte une ombre, 4 compte dans la carte des hauteurs, 8 est le sol, 16 garde ses instances.
    pub fn objet(&mut self, maille: u32, matiere: u32, drapeaux: u32, portee: f32, matrices: &[f32], teintes: &[f32]) -> Result<u32, JsValue> {
        let c = self.chantier()?;
        if maille as usize >= c.mailles.len() || matiere as usize >= c.matieres.len() {
            return Err(erreur("objet : maille ou matière inconnue"));
        }
        Ok(c.objet(maille as usize, matiere as usize, drapeaux, portee, matrices, teintes))
    }

    /// Envoie la scène et cuit ombres, occlusion, matières et ciel. `lumieres` : neuf fois quatre nombres (structure
    /// `Lumieres`), `ciel` : sept fois quatre (shaders/ciel.wgsl), `tailles` : ombres loin, près, voiture, plan,
    /// largeur et hauteur du ciel.
    pub fn finir(&mut self, immeubles: &[f32], tunnel: &[f32], lumieres: &[f32], ciel: &[f32], tailles: &[u32]) -> Result<(), JsValue> {
        if lumieres.len() != 44 || ciel.len() != 28 || tailles.len() != 6 {
            return Err(erreur("réglages de lumière, de ciel ou de tailles incomplets"));
        }
        let chantier = self.chantier.take().ok_or_else(|| erreur("scène déjà terminée"))?;
        if chantier.matieres.is_empty() {
            return Err(erreur("scène vide"));
        }
        let q = |i: usize| [lumieres[i * 4], lumieres[i * 4 + 1], lumieres[i * 4 + 2], lumieres[i * 4 + 3]];
        let l = Lumieres { soleil: q(0), lumiere: q(1), ciel_haut: q(2), ciel_bas: q(3), rebond: q(4), lampes: q(5), brume: q(6), plan: q(7), hauteurs: q(8), essai: q(9), bord_ombre: q(10) };
        let t = Tailles { ombre_loin: tailles[0], ombre_pres: tailles[1], ombre_auto: tailles[2], plan: tailles[3], ciel: [tailles[4], tailles[5]] };
        self.scene = Some(Scene::construire(&self.gpu, &self.programmes, &self.peintes, chantier, immeubles, tunnel, l, ciel, t, self.minuterie));
        Ok(())
    }

    /// Nouvelles matrices d'un objet mobile (et teintes, si la liste n'est pas vide).
    pub fn bouger(&mut self, objet: u32, matrices: &[f32], teintes: &[f32]) {
        if let Some(scene) = &mut self.scene {
            scene.bouger(&self.gpu, objet, matrices, teintes);
        }
    }

    pub fn regler_matiere(&self, matiere: u32, valeurs: &[f32]) {
        if let (Some(scene), 40) = (&self.scene, valeurs.len()) {
            scene.regler_matiere(&self.gpu, matiere as usize, valeurs);
        }
    }

    pub fn taille(&mut self, largeur: u32, hauteur: u32) {
        (self.config.width, self.config.height) = (largeur.max(1), hauteur.max(1));
        self.surface.configure(&self.gpu.device, &self.config);
    }

    /// Dessine une image. `camera` (24 nombres) : pose (16, en colonnes), champ vertical (rad), temps (s), voiture x y z,
    /// avance x z (cap), exposition. `visibles` : un octet par objet, dans l'ordre de création.
    pub fn image(&mut self, camera: &[f32], visibles: &[u8]) -> Result<(), JsValue> {
        let Some(scene) = &mut self.scene else { return Err(erreur("scène non terminée")) };
        if camera.len() != 24 {
            return Err(erreur("caméra : 24 nombres attendus"));
        }
        let trame = match self.surface.get_current_texture() {
            wgpu::CurrentSurfaceTexture::Success(t) | wgpu::CurrentSurfaceTexture::Suboptimal(t) => t,
            _ => {
                // Canevas redimensionné ou perdu : on le reprend à l'image suivante.
                self.surface.configure(&self.gpu.device, &self.config);
                return Ok(());
            }
        };
        let vue = trame.texture.create_view(&Default::default());
        scene.dessiner(&self.gpu, &vue, [self.config.width, self.config.height], camera, visibles);
        self.gpu.queue.present(trame);
        if !self.finie.load(Ordering::Relaxed) {
            let finie = self.finie.clone();
            self.gpu.queue.on_submitted_work_done(move || finie.store(true, Ordering::Relaxed));
        }
        Ok(())
    }

    /// Oublie la scène (pas les programmes ni les matières) pour en décrire une autre.
    pub fn recommencer(&mut self) {
        self.gpu.octets.set(self.octets_fixes);
        self.gpu.genre.set(Genre::Images);
        if let Some(scene) = self.scene.take() {
            scene.detruire();
        }
        self.chantier = Some(Chantier::default());
        self.finie = Arc::default();
    }

    /// Appels de dessin de la dernière image par classe de matière (ordre de `Classe`).
    pub fn appels_par_classe(&self) -> Vec<u32> {
        self.scene.as_ref().map(|s| s.comptes.par_classe.to_vec()).unwrap_or_default()
    }

    /// Vrai quand la carte graphique a fini une première image (programmes compilés, matières peintes).
    pub fn finie(&self) -> bool {
        self.finie.load(Ordering::Relaxed)
    }

    /// Erreur de la carte graphique, ou rien.
    pub fn panne(&self) -> Option<String> {
        self.panne.lock().ok().and_then(|p| p.clone())
    }

    /// [appels, triangles, appels d'ombre, carrés d'ombre refaits, lots, variantes, triangles en tout, octets GPU, puis ces octets
    /// par genre : matières, ombres, cartes, images du jeu, maillages, écran]
    pub fn comptes(&self) -> Vec<f64> {
        let Some(s) = &self.scene else { return vec![] };
        let (c, [lots, variantes, tous]) = (s.comptes, s.taille());
        let octets = self.gpu.octets.get();
        let mut liste = vec![c.appels.into(), c.triangles.into(), c.appels_ombre.into(), c.ombres_refaites.into(), lots as f64, variantes as f64, tous as f64, octets.iter().sum::<u64>() as f64];
        liste.extend(octets.iter().map(|o| *o as f64));
        liste
    }

    /// Durées GPU des images, en ms, depuis le dernier appel (vide sans minuterie).
    pub fn durees_gpu(&self) -> Vec<f64> {
        self.scene.as_ref().map(Scene::durees_gpu).unwrap_or_default()
    }
}
