// Ce qui couvre vraiment : hauteurs de la ville vues de dessus, chaque point ramené au plus bas de ses voisins. Sans cela, au
// ras d'un mur, la lecture entre deux points mélange le toit et la rue : le mur se croyait sous un toit, par pointes
// régulières ; un mât, un tronc ou le portique de départ faisaient de même au sol. Le tunnel garde ses hauteurs exactes.
@group(0) @binding(0) var hauts: texture_2d<f32>; // r : dessus de la ville, g : zone du tunnel
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4<f32> {
  return vec4(vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let p = vec2<i32>(position.xy);
  let bord = vec2<i32>(textureDimensions(hauts)) - 1;
  let ici = textureLoad(hauts, p, 0).rg;
  if (ici.g > 0.5) { return vec4(ici, 0.0, 1.0); }
  var bas = ici.r;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    bas = min(bas, textureLoad(hauts, clamp(p + vec2(x, y), vec2(0), bord), 0).r);
  } }
  return vec4(bas, 0.0, 0.0, 1.0);
}
