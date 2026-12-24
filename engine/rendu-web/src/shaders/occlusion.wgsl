// Part de ciel visible, calculée une fois : pour chaque point du plan, à quatre hauteurs au-dessus du sol, on cherche
// l'horizon dans 16 directions sur la carte des hauteurs de la ville.
struct Plan { origine: vec2<f32>, taille: vec2<f32> }
@group(0) @binding(0) var<uniform> plan: Plan;
@group(0) @binding(1) var haut: texture_2d<f32>;
@group(0) @binding(2) var sol: texture_2d<f32>;
@group(0) @binding(3) var lisse: sampler;
struct Sortie { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Sortie {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var s: Sortie;
  s.position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  s.uv = vec2(p.x, 1.0 - p.y);
  return s;
}
@fragment fn fs(s: Sortie) -> @location(0) vec4<f32> {
  let dessus = textureSampleLevel(haut, lisse, s.uv, 0.0).r;
  let terre = textureSampleLevel(sol, lisse, s.uv, 0.0).r;
  // Sous un toit, la valeur est celle du dessus du toit : le shader de scène traite à part ce qui est couvert.
  let h = max(vec4(terre) + vec4(0.3, 5.0, 14.0, 30.0), vec4(dessus + 0.2));
  var visible = vec4(0.0);
  for (var a = 0; a < 16; a++) {
    let angle = (f32(a) + 0.5) * 0.3926991;
    let dir = vec2(cos(angle), sin(angle));
    var pente = vec4(0.0);
    var r = 1.2;
    for (var k = 0; k < 14; k++) {
      let y = textureSampleLevel(haut, lisse, s.uv + dir * r / plan.taille, 0.0).r;
      pente = max(pente, (vec4(y) - h) / r);
      r *= 1.36;
    }
    visible += 1.0 / (1.0 + pente * pente); // cos² de l'angle d'horizon
  }
  return visible / 16.0;
}
