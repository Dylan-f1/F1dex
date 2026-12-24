//! Outils wgpu : création de textures et de tampons (avec le compte de la mémoire), niveaux de détail, matières et ciel
//! fabriqués au chargement. Seulement des passes de rendu, pas de calcul GPU.

use std::cell::Cell;
use wgpu::util::DeviceExt;

/// Matières du tableau : les couches 1 à 15. La couche 0, l'asphalte, a ses propres textures, plus fines.
pub const COUCHES: u32 = 15;
/// Taille d'une tuile de chaque matière, en mètres : donne l'échelle du relief.
const METRES: [f32; COUCHES as usize + 1] = [3.0, 4.0, 4.0, 3.0, 2.4, 3.2, 3.2, 3.2, 1.2, 3.2, 3.0, 2.0, 2.0, 3.0, 3.0, 9.0];
pub const FORMAT_HAUTEUR: wgpu::TextureFormat = wgpu::TextureFormat::Rg16Float;
pub const FORMAT_SOL: wgpu::TextureFormat = wgpu::TextureFormat::R16Float;
pub const FORMAT_OMBRE: wgpu::TextureFormat = wgpu::TextureFormat::Depth16Unorm;
const FORMAT_IMAGE: wgpu::TextureFormat = wgpu::TextureFormat::Rgba8Unorm;
const FORMAT_RELIEF: wgpu::TextureFormat = wgpu::TextureFormat::Rg32Float;

/// À quoi sert la mémoire comptée (rang dans `Gpu::octets`).
#[derive(Clone, Copy)]
pub enum Genre {
    Matieres,
    Ombres,
    Cartes,
    Images,
    Maillages,
    Ecran,
}

const BRUIT: &str = include_str!("shaders/bruit.wgsl");

pub struct Gpu {
    pub device: wgpu::Device,
    pub queue: wgpu::Queue,
    /// Octets de textures et de tampons créés par ce module, par `Genre`.
    pub octets: Cell<[u64; 6]>,
    pub genre: Cell<Genre>,
    fabrique: Fabrique,
    pub lisse: wgpu::Sampler,
}

/// Programmes « plein cadre », qui peignent matières, ciel et cartes une fois.
pub struct Fabrique {
    mips: wgpu::RenderPipeline,
    relief: wgpu::RenderPipeline,
    couches: Vec<wgpu::RenderPipeline>,
    ciel: wgpu::RenderPipeline,
    occlusion: wgpu::RenderPipeline,
    couverture: wgpu::RenderPipeline,
}

impl Fabrique {
    pub fn nouvelle(d: &wgpu::Device) -> Self {
        let matieres = module(d, "matieres", &format!("{BRUIT}{}", include_str!("shaders/matieres.wgsl")));
        Self {
            mips: pipeline_plein_cadre(d, "mips", include_str!("shaders/mips.wgsl"), &[FORMAT_IMAGE]),
            relief: pipeline_plein_cadre(d, "relief", include_str!("shaders/relief.wgsl"), &[FORMAT_IMAGE]),
            couches: (0..=COUCHES).map(|c| pipeline_variante(d, &matieres, &[("COUCHE", f64::from(c))], &[FORMAT_IMAGE, FORMAT_RELIEF])).collect(),
            ciel: pipeline_plein_cadre(d, "ciel", &format!("{BRUIT}{}", include_str!("shaders/ciel.wgsl")), &[FORMAT_IMAGE]),
            occlusion: pipeline_plein_cadre(d, "occlusion", include_str!("shaders/occlusion.wgsl"), &[FORMAT_IMAGE]),
            couverture: pipeline_plein_cadre(d, "couverture", include_str!("shaders/couverture.wgsl"), &[FORMAT_HAUTEUR]),
        }
    }
}

/// Une passe « plein cadre » : ce qu'elle lit et où elle écrit.
pub struct Passe<'a> {
    pub pipeline: &'a wgpu::RenderPipeline,
    pub entrees: &'a [wgpu::BindingResource<'a>],
    pub cibles: &'a [&'a wgpu::TextureView],
}

impl Gpu {
    pub fn nouveau(device: wgpu::Device, queue: wgpu::Queue) -> Self {
        let fabrique = Fabrique::nouvelle(&device);
        let lisse = device.create_sampler(&wgpu::SamplerDescriptor {
            mag_filter: wgpu::FilterMode::Linear,
            min_filter: wgpu::FilterMode::Linear,
            mipmap_filter: wgpu::MipmapFilterMode::Linear,
            ..Default::default()
        });
        Self { device, queue, octets: Cell::default(), genre: Cell::new(Genre::Matieres), fabrique, lisse }
    }

    fn compter(&self, octets: u64) {
        let mut comptes = self.octets.get();
        comptes[self.genre.get() as usize] += octets;
        self.octets.set(comptes);
    }

    pub fn tampon(&self, contenu: &[u8], usage: wgpu::BufferUsages) -> wgpu::Buffer {
        self.compter(contenu.len() as u64);
        self.device.create_buffer_init(&wgpu::util::BufferInitDescriptor { label: None, contents: contenu, usage: usage | wgpu::BufferUsages::COPY_DST })
    }

    pub fn texture(&self, format: wgpu::TextureFormat, taille: [u32; 3], niveaux: u32, echantillons: u32, usage: wgpu::TextureUsages) -> wgpu::Texture {
        let points = u64::from(taille[0]) * u64::from(taille[1]) * u64::from(taille[2]) * u64::from(echantillons);
        let octets = points * u64::from(format.block_copy_size(None).unwrap_or(4));
        self.compter(if niveaux > 1 { octets * 4 / 3 } else { octets });
        self.device.create_texture(&wgpu::TextureDescriptor {
            label: None,
            size: wgpu::Extent3d { width: taille[0], height: taille[1], depth_or_array_layers: taille[2] },
            mip_level_count: niveaux,
            sample_count: echantillons,
            dimension: wgpu::TextureDimension::D2,
            format,
            usage,
            view_formats: &[],
            texture_binding_view_dimension: None,
        })
    }

    pub fn plein_cadre(&self, encodeur: &mut wgpu::CommandEncoder, p: &Passe) {
        let entrees: Vec<_> = p.entrees.iter().enumerate().map(|(i, r)| wgpu::BindGroupEntry { binding: i as u32, resource: r.clone() }).collect();
        let groupe = (!entrees.is_empty()).then(|| self.device.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: &p.pipeline.get_bind_group_layout(0), entries: &entrees }));
        let attaches: Vec<_> = p.cibles.iter().map(|c| Some(attache(c, None, wgpu::LoadOp::Clear(wgpu::Color::BLACK)))).collect();
        let mut passe = encodeur.begin_render_pass(&wgpu::RenderPassDescriptor { color_attachments: &attaches, ..Default::default() });
        passe.set_pipeline(p.pipeline);
        if let Some(groupe) = &groupe {
            passe.set_bind_group(0, groupe, &[]);
        }
        passe.draw(0..3, 0..1);
    }

    /// Remplit les niveaux de détail d'une texture 2D Rgba8Unorm à partir du premier.
    pub fn reduire(&self, encodeur: &mut wgpu::CommandEncoder, texture: &wgpu::Texture) {
        for niveau in 1..texture.mip_level_count() {
            let vue = |n| texture.create_view(&wgpu::TextureViewDescriptor { base_mip_level: n, mip_level_count: Some(1), ..Default::default() });
            let (source, cible) = (vue(niveau - 1), vue(niveau));
            let entrees = [wgpu::BindingResource::TextureView(&source), wgpu::BindingResource::Sampler(&self.lisse)];
            self.plein_cadre(encodeur, &Passe { pipeline: &self.fabrique.mips, entrees: &entrees, cibles: &[&cible] });
        }
    }

    /// Texture venue du jeu (pixels RGBA, première ligne en haut).
    pub fn image(&self, largeur: u32, hauteur: u32, pixels: &[u8]) -> wgpu::Texture {
        let niveaux = 32 - largeur.max(hauteur).leading_zeros();
        let usage = wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::COPY_DST | wgpu::TextureUsages::RENDER_ATTACHMENT;
        let texture = self.texture(wgpu::TextureFormat::Rgba8Unorm, [largeur, hauteur, 1], niveaux, 1, usage);
        self.repeindre(&texture, pixels);
        texture
    }

    /// Remplace les pixels d'une texture créée par `image`.
    pub fn repeindre(&self, texture: &wgpu::Texture, pixels: &[u8]) {
        let (largeur, hauteur) = (texture.width(), texture.height());
        self.queue.write_texture(
            texture.as_image_copy(),
            pixels,
            wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(largeur * 4), rows_per_image: Some(hauteur) },
            wgpu::Extent3d { width: largeur, height: hauteur, depth_or_array_layers: 1 },
        );
        let mut encodeur = self.device.create_command_encoder(&Default::default());
        self.reduire(&mut encodeur, texture);
        self.queue.submit([encodeur.finish()]);
    }

    /// Les seize matières, peintes par la carte graphique : [couleur + masque, relief + rugosité + creux], d'abord l'asphalte
    /// (`taille_route`, vu de tout près), puis le tableau des quinze autres (`taille`).
    pub fn matieres(&self, taille_route: u32, taille: u32) -> [wgpu::Texture; 4] {
        let [a, b] = self.peindre_couches(taille_route, 0..1);
        let [c, d] = self.peindre_couches(taille, 1..COUCHES + 1);
        [a, b, c, d]
    }

    fn peindre_couches(&self, taille: u32, couches: std::ops::Range<u32>) -> [wgpu::Texture; 2] {
        let (format, format_hauteur) = (FORMAT_IMAGE, FORMAT_RELIEF);
        let premiere = couches.start;
        let niveaux = 32 - taille.leading_zeros();
        // La couche 14 (bruits) n'a pas de relief, la 15 (vagues) n'a pas de couleur : le relief de la 15 prend la place de la 14.
        let etages = (couches.end - premiere).min(COUCHES - 1);
        let tableau = || self.texture(format, [taille, taille, etages], niveaux, 1, wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::COPY_DST);
        let sortie = [tableau(), tableau()];
        // Chaque couche passe par des textures simples, puis est copiée à sa place dans le tableau.
        let avant = self.octets.get();
        let usage = wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC;
        let essai = [0, 1].map(|_| self.texture(format, [taille, taille, 1], niveaux, 1, usage));
        let hauteurs = self.texture(format_hauteur, [taille, taille, 1], 1, 1, wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::RENDER_ATTACHMENT);
        let vue_hauteurs = hauteurs.create_view(&Default::default());
        for couche in couches {
            let metres = METRES[couche as usize];
            let uniforme = self.tampon(bytemuck::cast_slice(&[metres / taille as f32, 0.0, 0.0, 0.0]), wgpu::BufferUsages::UNIFORM);
            let mut encodeur = self.device.create_command_encoder(&Default::default());
            let vues = [0, 1].map(|i| essai[i].create_view(&wgpu::TextureViewDescriptor { mip_level_count: Some(1), ..Default::default() }));
            self.plein_cadre(&mut encodeur, &Passe { pipeline: &self.fabrique.couches[couche as usize], entrees: &[], cibles: &[&vues[0], &vue_hauteurs] });
            let entrees = [uniforme.as_entire_binding(), wgpu::BindingResource::TextureView(&vue_hauteurs)];
            self.plein_cadre(&mut encodeur, &Passe { pipeline: &self.fabrique.relief, entrees: &entrees, cibles: &[&vues[1]] });
            for (rang, (source, cible)) in essai.iter().zip(&sortie).enumerate() {
                if (couche, rang) == (14, 1) || (couche, rang) == (15, 0) {
                    continue;
                }
                self.reduire(&mut encodeur, source);
                for niveau in 0..niveaux {
                    let cote = (taille >> niveau).max(1);
                    encodeur.copy_texture_to_texture(
                        wgpu::TexelCopyTextureInfo { texture: source, mip_level: niveau, origin: wgpu::Origin3d::ZERO, aspect: wgpu::TextureAspect::All },
                        wgpu::TexelCopyTextureInfo { texture: cible, mip_level: niveau, origin: wgpu::Origin3d { x: 0, y: 0, z: (couche - premiere).min(etages - 1) }, aspect: wgpu::TextureAspect::All },
                        wgpu::Extent3d { width: cote, height: cote, depth_or_array_layers: 1 },
                    );
                }
            }
            self.queue.submit([encodeur.finish()]);
        }
        essai.iter().chain([&hauteurs]).for_each(wgpu::Texture::destroy);
        self.octets.set(avant);
        sortie
    }

    /// Ciel peint une fois ; `reglage` : 28 nombres (structure Ciel de shaders/ciel.wgsl).
    pub fn ciel(&self, reglage: &[f32], taille: [u32; 2]) -> wgpu::Texture {
        let format = wgpu::TextureFormat::Rgba8Unorm;
        let texture = self.texture(format, [taille[0], taille[1], 1], 9, 1, wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::RENDER_ATTACHMENT);
        let uniforme = self.tampon(bytemuck::cast_slice(reglage), wgpu::BufferUsages::UNIFORM);
        let vue = texture.create_view(&wgpu::TextureViewDescriptor { mip_level_count: Some(1), ..Default::default() });
        let mut encodeur = self.device.create_command_encoder(&Default::default());
        self.plein_cadre(&mut encodeur, &Passe { pipeline: &self.fabrique.ciel, entrees: &[uniforme.as_entire_binding()], cibles: &[&vue] });
        self.reduire(&mut encodeur, &texture);
        self.queue.submit([encodeur.finish()]);
        texture
    }

    /// Ce qui couvre (shaders/couverture.wgsl), à partir de la carte des hauteurs de la ville, à la même taille.
    pub fn couverture(&self, hauts: &wgpu::TextureView, taille: u32) -> wgpu::Texture {
        let texture = self.texture(FORMAT_HAUTEUR, [taille, taille, 1], 1, 1, wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::RENDER_ATTACHMENT);
        let mut encodeur = self.device.create_command_encoder(&Default::default());
        self.plein_cadre(&mut encodeur, &Passe { pipeline: &self.fabrique.couverture, entrees: &[wgpu::BindingResource::TextureView(hauts)], cibles: &[&texture.create_view(&Default::default())] });
        self.queue.submit([encodeur.finish()]);
        texture
    }

    /// Part de ciel visible à quatre hauteurs (shaders/occlusion.wgsl), à partir des deux cartes de hauteurs.
    pub fn occlusion(&self, plan: [f32; 4], hauts: &wgpu::TextureView, sols: &wgpu::TextureView, taille: u32) -> wgpu::Texture {
        let format = wgpu::TextureFormat::Rgba8Unorm;
        let texture = self.texture(format, [taille, taille, 1], 1, 1, wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::RENDER_ATTACHMENT);
        let uniforme = self.tampon(bytemuck::cast_slice(&plan), wgpu::BufferUsages::UNIFORM);
        let vue = texture.create_view(&Default::default());
        let mut encodeur = self.device.create_command_encoder(&Default::default());
        let entrees = [
            uniforme.as_entire_binding(),
            wgpu::BindingResource::TextureView(hauts),
            wgpu::BindingResource::TextureView(sols),
            wgpu::BindingResource::Sampler(&self.lisse),
        ];
        self.plein_cadre(&mut encodeur, &Passe { pipeline: &self.fabrique.occlusion, entrees: &entrees, cibles: &[&vue] });
        self.queue.submit([encodeur.finish()]);
        texture
    }
}

pub fn attache<'a>(vue: &'a wgpu::TextureView, resolution: Option<&'a wgpu::TextureView>, load: wgpu::LoadOp<wgpu::Color>) -> wgpu::RenderPassColorAttachment<'a> {
    // Avec anticrénelage, seule l'image résolue est gardée.
    let store = if resolution.is_some() { wgpu::StoreOp::Discard } else { wgpu::StoreOp::Store };
    wgpu::RenderPassColorAttachment { view: vue, depth_slice: None, resolve_target: resolution, ops: wgpu::Operations { load, store } }
}

fn module(device: &wgpu::Device, nom: &str, source: &str) -> wgpu::ShaderModule {
    device.create_shader_module(wgpu::ShaderModuleDescriptor { label: Some(nom), source: wgpu::ShaderSource::Wgsl(source.into()) })
}

fn pipeline_plein_cadre(device: &wgpu::Device, nom: &str, source: &str, cibles: &[wgpu::TextureFormat]) -> wgpu::RenderPipeline {
    pipeline_variante(device, &module(device, nom, source), &[], cibles)
}

fn pipeline_variante(device: &wgpu::Device, module: &wgpu::ShaderModule, constantes: &[(&str, f64)], cibles: &[wgpu::TextureFormat]) -> wgpu::RenderPipeline {
    let cibles: Vec<_> = cibles.iter().map(|f| Some((*f).into())).collect();
    let options = wgpu::PipelineCompilationOptions { constants: constantes, ..Default::default() };
    device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
        label: None,
        layout: None,
        vertex: wgpu::VertexState { module, entry_point: Some("vs"), compilation_options: options.clone(), buffers: &[] },
        primitive: Default::default(),
        depth_stencil: None,
        multisample: Default::default(),
        fragment: Some(wgpu::FragmentState { module, entry_point: Some("fs"), compilation_options: options, targets: &cibles }),
        multiview_mask: None,
        cache: None,
    })
}
