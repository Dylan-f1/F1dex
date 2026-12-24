// Passes sans couleur : cartes d'ombre, et cartes de hauteur vues de dessus (pour l'occlusion).
struct Vue { m: mat4x4<f32> }
@group(0) @binding(0) var<uniform> vue: Vue;
struct Matiere { debut: array<vec4<f32>, 4>, cadrage: vec4<f32>, fin: array<vec4<f32>, 5> } // voir scene.wgsl
@group(1) @binding(0) var<uniform> matiere: Matiere;
@group(1) @binding(1) var dessin: texture_2d<f32>;
@group(1) @binding(2) var dessin_net: sampler;
struct Entree {
  @location(0) position: vec3<f32>,
  @location(2) uv: vec2<f32>,
  @location(4) m0: vec4<f32>,
  @location(5) m1: vec4<f32>,
  @location(6) m2: vec4<f32>,
}
struct Sortie { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32>, @location(1) y: f32 }
@vertex fn vs(e: Entree) -> Sortie {
  let l = vec4(e.position, 1.0);
  let p = vec3(dot(e.m0, l), dot(e.m1, l), dot(e.m2, l));
  var s: Sortie;
  s.position = vue.m * vec4(p, 1.0);
  s.uv = e.uv;
  s.y = p.y;
  return s;
}
@fragment fn fs_hauteur(s: Sortie) -> @location(0) vec4<f32> { return vec4(s.y, 0.0, 0.0, 1.0); }
@fragment fn fs_zone(s: Sortie) -> @location(0) vec4<f32> { return vec4(0.0, 1.0, 0.0, 1.0); }
@fragment fn fs_decoupe(s: Sortie) { if (textureSample(dessin, dessin_net, s.uv * matiere.cadrage.xy + matiere.cadrage.zw).a < 0.4) { discard; } }
