//! Scène sur la carte graphique : mise en lots de ce que le pont a envoyé, cuisson (ombres, hauteurs, occlusion), puis
//! dessin de chaque image.

use crate::gpu::{FORMAT_HAUTEUR, FORMAT_SOL, FORMAT_OMBRE, Genre, Gpu, attache};
use crate::immeubles;
use crate::monde::{self, CASE, Champ, Classe, Instance, Lots, Maille, Sommet};
use bytemuck::{Pod, Zeroable};
use glam::{Mat4, Vec2, Vec3};
use std::collections::{BTreeMap, HashMap};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

const PROFONDEUR: wgpu::TextureFormat = wgpu::TextureFormat::Depth32Float;
const PAS_UNIFORME: u64 = 256;
const IMMOBILE: u32 = u32::MAX;
const PRES: f32 = 0.5; // m, plan proche
// Ombres : toute la ville une fois pour toutes, un carré net autour de la voiture refait quand elle avance, la voiture.
const OMBRE_PRES: f32 = 75.0; // m, demi-côté
const OMBRE_AVANCE: f32 = 30.0; // m devant la voiture
const OMBRE_PAS: f32 = 22.0; // m parcourus avant de refaire le carré net
const OMBRE_AUTO: f32 = 9.0;
const PORTEE_DETAIL: f32 = 260.0; // m, au-delà les balcons ne sont plus dessinés

pub const DYNAMIQUE: u32 = 1;
pub const OMBRE: u32 = 2;
pub const HAUT: u32 = 4;
pub const SOL: u32 = 8;
pub const SEPARE: u32 = 16; // garde ses instances et sa visibilité (feuillages de près ou de loin)

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Alpha {
    Opaque,
    Decoupe,
    Melange,
}

pub struct Matiere {
    pub classe: Classe,
    pub alpha: Alpha,
    pub double: bool,
    pub ordre: i32,
    pub texture: Option<usize>,
    /// Image de ce qui brille (fenêtres allumées) ; sans elle, l'émission vaut pour toute la surface.
    pub lueur: Option<usize>,
    pub valeurs: [f32; 40],
}

struct Objet {
    maille: usize,
    matiere: usize,
    drapeaux: u32,
    portee: f32,
    instances: Vec<(Mat4, [f32; 3])>,
}

/// Ce que le pont JS a envoyé, avant l'envoi à la carte graphique.
#[derive(Default)]
pub struct Chantier {
    pub mailles: Vec<Maille>,
    pub matieres: Vec<Matiere>,
    pub textures: Vec<(wgpu::Texture, bool)>,
    objets: Vec<Objet>,
}

impl Chantier {
    pub fn objet(&mut self, maille: usize, matiere: usize, drapeaux: u32, portee: f32, matrices: &[f32], teintes: &[f32]) -> u32 {
        let instances = matrices
            .chunks_exact(16)
            .enumerate()
            .map(|(i, m)| (Mat4::from_cols_slice(m), teintes.get(i * 3..i * 3 + 3).map_or([1.0; 3], |t| [t[0], t[1], t[2]])))
            .collect();
        self.objets.push(Objet { maille, matiere, drapeaux, portee, instances });
        self.objets.len() as u32 - 1
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
struct Variante {
    shader: u32,
    alpha: Alpha,
    double: bool,
}

struct Lot {
    variante: Variante,
    matiere: usize,
    indices: std::ops::Range<u32>,
    instances: std::ops::Range<u32>,
    centre: Vec3,
    rayon: f32,
    portee: f32,
    drapeaux: u32,
    ordre: i32,
    /// Numéro de l'objet du pont, pour sa visibilité ; IMMOBILE pour le décor réuni.
    objet: u32,
}

#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
struct Image {
    vue_proj: Mat4,
    ombre_loin: Mat4,
    ombre_pres: Mat4,
    ombre_auto: Mat4,
    inverse: Mat4,
    oeil: [f32; 4],
    soleil: [f32; 4],
    lumiere: [f32; 4],
    ciel_haut: [f32; 4],
    ciel_bas: [f32; 4],
    rebond: [f32; 4],
    lampes: [f32; 4],
    brume: [f32; 4],
    plan: [f32; 4],
    texel: [f32; 4],
    essai: [f32; 4],
    bord_ombre: [f32; 4],
}

/// Réglages de lumière envoyés par le pont (components/rendu-pont.js, `lumieres`).
#[derive(Clone, Copy)]
pub struct Lumieres {
    pub soleil: [f32; 4],
    pub lumiere: [f32; 4],
    pub ciel_haut: [f32; 4],
    pub ciel_bas: [f32; 4],
    pub rebond: [f32; 4],
    pub lampes: [f32; 4],
    pub brume: [f32; 4],
    pub plan: [f32; 4],
    pub hauteurs: [f32; 4],
    /// Variantes à départager (lib/rendu-essais.js) : usure, piste, façades ; 0 : aucune.
    pub essai: [f32; 4],
    /// Largeur du bord des ombres, de près et de loin (1 : net) ; part de lumière gardée dans l'ombre.
    pub bord_ombre: [f32; 4],
}

pub struct Tailles {
    /// Côté d'un carré de même surface ; les proportions suivent la forme du circuit vu du soleil.
    pub ombre_loin: u32,
    pub ombre_pres: u32,
    pub ombre_auto: u32,
    pub plan: u32,
    pub ciel: [u32; 2],
}

struct Minuterie {
    requetes: wgpu::QuerySet,
    resolution: wgpu::Buffer,
    lectures: Vec<(wgpu::Buffer, Arc<AtomicBool>)>, // tampon et « occupé »
    resultats: Arc<Mutex<Vec<f64>>>,
    periode: f64,
}

#[derive(Default, Clone, Copy)]
pub struct Comptes {
    pub appels: u32,
    pub triangles: u32,
    pub appels_ombre: u32,
    pub ombres_refaites: u32,
    pub par_classe: [u32; 16],
}

pub struct Scene {
    lots: Vec<Lot>,
    sommets: wgpu::Buffer,
    indices: wgpu::Buffer,
    instances: wgpu::Buffer,
    valeurs_instances: Vec<Instance>,
    place: HashMap<u32, (u32, u32, Maille4)>, // objet → première instance, nombre, sphère de sa maille
    matieres: wgpu::Buffer,
    groupes: Vec<wgpu::BindGroup>,
    textures: Vec<(wgpu::Texture, bool)>,
    cuites: Vec<wgpu::Texture>, // cartes et ciel, rendus avec la scène
    pipelines: HashMap<Variante, wgpu::RenderPipeline>,
    pipeline_ciel: wgpu::RenderPipeline,
    ombre: [wgpu::RenderPipeline; 2], // opaque, découpé
    groupe_image: wgpu::BindGroup,
    image: wgpu::Buffer,
    vues: wgpu::Buffer,
    groupe_vues: wgpu::BindGroup,
    carte_pres: wgpu::TextureView,
    carte_auto: wgpu::TextureView,
    etat: Image,
    tailles: Tailles,
    soleil: Vec3,
    centre_pres: Option<Vec3>,
    cibles: Option<([u32; 2], wgpu::TextureView, wgpu::TextureView)>,
    format: wgpu::TextureFormat,
    minuterie: Option<Minuterie>,
    pub comptes: Comptes,
}
type Maille4 = (Vec3, f32);

const ATTRIBUTS_SOMMET: [wgpu::VertexAttribute; 4] = wgpu::vertex_attr_array![0 => Float32x3, 1 => Snorm8x4, 2 => Float32x2, 3 => Unorm8x4];
const ATTRIBUTS_INSTANCE: [wgpu::VertexAttribute; 4] = wgpu::vertex_attr_array![4 => Float32x4, 5 => Float32x4, 6 => Float32x4, 7 => Float32x4];

fn tampons_de_sommets() -> [Option<wgpu::VertexBufferLayout<'static>>; 2] {
    [
        Some(wgpu::VertexBufferLayout { array_stride: size_of::<Sommet>() as u64, step_mode: wgpu::VertexStepMode::Vertex, attributes: &ATTRIBUTS_SOMMET }),
        Some(wgpu::VertexBufferLayout { array_stride: size_of::<Instance>() as u64, step_mode: wgpu::VertexStepMode::Instance, attributes: &ATTRIBUTS_INSTANCE }),
    ]
}

/// Tampons en cours de remplissage.
#[derive(Default)]
struct Reunion {
    sommets: Vec<Sommet>,
    indices: Vec<u32>,
}
impl Reunion {
    fn ajouter(&mut self, m: &Maille) -> std::ops::Range<u32> {
        // Les sommets identiques d'une même maille n'en font qu'un : le jeu écrit souvent trois sommets par triangle.
        let debut = self.indices.len() as u32;
        let mut deja: HashMap<[u32; 7], u32, monde::Rapide> = HashMap::with_capacity_and_hasher(m.sommets.len(), monde::Rapide);
        let places: Vec<u32> = m
            .sommets
            .iter()
            .map(|s| {
                *deja.entry(bytemuck::cast(*s)).or_insert_with(|| {
                    self.sommets.push(*s);
                    self.sommets.len() as u32 - 1
                })
            })
            .collect();
        self.indices.extend(m.indices.iter().map(|i| places[*i as usize]));
        debut..self.indices.len() as u32
    }
}

/// Pose une maille dans le repère du monde et la répartit par cases de terrain (les grandes sont découpées).
fn repartir(source: &Maille, matrice: &Mat4, teinte: [f32; 3], cases: &mut BTreeMap<(usize, u32, u32, i32, i32), Maille>, cle: (usize, u32, u32)) {
    // Le sol est vaste et léger : grandes cases, sinon il ferait à lui seul des centaines d'appels de dessin.
    let cote = if cle.1 & SOL != 0 { CASE * 6.0 } else { CASE };
    let normales = glam::Mat3::from_mat4(*matrice).inverse().transpose();
    let monde: Vec<Sommet> = source
        .sommets
        .iter()
        .map(|s| {
            let mut t = *s;
            t.position = matrice.transform_point3(Vec3::from(s.position)).to_array();
            let n = (normales * Vec3::new(f32::from(s.normale[0]), f32::from(s.normale[1]), f32::from(s.normale[2]))).normalize_or_zero();
            for (i, v) in n.to_array().iter().enumerate() {
                t.normale[i] = (v * 127.0).round() as i8;
                t.couleur[i] = (f32::from(s.couleur[i]) * teinte[i].sqrt()).round().min(255.0) as u8;
            }
            t
        })
        .collect();
    let (centre, rayon) = monde::sphere(monde.iter().map(|s| Vec3::from(s.position)));
    let case = |p: Vec3| ((p.x / cote).floor() as i32, (p.z / cote).floor() as i32);
    let mut poser = |triangles: &mut dyn Iterator<Item = &[u32]>, case_de: &dyn Fn(Vec3) -> (i32, i32)| {
        let mut deja: HashMap<((i32, i32), u32), u32> = HashMap::new();
        for t in triangles {
            let milieu = t.iter().map(|i| Vec3::from(monde[*i as usize].position)).sum::<Vec3>() / 3.0;
            let c = case_de(milieu);
            let m = cases.entry((cle.0, cle.1, cle.2, c.0, c.1)).or_default();
            for i in t {
                let indice = *deja.entry((c, *i)).or_insert_with(|| {
                    m.sommets.push(monde[*i as usize]);
                    m.sommets.len() as u32 - 1
                });
                m.indices.push(indice);
            }
        }
    };
    let mut triangles = source.indices.chunks_exact(3);
    if rayon > cote * 1.3 { poser(&mut triangles, &case) } else { poser(&mut triangles, &|_| case(centre)) }
}

/// Programmes et matières, indépendants du circuit : préparés dès l'ouverture du garage, car leur compilation prend
/// plusieurs secondes la première fois (le navigateur la fait dans son coin, puis la garde).
pub struct Programmes {
    disposition_image: wgpu::BindGroupLayout,
    disposition_matiere: wgpu::BindGroupLayout,
    disposition_vues: wgpu::BindGroupLayout,
    disposition: wgpu::PipelineLayout,
    module: wgpu::ShaderModule,
    format: wgpu::TextureFormat,
    ombre: [wgpu::RenderPipeline; 2],
    hauteur: [wgpu::RenderPipeline; 2], // ville, sol seul
    zone: wgpu::RenderPipeline,
    pipelines: HashMap<Variante, wgpu::RenderPipeline>,
    pipeline_ciel: wgpu::RenderPipeline,
}

/// Variantes rencontrées dans le jeu (classe du shader, alpha, deux faces) ; une autre serait compilée à la demande.
const VARIANTES: [(u32, Alpha, bool); 26] = [
    (1, Alpha::Opaque, true), (2, Alpha::Opaque, false), (2, Alpha::Opaque, true), (3, Alpha::Opaque, true), (4, Alpha::Opaque, true),
    (5, Alpha::Opaque, false), (5, Alpha::Opaque, true), (6, Alpha::Opaque, false), (7, Alpha::Opaque, false), (8, Alpha::Opaque, false),
    (12, Alpha::Decoupe, true), (9, Alpha::Opaque, false), (0, Alpha::Opaque, false), (0, Alpha::Opaque, true), (0, Alpha::Decoupe, false),
    (0, Alpha::Decoupe, true), (0, Alpha::Melange, false), (0, Alpha::Melange, true), (6, Alpha::Opaque, true), (8, Alpha::Opaque, true), (10, Alpha::Opaque, false), (10, Alpha::Opaque, true), (10, Alpha::Melange, false),
    (10, Alpha::Melange, true), (11, Alpha::Opaque, false), (15, Alpha::Melange, false),
];

impl Programmes {
    pub fn nouveau(d: &wgpu::Device, format: wgpu::TextureFormat) -> Self {
        let disposition_vues = d.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor { label: Some("vues"), entries: &[uniforme(0, true)] });
        let disposition_matiere = d.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
            label: Some("matiere"),
            entries: &[uniforme(0, true), texture_2d(1, wgpu::TextureViewDimension::D2, false), filtre(2, false), texture_2d(3, wgpu::TextureViewDimension::D2, false)],
        });
        let module_profondeur = d.create_shader_module(wgpu::ShaderModuleDescriptor { label: Some("profondeur"), source: wgpu::ShaderSource::Wgsl(include_str!("shaders/profondeur.wgsl").into()) });
        let disposition_ombre = d.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&disposition_vues), Some(&disposition_matiere)], immediate_size: 0 });
        let passe_profondeur = |fragment: Option<&str>, couleur: Option<(wgpu::TextureFormat, wgpu::ColorWrites)>, ombre: bool| {
            let cibles: Vec<_> = couleur.iter().map(|c| Some(wgpu::ColorTargetState { format: c.0, blend: None, write_mask: c.1 })).collect();
            d.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
                label: Some("profondeur"),
                layout: Some(&disposition_ombre),
                vertex: wgpu::VertexState { module: &module_profondeur, entry_point: Some("vs"), compilation_options: Default::default(), buffers: &tampons_de_sommets() },
                primitive: Default::default(),
                depth_stencil: Some(wgpu::DepthStencilState {
                    format: FORMAT_OMBRE,
                    depth_write_enabled: Some(true),
                    depth_compare: Some(wgpu::CompareFunction::LessEqual),
                    stencil: Default::default(),
                    bias: if ombre { wgpu::DepthBiasState { constant: 2, slope_scale: 1.6, clamp: 0.0 } } else { Default::default() },
                }),
                multisample: Default::default(),
                fragment: fragment.map(|f| wgpu::FragmentState { module: &module_profondeur, entry_point: Some(f), compilation_options: Default::default(), targets: &cibles }),
                multiview_mask: None,
                cache: None,
            })
        };
        let ombre = [passe_profondeur(None, None, true), passe_profondeur(Some("fs_decoupe"), None, true)];
        let hauteur = [FORMAT_HAUTEUR, FORMAT_SOL].map(|f| passe_profondeur(Some("fs_hauteur"), Some((f, wgpu::ColorWrites::RED)), false));
        let zone = passe_profondeur(Some("fs_zone"), Some((FORMAT_HAUTEUR, wgpu::ColorWrites::GREEN)), false);

        let disposition_image = d.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
            label: Some("image"),
            entries: &[
                uniforme(0, false),
                texture_2d(1, wgpu::TextureViewDimension::D2, true),
                texture_2d(2, wgpu::TextureViewDimension::D2, true),
                texture_2d(3, wgpu::TextureViewDimension::D2, true),
                filtre(4, true),
                texture_2d(5, wgpu::TextureViewDimension::D2, false),
                texture_2d(6, wgpu::TextureViewDimension::D2, false),
                texture_2d(7, wgpu::TextureViewDimension::D2, false),
                texture_2d(8, wgpu::TextureViewDimension::D2, false),
                texture_2d(9, wgpu::TextureViewDimension::D2Array, false),
                texture_2d(10, wgpu::TextureViewDimension::D2Array, false),
                filtre(11, false),
                filtre(12, false),
                filtre(13, false),
                texture_2d(14, wgpu::TextureViewDimension::D2, false),
                texture_2d(15, wgpu::TextureViewDimension::D2, false),
            ],
        });
        let source = format!("diagnostic(off, derivative_uniformity);\n{}{}", include_str!("shaders/bruit.wgsl"), include_str!("shaders/scene.wgsl"));
        let module = d.create_shader_module(wgpu::ShaderModuleDescriptor { label: Some("scene"), source: wgpu::ShaderSource::Wgsl(source.into()) });
        let disposition = d.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&disposition_image), Some(&disposition_matiere)], immediate_size: 0 });
        let pipeline_ciel = pipeline_scene(d, &disposition, &module, format, None);
        let pipelines = VARIANTES
            .iter()
            .map(|&(shader, alpha, double)| {
                let v = Variante { shader, alpha, double };
                (v, pipeline_scene(d, &disposition, &module, format, Some(v)))
            })
            .collect();
        Self { disposition_image, disposition_matiere, disposition_vues, disposition, module, format, ombre, hauteur, zone, pipelines, pipeline_ciel }
    }

    fn creer(&self, d: &wgpu::Device, v: Option<Variante>) -> wgpu::RenderPipeline {
        pipeline_scene(d, &self.disposition, &self.module, self.format, v)
    }
}

fn pipeline_scene(d: &wgpu::Device, disposition: &wgpu::PipelineLayout, module: &wgpu::ShaderModule, format: wgpu::TextureFormat, v: Option<Variante>) -> wgpu::RenderPipeline {
    let melange = v.is_some_and(|v| v.alpha == Alpha::Melange);
    let decoupe = v.is_some_and(|v| v.alpha == Alpha::Decoupe);
    let constantes = v.map_or(vec![], |v| vec![("CLASSE", f64::from(v.shader)), ("DECOUPE", if decoupe { 1.0 } else { 0.0 })]);
    let options = wgpu::PipelineCompilationOptions { constants: &constantes, ..Default::default() };
    // Halo : lumière ajoutée à l'image, comme THREE.AdditiveBlending.
    let ajout = wgpu::BlendComponent { src_factor: wgpu::BlendFactor::SrcAlpha, dst_factor: wgpu::BlendFactor::One, operation: wgpu::BlendOperation::Add };
    let fusion = if v.is_some_and(|v| v.shader == Classe::Halo as u32) { wgpu::BlendState { color: ajout, alpha: ajout } } else { wgpu::BlendState::ALPHA_BLENDING };
    let tampons = tampons_de_sommets();
    d.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
        label: Some("scene"),
        layout: Some(disposition),
        vertex: wgpu::VertexState { module, entry_point: Some(if v.is_some() { "vs" } else { "vs_ciel" }), compilation_options: options.clone(), buffers: if v.is_some() { &tampons } else { &[] } },
        primitive: wgpu::PrimitiveState { cull_mode: if v.is_some_and(|v| !v.double) { Some(wgpu::Face::Back) } else { None }, ..Default::default() },
        depth_stencil: Some(wgpu::DepthStencilState {
            format: PROFONDEUR,
            depth_write_enabled: Some(!melange && v.is_some()),
            depth_compare: Some(wgpu::CompareFunction::GreaterEqual),
            stencil: Default::default(),
            bias: Default::default(),
        }),
        multisample: wgpu::MultisampleState { count: 4, alpha_to_coverage_enabled: decoupe, ..Default::default() },
        fragment: Some(wgpu::FragmentState {
            module,
            entry_point: Some(if v.is_some() { "fs" } else { "fs_ciel" }),
            compilation_options: options,
            targets: &[Some(wgpu::ColorTargetState { format, blend: melange.then_some(fusion), write_mask: wgpu::ColorWrites::ALL })],
        }),
        multiview_mask: None,
        cache: None,
    })
}

impl Scene {
    #[allow(clippy::too_many_lines)]
    pub fn construire(gpu: &Gpu, programmes: &Programmes, peintes: &[wgpu::Texture; 4], chantier: Chantier, donnees_immeubles: &[f32], tunnel: &[f32], l: Lumieres, reglage_ciel: &[f32], tailles: Tailles, minuterie: bool) -> Self {
        let d = &gpu.device;
        let Programmes { disposition_image, disposition_matiere, disposition_vues, ombre, hauteur, zone, format, .. } = programmes;
        let (ombre, format) = (ombre.clone(), *format);
        let Chantier { mailles, mut matieres, textures, objets } = chantier;

        // --- Lots : le décor fixe est réuni par matière et par case, le reste garde ses instances.
        let mut reunion = Reunion::default();
        let mut lots = Vec::new();
        let mut instances = vec![Instance::nouvelle(&Mat4::IDENTITY, [1.0; 3], 0.0)];
        let mut place = HashMap::new();
        let mut cases = BTreeMap::new();
        let mut plages: HashMap<usize, std::ops::Range<u32>> = HashMap::new();
        for (numero, o) in objets.iter().enumerate() {
            let maille = &mailles[o.maille];
            if maille.indices.is_empty() {
                continue;
            }
            if o.drapeaux & (DYNAMIQUE | SEPARE) == 0 && o.instances.len() == 1 {
                repartir(maille, &o.instances[0].0, o.instances[0].1, &mut cases, (o.matiere, o.drapeaux, o.portee as u32));
                continue;
            }
            let indices = plages.entry(o.maille).or_insert_with(|| reunion.ajouter(maille)).clone();
            let debut = instances.len() as u32;
            for (m, teinte) in &o.instances {
                // Graine des pâtés lointains : leur place.
                let p = m.w_axis;
                let graine = if matieres[o.matiere].classe == Classe::Facade { (immeubles::hachage(p.x as i32 as u32, p.z as i32 as u32) % 30000) as f32 } else { 0.0 };
                instances.push(Instance::nouvelle(m, *teinte, graine));
            }
            let boule = maille.sphere();
            let (centre, rayon) = englober(&instances[debut as usize..], boule);
            place.insert(numero as u32, (debut, o.instances.len() as u32, boule));
            let m = &matieres[o.matiere];
            lots.push(Lot {
                variante: Variante { shader: m.classe.shader(), alpha: m.alpha, double: m.double },
                matiere: o.matiere,
                indices,
                instances: debut..debut + o.instances.len() as u32,
                centre,
                rayon,
                portee: o.portee,
                drapeaux: o.drapeaux,
                ordre: m.ordre,
                objet: numero as u32,
            });
        }
        // Immeubles construits ici.
        let mut ville = Lots::default();
        immeubles::construire(donnees_immeubles, &mut ville);
        let mut classes = HashMap::new();
        let mut fixes: Vec<(usize, u32, f32, Maille)> = cases.into_iter().map(|((m, dr, po, ..), maille)| (m, dr, po as f32, maille)).collect();
        for (classe, maille) in ville.prendre() {
            let matiere = *classes.entry(classe).or_insert_with(|| {
                let mut valeurs = [0.0; 40];
                valeurs[..4].copy_from_slice(&[1.0; 4]);
                valeurs[8..12].copy_from_slice(&[0.92, 0.0, 0.0, 2.0]);
                valeurs[12..14].copy_from_slice(&[0.0, 1.0]);
                valeurs[16..18].copy_from_slice(&[1.0; 2]);
                valeurs[20..22].copy_from_slice(&[1.0; 2]);
                let fer = classe == Classe::Fer;
                matieres.push(Matiere { classe, alpha: if fer { Alpha::Decoupe } else { Alpha::Opaque }, double: fer, ordre: 0, texture: None, lueur: None, valeurs });
                matieres.len() - 1
            });
            let detail = matches!(classe, Classe::Fer | Classe::Balcon);
            let drapeaux = if classe == Classe::Fer { 0 } else if detail { OMBRE } else { OMBRE | HAUT };
            fixes.push((matiere, drapeaux, if detail { PORTEE_DETAIL } else { 0.0 }, maille));
        }
        for (matiere, drapeaux, portee, maille) in &fixes {
            let (centre, rayon) = maille.sphere();
            let m = &matieres[*matiere];
            lots.push(Lot {
                variante: Variante { shader: m.classe.shader(), alpha: m.alpha, double: m.double },
                matiere: *matiere,
                indices: reunion.ajouter(maille),
                instances: 0..1,
                centre,
                rayon,
                portee: *portee,
                drapeaux: *drapeaux,
                ordre: m.ordre,
                objet: IMMOBILE,
            });
        }
        gpu.genre.set(Genre::Maillages);
        let sommets = gpu.tampon(bytemuck::cast_slice(&reunion.sommets), wgpu::BufferUsages::VERTEX);
        let indices = gpu.tampon(bytemuck::cast_slice(&reunion.indices), wgpu::BufferUsages::INDEX);
        let tampon_instances = gpu.tampon(bytemuck::cast_slice(&instances), wgpu::BufferUsages::VERTEX);

        // --- Matières : un tampon à décalage, un groupe par matière (sa texture change).
        let mut octets = vec![0u8; matieres.len() * PAS_UNIFORME as usize];
        for (i, m) in matieres.iter().enumerate() {
            octets[i * PAS_UNIFORME as usize..][..160].copy_from_slice(bytemuck::cast_slice(&m.valeurs));
        }
        let tampon_matieres = gpu.tampon(&octets, wgpu::BufferUsages::UNIFORM);
        let blanc = gpu.image(1, 1, &[255; 4]);
        let filtre_net = |repete: bool, bord: wgpu::AddressMode| {
            d.create_sampler(&wgpu::SamplerDescriptor {
                address_mode_u: if repete { wgpu::AddressMode::Repeat } else { bord },
                address_mode_v: if repete { wgpu::AddressMode::Repeat } else { wgpu::AddressMode::ClampToEdge },
                mag_filter: wgpu::FilterMode::Linear,
                min_filter: wgpu::FilterMode::Linear,
                mipmap_filter: wgpu::MipmapFilterMode::Linear,
                anisotropy_clamp: if bord == wgpu::AddressMode::Repeat && !repete { 1 } else { 8 },
                ..Default::default()
            })
        };
        let net = filtre_net(true, wgpu::AddressMode::Repeat);
        let net_bord = filtre_net(false, wgpu::AddressMode::ClampToEdge);
        let tour = filtre_net(false, wgpu::AddressMode::Repeat);
        let groupes = matieres
            .iter()
            .map(|m| {
                let (texture, repete) = m.texture.map_or((&blanc, true), |t| (&textures[t].0, textures[t].1));
                let lueur = m.lueur.map_or(&blanc, |t| &textures[t].0);
                d.create_bind_group(&wgpu::BindGroupDescriptor {
                    label: None,
                    layout: disposition_matiere,
                    entries: &[
                        wgpu::BindGroupEntry { binding: 0, resource: wgpu::BindingResource::Buffer(wgpu::BufferBinding { buffer: &tampon_matieres, offset: 0, size: std::num::NonZeroU64::new(160) }) },
                        wgpu::BindGroupEntry { binding: 1, resource: wgpu::BindingResource::TextureView(&texture.create_view(&Default::default())) },
                        wgpu::BindGroupEntry { binding: 2, resource: wgpu::BindingResource::Sampler(if repete { &net } else { &net_bord }) },
                        wgpu::BindGroupEntry { binding: 3, resource: wgpu::BindingResource::TextureView(&lueur.create_view(&Default::default())) },
                    ],
                })
            })
            .collect::<Vec<_>>();

        // --- Passes sans couleur.
        let vues = gpu.tampon(&[0u8; 4 * PAS_UNIFORME as usize], wgpu::BufferUsages::UNIFORM);
        let groupe_vues = d.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: disposition_vues,
            entries: &[wgpu::BindGroupEntry { binding: 0, resource: wgpu::BindingResource::Buffer(wgpu::BufferBinding { buffer: &vues, offset: 0, size: std::num::NonZeroU64::new(64) }) }],
        });
        // --- Cuisson : ombre de toute la ville, hauteurs vues de dessus, part de ciel visible.
        let soleil = Vec3::new(l.soleil[0], l.soleil[1], l.soleil[2]).normalize();
        let mut cuites = Vec::new();
        let mut carte = |l: u32, h: u32| {
            let t = gpu.texture(FORMAT_OMBRE, [l, h, 1], 1, 1, wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::TEXTURE_BINDING);
            cuites.push(t.clone());
            t.create_view(&Default::default())
        };
        let milieu = Vec3::new(l.plan[0] + l.plan[2] / 2.0, (l.hauteurs[0] + l.hauteurs[1]) / 2.0, l.plan[1] + l.plan[3] / 2.0);
        let etendue = (l.hauteurs[1] - l.hauteurs[0]) / 2.0 + 10.0;
        // La carte lointaine est taillée au plus juste autour du circuit vu du soleil : plus fine, pour moins de mémoire.
        let (demi, profondeur_loin) = monde::cadre(soleil, Vec3::new(l.plan[2] / 2.0, etendue, l.plan[3] / 2.0));
        let ombre_loin = monde::parallele(milieu, soleil, demi, profondeur_loin);
        let cote = |part: f32| ((tailles.ombre_loin as f32 * part.sqrt() / 64.0).round() as u32 * 64).clamp(256, 8192);
        let (large_loin, haut_loin) = (cote(demi.x / demi.y), cote(demi.y / demi.x));
        gpu.genre.set(Genre::Ombres);
        let (carte_loin, carte_pres, carte_auto) = (carte(large_loin, haut_loin), carte(tailles.ombre_pres, tailles.ombre_pres), carte(tailles.ombre_auto, tailles.ombre_auto));
        gpu.genre.set(Genre::Cartes);
        let dessus = monde::parallele(milieu, Vec3::Y, Vec2::new(l.plan[2], l.plan[3]) / 2.0, etendue);
        gpu.queue.write_buffer(&vues, 0, bytemuck::bytes_of(&ombre_loin));
        gpu.queue.write_buffer(&vues, 3 * PAS_UNIFORME, bytemuck::bytes_of(&dessus));
        let usage = wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::TEXTURE_BINDING;
        let plan = |format| gpu.texture(format, [tailles.plan, tailles.plan, 1], 1, 1, usage);
        let textures_sols = plan(FORMAT_SOL);
        let sols = textures_sols.create_view(&Default::default());
        let avant = gpu.octets.get(); // les deux textures de travail sont rendues après la cuisson
        let hauteurs = plan(FORMAT_HAUTEUR);
        let hauts = hauteurs.create_view(&Default::default());
        let fond = carte(tailles.plan, tailles.plan);
        gpu.octets.set(avant);
        let ruban = ruban_tunnel(tunnel);
        let sommets_ruban = gpu.tampon(bytemuck::cast_slice(&ruban), wgpu::BufferUsages::VERTEX);
        let mut encodeur = d.create_command_encoder(&Default::default());
        {
            let mut passe = passe_ombre(&mut encodeur, &carte_loin, None);
            preparer(&mut passe, &groupe_vues, 0, &sommets, &indices, &tampon_instances);
            for lot in lots.iter().filter(|lot| lot.drapeaux & (OMBRE | DYNAMIQUE) == OMBRE) {
                dessiner_ombre(&mut passe, &ombre, &groupes, lot);
            }
        }
        let plancher = wgpu::Color { r: f64::from(l.hauteurs[0]), g: 0.0, b: 0.0, a: 1.0 };
        for (cible, drapeau, hauteur) in [(&hauts, HAUT | SOL, &hauteur[0]), (&sols, SOL, &hauteur[1])] {
            let mut passe = encodeur.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(attache(cible, None, wgpu::LoadOp::Clear(plancher)))],
                depth_stencil_attachment: Some(profondeur(&fond, 1.0, wgpu::StoreOp::Discard)),
                ..Default::default()
            });
            preparer(&mut passe, &groupe_vues, 3, &sommets, &indices, &tampon_instances);
            passe.set_pipeline(hauteur);
            for lot in lots.iter().filter(|lot| lot.drapeaux & drapeau != 0 && lot.drapeaux & DYNAMIQUE == 0) {
                passe.set_bind_group(1, &groupes[lot.matiere], &[lot.matiere as u32 * PAS_UNIFORME as u32]);
                passe.draw_indexed(lot.indices.clone(), 0, lot.instances.clone());
            }
        }
        if !ruban.is_empty() {
            let mut passe = encodeur.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(attache(&hauts, None, wgpu::LoadOp::Load))],
                depth_stencil_attachment: Some(profondeur(&fond, 1.0, wgpu::StoreOp::Discard)),
                ..Default::default()
            });
            passe.set_pipeline(zone);
            passe.set_bind_group(0, &groupe_vues, &[3 * PAS_UNIFORME as u32]);
            passe.set_bind_group(1, &groupes[0], &[0]);
            passe.set_vertex_buffer(0, sommets_ruban.slice(..));
            passe.set_vertex_buffer(1, tampon_instances.slice(..));
            passe.draw(0..ruban.len() as u32, 0..1);
        }
        gpu.queue.submit([encodeur.finish()]);
        let occlusion = gpu.occlusion(l.plan, &hauts, &sols, tailles.plan / 2);
        let couverture = gpu.couverture(&hauts, tailles.plan);
        hauteurs.destroy();
        fond.texture().destroy();
        let [route, relief_route, couches, reliefs] = peintes;
        let ciel = gpu.ciel(reglage_ciel, tailles.ciel);

        // --- Passe principale.
        let image = gpu.tampon(&vec![0u8; size_of::<Image>()], wgpu::BufferUsages::UNIFORM);
        let compare = d.create_sampler(&wgpu::SamplerDescriptor {
            mag_filter: wgpu::FilterMode::Linear,
            min_filter: wgpu::FilterMode::Linear,
            compare: Some(wgpu::CompareFunction::LessEqual),
            ..Default::default()
        });
        cuites.extend([textures_sols, occlusion.clone(), couverture.clone(), ciel.clone()]);
        let simple = |t: &wgpu::Texture| t.create_view(&Default::default());
        let tableau = |t: &wgpu::Texture| t.create_view(&wgpu::TextureViewDescriptor { dimension: Some(wgpu::TextureViewDimension::D2Array), ..Default::default() });
        let vues_matieres = [simple(&occlusion), simple(&ciel), tableau(couches), tableau(reliefs), simple(&couverture), simple(route), simple(relief_route)];
        use wgpu::BindingResource::{Sampler, TextureView};
        let ressources = [
            image.as_entire_binding(),
            TextureView(&carte_loin),
            TextureView(&carte_pres),
            TextureView(&carte_auto),
            Sampler(&compare),
            TextureView(&vues_matieres[0]),
            TextureView(&vues_matieres[4]),
            TextureView(&sols),
            TextureView(&vues_matieres[1]),
            TextureView(&vues_matieres[2]),
            TextureView(&vues_matieres[3]),
            Sampler(&net),
            Sampler(&gpu.lisse),
            Sampler(&tour),
            TextureView(&vues_matieres[5]),
            TextureView(&vues_matieres[6]),
        ];
        let entrees: Vec<_> = ressources.into_iter().enumerate().map(|(i, resource)| wgpu::BindGroupEntry { binding: i as u32, resource }).collect();
        let groupe_image = d.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: disposition_image, entries: &entrees });
        let mut pipelines = programmes.pipelines.clone();
        for lot in &lots {
            pipelines.entry(lot.variante).or_insert_with(|| programmes.creer(d, Some(lot.variante)));
        }
        let pipeline_ciel = programmes.pipeline_ciel.clone();

        let etat = Image {
            vue_proj: Mat4::IDENTITY,
            ombre_loin,
            ombre_pres: Mat4::IDENTITY,
            ombre_auto: Mat4::IDENTITY,
            inverse: Mat4::IDENTITY,
            oeil: [0.0; 4],
            soleil: [soleil.x, soleil.y, soleil.z, l.soleil[3]],
            lumiere: l.lumiere,
            ciel_haut: l.ciel_haut,
            ciel_bas: l.ciel_bas,
            rebond: l.rebond,
            lampes: l.lampes,
            brume: l.brume,
            plan: l.plan,
            texel: [1.0 / large_loin as f32, 1.0 / tailles.ombre_pres as f32, 1.0 / tailles.ombre_auto as f32, 1.0 / haut_loin as f32],
            essai: l.essai,
            bord_ombre: l.bord_ombre,
        };
        let minuterie = minuterie.then(|| Minuterie {
            requetes: d.create_query_set(&wgpu::QuerySetDescriptor { label: None, ty: wgpu::QueryType::Timestamp, count: 2 }),
            resolution: d.create_buffer(&wgpu::BufferDescriptor { label: None, size: 16, usage: wgpu::BufferUsages::QUERY_RESOLVE | wgpu::BufferUsages::COPY_SRC, mapped_at_creation: false }),
            lectures: (0..4)
                .map(|_| (d.create_buffer(&wgpu::BufferDescriptor { label: None, size: 16, usage: wgpu::BufferUsages::MAP_READ | wgpu::BufferUsages::COPY_DST, mapped_at_creation: false }), Arc::default()))
                .collect(),
            resultats: Arc::default(),
            periode: f64::from(gpu.queue.get_timestamp_period()),
        });
        Self {
            lots,
            sommets,
            indices,
            instances: tampon_instances,
            valeurs_instances: instances,
            place,
            matieres: tampon_matieres,
            groupes,
            textures,
            cuites,
            pipelines,
            pipeline_ciel,
            ombre,
            groupe_image,
            image,
            vues,
            groupe_vues,
            carte_pres,
            carte_auto,
            etat,
            tailles,
            soleil,
            centre_pres: None,
            cibles: None,
            format,
            minuterie,
            comptes: Comptes::default(),
        }
    }

    /// Rend tout de suite la mémoire de la carte graphique, sans attendre le ramasse-miettes du navigateur.
    pub fn detruire(self) {
        self.cuites.iter().chain(self.textures.iter().map(|(t, _)| t)).for_each(wgpu::Texture::destroy);
        [&self.sommets, &self.indices, &self.instances, &self.matieres, &self.image, &self.vues].into_iter().for_each(wgpu::Buffer::destroy);
        if let Some((_, couleur, fond)) = &self.cibles {
            couleur.texture().destroy();
            fond.texture().destroy();
        }
    }

    /// Nouvelles matrices d'un objet mobile (`nombre` instances dessinées).
    pub fn bouger(&mut self, gpu: &Gpu, objet: u32, matrices: &[f32], teintes: &[f32]) {
        let Some(&(debut, capacite, boule)) = self.place.get(&objet) else { return };
        let nombre = (matrices.len() as u32 / 16).min(capacite);
        for (i, m) in matrices.chunks_exact(16).take(nombre as usize).enumerate() {
            let v = &mut self.valeurs_instances[debut as usize + i];
            let t = v.teinte;
            let teinte = teintes.get(i * 3..i * 3 + 3).map_or([t[0], t[1], t[2]], |n| [n[0], n[1], n[2]]);
            *v = Instance::nouvelle(&Mat4::from_cols_slice(m), teinte, t[3]);
        }
        let tranche = &self.valeurs_instances[debut as usize..(debut + nombre) as usize];
        if !tranche.is_empty() {
            gpu.queue.write_buffer(&self.instances, u64::from(debut) * size_of::<Instance>() as u64, bytemuck::cast_slice(tranche));
        }
        let (centre, rayon) = englober(tranche, boule);
        for lot in self.lots.iter_mut().filter(|lot| lot.objet == objet) {
            lot.centre = centre;
            lot.rayon = rayon;
            lot.instances = debut..debut + nombre;
        }
    }

    pub fn repeindre(&self, gpu: &Gpu, texture: usize, pixels: &[u8]) {
        if let Some((t, _)) = self.textures.get(texture).filter(|(t, _)| pixels.len() as u32 == t.width() * t.height() * 4) {
            gpu.repeindre(t, pixels);
        }
    }

    pub fn regler_matiere(&self, gpu: &Gpu, matiere: usize, valeurs: &[f32]) {
        gpu.queue.write_buffer(&self.matieres, matiere as u64 * PAS_UNIFORME, bytemuck::cast_slice(valeurs));
    }

    /// Dessine une image. `camera` : voir `image` de lib.rs.
    pub fn dessiner(&mut self, gpu: &Gpu, sortie: &wgpu::TextureView, taille: [u32; 2], camera: &[f32], visibles: &[u8]) {
        let d = &gpu.device;
        let mut comptes = Comptes { ombres_refaites: self.comptes.ombres_refaites, ..Default::default() };
        let pose = Mat4::from_cols_slice(&camera[..16]);
        let oeil = pose.w_axis.truncate();
        let projection = monde::perspective(camera[16], taille[0] as f32 / taille[1] as f32, PRES);
        let vue_proj = projection * pose.inverse();
        let mut orientation = pose;
        orientation.w_axis = glam::Vec4::W;
        let voiture = Vec3::new(camera[18], camera[19], camera[20]);
        let avance = Vec3::new(camera[21], 0.0, camera[22]);
        let e = &mut self.etat;
        e.vue_proj = vue_proj;
        e.inverse = (projection * orientation.inverse()).inverse();
        e.oeil = [oeil.x, oeil.y, oeil.z, camera[17]];
        e.soleil[3] = camera[23];
        let centre = voiture + avance * OMBRE_AVANCE;
        let refaire = self.centre_pres.is_none_or(|c| c.distance(centre) > OMBRE_PAS);
        if refaire {
            self.centre_pres = Some(centre);
            e.ombre_pres = monde::parallele_calee(centre, self.soleil, OMBRE_PRES, 220.0, self.tailles.ombre_pres as f32);
            gpu.queue.write_buffer(&self.vues, PAS_UNIFORME, bytemuck::bytes_of(&e.ombre_pres));
            comptes.ombres_refaites += 1;
        }
        e.ombre_auto = monde::parallele_calee(voiture, self.soleil, OMBRE_AUTO, 40.0, self.tailles.ombre_auto as f32);
        gpu.queue.write_buffer(&self.vues, 2 * PAS_UNIFORME, bytemuck::bytes_of(&e.ombre_auto));
        gpu.queue.write_buffer(&self.image, 0, bytemuck::bytes_of(e));

        if self.cibles.as_ref().is_none_or(|(t, ..)| *t != taille) {
            gpu.genre.set(Genre::Ecran);
            let mut comptes = gpu.octets.get();
            comptes[Genre::Ecran as usize] = 0;
            gpu.octets.set(comptes);
            if let Some((_, couleur, fond)) = &self.cibles {
                couleur.texture().destroy();
                fond.texture().destroy();
            }
            let cible = |f| gpu.texture(f, [taille[0], taille[1], 1], 1, 4, wgpu::TextureUsages::RENDER_ATTACHMENT).create_view(&Default::default());
            self.cibles = Some((taille, cible(self.format), cible(PROFONDEUR)));
        }
        let visible = |lot: &Lot| lot.objet == IMMOBILE || visibles.get(lot.objet as usize).is_some_and(|v| *v != 0);

        let mut encodeur = d.create_command_encoder(&Default::default());
        let debut = self.minuterie.as_ref().map(|m| wgpu::RenderPassTimestampWrites { query_set: &m.requetes, beginning_of_pass_write_index: Some(0), end_of_pass_write_index: None });
        {
            let mut passe = passe_ombre(&mut encodeur, &self.carte_auto, debut);
            preparer(&mut passe, &self.groupe_vues, 2, &self.sommets, &self.indices, &self.instances);
            let dedans = DansCarte::nouveau(&e.ombre_auto, OMBRE_AUTO);
            for lot in self.lots.iter().filter(|l| l.drapeaux & (OMBRE | DYNAMIQUE) == OMBRE | DYNAMIQUE && visible(l) && dedans.touche(l)) {
                dessiner_ombre(&mut passe, &self.ombre, &self.groupes, lot);
                comptes.appels_ombre += 1;
            }
        }
        if refaire {
            let mut passe = passe_ombre(&mut encodeur, &self.carte_pres, None);
            preparer(&mut passe, &self.groupe_vues, 1, &self.sommets, &self.indices, &self.instances);
            let dedans = DansCarte::nouveau(&e.ombre_pres, OMBRE_PRES);
            for lot in self.lots.iter().filter(|l| l.drapeaux & (OMBRE | DYNAMIQUE) == OMBRE && visible(l) && dedans.touche(l)) {
                dessiner_ombre(&mut passe, &self.ombre, &self.groupes, lot);
                comptes.appels_ombre += 1;
            }
        }

        // Ce qui est vu, groupé par variante puis matière, du plus proche au plus lointain ; les transparents à la fin.
        let champ = Champ::nouveau(&vue_proj);
        let mut liste: Vec<(u32, i32, usize, u32, &Lot)> = self
            .lots
            .iter()
            .filter(|l| visible(l) && !l.instances.is_empty() && champ.voit(l.centre, l.rayon))
            .filter_map(|l| {
                let ecart = (l.centre.distance(oeil) - l.rayon).max(0.0);
                if l.portee > 0.0 && ecart > l.portee {
                    return None;
                }
                if l.variante.alpha == Alpha::Melange {
                    return Some((100, l.ordre, usize::MAX - (ecart * 100.0) as usize, 0, l));
                }
                Some((rang(l.variante), 0, l.matiere, (ecart * 10.0) as u32, l))
            })
            .collect();
        liste.sort_by_key(|(a, b, c, e, _)| (*a, *b, *c, *e));

        let (_, couleur, fond) = self.cibles.as_ref().expect("cibles créées plus haut");
        let fin = self.minuterie.as_ref().map(|m| wgpu::RenderPassTimestampWrites { query_set: &m.requetes, beginning_of_pass_write_index: None, end_of_pass_write_index: Some(1) });
        {
            let mut passe = encodeur.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(attache(couleur, Some(sortie), wgpu::LoadOp::Clear(wgpu::Color::BLACK)))],
                depth_stencil_attachment: Some(profondeur(fond, 0.0, wgpu::StoreOp::Discard)),
                timestamp_writes: fin,
                ..Default::default()
            });
            passe.set_bind_group(0, &self.groupe_image, &[]);
            passe.set_vertex_buffer(0, self.sommets.slice(..));
            passe.set_vertex_buffer(1, self.instances.slice(..));
            passe.set_index_buffer(self.indices.slice(..), wgpu::IndexFormat::Uint32);
            let (mut variante, mut matiere, mut ciel) = (None, usize::MAX, false);
            let fond_de_ciel = |passe: &mut wgpu::RenderPass| {
                passe.set_pipeline(&self.pipeline_ciel);
                passe.set_bind_group(1, &self.groupes[0], &[0]);
                passe.draw(0..3, 0..1);
            };
            for (groupe, _, _, _, lot) in &liste {
                if *groupe == 100 && !ciel {
                    fond_de_ciel(&mut passe);
                    (variante, matiere, ciel) = (None, usize::MAX, true);
                }
                if variante != Some(lot.variante) {
                    passe.set_pipeline(&self.pipelines[&lot.variante]);
                    variante = Some(lot.variante);
                }
                if matiere != lot.matiere {
                    passe.set_bind_group(1, &self.groupes[lot.matiere], &[lot.matiere as u32 * PAS_UNIFORME as u32]);
                    matiere = lot.matiere;
                }
                passe.draw_indexed(lot.indices.clone(), 0, lot.instances.clone());
                comptes.appels += 1;
                comptes.par_classe[lot.variante.shader as usize] += 1;
                comptes.triangles += lot.indices.len() as u32 / 3 * lot.instances.len() as u32;
            }
            if !ciel {
                fond_de_ciel(&mut passe);
            }
            comptes.appels += 1;
        }
        let lecture = self.minuterie.as_ref().and_then(|m| {
            let libre = m.lectures.iter().find(|(_, occupe)| !occupe.load(Ordering::Relaxed))?;
            encodeur.resolve_query_set(&m.requetes, 0..2, &m.resolution, 0);
            encodeur.copy_buffer_to_buffer(&m.resolution, 0, &libre.0, 0, 16);
            Some((m, libre))
        });
        gpu.queue.submit([encodeur.finish()]);
        if let Some((m, (tampon, occupe))) = lecture {
            occupe.store(true, Ordering::Relaxed);
            let (copie, occupe, resultats, periode) = (tampon.clone(), occupe.clone(), m.resultats.clone(), m.periode);
            tampon.map_async(wgpu::MapMode::Read, .., move |r| {
                if r.is_ok() {
                    if let Ok(vue) = copie.get_mapped_range(..) {
                        let t: Vec<u64> = vue.chunks_exact(8).map(|b| u64::from_le_bytes(b.try_into().unwrap_or_default())).collect();
                        if let Ok(mut liste) = resultats.lock() {
                            liste.push(t[1].saturating_sub(t[0]) as f64 * periode / 1e6);
                        }
                    }
                    copie.unmap();
                }
                occupe.store(false, Ordering::Relaxed);
            });
        }
        self.comptes = comptes;
    }

    /// Durées GPU (ms) relevées depuis le dernier appel.
    pub fn durees_gpu(&self) -> Vec<f64> {
        self.minuterie.as_ref().and_then(|m| m.resultats.lock().ok().map(|mut r| r.drain(..).collect())).unwrap_or_default()
    }
    pub fn taille(&self) -> [usize; 3] {
        [self.lots.len(), self.pipelines.len(), self.lots.iter().map(|l| l.indices.len() / 3).sum()]
    }
}

/// Ordre de dessin : d'abord ce qui cache (façades), puis les sols, enfin les montagnes.
fn rang(v: Variante) -> u32 {
    let place = match v.shader {
        9 => 0,
        4 => 1,
        7 => 2,
        6 => 3,
        5 => 4,
        0 => 5,
        8 => 6,
        3 => 7,
        1 => 8,
        2 => 9,
        11 => 10,
        12 => 11,
        _ => 12,
    };
    place * 2 + u32::from(v.alpha == Alpha::Decoupe)
}

struct DansCarte {
    m: Mat4,
    demi: f32,
}
impl DansCarte {
    fn nouveau(m: &Mat4, demi: f32) -> Self {
        Self { m: *m, demi }
    }
    fn touche(&self, lot: &Lot) -> bool {
        let p = self.m.transform_point3(lot.centre);
        let marge = 1.0 + lot.rayon / self.demi;
        p.x.abs() < marge && p.y.abs() < marge
    }
}

fn englober(instances: &[Instance], boule: (Vec3, f32)) -> (Vec3, f32) {
    let poser = |i: &Instance| {
        let ligne = |l: &[f32; 4]| l[0] * boule.0.x + l[1] * boule.0.y + l[2] * boule.0.z + l[3];
        Vec3::new(ligne(&i.lignes[0]), ligne(&i.lignes[1]), ligne(&i.lignes[2]))
    };
    let echelle = instances
        .iter()
        .flat_map(|i| (0..3).map(move |c| Vec3::new(i.lignes[0][c], i.lignes[1][c], i.lignes[2][c]).length()))
        .fold(0.0, f32::max);
    let (centre, rayon) = monde::sphere(instances.iter().map(poser));
    (centre, rayon + boule.1 * echelle)
}

/// Zone du tunnel vue de dessus : paires de points [x gauche, z gauche, x droite, z droite], en triangles.
fn ruban_tunnel(bords: &[f32]) -> Vec<Sommet> {
    let paires: Vec<[Vec3; 2]> = bords.chunks_exact(4).map(|b| [Vec3::new(b[0], 0.0, b[1]), Vec3::new(b[2], 0.0, b[3])]).collect();
    let s = |p: Vec3| Sommet::nouveau(p, Vec3::Y, [0.0; 2], [1.0; 3], 0.0, 0.0);
    paires.windows(2).flat_map(|p| [p[0][0], p[0][1], p[1][0], p[0][1], p[1][1], p[1][0]].map(s)).collect()
}

fn profondeur(vue: &wgpu::TextureView, fond: f32, store: wgpu::StoreOp) -> wgpu::RenderPassDepthStencilAttachment<'_> {
    wgpu::RenderPassDepthStencilAttachment { view: vue, depth_ops: Some(wgpu::Operations { load: wgpu::LoadOp::Clear(fond), store }), stencil_ops: None }
}

fn passe_ombre<'a>(encodeur: &'a mut wgpu::CommandEncoder, carte: &'a wgpu::TextureView, minuterie: Option<wgpu::RenderPassTimestampWrites<'a>>) -> wgpu::RenderPass<'a> {
    encodeur.begin_render_pass(&wgpu::RenderPassDescriptor { depth_stencil_attachment: Some(profondeur(carte, 1.0, wgpu::StoreOp::Store)), timestamp_writes: minuterie, ..Default::default() })
}

fn preparer(passe: &mut wgpu::RenderPass, vues: &wgpu::BindGroup, rang: u32, sommets: &wgpu::Buffer, indices: &wgpu::Buffer, instances: &wgpu::Buffer) {
    passe.set_bind_group(0, vues, &[rang * PAS_UNIFORME as u32]);
    passe.set_vertex_buffer(0, sommets.slice(..));
    passe.set_vertex_buffer(1, instances.slice(..));
    passe.set_index_buffer(indices.slice(..), wgpu::IndexFormat::Uint32);
}

fn dessiner_ombre(passe: &mut wgpu::RenderPass, ombre: &[wgpu::RenderPipeline; 2], groupes: &[wgpu::BindGroup], lot: &Lot) {
    passe.set_pipeline(&ombre[usize::from(lot.variante.alpha != Alpha::Opaque)]);
    passe.set_bind_group(1, &groupes[lot.matiere], &[lot.matiere as u32 * PAS_UNIFORME as u32]);
    passe.draw_indexed(lot.indices.clone(), 0, lot.instances.clone());
}

fn uniforme(binding: u32, decalage: bool) -> wgpu::BindGroupLayoutEntry {
    wgpu::BindGroupLayoutEntry {
        binding,
        visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
        ty: wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Uniform, has_dynamic_offset: decalage, min_binding_size: None },
        count: None,
    }
}
fn texture_2d(binding: u32, view_dimension: wgpu::TextureViewDimension, ombre: bool) -> wgpu::BindGroupLayoutEntry {
    let sample_type = if ombre { wgpu::TextureSampleType::Depth } else { wgpu::TextureSampleType::Float { filterable: true } };
    wgpu::BindGroupLayoutEntry { binding, visibility: wgpu::ShaderStages::FRAGMENT, ty: wgpu::BindingType::Texture { sample_type, view_dimension, multisampled: false }, count: None }
}
fn filtre(binding: u32, comparaison: bool) -> wgpu::BindGroupLayoutEntry {
    let genre = if comparaison { wgpu::SamplerBindingType::Comparison } else { wgpu::SamplerBindingType::Filtering };
    wgpu::BindGroupLayoutEntry { binding, visibility: wgpu::ShaderStages::FRAGMENT, ty: wgpu::BindingType::Sampler(genre), count: None }
}
