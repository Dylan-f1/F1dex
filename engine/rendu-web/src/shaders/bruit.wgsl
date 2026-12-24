// Hasards et bruits périodiques (les matières se raccordent sans couture). `hachage` existe aussi en Rust
// (src/immeubles.rs) : les balcons posés en géométrie doivent tomber sur les portes-fenêtres dessinées ici.
fn hachage(x: u32, y: u32) -> u32 {
  var h = x * 374761393u + y * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return h ^ (h >> 16u);
}
fn alea(x: u32, y: u32) -> f32 { return f32(hachage(x, y) & 0xffffu) / 65535.0; }
fn alea2(p: vec2<f32>, g: u32) -> f32 { return alea(u32(i32(p.x) + 4096), u32(i32(p.y) + 4096) + g * 7919u); }
fn repli(p: vec2<f32>, per: f32) -> vec2<f32> { return p - floor(p / per) * per; }
fn bruit(p: vec2<f32>, per: f32, g: u32) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = alea2(repli(i, per), g);
  let b = alea2(repli(i + vec2(1.0, 0.0), per), g);
  let c = alea2(repli(i + vec2(0.0, 1.0), per), g);
  let d = alea2(repli(i + vec2(1.0, 1.0), per), g);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
fn fbm(p0: vec2<f32>, per0: f32, octaves: i32, g: u32) -> f32 {
  var p = p0; var per = per0; var somme = 0.0; var poids = 0.5; var total = 0.0;
  for (var o = 0; o < octaves; o++) {
    somme += bruit(p, per, g + u32(o)) * poids;
    total += poids;
    p *= 2.0; per *= 2.0; poids *= 0.5;
  }
  return somme / total;
}
// Cellules (cailloux, galets) : x = distance au plus proche, y = écart au second, z = hasard de la cellule.
fn cellules(p: vec2<f32>, per: f32, g: u32) -> vec3<f32> {
  let i = floor(p);
  let f = p - i;
  var d1 = 8.0; var d2 = 8.0; var id = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o = vec2<f32>(f32(x), f32(y));
    let c = repli(i + o, per);
    let d = length(o + vec2(alea2(c, g), alea2(c, g + 1u)) * 0.8 + 0.1 - f);
    if (d < d1) { d2 = d1; d1 = d; id = alea2(c, g + 2u); } else if (d < d2) { d2 = d; }
  } }
  return vec3(d1, d2 - d1, id);
}
