// Réduction de moitié (niveaux de détail) : un triangle plein cadre, lecture bilinéaire.
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var lisse: sampler;
struct Sortie { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Sortie {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var s: Sortie;
  s.position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  s.uv = vec2(p.x, 1.0 - p.y);
  return s;
}
@fragment fn fs(s: Sortie) -> @location(0) vec4<f32> { return textureSampleLevel(source, lisse, s.uv, 0.0); }
