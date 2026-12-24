// Ciel peint une fois au chargement : moitié haute, azimut en u (répété), hauteur en v (plus fine à l'horizon).
// Couleurs de lib/ambiance.js. Sert de fond et de reflet (niveaux de détail = rugosité).
struct Ciel { soleil: vec4<f32>, lumiere: vec4<f32>, zenith: vec4<f32>, horizon: vec4<f32>, nuage: vec4<f32>, ombre: vec4<f32>, brume: vec4<f32> }
@group(0) @binding(0) var<uniform> ciel: Ciel; // soleil.w = couverture, lumiere.w = lueur
struct Sortie { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Sortie {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var s: Sortie;
  s.position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  s.uv = vec2(p.x, 1.0 - p.y);
  return s;
}
fn densite(p: vec2<f32>) -> f32 {
  let tord = vec2(fbm(p * 0.6 + 3.0, 512.0, 3, 7u), fbm(p * 0.6 + 9.0, 512.0, 3, 8u));
  let masse = fbm(p * 0.8 + tord * 1.2, 512.0, 3, 9u);
  let detail = fbm(p * 3.2 + tord * 2.0, 512.0, 6, 12u);
  return masse * 0.64 + detail * 0.36;
}
@fragment fn fs(s: Sortie) -> @location(0) vec4<f32> {
  let az = s.uv.x * 6.2831853;
  let el = (1.0 - s.uv.y) * (1.0 - s.uv.y) * 1.5707963;
  let d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el));
  let face = max(0.0, dot(d, ciel.soleil.xyz));
  // Dégradé : plus clair et plus chaud vers l'horizon, halo étroit autour du soleil.
  var c = mix(ciel.horizon.rgb, ciel.zenith.rgb, pow(d.y, 0.48));
  c += ciel.lumiere.rgb * ciel.lumiere.w * (0.22 * pow(face, 8.0) + 0.5 * pow(face, 180.0));
  // Nuages sur un plafond plat, éclairés par comparaison de densité vers le soleil.
  let p = d.xz / (d.y + 0.16) * 2.3 + 40.0;
  let seuil = 1.0 - ciel.soleil.w;
  let n = densite(p);
  let couvert = smoothstep(seuil - 0.02, seuil + 0.16, n);
  if (couvert > 0.0) {
    let vers = normalize(ciel.soleil.xz + vec2(0.0001, 0.0)) * 0.16;
    let devant = densite(p + vers);
    let clarte = clamp(0.62 + (n - devant) * 4.5 - smoothstep(seuil + 0.04, seuil + 0.32, n) * 0.45, 0.0, 1.0);
    var corps = mix(ciel.ombre.rgb, ciel.nuage.rgb * 1.12, clarte);
    corps += ciel.lumiere.rgb * pow(face, 10.0) * 0.35 * (1.0 - couvert * 0.6);
    c = mix(c, corps, couvert * smoothstep(0.02, 0.2, d.y) * 0.96);
  }
  c = mix(ciel.brume.rgb, c, smoothstep(0.0, 0.13, d.y));
  return vec4(sqrt(clamp(c * 0.5, vec3(0.0), vec3(1.0))), 1.0);
}
