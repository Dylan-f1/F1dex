//! Rendu hors écran avec wgpu : les lots sont dessinés dans une texture, relue en RGBA puis écrite en PNG.
//! Pas de fenêtre : le même code de rendu pourra viser un `<canvas>` en WASM (WebGPU, ou WebGL2 avec la feature
//! `webgl`), seule la surface change. Éclairage volontairement simple (soleil + ciel), pas d'ombres.

use crate::maillage::Lot;
use glam::{Mat4, Vec3};
use std::time::Instant;
use wgpu::util::DeviceExt;

const SHADER: &str = r#"
struct Globales { vue_proj: mat4x4<f32>, soleil: vec4<f32> };
@group(0) @binding(0) var<uniform> g: Globales;

struct Entree { @location(0) position: vec3<f32>, @location(1) normale: vec3<f32>, @location(2) couleur: vec4<f32> };
struct Sortie { @builtin(position) clip: vec4<f32>, @location(0) normale: vec3<f32>, @location(1) couleur: vec4<f32> };

@vertex fn vs(e: Entree) -> Sortie {
  var s: Sortie;
  s.clip = g.vue_proj * vec4<f32>(e.position, 1.0);
  s.normale = e.normale;
  s.couleur = e.couleur;
  return s;
}

@fragment fn fs(s: Sortie) -> @location(0) vec4<f32> {
  let n = normalize(s.normale);
  let soleil = max(dot(n, normalize(g.soleil.xyz)), 0.0);
  let ciel = 0.5 + 0.5 * n.y;
  let lumiere = 0.35 * ciel + 0.75 * soleil;
  // Sortie en sRGB (texture *Srgb) : la couleur est linéaire ici.
  return vec4<f32>(s.couleur.rgb * lumiere, 1.0);
}
"#;

#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
struct Sommet {
    position: [f32; 3],
    normale: [f32; 3],
    couleur: [f32; 4],
}

#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
struct Globales {
    vue_proj: [[f32; 4]; 4],
    soleil: [f32; 4],
}

pub struct Camera {
    pub oeil: Vec3,
    pub cible: Vec3,
    pub champ_deg: f32,
}

pub struct Mesures {
    pub carte: String,
    pub backend: String,
    pub appels_de_dessin: usize,
    pub triangles: usize,
    pub ms_preparation: f64,
    pub ms_image: f64,
}

pub struct Rendu {
    device: wgpu::Device,
    queue: wgpu::Queue,
    pipeline: wgpu::RenderPipeline,
    disposition: wgpu::BindGroupLayout,
    info: wgpu::AdapterInfo,
}

const FORMAT: wgpu::TextureFormat = wgpu::TextureFormat::Rgba8UnormSrgb;
const PROFONDEUR: wgpu::TextureFormat = wgpu::TextureFormat::Depth32Float;
const ECHANTILLONS: u32 = 4;

impl Rendu {
    pub fn nouveau() -> Result<Self, String> {
        pollster::block_on(Self::nouveau_async())
    }

    async fn nouveau_async() -> Result<Self, String> {
        let instance = wgpu::Instance::new(wgpu::InstanceDescriptor::new_without_display_handle_from_env());
        let adapter = instance
            .request_adapter(&wgpu::RequestAdapterOptions { power_preference: wgpu::PowerPreference::HighPerformance, ..Default::default() })
            .await
            .map_err(|e| format!("aucune carte graphique utilisable : {e}"))?;
        let info = adapter.get_info();
        let (device, queue) = adapter
            .request_device(&wgpu::DeviceDescriptor { label: Some("paddock"), ..Default::default() })
            .await
            .map_err(|e| format!("request_device : {e}"))?;
        let module = device.create_shader_module(wgpu::ShaderModuleDescriptor { label: Some("lots"), source: wgpu::ShaderSource::Wgsl(SHADER.into()) });
        let disposition = device.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
            label: None,
            entries: &[wgpu::BindGroupLayoutEntry {
                binding: 0,
                visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
                ty: wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None },
                count: None,
            }],
        });
        let layout = device.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&disposition)], immediate_size: 0 });
        let attributs = wgpu::vertex_attr_array![0 => Float32x3, 1 => Float32x3, 2 => Float32x4];
        let pipeline = device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
            label: Some("lots"),
            layout: Some(&layout),
            vertex: wgpu::VertexState {
                module: &module,
                entry_point: Some("vs"),
                compilation_options: Default::default(),
                buffers: &[Some(wgpu::VertexBufferLayout { array_stride: std::mem::size_of::<Sommet>() as u64, step_mode: wgpu::VertexStepMode::Vertex, attributes: &attributs })],
            },
            primitive: wgpu::PrimitiveState { cull_mode: Some(wgpu::Face::Back), ..Default::default() },
            depth_stencil: Some(wgpu::DepthStencilState {
                format: PROFONDEUR,
                depth_write_enabled: Some(true),
                depth_compare: Some(wgpu::CompareFunction::Less),
                stencil: Default::default(),
                bias: Default::default(),
            }),
            multisample: wgpu::MultisampleState { count: ECHANTILLONS, ..Default::default() },
            fragment: Some(wgpu::FragmentState {
                module: &module,
                entry_point: Some("fs"),
                compilation_options: Default::default(),
                targets: &[Some(FORMAT.into())],
            }),
            multiview_mask: None,
            cache: None,
        });
        Ok(Self { device, queue, pipeline, disposition, info })
    }

    /// Dessine les lots vus par `camera` dans une image `largeur × hauteur`, renvoie les pixels RGBA et les mesures.
    pub fn image(&self, lots: &[Lot], camera: &Camera, largeur: u32, hauteur: u32) -> Result<(Vec<u8>, Mesures), String> {
        let debut = Instant::now();
        let d = &self.device;
        // Un tampon de sommets et un d'indices par lot : un lot = un appel de dessin, comme un Mesh de three.js.
        let tampons: Vec<(wgpu::Buffer, wgpu::Buffer, u32)> = lots
            .iter()
            .filter(|l| !l.maillage.indices.is_empty())
            .map(|lot| {
                let c = lot.matiere.couleur;
                let m = &lot.maillage;
                let sommets: Vec<Sommet> = (0..m.positions.len())
                    .map(|i| {
                        let v = m.couleurs.get(i).copied().unwrap_or([1.0; 4]);
                        Sommet { position: m.positions[i], normale: m.normales[i], couleur: [v[0] * c[0], v[1] * c[1], v[2] * c[2], v[3] * c[3]] }
                    })
                    .collect();
                let vb = d.create_buffer_init(&wgpu::util::BufferInitDescriptor { label: None, contents: bytemuck::cast_slice(&sommets), usage: wgpu::BufferUsages::VERTEX });
                let ib = d.create_buffer_init(&wgpu::util::BufferInitDescriptor { label: None, contents: bytemuck::cast_slice(&m.indices), usage: wgpu::BufferUsages::INDEX });
                (vb, ib, m.indices.len() as u32)
            })
            .collect();
        let triangles = lots.iter().map(|l| l.maillage.triangles()).sum();

        let proj = perspective(camera.champ_deg.to_radians(), largeur as f32 / hauteur as f32, 1.0, 20_000.0);
        let vue = regarder(camera.oeil, camera.cible, Vec3::Y);
        let globales = Globales { vue_proj: (proj * vue).to_cols_array_2d(), soleil: [0.4, 0.8, 0.3, 0.0] };
        let ub = d.create_buffer_init(&wgpu::util::BufferInitDescriptor { label: None, contents: bytemuck::bytes_of(&globales), usage: wgpu::BufferUsages::UNIFORM });
        let groupe = d.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &self.disposition,
            entries: &[wgpu::BindGroupEntry { binding: 0, resource: ub.as_entire_binding() }],
        });

        let taille = wgpu::Extent3d { width: largeur, height: hauteur, depth_or_array_layers: 1 };
        let texture = |format, echantillons, usage| {
            d.create_texture(&wgpu::TextureDescriptor { label: None, size: taille, mip_level_count: 1, sample_count: echantillons, dimension: wgpu::TextureDimension::D2, format, usage, view_formats: &[], texture_binding_view_dimension: None })
        };
        let multi = texture(FORMAT, ECHANTILLONS, wgpu::TextureUsages::RENDER_ATTACHMENT);
        let finale = texture(FORMAT, 1, wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC);
        let profondeur = texture(PROFONDEUR, ECHANTILLONS, wgpu::TextureUsages::RENDER_ATTACHMENT);
        let (vue_multi, vue_finale, vue_prof) = (multi.create_view(&Default::default()), finale.create_view(&Default::default()), profondeur.create_view(&Default::default()));

        // Lignes de la copie alignées sur 256 octets (contrainte WebGPU).
        let ligne = (largeur * 4).div_ceil(256) * 256;
        let lecture = d.create_buffer(&wgpu::BufferDescriptor { label: None, size: (ligne * hauteur) as u64, usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ, mapped_at_creation: false });
        let ms_preparation = debut.elapsed().as_secs_f64() * 1000.0;

        let debut = Instant::now();
        let mut encodeur = d.create_command_encoder(&Default::default());
        {
            let mut passe = encodeur.begin_render_pass(&wgpu::RenderPassDescriptor {
                label: None,
                color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                    view: &vue_multi,
                    depth_slice: None,
                    resolve_target: Some(&vue_finale),
                    ops: wgpu::Operations { load: wgpu::LoadOp::Clear(wgpu::Color { r: 0.55, g: 0.68, b: 0.82, a: 1.0 }), store: wgpu::StoreOp::Discard },
                })],
                depth_stencil_attachment: Some(wgpu::RenderPassDepthStencilAttachment {
                    view: &vue_prof,
                    depth_ops: Some(wgpu::Operations { load: wgpu::LoadOp::Clear(1.0), store: wgpu::StoreOp::Discard }),
                    stencil_ops: None,
                }),
                timestamp_writes: None,
                occlusion_query_set: None,
                multiview_mask: None,
            });
            passe.set_pipeline(&self.pipeline);
            passe.set_bind_group(0, &groupe, &[]);
            for (vb, ib, n) in &tampons {
                passe.set_vertex_buffer(0, vb.slice(..));
                passe.set_index_buffer(ib.slice(..), wgpu::IndexFormat::Uint32);
                passe.draw_indexed(0..*n, 0, 0..1);
            }
        }
        encodeur.copy_texture_to_buffer(
            wgpu::TexelCopyTextureInfo { texture: &finale, mip_level: 0, origin: wgpu::Origin3d::ZERO, aspect: wgpu::TextureAspect::All },
            wgpu::TexelCopyBufferInfo { buffer: &lecture, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(ligne), rows_per_image: Some(hauteur) } },
            taille,
        );
        self.queue.submit([encodeur.finish()]);
        lecture.map_async(wgpu::MapMode::Read, .., |r| r.expect("lecture de l'image"));
        d.poll(wgpu::PollType::wait_indefinitely()).map_err(|e| format!("poll : {e}"))?;
        let ms_image = debut.elapsed().as_secs_f64() * 1000.0;

        let mut pixels = Vec::with_capacity((largeur * hauteur * 4) as usize);
        {
            let vue = lecture.get_mapped_range(..).map_err(|e| format!("{e:?}"))?;
            for y in 0..hauteur as usize {
                let debut = y * ligne as usize;
                pixels.extend_from_slice(&vue[debut..debut + largeur as usize * 4]);
            }
        }
        lecture.unmap();
        let mesures = Mesures {
            carte: self.info.name.clone(),
            backend: format!("{:?}", self.info.backend),
            appels_de_dessin: tampons.len(),
            triangles,
            ms_preparation,
            ms_image,
        };
        Ok((pixels, mesures))
    }
}

// Matrices écrites à la main (repère main droite, profondeur [0, 1] comme WebGPU) : l'API caméra de glam a changé
// d'une version à l'autre, ces deux fonctions ne dépendent que de `Mat4::from_cols`.
fn perspective(champ: f32, aspect: f32, pres: f32, loin: f32) -> Mat4 {
    let f = 1.0 / (champ / 2.0).tan();
    let r = loin / (pres - loin);
    Mat4::from_cols(
        glam::Vec4::new(f / aspect, 0.0, 0.0, 0.0),
        glam::Vec4::new(0.0, f, 0.0, 0.0),
        glam::Vec4::new(0.0, 0.0, r, -1.0),
        glam::Vec4::new(0.0, 0.0, r * pres, 0.0),
    )
}

fn regarder(oeil: Vec3, cible: Vec3, haut: Vec3) -> Mat4 {
    let f = (cible - oeil).normalize();
    let s = f.cross(haut).normalize();
    let u = s.cross(f);
    Mat4::from_cols(
        glam::Vec4::new(s.x, u.x, -f.x, 0.0),
        glam::Vec4::new(s.y, u.y, -f.y, 0.0),
        glam::Vec4::new(s.z, u.z, -f.z, 0.0),
        glam::Vec4::new(-s.dot(oeil), -u.dot(oeil), f.dot(oeil), 1.0),
    )
}
