// Relief d'une matière : normale x, y, rugosité, creux, à partir de ses hauteurs (matieres.wgsl). La tuile se raccorde.
struct Reglage { pas: f32, libre0: f32, libre1: f32, libre2: f32 } // m entre deux points
@group(0) @binding(0) var<uniform> reglage: Reglage;
@group(0) @binding(1) var hauteurs: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4<f32> {
  return vec4(vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
fn h(p: vec2<i32>) -> f32 {
  let t = vec2<i32>(textureDimensions(hauteurs));
  return textureLoad(hauteurs, (p + t) % t, 0).r;
}
@fragment fn fs(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let p = vec2<i32>(position.xy);
  let ici = textureLoad(hauteurs, p, 0).rg;
  let hx = h(p + vec2(1, 0)) - h(p - vec2(1, 0));
  let hy = h(p + vec2(0, 1)) - h(p - vec2(0, 1));
  // y de la normale vers le haut de l'image.
  let n = normalize(vec3(-hx / (2.0 * reglage.pas), hy / (2.0 * reglage.pas), 1.0));
  // Creux : ce qui est plus bas que son voisinage reçoit moins de ciel.
  var plus_haut = 0.0;
  for (var i = 0; i < 8; i++) {
    let a = f32(i) * 0.785398;
    let r = select(3.0, 7.0, (i & 1) == 1);
    plus_haut += max(0.0, h(p + vec2<i32>(round(vec2(cos(a), sin(a)) * r))) - ici.r) / (r * reglage.pas);
  }
  return vec4(n.xy * 0.5 + 0.5, ici.g, clamp(1.0 - plus_haut * 0.22, 0.15, 1.0));
}
