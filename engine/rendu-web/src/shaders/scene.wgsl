// Dessin de la scène : un seul module, une variante compilée par classe de matière (constante CLASSE).
override CLASSE: u32 = 0u;
override DECOUPE: bool = false; // bords en transparence (feuillage, grillage, ferronnerie)
const SIMPLE = 0u; const ROUTE = 1u; const SOL = 2u; const VIBREUR = 3u; const GLISSIERE = 4u; const MUR = 5u;
const FACADE = 6u; const REZ = 7u; const TOIT = 8u; const VOITURE = 9u; const NU = 10u; const EAU = 11u; const FER = 12u; const HALO = 15u;

struct Image {
  vue_proj: mat4x4<f32>,
  ombre_loin: mat4x4<f32>,
  ombre_pres: mat4x4<f32>,
  ombre_auto: mat4x4<f32>,
  inverse: mat4x4<f32>,       // vue × projection inverse, sans la position (rayons du ciel)
  oeil: vec4<f32>,            // w : temps (s)
  soleil: vec4<f32>,          // vers le soleil ; w : exposition
  lumiere: vec4<f32>,         // couleur × force du soleil ; w : disque visible dans le ciel
  ciel_haut: vec4<f32>,       // lumière d'ambiance venant du haut
  ciel_bas: vec4<f32>,        // et de l'horizon
  rebond: vec4<f32>,          // lumière renvoyée par les façades et le sol au soleil
  lampes: vec4<f32>,          // lumière sous la voûte du tunnel
  brume: vec4<f32>,           // couleur ; w : densité
  plan: vec4<f32>,            // origine et taille (m) des cartes vues de dessus
  texel: vec4<f32>,           // taille d'un point des trois cartes d'ombre (en uv) ; w : en hauteur pour la première
  essai: vec4<f32>,           // variantes à départager (lib/rendu-essais.js) : usure, piste, façades ; 0 : aucune
  bord_ombre: vec4<f32>,      // largeur du bord des ombres, de près et de loin (1 : net) ; z : lumière gardée dans l'ombre
}
fn essai_usure() -> u32 { return u32(image.essai.x); }
fn essai_piste() -> u32 { return u32(image.essai.y); }
fn essai_facades() -> u32 { return u32(image.essai.z); }
fn gris(c: vec3<f32>) -> f32 { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
@group(0) @binding(0) var<uniform> image: Image;
@group(0) @binding(1) var carte_loin: texture_depth_2d;
@group(0) @binding(2) var carte_pres: texture_depth_2d;
@group(0) @binding(3) var carte_auto: texture_depth_2d;
@group(0) @binding(4) var compare: sampler_comparison;
@group(0) @binding(5) var occlusion: texture_2d<f32>;
@group(0) @binding(6) var hauts: texture_2d<f32>;   // r : ce qui couvre (couverture.wgsl), g : zone du tunnel
@group(0) @binding(7) var sols: texture_2d<f32>;
@group(0) @binding(8) var ciel: texture_2d<f32>;
@group(0) @binding(9) var couches: texture_2d_array<f32>;
@group(0) @binding(10) var reliefs: texture_2d_array<f32>;
@group(0) @binding(11) var net: sampler;            // répété, anisotrope
@group(0) @binding(12) var lisse: sampler;          // bord fixe
@group(0) @binding(13) var tour: sampler;           // ciel : répété en azimut

@group(0) @binding(14) var route_couleur: texture_2d<f32>; // l'asphalte, plus fin que les autres matières
@group(0) @binding(15) var route_relief: texture_2d<f32>;

struct Matiere {
  couleur: vec4<f32>,         // w : opacité
  emission: vec4<f32>,        // w : seuil de découpe
  reglage: vec4<f32>,         // rugosité, métal, rang de décalage, couche (-1 : aucune)
  options: vec4<f32>,         // x : 1 = uv du maillage, 0 = repère monde ; y : m par unité d'uv ; z : texture présente ; w : 1 = u et v échangés
  livree: array<vec4<f32>, 4>, // hors voiture : [0] répétition et décalage du dessin, [1] ceux de la lueur
  boite_min: vec4<f32>,
  boite_taille: vec4<f32>,
}
@group(1) @binding(0) var<uniform> matiere: Matiere;
@group(1) @binding(1) var dessin: texture_2d<f32>;
@group(1) @binding(2) var dessin_net: sampler;
@group(1) @binding(3) var lueur: texture_2d<f32>;    // ce qui brille (fenêtres de nuit) ; blanc : toute la surface
fn cadrer(uv: vec2<f32>, c: vec4<f32>) -> vec2<f32> { return uv * c.xy + c.zw; }

struct Entree {
  @location(0) position: vec3<f32>,
  @location(1) normale: vec4<f32>,
  @location(2) uv: vec2<f32>,
  @location(3) couleur: vec4<f32>,
  @location(4) m0: vec4<f32>,
  @location(5) m1: vec4<f32>,
  @location(6) m2: vec4<f32>,
  @location(7) teinte: vec4<f32>,
}
struct Sortie {
  @builtin(position) position: vec4<f32>,
  @location(0) p: vec3<f32>,
  @location(1) n: vec3<f32>,
  @location(2) uv: vec2<f32>,
  @location(3) couleur: vec3<f32>,
  @location(4) local: vec3<f32>,
  @location(5) surface: vec2<f32>,                     // rugosité, métal (matières réunies)
  @location(6) @interpolate(flat, either) graine: u32, // identité de la façade
}
@vertex fn vs(e: Entree) -> Sortie {
  let l = vec4(e.position, 1.0);
  let p = vec3(dot(e.m0, l), dot(e.m1, l), dot(e.m2, l));
  let n = e.normale.xyz;
  var s: Sortie;
  var c = image.vue_proj * vec4(p, 1.0);
  c.z *= 1.0 + matiere.reglage.z * 0.00003; // profondeur inversée : multiplier rapproche
  if (CLASSE == NU && matiere.reglage.z < 0.0) { c.z = c.w * 0.0000001; } // montagnes : derrière tout, devant le ciel
  if (CLASSE == HALO) { // disque face à l'œil, en mètres : la même taille à l'écran qu'un THREE.Points
    let m = transpose(image.vue_proj);
    let centre = image.vue_proj * vec4(e.m0.w, e.m1.w, e.m2.w, 1.0);
    c = centre + vec4(e.position.x * length(m[0].xyz) / length(m[1].xyz), e.position.y, 0.0, 0.0);
  }
  s.position = c;
  s.p = select(p, vec3(e.m0.w, e.m1.w, e.m2.w), CLASSE == HALO);
  s.n = vec3(dot(cross(e.m1.xyz, e.m2.xyz), n), dot(cross(e.m2.xyz, e.m0.xyz), n), dot(cross(e.m0.xyz, e.m1.xyz), n));
  s.uv = e.uv;
  s.couleur = e.couleur.rgb * e.couleur.rgb * 2.0 * e.teinte.rgb;
  s.local = e.position;
  s.surface = vec2(max(e.normale.w, 0.0), e.couleur.a);
  s.graine = u32(round(e.couleur.a * 255.0)) + u32(round(max(e.normale.w, 0.0) * 127.0)) * 256u + u32(e.teinte.w);
  return s;
}

// --- Outils
struct Surface { c: vec3<f32>, n: vec3<f32>, rugosite: f32, metal: f32, creux: f32, soleil: f32, emission: vec3<f32>, alpha: f32 }
// Les tableaux commencent à la couche 1 : la 0 est l'asphalte (route_a, route_relief) ; le relief de la 15 est à la place de la 14.
fn couche_a(uv: vec2<f32>, i: i32) -> vec4<f32> { let t = textureSample(couches, net, uv, i - 1); return vec4(t.rgb * t.rgb, t.a); }
fn couche_n(uv: vec2<f32>, i: i32) -> vec4<f32> { return textureSample(reliefs, net, uv, min(i, 14) - 1); }
fn route_a(uv: vec2<f32>) -> vec4<f32> { let t = textureSample(route_couleur, net, uv); return vec4(t.rgb * t.rgb, t.a); }
fn bruits(p: vec2<f32>) -> vec4<f32> { return textureSample(couches, net, p, 13); } // valeurs brutes, 0-1
fn incliner(t: vec3<f32>, b: vec3<f32>, n: vec3<f32>, r: vec4<f32>, force: f32) -> vec3<f32> {
  let q = (r.xy * 2.0 - 1.0) * force;
  return normalize(t * q.x + b * q.y + n);
}
// Repère tangent d'un maillage à uv (dérivées à l'écran).
fn repere(p: vec3<f32>, n: vec3<f32>, uv: vec2<f32>) -> mat3x3<f32> {
  let p1 = dpdx(p); let p2 = dpdy(p); let u1 = dpdx(uv); let u2 = dpdy(uv);
  let a = cross(p2, n); let b = cross(n, p1);
  let t = a * u1.x + b * u2.x;
  let q = a * u1.y + b * u2.y;
  let m = inverseSqrt(max(max(dot(t, t), dot(q, q)), 1e-12));
  return mat3x3(t * m, q * m, n);
}
fn rayure(x: f32, l: f32) -> f32 { let f = fwidth(x); return 1.0 - smoothstep(l - f * 0.5, l + f, abs(x)); }

// --- Lumière
fn pcf(carte: texture_depth_2d, uv: vec2<f32>, z: f32, t: vec2<f32>) -> f32 {
  var s = textureSampleCompareLevel(carte, compare, uv + vec2(-0.6, -1.3) * t, z);
  s += textureSampleCompareLevel(carte, compare, uv + vec2(1.3, -0.6) * t, z);
  s += textureSampleCompareLevel(carte, compare, uv + vec2(0.6, 1.3) * t, z);
  s += textureSampleCompareLevel(carte, compare, uv + vec2(-1.3, 0.6) * t, z);
  return s * 0.25;
}
// Bord large : seize lectures régulières au lieu de quatre (à l'essai seulement).
fn pcf_large(carte: texture_depth_2d, uv: vec2<f32>, z: f32, t: vec2<f32>, large: f32) -> f32 {
  if (large <= 1.0) { return pcf(carte, uv, z, t); }
  var s = 0.0;
  for (var i = 0; i < 16; i += 1) {
    s += textureSampleCompareLevel(carte, compare, uv + (vec2(f32(i % 4), f32(i / 4)) - 1.5) * t * large * 0.8, z);
  }
  return s / 16.0;
}
fn dans(m: mat4x4<f32>, p: vec3<f32>) -> vec3<f32> {
  let c = m * vec4(p, 1.0);
  return vec3(c.x * 0.5 + 0.5, 0.5 - c.y * 0.5, c.z);
}
fn ombre(p: vec3<f32>, n: vec3<f32>) -> f32 {
  let pres = dans(image.ombre_pres, p + n * 0.09);
  let bord = max(abs(pres.x - 0.5), abs(pres.y - 0.5));
  var s = 1.0;
  if (bord < 0.49 && pres.z < 1.0) { s = pcf_large(carte_pres, pres.xy, pres.z, image.texel.yy, image.bord_ombre.x); }
  else {
    let loin = dans(image.ombre_loin, p + n * 0.35);
    if (max(abs(loin.x - 0.5), abs(loin.y - 0.5)) < 0.498) { s = pcf_large(carte_loin, loin.xy, loin.z, image.texel.xw, image.bord_ombre.y); }
  }
  let a = dans(image.ombre_auto, p + n * 0.02);
  if (max(abs(a.x - 0.5), abs(a.y - 0.5)) < 0.495 && a.z < 1.0) { s = min(s, pcf_large(carte_auto, a.xy, a.z, image.texel.zz, image.bord_ombre.x)); }
  return s;
}
struct Milieu { ciel: f32, couvert: f32, tunnel: f32, sol: f32 } // part de ciel, sous un toit, dans le tunnel, hauteur sur le sol
fn milieu(p: vec3<f32>, n: vec3<f32>) -> Milieu {
  let uv = (p.xz + n.xz * 1.5 - image.plan.xy) / image.plan.zw;
  var m: Milieu;
  let terre = textureSampleLevel(sols, lisse, uv, 0.0).r;
  let h = p.y + max(n.y, 0.0) * 0.3 - terre;
  m.sol = h;
  let v = textureSampleLevel(occlusion, lisse, uv, 0.0);
  var c = mix(v.x, v.y, smoothstep(0.3, 5.0, h));
  c = mix(c, v.z, smoothstep(5.0, 14.0, h));
  c = mix(c, v.w, smoothstep(14.0, 30.0, h));
  let dessus = textureSampleLevel(hauts, lisse, uv, 0.0);
  m.couvert = smoothstep(0.9, 2.6, dessus.r - p.y);
  m.tunnel = dessus.g * m.couvert;
  m.ciel = c * (1.0 - 0.85 * m.couvert);
  return m;
}
fn ambiance(n: vec3<f32>, m: Milieu) -> vec3<f32> {
  let haut = mix(image.ciel_bas.rgb, image.ciel_haut.rgb, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
  let sol = image.rebond.rgb * (0.65 - 0.35 * n.y);
  let cours = image.rebond.rgb * (1.0 - m.ciel) * (1.0 - 0.8 * m.couvert) * 1.15; // façades d'en face
  let dehors = haut * m.ciel * (0.62 + 0.38 * n.y) + sol * (0.35 + 0.4 * m.ciel) * (1.0 - 0.75 * m.couvert) + cours;
  // Sous la voûte : la lumière du jeu à cet endroit (TUNNEL.dark), qui vient du haut ; le plafond n'en reçoit presque pas.
  return mix(dehors, image.lampes.rgb * (0.55 + 0.47 * n.y), m.tunnel);
}
fn voir_ciel(d: vec3<f32>, niveau: f32) -> vec3<f32> {
  let u = atan2(d.z, d.x) * 0.15915494;
  let v = 1.0 - sqrt(clamp(asin(clamp(d.y, 0.0, 1.0)) * 0.63661977, 0.0, 1.0));
  let t = textureSampleLevel(ciel, tour, vec2(u, v), niveau).rgb;
  return t * t * 2.0;
}
// Ce que reflète une surface : le ciel, et la rue (façades d'en face) là où la ville le cache.
fn reflet(d: vec3<f32>, rugosite: f32, m: Milieu) -> vec3<f32> {
  let masque = smoothstep(-0.02, 0.1 + 0.35 * rugosite, d.y - (1.0 - m.ciel) * 0.95 + 0.12);
  let rue = mix(image.rebond.rgb * 0.75 * (1.0 - 0.8 * m.couvert), image.lampes.rgb * 0.4, m.tunnel);
  return mix(rue, voir_ciel(normalize(vec3(d.x, abs(d.y), d.z)), rugosite * 7.0 + 0.5), masque);
}
fn eclairer(s: Surface, p: vec3<f32>, ng: vec3<f32>, v: vec3<f32>, m: Milieu) -> vec3<f32> {
  let l = image.soleil.xyz;
  let nl = dot(s.n, l);
  var direct = vec3(0.0);
  let f0 = mix(vec3(0.04), s.c, s.metal);
  let diffus = s.c * (1.0 - s.metal);
  let nv = max(dot(s.n, v), 0.02);
  let a = max(s.rugosite * s.rugosite, 0.004);
  if (nl > 0.0 && dot(ng, l) > -0.15) {
    let jour = mix(image.bord_ombre.z, 1.0, ombre(p, ng)) * s.soleil * smoothstep(0.0, 0.08, dot(ng, l) + 0.04);
    let h = normalize(l + v);
    let nh = max(dot(s.n, h), 0.0);
    let a2 = a * a;
    let d = nh * nh * (a2 - 1.0) + 1.0;
    let g = 0.5 / (mix(2.0 * nl * nv, nl + nv, a) + 0.0001);
    let f = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0);
    direct = (diffus + min(a2 / (d * d) * 0.318 * g, 40.0) * f * 3.14) * nl * jour * image.lumiere.rgb;
  }
  let r = reflect(-v, s.n);
  // Approximation analytique du BRDF d'environnement (Karis).
  let q = s.rugosite * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  let k = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y;
  let env = f0 * (-1.04 * k + q.z) + (1.04 * k + q.w);
  let indirect = diffus * ambiance(s.n, m) * s.creux + reflet(r, s.rugosite, m) * env * mix(s.creux, 1.0, 0.3) * (0.35 + 0.65 * m.ciel);
  return direct + indirect + s.emission;
}
fn voile(c: vec3<f32>, p: vec3<f32>, v: vec3<f32>) -> vec3<f32> {
  let d = length(image.oeil.xyz - p);
  let haut = exp(-max(p.y - 10.0, 0.0) * 0.004);
  let f = 1.0 - exp(-pow(d * image.brume.w, 1.25) * haut);
  let face = max(0.0, dot(-v, image.soleil.xyz));
  let teinte = image.brume.rgb + image.lumiere.rgb * 0.07 * pow(face, 6.0);
  return mix(c, teinte, f);
}
// AgX (Troy Sobotka), approximation polynomiale, puis un peu de contraste et de couleur.
fn tons(c0: vec3<f32>) -> vec3<f32> {
  let entree = mat3x3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let sortie = mat3x3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  var c = entree * max(c0 * image.soleil.w, vec3(0.0));
  c = clamp((log2(max(c, vec3(1e-6))) + 12.47393) / 16.5, vec3(0.0), vec3(1.0));
  let c2 = c * c; let c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = pow(max(c, vec3(0.0)), vec3(1.18));
  let lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = lum + (c - lum) * 1.34;
  return clamp(sortie * c, vec3(0.0), vec3(1.0)); // déjà en valeurs d'écran (sRGB)
}
fn finir(c: vec3<f32>, alpha: f32, ecran: vec2<f32>) -> vec4<f32> {
  let grain = fract(52.9829189 * fract(dot(ecran, vec2(0.06711056, 0.00583715)))) - 0.5;
  return vec4(tons(c) + grain / 255.0, alpha);
}

// --- Matières
fn surface_vide() -> Surface {
  return Surface(vec3(0.5), vec3(0.0, 1.0, 0.0), 0.9, 0.0, 1.0, 1.0, vec3(0.0), 1.0);
}
// Salissure au pied des murs : éclaboussures et humidité.
fn pied(c: vec3<f32>, h: f32, b: f32) -> vec3<f32> {
  let s = smoothstep(1.3, 0.0, h + (b - 0.5) * 1.4);
  return c * mix(vec3(1.0), vec3(0.56, 0.54, 0.5), s * 0.75);
}

fn route(e: Sortie, n: vec3<f32>) -> Surface {
  var s = surface_vide();
  let q = e.uv * matiere.options.y;              // m : écart à l'axe, abscisse
  let t = route_a(vec2(q.x, -q.y) / 3.0);
  let r = textureSample(route_relief, net, vec2(q.x, -q.y) / 3.0);
  let b = bruits(q / vec2(19.0, 47.0));
  let g = bruits(q / 7.3 + 0.37);
  let large = route_a(vec2(q.y, q.x) / 13.7);
  let k = repere(e.p, n, e.uv);
  var c = t.rgb * (0.55 + 0.5 * b.x + 0.35 * g.y) * mix(0.85, 1.15, large.a) * 0.92;
  var rug = r.z - 0.04 * g.x;
  // Reprises : de longs rectangles d'enrobé d'un autre âge, joint de bitume autour.
  let bande = floor(q.y / 31.0);
  let hb = alea(u32(i32(bande) + 900), 3u);
  let hc = alea(u32(i32(bande) + 900), 4u);
  let demi = vec2(1.1 + hc * 1.6, 4.0 + hb * 9.0);
  let centre = vec2((hb - 0.5) * 7.0, (bande + 0.5) * 31.0);
  let dr = max(abs(q.x - centre.x) - demi.x, abs(q.y - centre.y) - demi.y) + (g.z - 0.5) * 0.05;
  if (hc > 0.35) {
    let dedans = 1.0 - smoothstep(-0.02, 0.02, dr);
    c = mix(c, c * mix(0.66, 1.2, hb), dedans);
    c = mix(c, vec3(0.022), rayure(dr, 0.022) * 0.85);
    rug = mix(rug, 0.6, rayure(dr, 0.022) * 0.8);
  }
  // Joint de pose au milieu, et fissures colmatées au bitume.
  let joint = rayure(q.x - 0.6 + (b.y - 0.5) * 0.3, 0.014) * smoothstep(0.35, 0.5, b.z + 0.1);
  let serpent = rayure((b.y - 0.5) * 6.0 + (g.x - 0.5) * 0.35, 0.02) * smoothstep(0.6, 0.66, b.x) * step(0.4, alea(u32(i32(floor(q.y / 47.0)) + 900), 5u));
  let bitume = max(joint, serpent);
  c = mix(c, vec3(0.018), bitume * 0.8);
  rug = mix(rug, 0.5, bitume);
  // Gomme (couleur des sommets) : plus sombre, plus lisse ; traces de freinage en long.
  let gomme = clamp((1.0 - e.couleur.r) * 1.7, 0.0, 1.0);
  let trace = bruits(vec2(q.x / 1.9, q.y / 260.0)).z;
  c *= mix(vec3(1.0), vec3(0.50, 0.50, 0.52), gomme * (0.55 + 0.9 * (trace - 0.2)));
  c *= 1.0 - 0.28 * smoothstep(0.58, 0.72, trace) * (0.35 + gomme);
  rug -= gomme * 0.2;
  // Poussière claire au bord, gouttes d'huile.
  c = mix(c, vec3(0.2, 0.185, 0.16), smoothstep(3.6, 6.2, abs(q.x)) * (0.12 + 0.4 * smoothstep(0.45, 0.7, g.y)));
  c *= 1.0 - 0.35 * smoothstep(0.66, 0.74, g.x);
  var relief = 1.0;
  switch (essai_piste()) {
    case 1u: { // enrobé récent (Sainte-Dévote, Beau Rivage) : sombre, neutre, grain fin
      c = mix(vec3(gris(c)), vec3(0.075), 0.35) * vec3(0.56, 0.565, 0.58); rug = max(rug, 0.8); relief = 0.8; s.soleil = 0.55;
    }
    case 2u: { // Bakou et Monaco vus de la voiture : gris moyen, un peu chaud, peu contrasté
      c = mix(vec3(gris(c)), vec3(0.1), 0.2) * vec3(0.9, 0.87, 0.82); rug = max(rug, 0.8); s.soleil = 0.72;
    }
    case 3u: { // vieux bitume (la Piscine) : granulats clairs, creux noirs, gomme bien marquée
      let gros = route_a(vec2(q.x, -q.y) / 7.4 + 0.31);
      let contraste = clamp(gris(gros.rgb) / 0.11, 0.35, 2.4);
      c = gris(c) * vec3(0.98, 0.96, 0.92) * mix(1.0, contraste, 0.75) * (1.0 - 0.45 * gomme); rug = max(rug, 0.8); relief = 1.5; s.soleil = 0.85;
    }
    default: {}
  }
  s.c = c; s.rugosite = clamp(rug, 0.3, 1.0); s.creux = r.a;
  s.n = incliner(k[0], k[1], n, r, relief);
  return s;
}
fn sol(e: Sortie, n: vec3<f32>, m: Milieu) -> Surface {
  var s = surface_vide();
  let i = i32(matiere.reglage.w);
  let q = e.p.xz;
  let taille = select(3.0, 4.0, i == 1);
  let t = couche_a(q / taille, i);
  let r = couche_n(q / taille, i);
  let b = bruits(q / 61.0);
  let g = bruits(q / 9.1 + 0.2);
  var c = t.rgb * e.couleur * (0.62 + 0.55 * b.x + 0.3 * g.y);
  if (i == 1) {
    // Rues entre les immeubles : taches d'huile, reprises au ciment, caniveaux humides au pied des murs.
    c *= 0.74;
    c = mix(c, vec3(0.23, 0.225, 0.21), smoothstep(0.56, 0.6, b.y) * 0.65);
    c *= 1.0 - 0.45 * smoothstep(0.6, 0.72, g.x) * smoothstep(0.4, 0.6, b.z);
    c *= mix(0.62, 1.0, smoothstep(0.28, 0.52, m.ciel + (g.z - 0.5) * 0.2));
  }
  s.c = c; s.rugosite = r.z; s.creux = r.a;
  s.n = normalize(n + (vec3(1.0, 0.0, 0.0) * (r.x * 2.0 - 1.0) - vec3(0.0, 0.0, 1.0) * (r.y * 2.0 - 1.0)) * 1.1);
  return s;
}
fn vibreur(e: Sortie, n: vec3<f32>) -> Surface {
  var s = surface_vide();
  let q = e.uv * 2.0;
  let t = couche_a(q / 2.0, 11);
  let r = couche_n(q / 2.0, 11);
  let f = couche_a(q / 3.0, 10);
  let b = bruits(q / vec2(23.0, 5.0));
  let k = repere(e.p, n, e.uv);
  // Peinture au rouleau sur béton : elle part là où les pneus passent, la gomme la noircit en long.
  var usure = clamp(t.a + smoothstep(0.5, 0.72, b.x + (1.0 - q.y) * 0.12) * 0.75, 0.0, 1.0);
  let etat = essai_usure();
  if (etat == 1u) { usure *= 0.12; }
  if (etat == 2u) { usure *= 0.55; }
  if (etat == 3u) { usure = clamp(usure + 0.25 + 0.6 * smoothstep(0.35, 0.6, b.y), 0.0, 0.94); }
  var c = mix(e.couleur * t.rgb * 0.84, f.rgb * 0.72, usure);
  var gomme = smoothstep(0.46, 0.8, bruits(vec2(q.x / 40.0, q.y / 1.3)).y) * 0.75;
  if (etat == 1u) { gomme *= 0.12; }
  if (etat == 2u) { gomme = clamp(smoothstep(0.3, 0.62, bruits(vec2(q.x / 40.0, q.y / 1.3)).y) * 0.95, 0.0, 0.9); }
  c = mix(c, vec3(0.035), gomme);
  c *= 1.0 - 0.5 * rayure(fract(q.x / 2.0 + 0.5) - 0.5, 0.006);
  s.c = c; s.rugosite = mix(0.5, 0.88, usure); s.creux = r.a;
  s.n = incliner(k[0], k[1], n, r, 1.0);
  return s;
}
// Glissière : trois lisses en W superposées (photos de Beau Rivage et Massenet), peinture rouge et blanche (choix de
// Dylan), boulons, éclats, traces de pneus.
fn glissiere(e: Sortie, n: vec3<f32>, m: Milieu) -> Surface {
  var s = surface_vide();
  let q = e.uv * 2.0;
  let t = couche_a(q / 2.0, 11);
  let b = bruits(q / vec2(31.0, 6.0));
  let g = bruits(q / vec2(5.0, 1.7));
  let k = repere(e.p, n, e.uv);
  let lisse_h = 0.33;
  let y = fract(q.y / lisse_h) * lisse_h;
  let phase = y * 38.08; // deux ondes par lisse
  let fin = clamp(fwidth(q.y) * 22.0, 0.0, 1.0);
  let pente = sin(phase) * 1.35 * (1.0 - fin);
  let fente = 1.0 - smoothstep(0.004, 0.016 + fwidth(q.y), min(y, lisse_h - y));
  let raccord = fract(q.x / 4.0) * 4.0;
  let bout = rayure(raccord - 2.0, 0.006);
  let boulon_p = vec2(abs(abs(raccord - 2.0) - 0.12), abs(y - lisse_h * 0.5));
  let boulon = 1.0 - smoothstep(0.011, 0.017 + fwidth(q.x), length(boulon_p));
  let poteau = 1.0 - smoothstep(0.05, 0.12, abs(raccord));
  var c = e.couleur * t.rgb * 0.94;
  let etat = essai_usure();
  var eclat = clamp(t.a * smoothstep(0.5, 0.72, g.y + 0.12 * b.x) + smoothstep(0.66, 0.74, g.x) * 0.5, 0.0, 1.0);
  if (etat == 1u) { eclat *= 0.08; }
  if (etat == 2u) { eclat *= 0.6; }
  if (etat == 3u) { eclat = max(eclat, 0.93 * smoothstep(0.62, 0.5, g.x * 0.5 + b.y * 0.5)); } // galvanisé, restes de peinture
  c = mix(c, select(vec3(0.33, 0.34, 0.35), vec3(0.46, 0.455, 0.44), etat == 3u) * (0.7 + 0.5 * g.y), eclat);
  c = mix(c, vec3(0.2, 0.09, 0.04), boulon * 0.35 + eclat * smoothstep(0.5, 0.7, g.z) * 0.35);
  // Traces noires de pneus et de carrosserie à mi-hauteur.
  var frotte = smoothstep(0.5, 0.72, bruits(vec2(q.x / 27.0, q.y / 1.1)).x) * smoothstep(1.0, 0.65, m.sol) * smoothstep(0.05, 0.3, m.sol);
  if (etat == 1u) { frotte *= 0.1; }
  if (etat == 2u) { frotte = smoothstep(0.32, 0.55, bruits(vec2(q.x / 34.0, q.y / 1.6)).x) * smoothstep(0.95, 0.7, m.sol) * smoothstep(0.12, 0.3, m.sol) * 1.25; }
  c = mix(c, vec3(0.03), frotte * 0.72);
  c *= (1.0 - 0.8 * fente) * (1.0 - 0.55 * bout) * (1.0 - 0.12 * poteau);
  c = pied(c, m.sol * 1.6, b.y);
  s.c = c;
  s.metal = eclat * select(0.35, 0.12, etat == 3u);
  s.rugosite = mix(0.46, 0.4, eclat) + 0.25 * b.z;
  s.creux = mix(0.6 + 0.4 * cos(phase), 0.72, fin) * (1.0 - 0.5 * fente);
  s.n = normalize(k[1] * pente + n + k[0] * boulon * 0.4);
  return s;
}
fn mur(e: Sortie, n: vec3<f32>, m: Milieu) -> Surface {
  var s = surface_vide();
  let i = i32(matiere.reglage.w);
  let taille = select(select(3.0, 4.0, i == 2), 2.0, i == 11);
  var uv: vec2<f32>; var tx: vec3<f32>; var ty: vec3<f32>;
  if (matiere.options.x > 0.5) {
    let q = select(e.uv, e.uv.yx, matiere.options.w > 0.5);
    let k = repere(e.p, n, q);
    uv = q * matiere.options.y / taille; tx = k[0]; ty = k[1];
  } else if (abs(n.y) > 0.75) {
    uv = vec2(e.p.x, -e.p.z) / taille; tx = vec3(1.0, 0.0, 0.0); ty = vec3(0.0, 0.0, -1.0);
  } else {
    tx = normalize(vec3(n.z, 0.0, -n.x)); ty = normalize(cross(n, tx));
    uv = vec2(dot(e.p, tx), e.p.y) / taille;
  }
  let ui = vec2(uv.x, -uv.y);
  let t = couche_a(ui, i);
  let r = couche_n(ui, i);
  let w = uv * taille;
  let b = bruits(w / vec2(23.0, 31.0));
  let coule = bruits(vec2(w.x / 5.0, w.y / 70.0));
  var c = t.rgb * e.couleur * (0.72 + 0.5 * b.x);
  if (i == 3) { c *= 1.12; }
  if (i == 10) { c *= 1.75; } // le béton de la couche est gris moyen, la couleur du mur donne le ton
  if (abs(n.y) < 0.5) {
    c *= 1.0 - 0.36 * smoothstep(0.52, 0.72, coule.x) * smoothstep(0.35, 0.55, b.y);
    c = pied(c, m.sol, b.z);
  } else if (n.y > 0.5) { c *= 0.7 + 0.45 * b.y; }
  let force = select(1.0, 0.6, i == 11);
  s.c = c;
  s.metal = e.surface.y;
  s.rugosite = clamp(r.z * (e.surface.x * 1.06), 0.12, 1.0);
  s.creux = r.a;
  s.n = incliner(tx, ty, n, r, force);
  return s;
}
fn toit(e: Sortie, n: vec3<f32>) -> Surface {
  var s = surface_vide();
  let tx = normalize(vec3(n.z, 0.0, -n.x) + vec3(0.00001, 0.0, 0.0));
  let ty = cross(n, tx);
  let uv = vec2(dot(e.p, tx), dot(e.p, ty)) / 2.4;
  let t = couche_a(vec2(uv.x, -uv.y), 4);
  let r = couche_n(vec2(uv.x, -uv.y), 4);
  let b = bruits(uv / 5.0);
  s.c = t.rgb * e.couleur * 1.7 * (0.65 + 0.6 * b.x);
  s.rugosite = r.z; s.creux = r.a;
  s.n = incliner(tx, ty, n, r, 0.9);
  return s;
}
// Doit rester égal à `genre_travee` de src/immeubles.rs.
fn genre_travee(graine: u32, colonne: u32, etage: u32) -> u32 {
  let h = hachage(graine, 977u);
  let x = graine * 32u + colonne;
  if (graine != 0u) {
    let balcons = h % 4u;
    if (balcons == 1u && (colonne + h / 16u) % 2u == 0u) { return 2u; }
    if (balcons == 2u && (etage + h / 16u) % 3u == 0u) { return 2u; }
    if (balcons == 3u && hachage(x, etage) % 5u == 0u) { return 2u; }
  }
  if (hachage(x, etage + 31u) % 100u < 17u) { return 1u; }
  return 0u;
}
fn volets(g: u32) -> vec3<f32> {
  switch (hachage(g, 5u) % 6u) {
    case 0u: { return vec3(0.13, 0.19, 0.165); }
    case 1u: { return vec3(0.19, 0.25, 0.31); }
    case 2u: { return vec3(0.2, 0.125, 0.08); }
    case 3u: { return vec3(0.58, 0.56, 0.51); }
    case 4u: { return vec3(0.3, 0.37, 0.31); }
    default: { return vec3(0.36, 0.34, 0.3); }
  }
}
// Variantes des façades : teinte du mur, des volets, et store de toile (couleur ; w : sa part).
fn teinte_mur(c: vec3<f32>) -> vec3<f32> {
  let l = gris(c);
  switch (essai_facades()) {
    case 1u: { return mix(c, max(l, 0.42) * vec3(1.14, 1.05, 0.88), 0.78); }
    case 2u: { return max(l + (c - l) * 1.55, vec3(0.02)); }
    case 3u: { return mix(c, max(l, 0.4) * vec3(1.12, 1.02, 0.82), 0.55); }
    default: { return c; }
  }
}
fn teinte_volet(c: vec3<f32>, graine: u32) -> vec3<f32> {
  switch (essai_facades()) {
    case 1u: { return mix(vec3(gris(c)), vec3(0.5, 0.49, 0.45), 0.7); }
    case 2u: {
      switch (hachage(graine, 5u) % 4u) {
        case 0u: { return vec3(0.05, 0.115, 0.08); }
        case 1u: { return vec3(0.085, 0.14, 0.19); }
        case 2u: { return vec3(0.19, 0.075, 0.05); }
        default: { return vec3(0.15, 0.22, 0.185); }
      }
    }
    default: { return c; }
  }
}
fn toile(graine: u32) -> vec3<f32> {
  switch (hachage(graine, 71u) % 4u) {
    case 0u: { return vec3(0.05, 0.14, 0.33); }   // bleu des immeubles du départ
    case 1u: { return vec3(0.4, 0.13, 0.07); }
    case 2u: { return vec3(0.62, 0.55, 0.42); }
    default: { return vec3(0.075, 0.15, 0.115); }
  }
}
fn poser_store(s0: Surface, f: vec2<f32>, demi: f32, bas: f32, haut: f32, graine: u32, n: vec3<f32>, large: f32) -> Surface {
  var s = s0;
  let x = abs(f.x - 0.5) - demi;
  let feston = bas + 0.012 * abs(sin(f.x * 75.0));
  let dedans = (1.0 - smoothstep(-large, large, x)) * smoothstep(feston - large, feston + large, f.y) * (1.0 - smoothstep(haut - large, haut + large, f.y));
  let sous = (1.0 - smoothstep(-0.01, 0.03, x)) * smoothstep(bas - 0.2, bas, f.y) * step(f.y, bas);
  s.c *= 1.0 - 0.55 * sous;
  let t = toile(graine) * mix(0.72, 1.08, (f.y - bas) / (haut - bas)) * select(1.0, 0.62, f.y < bas + 0.03);
  s.c = mix(s.c, t, dedans); s.n = normalize(mix(s.n, n + vec3(0.0, 0.7, 0.0), dedans));
  s.rugosite = mix(s.rugosite, 0.95, dedans); s.creux = mix(s.creux, 1.0, dedans); s.soleil = mix(s.soleil, 1.0, dedans);
  s.metal *= 1.0 - dedans; s.emission *= 1.0 - dedans;
  return s;
}
fn facade(e: Sortie, n: vec3<f32>, v: vec3<f32>, m: Milieu) -> Surface {
  var s = surface_vide();
  if (abs(n.y) > 0.5) { // dessus des pâtés lointains : terrasse
    s.c = e.couleur * 0.55; s.n = n; return s;
  }
  let cellule = floor(e.uv);
  let f = e.uv - cellule;
  let g = genre_travee(e.graine, u32(max(cellule.x, 0.0)), u32(max(cellule.y, 0.0)));
  let x = e.graine * 32u + u32(max(cellule.x, 0.0));
  let tx = normalize(vec3(n.z, 0.0, -n.x));
  let ty = vec3(0.0, 1.0, 0.0);
  let dx = dpdx(e.uv); let dy = dpdy(e.uv);
  let ui = vec2(f.x, 1.0 - f.y);
  let i = 4 + i32(g); // couches 5 à 7
  let t0 = textureSampleGrad(couches, net, ui, i, vec2(dx.x, -dx.y), vec2(dy.x, -dy.y));
  let r = textureSampleGrad(reliefs, net, ui, i, vec2(dx.x, -dx.y), vec2(dy.x, -dy.y));
  let t = vec4(t0.rgb * t0.rgb, t0.a);
  let w = e.uv * 3.2;
  let b = bruits(w / vec2(29.0, 41.0) + f32(e.graine % 17u) * 0.13);
  let coule = bruits(vec2(w.x / 6.0, w.y / 90.0) + f32(e.graine % 13u) * 0.21);
  var enduit = teinte_mur(e.couleur) * (0.7 + 0.5 * b.x) * (1.0 - 0.3 * smoothstep(0.5, 0.7, coule.x));
  // Enduit parti par plaques sur quelques immeubles.
  let age = alea(e.graine, 21u);
  enduit = mix(enduit, vec3(0.42, 0.38, 0.32), smoothstep(0.66, 0.68, b.y + (age - 0.6) * 0.16) * 0.55);
  let bois = teinte_volet(volets(e.graine), e.graine) * (0.75 + 0.4 * alea(x, u32(max(cellule.y, 0.0)) + 77u));
  s.c = t.rgb * mix(enduit, bois * 1.5, t.a);
  s.rugosite = r.z; s.creux = r.a;
  s.n = incliner(tx, ty, n, r, 1.0);
  // Fenêtre en creux : on suit le regard jusqu'au plan de la vitre, reculée dans le mur.
  if (g != 1u) {
    let centre = select(vec2(0.5, 0.484375), vec2(0.5, 0.4), g == 2u);
    let demi = select(vec2(0.175, 0.296875), vec2(0.1875, 0.375), g == 2u);
    let dedans = abs(f - centre) - demi;
    let large = max(max(abs(dx.x), abs(dy.x)), max(abs(dx.y), abs(dy.y)));
    let bord = max(dedans.x, dedans.y);
    let part = 1.0 - smoothstep(-large * 0.5 - 0.001, large * 0.5 + 0.001, bord);
    if (part > 0.0) {
      let prof = 0.24 / 3.2;
      let vl = vec3(dot(v, tx), v.y, max(dot(v, n), 0.08));
      let au_fond = f - vl.xy / vl.z * prof;
      let ecart = abs(au_fond - centre) - demi;
      var o = surface_vide();
      if (max(ecart.x, ecart.y) > 0.0 && large < 0.06) {
        // Tableau : on voit le côté du mur.
        let k = clamp(1.0 - max(ecart.x, ecart.y) / prof, 0.0, 1.0);
        o.c = enduit * 0.82; o.creux = 0.35 + 0.4 * k;
        if (ecart.x > ecart.y) { o.n = tx * -sign(au_fond.x - centre.x); } else { o.n = ty * -sign(au_fond.y - centre.y); }
        o.soleil = 0.9;
      } else {
        let q = clamp((au_fond - centre) / demi * 0.5 + 0.5, vec2(0.0), vec2(1.0));
        let qi = vec2(q.x, 1.0 - q.y);
        let ech = 0.5 / demi;
        let verre0 = textureSampleGrad(couches, net, qi, 7, vec2(dx.x, -dx.y) * ech, vec2(dy.x, -dy.y) * ech);
        let hv = alea(x, u32(max(cellule.y, 0.0)) + 133u);
        o.c = verre0.rgb * verre0.rgb * mix(0.35, 1.25, hv);
        o.c = mix(o.c, vec3(dot(o.c, vec3(0.333))) * vec3(0.8, 0.76, 0.68), 1.0 - verre0.a);
        o.rugosite = mix(0.55, 0.05, verre0.a);
        let biais = (vec2(alea(x, 9u), alea(x, u32(max(cellule.y, 0.0)) + 9u)) - 0.5) * 0.035 + (b.zw - 0.5) * 0.03;
        o.n = normalize(n + tx * biais.x + ty * biais.y);
        // Ombre du linteau et du tableau sur la vitre.
        let l = vec3(dot(image.soleil.xyz, tx), image.soleil.y, max(dot(image.soleil.xyz, n), 0.02));
        let sortie = abs(au_fond + l.xy / l.z * prof - centre) - demi;
        o.soleil = 1.0 - smoothstep(-0.012, 0.012, max(sortie.x, sortie.y));
        let coin = min(demi.x - abs(au_fond.x - centre.x), demi.y - (au_fond.y - centre.y));
        o.creux = 0.45 + 0.55 * smoothstep(0.0, 0.12, coin);
      }
      s.c = mix(s.c, o.c, part); s.n = normalize(mix(s.n, o.n, part)); s.rugosite = mix(s.rugosite, o.rugosite, part);
      s.creux = mix(s.creux, o.creux, part); s.soleil = mix(1.0, o.soleil, part);
    }
    if (essai_facades() == 3u && hachage(e.graine, 91u) % 3u != 0u && hachage(x, u32(max(cellule.y, 0.0)) + 41u) % 5u < 3u) {
      s = poser_store(s, f, 0.24, 0.6, 0.83, e.graine, n, large * 0.5 + 0.001);
    }
  }
  return s;
}
// Rez-de-chaussée : arcades de pierre, vitrines, portes et rideaux de fer en retrait d'un demi-mètre.
fn dans_arc(q: vec2<f32>) -> f32 { // distance signée à l'ouverture (unités de travée)
  let x = q.x - 0.5;
  if (q.y < 0.54) { return abs(x) - 0.335; }
  return length(vec2(x, q.y - 0.54)) - 0.335;
}
fn rez(e: Sortie, n: vec3<f32>, v: vec3<f32>, m: Milieu) -> Surface {
  var s = surface_vide();
  if (abs(n.y) > 0.5) { s.c = e.couleur * 0.5; s.n = n; return s; }
  let cellule = floor(e.uv);
  let f = e.uv - cellule;
  let x = e.graine * 32u + u32(max(cellule.x, 0.0));
  let tx = normalize(vec3(n.z, 0.0, -n.x));
  let ty = vec3(0.0, 1.0, 0.0);
  let dx = dpdx(e.uv); let dy = dpdy(e.uv);
  let t = couche_a(vec2(e.uv.x, -e.uv.y), 9);
  let r = couche_n(vec2(e.uv.x, -e.uv.y), 9);
  let b = bruits(e.uv * 3.2 / 27.0 + f32(e.graine % 17u) * 0.13);
  let clair = mix(teinte_mur(e.couleur), vec3(0.74, 0.69, 0.6), select(0.45, 0.2, essai_facades() == 2u));
  s.c = pied(t.rgb * clair * (0.72 + 0.5 * b.x), m.sol, b.y);
  s.rugosite = r.z; s.creux = r.a; s.n = incliner(tx, ty, n, r, 1.0);
  if (cellule.y < 0.0) { return s; }
  let large = max(max(abs(dx.x), abs(dy.x)), max(abs(dx.y), abs(dy.y)));
  let d = dans_arc(f);
  // Arc de claveaux en légère saillie.
  let claveau = (1.0 - smoothstep(0.075 - large, 0.075 + large, d)) * smoothstep(-large, large, d);
  let angle = atan2(f.y - 0.54, f.x - 0.5);
  let joint = select(0.0, rayure(fract(angle * 3.5) - 0.5, 0.03), f.y > 0.54);
  s.c = mix(s.c, clair * 0.92 * (1.0 - 0.5 * joint), claveau * 0.8);
  let part = 1.0 - smoothstep(-large * 0.5 - 0.001, large * 0.5 + 0.001, d);
  if (part > 0.0) {
    let prof = 0.5 / 3.2;
    let vl = vec3(dot(v, tx), v.y, max(dot(v, n), 0.1));
    let q = f - vl.xy / vl.z * prof;
    var o = surface_vide();
    let h = hachage(x, 55u) % 8u;
    if (dans_arc(q) > 0.0 && large < 0.08) {
      o.c = clair * 0.62; o.creux = 0.3;
      o.n = normalize(mix(tx * -sign(q.x - 0.5), -ty, step(0.6, q.y)));
      o.soleil = 0.8;
    } else {
      let p = vec2((q.x - 0.165) / 0.67, q.y); // 0-1 en travers
      let l = vec3(dot(image.soleil.xyz, tx), image.soleil.y, max(dot(image.soleil.xyz, n), 0.02));
      o.soleil = 1.0 - smoothstep(-0.015, 0.015, dans_arc(q + l.xy / l.z * prof));
      o.n = n;
      o.creux = 0.42 + 0.3 * smoothstep(0.0, 0.2, -dans_arc(q));
      if (h == 0u) { // rideau de fer
        let lame = fract(q.y * 40.0);
        o.c = vec3(0.3, 0.31, 0.32) * (0.55 + 0.45 * lame) * (0.7 + 0.5 * b.y); o.rugosite = 0.55; o.metal = 0.4;
      } else if (h == 1u) { // porte cochère à deux vantaux
        let panneau = max(rayure(p.x - 0.5, 0.012), rayure(abs(p.x - 0.5) - 0.25, 0.15) * rayure(fract(q.y * 4.0) - 0.5, 0.36));
        o.c = volets(e.graine + 3u) * (0.5 + 0.35 * panneau); o.rugosite = 0.5;
      } else { // vitrine : châssis sombre, soubassement, intérieur éclairé
        let montant = max(max(rayure(p.x - 0.34, 0.016), rayure(p.x - 0.66, 0.016)), max(rayure(q.y - 0.6, 0.014), step(q.y, 0.13)));
        let chassis = select(vec3(0.03, 0.034, 0.036), volets(e.graine + 9u) * 0.6, h > 4u);
        let fond = vec3(0.16, 0.115, 0.07) * (0.25 + 1.3 * alea(x, 61u)) * (0.4 + 0.8 * b.z) * smoothstep(0.05, 0.5, q.y);
        o.c = mix(vec3(0.03), chassis, montant);
        o.emission = fond * (1.0 - montant) * 0.28;
        o.rugosite = mix(0.05, 0.45, montant);
      }
    }
    s.c = mix(s.c, o.c, part); s.n = normalize(mix(s.n, o.n, part)); s.rugosite = mix(s.rugosite, o.rugosite, part);
    s.creux = mix(s.creux, o.creux, part); s.soleil = mix(1.0, o.soleil, part); s.emission = o.emission * part; s.metal = o.metal * part;
    if (essai_facades() == 3u && h >= 2u) { s = poser_store(s, f, 0.37, 0.6, 0.9, e.graine, n, large * 0.5 + 0.001); }
  }
  return s;
}
// Garde-corps de balcon : barreaux, main courante, volutes. uv : mètres le long, 0-1 en hauteur.
fn fer(e: Sortie, n: vec3<f32>) -> Surface {
  var s = surface_vide();
  let pas = 0.115;
  let x = (fract(e.uv.x / pas) - 0.5) * pas;
  let l = fwidth(e.uv.x);
  let y = e.uv.y;
  let ly = fwidth(y);
  let flou = clamp(l / pas * 1.6 - 0.35, 0.0, 1.0);
  let barreau = 1.0 - smoothstep(0.009 - l * 0.5, 0.009 + l, abs(x));
  let volute = 1.0 - smoothstep(0.1 - l / pas, 0.1 + l / pas, abs(length(vec2(x / pas, (fract(y * 3.0) - 0.5) * 2.4)) - 0.42));
  var a = mix(max(barreau, volute * step(0.3, y) * step(y, 0.67) * 0.9), 0.3, flou);
  a = max(a, 1.0 - smoothstep(0.035, 0.045 + ly, abs(y - 0.97)));
  a = max(a, 1.0 - smoothstep(0.02, 0.03 + ly, abs(y - 0.06)));
  s.alpha = a; s.c = vec3(0.022, 0.024, 0.026); s.rugosite = 0.45; s.n = n;
  if (essai_facades() == 2u) { // jardinières de géraniums sur une partie des garde-corps
    let b = bruits(vec2(e.uv.x / 1.1, y / 1.6));
    let bac = step(0.42, alea(u32(i32(floor(e.uv.x / 1.6)) + 900) + e.graine, 17u)) * (1.0 - smoothstep(0.42, 0.5, y + (b.x - 0.5) * 0.7));
    s.c = mix(s.c, mix(vec3(0.05, 0.12, 0.03), vec3(0.42, 0.035, 0.05), smoothstep(0.52, 0.56, b.y)), bac);
    s.alpha = max(s.alpha, bac); s.rugosite = mix(s.rugosite, 0.9, bac);
  }
  return s;
}
fn eau(e: Sortie, n: vec3<f32>, v: vec3<f32>) -> Surface {
  var s = surface_vide();
  let t = image.oeil.w;
  let d = length(image.oeil.xyz - e.p);
  let a = couche_n(e.p.xz / 9.0 + vec2(t * 0.02, t * 0.013), 15);
  let b = couche_n(e.p.zx / 23.0 + vec2(-t * 0.011, t * 0.016), 15);
  let g = bruits(e.p.xz / 160.0 + t * 0.001);
  let q = ((a.xy - 0.5) * 0.5 + (b.xy - 0.5) * 0.8) * (0.4 + 0.9 * g.x) / (1.0 + d * 0.004);
  s.n = normalize(vec3(q.x, 1.0, q.y));
  s.c = mix(vec3(0.008, 0.05, 0.062), vec3(0.012, 0.085, 0.09), g.y);
  s.rugosite = clamp(0.1 + d * 0.0004, 0.1, 0.35);
  return s;
}
// Livrée : les mêmes zones que LIVERY_FRAGMENT_GLSL de components/use-car-scene.js.
fn arete(limite: f32, x: f32) -> f32 { let l = fwidth(x) + 0.00001; return smoothstep(limite - l, limite + l, x); }
fn voiture(e: Sortie, n: vec3<f32>) -> Surface {
  var s = surface_vide();
  let t0 = textureSample(dessin, dessin_net, e.uv);
  var c = pow(t0.rgb, vec3(2.2));
  let lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  let maxi = max(c.r, max(c.g, c.b)); let mini = min(c.r, min(c.g, c.b));
  let sat = select(0.0, (maxi - mini) / max(maxi, 0.0001), maxi > 0.0001);
  let masque = smoothstep(0.09, 0.13, lum) * (1.0 - smoothstep(0.35, 0.6, sat));
  let q = (e.local - matiere.boite_min.xyz) / matiere.boite_taille.xyz;
  let lat = abs(q.x - 0.5) * 2.0;
  let aile_av = arete(0.81, q.z) * (1.0 - arete(0.31, q.y)) * max(arete(0.17, lat), 1.0 - arete(0.17, q.y));
  let aile_ar = (1.0 - arete(0.15, q.z)) * arete(0.43, q.y);
  let roue_av = vec2((q.z - 0.77) / 0.11, (q.y - 0.31) / 0.23);
  let roue_ar = vec2((q.z - 0.135) / 0.12, (q.y - 0.31) / 0.23);
  let roue = (1.0 - smoothstep(0.85, 1.0, min(length(roue_av), length(roue_ar)))) * smoothstep(0.45, 0.55, lat);
  let aile = max(aile_av, aile_ar) * (1.0 - roue);
  let nez = arete(0.935, q.z) * (1.0 - arete(0.27, q.y)) * (1.0 - arete(0.15, lat));
  let flanc = arete(0.74, lat) * (1.0 - arete(0.14, q.y)) * arete(0.26, q.z) * (1.0 - arete(0.65, q.z));
  let dos = (1.0 - arete(0.06, lat)) * arete(0.51, q.y) * arete(0.29, q.z) * (1.0 - arete(0.61, q.z));
  let embleme = (1.0 - arete(1.0, length(vec2((q.z - 0.47) / 0.065, (q.y - 0.36) / 0.11)))) * arete(0.3, lat);
  let marques = arete(0.86, q.z) * (1.0 - arete(0.935, q.z)) * (1.0 - arete(0.1, lat)) * arete(0.24, q.y);
  let couvre = max(embleme, marques);
  var zone = matiere.livree[0].rgb;
  zone = mix(zone, matiere.livree[1].rgb, aile);
  zone = mix(zone, matiere.livree[2].rgb, max(nez, flanc));
  zone = mix(zone, matiere.livree[3].rgb, dos);
  let peint = max(max(masque * (1.0 - roue), aile * smoothstep(0.025, 0.05, lum)), couvre);
  c = mix(c, zone * mix(0.8 + 0.4 * lum, 1.0, couvre), peint);
  s.c = c; s.n = n;
  s.rugosite = mix(0.62, 0.46, peint);
  return s;
}

@fragment fn fs(e: Sortie, @builtin(front_facing) devant: bool) -> @location(0) vec4<f32> {
  let v = normalize(image.oeil.xyz - e.p);
  if (CLASSE == NU) {
    var c = matiere.couleur.rgb * e.couleur;
    var alpha = matiere.couleur.a;
    if (matiere.options.z > 0.5) { let t = textureSample(dessin, dessin_net, cadrer(e.uv, matiere.livree[0])); c *= pow(t.rgb, vec3(2.2)); alpha *= t.a; }
    if (matiere.reglage.z < 0.0) { c = mix(c, image.brume.rgb, 0.25) * 0.8; } else { c = voile(c, e.p, v); }
    return finir(c, alpha, e.position.xy);
  }
  if (CLASSE == HALO) { // comme THREE.PointsMaterial : couleur sans correction tonale, fondue dans la brume du jeu
    let t = textureSample(dessin, dessin_net, e.uv);
    let loin = smoothstep(matiere.livree[1].x, matiere.livree[1].y, length(image.oeil.xyz - e.p));
    let c = mix(matiere.couleur.rgb * pow(t.rgb, vec3(2.2)), matiere.emission.rgb, loin);
    return vec4(pow(c, vec3(1.0 / 2.2)), t.a * matiere.couleur.a);
  }
  var n = normalize(e.n);
  if (!devant) { n = -n; }
  let m = milieu(e.p, n);
  var s: Surface;
  if (CLASSE == ROUTE) { s = route(e, n); }
  else if (CLASSE == SOL) { s = sol(e, n, m); }
  else if (CLASSE == VIBREUR) { s = vibreur(e, n); }
  else if (CLASSE == GLISSIERE) { s = glissiere(e, n, m); }
  else if (CLASSE == MUR) { s = mur(e, n, m); }
  else if (CLASSE == FACADE) { s = facade(e, n, v, m); }
  else if (CLASSE == REZ) { s = rez(e, n, v, m); }
  else if (CLASSE == TOIT) { s = toit(e, n); }
  else if (CLASSE == VOITURE) { s = voiture(e, n); }
  else if (CLASSE == EAU) { s = eau(e, n, v); }
  else if (CLASSE == FER) { s = fer(e, n); }
  else {
    s = surface_vide();
    s.c = matiere.couleur.rgb * e.couleur; s.n = n;
    s.rugosite = matiere.reglage.x; s.metal = matiere.reglage.y; s.alpha = matiere.couleur.a;
    if (matiere.options.z > 0.5) { let t = textureSample(dessin, dessin_net, cadrer(e.uv, matiere.livree[0])); s.c *= pow(t.rgb, vec3(2.2)); s.alpha *= t.a; }
    s.emission = matiere.emission.rgb * 0.8 * pow(textureSample(lueur, net, cadrer(e.uv, matiere.livree[1])).rgb, vec3(2.2));
  }
  if (DECOUPE) {
    let seuil = matiere.emission.w;
    if (CLASSE == SIMPLE) { s.alpha = clamp((s.alpha - seuil) / max(fwidth(s.alpha), 0.0001) + 0.5, 0.0, 1.0); }
    if (s.alpha < 0.02) { discard; }
  }
  let c = eclairer(s, e.p, n, v, m);
  return finir(voile(c, e.p, v), s.alpha, e.position.xy);
}

// --- Fond de ciel : un triangle plein cadre à la profondeur la plus lointaine.
struct Fond { @builtin(position) position: vec4<f32>, @location(0) ecran: vec2<f32> }
@vertex fn vs_ciel(@builtin(vertex_index) i: u32) -> Fond {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var s: Fond;
  s.position = vec4(p, 0.0, 1.0);
  s.ecran = p;
  return s;
}
@fragment fn fs_ciel(s: Fond) -> @location(0) vec4<f32> {
  let q = image.inverse * vec4(s.ecran, 1.0, 1.0);
  let d = normalize(q.xyz / q.w);
  var c = voir_ciel(d, 0.0);
  if (d.y < 0.0) { c = image.brume.rgb; }
  let face = dot(d, image.soleil.xyz);
  c += image.lumiere.rgb * smoothstep(0.99994, 0.99997, face) * 6.0 * image.lumiere.w;
  return finir(c, 1.0, s.position.xy);
}
