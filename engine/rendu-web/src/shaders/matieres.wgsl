// Fabrication des matières au chargement, une variante compilée par couche. Deux images : la couleur (racine carrée du
// linéaire) + masque, et hauteur (m) + rugosité, dont relief.wgsl tire la normale et les creux. Une seule lecture de
// `matiere` par point : calculer le relief ici même prenait plus d'une minute à compiler dans Chrome sous Windows.
override COUCHE: u32 = 0u;

struct Sortie { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Sortie {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var s: Sortie;
  s.position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  s.uv = vec2(p.x, 1.0 - p.y); // v vers le bas de l'image, comme les lignes de la texture
  return s;
}

// `h` : hauteur en mètres (relief), `m` : masque libre.
struct Matiere { c: vec3<f32>, h: f32, r: f32, m: f32 }
fn boite(p: vec2<f32>, centre: vec2<f32>, demi: vec2<f32>) -> f32 { // distance signée à un rectangle
  let d = abs(p - centre) - demi;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
fn plein(d: f32, doux: f32) -> f32 { return 1.0 - smoothstep(-doux, doux, d); }
fn ligne(x: f32, l: f32, doux: f32) -> f32 { return 1.0 - smoothstep(l, l + doux, abs(x)); }

// Tuile de 3 m : granulats, liant, polissage, microfissures.
fn asphalte(uv: vec2<f32>) -> Matiere {
  let gros = cellules(uv * 120.0, 120.0, 1u);
  let fin = cellules(uv * 230.0, 230.0, 5u);
  let usure = fbm(uv * 5.0, 5.0, 4, 11u);
  let caillou = smoothstep(0.55, 0.2, gros.x) * step(0.35, gros.z);
  let petit = smoothstep(0.5, 0.2, fin.x);
  var ton = 0.088 + 0.05 * usure;
  ton += caillou * (gros.z - 0.5) * 0.3 + petit * (fin.z - 0.5) * 0.15; // granulats clairs et sombres, bien visibles de près
  let f = abs(fbm(uv * 4.0 + 3.0, 4.0, 5, 23u) - 0.5);
  let fissure = (1.0 - smoothstep(0.0, 0.006, f)) * smoothstep(0.5, 0.62, fbm(uv * 3.0, 3.0, 3, 31u));
  ton *= 1.0 - 0.6 * fissure;
  var m: Matiere;
  m.c = vec3(ton * 1.0, ton * 0.99, ton * 0.965);
  m.h = caillou * 0.0035 + petit * 0.0014 - fissure * 0.006 + usure * 0.002;
  m.r = 0.9 - caillou * 0.22 - usure * 0.08;
  m.m = usure;
  return m;
}
// Tuile de 4 m : dalles de granit 1 × 0,5 m à joints croisés, chacune sa teinte, taches et gommes.
fn dalles(uv: vec2<f32>) -> Matiere {
  let rang = floor(uv.y * 8.0);
  let x = uv.x * 4.0 + 0.5 * (rang - 2.0 * floor(rang / 2.0)) + 0.13 * alea2(vec2(rang, 3.0), 3u);
  let id = repli(vec2(floor(x), rang), 8.0) - vec2(floor(repli(vec2(floor(x), rang), 8.0).x / 4.0) * 4.0, 0.0);
  let f = vec2(fract(x), fract(uv.y * 8.0));
  let bord = min(min(f.x, 1.0 - f.x) * 1.0, min(f.y, 1.0 - f.y) * 0.5); // m
  let joint = 1.0 - smoothstep(0.004, 0.012, bord);
  let ton = alea2(id, 41u);
  let grain = bruit(uv * 256.0, 256.0, 43u);
  let mica = cellules(uv * 200.0, 200.0, 44u);
  let tache = fbm(uv * 6.0, 6.0, 5, 47u);
  let gomme = cellules(uv * 13.0, 13.0, 51u);
  let rond = smoothstep(0.17, 0.12, gomme.x) * step(0.72, gomme.z);
  var v = 0.62 + (ton - 0.5) * 0.26 + (grain - 0.5) * 0.12 + (mica.z - 0.5) * 0.16 * smoothstep(0.4, 0.2, mica.x);
  v *= 0.72 + 0.5 * tache;
  v = mix(v, v * 0.45, rond * 0.8);
  v = mix(v, 0.16, joint * 0.85);
  var m: Matiere;
  m.c = v * vec3(1.0, 0.985 + 0.02 * ton, 0.95 + 0.04 * ton);
  m.h = -joint * 0.006 + smoothstep(0.0, 0.03, bord) * 0.0015 + ton * 0.002 + grain * 0.0006;
  m.r = 0.82 - 0.16 * tache + joint * 0.15;
  m.m = tache;
  return m;
}
// Tuile de 4 m : enduit taloché, reprises, faïençage, coulures.
fn enduit_base(uv: vec2<f32>) -> vec3<f32> { // valeur, hauteur, usure
  let grain = bruit(uv * 250.0, 250.0, 61u);
  let onde = fbm(uv * vec2(9.0, 9.0), 9.0, 4, 63u);
  let plaque = fbm(uv * 4.0, 4.0, 4, 67u);
  let f = abs(fbm(uv * 5.0 + 1.7, 5.0, 5, 71u) - 0.5);
  let fente = (1.0 - smoothstep(0.0, 0.004, f)) * smoothstep(0.52, 0.64, fbm(uv * 3.0, 3.0, 3, 73u));
  let coulure = fbm(vec2(uv.x * 40.0, uv.y * 3.0), 120.0, 3, 79u);
  var v = 0.9 + (grain - 0.5) * 0.1 + (onde - 0.5) * 0.16 + (plaque - 0.5) * 0.22;
  v *= 1.0 - 0.13 * smoothstep(0.5, 0.8, coulure);
  v *= 1.0 - 0.45 * fente;
  return vec3(v, grain * 0.0012 + onde * 0.004 - fente * 0.004, plaque);
}
fn enduit(uv: vec2<f32>) -> Matiere {
  let e = enduit_base(uv);
  var m: Matiere;
  m.c = e.x * vec3(1.0, 0.985, 0.955);
  m.h = e.y; m.r = 0.93; m.m = e.z;
  return m;
}
// Tuile de 3 m : pierre de taille, quatre assises, blocs bossagés, trous et croûtes noires.
fn pierre(uv: vec2<f32>) -> Matiere {
  let rang = floor(uv.y * 4.0);
  let nb = 2.0 + floor(alea2(vec2(rang, 1.0), 83u) * 2.0);
  let x = uv.x * nb + alea2(vec2(rang, 2.0), 84u);
  let bloc = repli(vec2(floor(x), rang), nb);
  let id = vec2(floor(x) - floor(floor(x) / nb) * nb, rang);
  let f = vec2(fract(x), fract(uv.y * 4.0));
  let bord = min(min(f.x, 1.0 - f.x) * 3.0 / nb, min(f.y, 1.0 - f.y) * 0.75);
  let joint = 1.0 - smoothstep(0.006, 0.018, bord);
  let ton = alea2(id + bloc * 0.0, 85u);
  let grain = fbm(uv * 60.0, 60.0, 4, 87u);
  let trous = cellules(uv * 46.0, 46.0, 89u);
  let trou = smoothstep(0.22, 0.08, trous.x) * step(0.7, trous.z);
  let croute = smoothstep(0.52, 0.75, fbm(uv * vec2(7.0, 4.0), 28.0, 5, 91u));
  var v = 0.78 + (ton - 0.5) * 0.24 + (grain - 0.5) * 0.3;
  v = mix(v, v * 0.5, croute * 0.7);
  v = mix(v, 0.22, max(joint * 0.8, trou * 0.6));
  var m: Matiere;
  m.c = v * vec3(1.0, 0.97, 0.89);
  m.h = -joint * 0.018 + smoothstep(0.0, 0.05, bord) * 0.01 + grain * 0.008 - trou * 0.008 + ton * 0.004;
  m.r = 0.92; m.m = croute;
  return m;
}
// Tuile de 2,4 m : tuiles canal, 10 rangées de 8, couleurs mélangées, mousse.
fn tuiles(uv: vec2<f32>) -> Matiere {
  let rang = floor(uv.y * 8.0);
  let col = floor(uv.x * 12.0);
  let f = vec2(fract(uv.x * 12.0), fract(uv.y * 8.0));
  let courbe = sqrt(max(0.0, 1.0 - pow(f.x * 2.0 - 1.0, 2.0)));
  let ton = alea2(vec2(col, rang), 101u);
  let mousse = smoothstep(0.5, 0.75, fbm(uv * 5.0, 5.0, 5, 103u));
  let grain = fbm(uv * 50.0, 50.0, 3, 107u);
  var c = vec3(0.95, 0.9, 0.86) * (0.62 + 0.6 * ton) * (0.8 + 0.4 * grain);
  c = mix(c, vec3(0.42, 0.44, 0.36) * (0.6 + grain * 0.6), mousse * 0.65);
  c *= 0.35 + 0.65 * smoothstep(0.0, 0.5, courbe);
  c *= 1.0 - 0.55 * smoothstep(0.86, 1.0, f.y);
  var m: Matiere;
  m.c = c;
  m.h = courbe * 0.06 + (f.y) * 0.02 + grain * 0.003;
  m.r = 0.88; m.m = mousse;
  return m;
}

// Travée de façade, 3,2 × 3,2 m, y vers le haut. `genre` 0 : fenêtre et volets ouverts, 1 : volets clos,
// 2 : porte-fenêtre. Les mesures d'ouverture sont aussi dans scene.wgsl (OUVERTURES) : elles doivent rester égales.
fn travee(uv0: vec2<f32>, genre: i32) -> Matiere {
  let p = vec2(uv0.x, 1.0 - uv0.y) * 3.2; // m
  let e = enduit_base(uv0 * 0.999 + vec2(0.31, 0.17) * f32(genre));
  var m: Matiere;
  var v = e.x;
  m.h = e.y; m.r = 0.93; m.m = 0.0;
  // Coulures sous l'appui et sous le bandeau.
  let ruisseau = bruit(vec2(p.x * 9.0, 0.5), 29.0, 113u) * bruit(vec2(p.x * 26.0, p.y * 0.8), 83.0, 115u);
  var centre = vec2(1.6, 1.55); var demi = vec2(0.56, 0.95);
  if (genre == 2) { centre = vec2(1.6, 1.28); demi = vec2(0.6, 1.2); }
  let bas = centre.y - demi.y;
  if (genre != 2) { v *= 1.0 - 0.55 * ruisseau * smoothstep(0.95, 0.3, abs(p.x - 1.6)) * smoothstep(bas - 0.02, bas - 0.1, p.y); }
  v *= 1.0 - 0.45 * ruisseau * smoothstep(2.5, 3.1, p.y);
  var c = v * vec3(1.0, 0.985, 0.955);
  let d = boite(p, centre, demi);
  // Encadrement mouluré de 16 cm, en pierre claire.
  let cadre = plein(d - 0.16, 0.006) ;
  c = mix(c, vec3(1.06, 1.03, 0.98) * (0.86 + 0.18 * (v - 0.4)), cadre);
  m.h += cadre * 0.03 + plein(abs(d - 0.12) - 0.02, 0.008) * 0.015;
  // Agrafe au milieu du linteau, corniche au-dessus des portes-fenêtres.
  let haut = centre.y + demi.y;
  let agrafe = plein(boite(p, vec2(1.6, haut + 0.14), vec2(0.1, 0.15)), 0.008);
  m.h += agrafe * 0.04; c = mix(c, vec3(1.02, 1.0, 0.94) * 0.95, agrafe);
  if (genre == 2) {
    let fronton = plein(boite(p, vec2(1.6, haut + 0.3), vec2(0.86, 0.055)), 0.006);
    m.h += fronton * 0.09; c = mix(c, vec3(1.0, 0.98, 0.93), fronton);
    c *= 1.0 - 0.4 * plein(boite(p, vec2(1.6, haut + 0.2), vec2(0.84, 0.05)), 0.04) * (1.0 - fronton);
  } else {
    // Appui de pierre saillant et son ombre.
    let appui = plein(boite(p, vec2(1.6, bas - 0.09), vec2(0.8, 0.055)), 0.006);
    m.h += appui * 0.08; c = mix(c, vec3(0.95, 0.93, 0.87), appui);
    c *= 1.0 - 0.45 * plein(boite(p, vec2(1.6, bas - 0.2), vec2(0.78, 0.045)), 0.04);
  }
  // Volets à lames : ouverts de part et d'autre (genres 0 et 2), ou fermés sur l'ouverture.
  let volet_demi = vec2(0.28, demi.y);
  var dv = 9.0; var xv = 0.0;
  if (genre == 1) {
    dv = d + 0.005; xv = abs(p.x - 1.6) - 0.28;
  } else {
    let cote = select(-1.0, 1.0, p.x > 1.6);
    let cx = 1.6 + cote * (demi.x + 0.14 + 0.3);
    dv = boite(p, vec2(cx, centre.y), volet_demi); xv = p.x - cx;
  }
  if (genre != 2) {
    let volet = plein(dv, 0.004);
    let ombre_volet = plein(dv - 0.05, 0.05) * (1.0 - volet);
    c *= 1.0 - 0.35 * ombre_volet;
    let cadre_bois = max(step(0.2, abs(xv)), max(ligne(p.y - centre.y, 0.05, 0.002), step(demi.y - 0.08, abs(p.y - centre.y))));
    let lame = fract(p.y / 0.055);
    let patine = 0.75 + 0.35 * fbm(vec2(uv0.x * 30.0, uv0.y * 6.0), 30.0, 4, 121u);
    let bois = vec3(patine * mix(0.45 + 0.55 * lame, 0.95, cadre_bois));
    c = mix(c, bois, volet);
    m.h = mix(m.h, 0.07 + mix(lame * 0.02, 0.022, cadre_bois), volet);
    m.r = mix(m.r, 0.62, volet);
    m.m = volet; // le shader y pose la couleur des volets de l'immeuble
  }
  // Bandeau d'étage en haut de la travée.
  let bandeau = plein(boite(p, vec2(1.6, 3.13), vec2(4.0, 0.07)), 0.004);
  m.h = mix(m.h, 0.06, bandeau); c = mix(c, vec3(0.98, 0.96, 0.9) * (0.75 + 0.25 * v), bandeau);
  c *= 1.0 - 0.3 * plein(boite(p, vec2(1.6, 3.02), vec2(4.0, 0.035)), 0.03) * (1.0 - bandeau);
  m.c = c;
  return m;
}
// Menuiserie et vitrage, ramenés à l'ouverture (0-1) : deux vantaux, petits bois, rideau. m = part de verre.
fn vitrage(uv: vec2<f32>) -> Matiere {
  let p = vec2(uv.x, 1.0 - uv.y);
  let bord = min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y) * 1.8);
  let bois = max(max(step(bord, 0.06), ligne(p.x - 0.5, 0.045, 0.004)), max(ligne(p.y - 0.36, 0.014, 0.004), ligne(p.y - 0.68, 0.014, 0.004)));
  let pli = 0.5 + 0.5 * sin(p.x * 70.0 + 3.0 * bruit(vec2(p.x * 8.0, p.y * 2.0), 64.0, 131u));
  let rideau = smoothstep(0.34, 0.2, abs(p.x - 0.5) * -1.0 + 0.5) ;
  var c = mix(vec3(0.016, 0.018, 0.022), vec3(0.34, 0.32, 0.28) * (0.55 + 0.45 * pli), rideau * 0.75);
  c *= 0.5 + 0.6 * p.y;
  var m: Matiere;
  let peinture = 0.8 + 0.1 * bruit(p * 40.0, 64.0, 133u);
  m.c = mix(c, vec3(peinture), bois);
  m.h = bois * 0.03; m.r = mix(0.06, 0.5, bois); m.m = 1.0 - bois;
  return m;
}
// Rez-de-chaussée, 3,2 × 3,2 m : pierre à refends et grande ouverture (l'arc est creusé dans scene.wgsl).
fn rez(uv0: vec2<f32>) -> Matiere {
  let p = vec2(uv0.x, 1.0 - uv0.y) * 3.2;
  let rang = floor(p.y / 0.4);
  let f = fract(p.y / 0.4);
  let refend = 1.0 - smoothstep(0.015, 0.035, min(f, 1.0 - f) * 0.4);
  let dec = 0.4 * (rang - 2.0 * floor(rang / 2.0));
  let fx = fract((p.x + dec) / 0.8);
  let vert = (1.0 - smoothstep(0.012, 0.03, min(fx, 1.0 - fx) * 0.8));
  let grain = fbm(uv0 * 50.0, 50.0, 4, 141u);
  let ton = alea2(vec2(floor((p.x + dec) / 0.8), rang), 143u);
  let sale = fbm(uv0 * vec2(8.0, 4.0), 32.0, 4, 145u);
  var v = 0.8 + (ton - 0.5) * 0.14 + (grain - 0.5) * 0.28;
  v *= 1.0 - 0.45 * sale * smoothstep(1.1, 0.0, p.y);
  let r = max(refend, vert);
  v *= 1.0 - 0.5 * r;
  var m: Matiere;
  m.c = v * vec3(1.0, 0.97, 0.91);
  m.h = -r * 0.022 + grain * 0.005; m.r = 0.92; m.m = 0.0;
  return m;
}
// Tuile de 3 m : béton banché : joints de coffrage, trous de bulles, coulures sombres, reprises.
fn beton(uv: vec2<f32>) -> Matiere {
  let p = uv * 3.0;
  let j = min(min(fract(p.x / 1.5), 1.0 - fract(p.x / 1.5)) * 1.5, min(fract(p.y / 1.5), 1.0 - fract(p.y / 1.5)) * 1.5);
  let joint = 1.0 - smoothstep(0.004, 0.012, j);
  let t = (fract(p / 1.5) - 0.5) * 1.5;
  let trou_banche = smoothstep(0.024, 0.016, length(abs(t) - vec2(0.45, 0.45)));
  let bulle = cellules(uv * 58.0, 58.0, 151u);
  let b = smoothstep(0.16, 0.06, bulle.x) * step(0.66, bulle.z);
  let nuage = fbm(uv * 4.0, 4.0, 5, 153u);
  let coulure = fbm(vec2(uv.x * 24.0, uv.y * 2.0), 48.0, 4, 157u);
  let grain = bruit(uv * 250.0, 250.0, 159u);
  var v = 0.5 + (nuage - 0.5) * 0.36 + (grain - 0.5) * 0.09;
  v *= 1.0 - 0.32 * smoothstep(0.54, 0.85, coulure);
  v = mix(v, v * 0.4, max(joint * 0.7, max(b * 0.6, trou_banche * 0.85)));
  var m: Matiere;
  m.c = v * vec3(1.0, 0.985, 0.95);
  m.h = -joint * 0.006 - b * 0.006 - trou_banche * 0.02 + nuage * 0.004 + grain * 0.0008;
  m.r = 0.86 + 0.1 * nuage; m.m = coulure;
  return m;
}
// Tuile de 2 m : peinture écaillée sur acier. c = peinture (blanche), m = part à nu (rouille, apprêt).
fn peinture(uv: vec2<f32>) -> Matiere {
  let grand = fbm(uv * 8.0, 8.0, 6, 161u);
  let ecaille = smoothstep(0.64, 0.67, grand + 0.1 * bruit(uv * 120.0, 120.0, 163u));
  let raye = smoothstep(0.8, 0.95, bruit(vec2(uv.x * 4.0, uv.y * 180.0), 180.0, 165u)) * smoothstep(0.45, 0.7, bruit(uv * vec2(6.0, 12.0), 12.0, 167u));
  let sale = fbm(uv * vec2(5.0, 5.0), 5.0, 5, 169u);
  var m: Matiere;
  m.c = vec3(0.95) * (0.72 + 0.4 * sale) * (1.0 - 0.45 * raye);
  m.h = -ecaille * 0.0012 - raye * 0.0005 + sale * 0.002;
  m.r = 0.42 + 0.3 * sale + 0.2 * ecaille; m.m = max(ecaille, raye * 0.5);
  return m;
}
fn herbe(uv: vec2<f32>) -> Matiere {
  let touffe = fbm(uv * 12.0, 12.0, 4, 171u);
  let brin = bruit(vec2(uv.x * 180.0, uv.y * 70.0), 1260.0, 173u) * 0.6 + bruit(uv * 240.0, 240.0, 175u) * 0.4;
  let sec = smoothstep(0.5, 0.8, fbm(uv * 4.0, 4.0, 4, 177u));
  var m: Matiere;
  m.c = mix(vec3(0.075, 0.13, 0.03), vec3(0.2, 0.18, 0.07), sec * 0.6) * (0.35 + 1.2 * brin) * (0.7 + 0.6 * touffe);
  m.h = brin * 0.02 + touffe * 0.02; m.r = 0.95; m.m = sec;
  return m;
}
fn gravier(uv: vec2<f32>) -> Matiere {
  let a = cellules(uv * 70.0, 70.0, 181u);
  let b = cellules(uv * 130.0, 130.0, 185u);
  let bombe = smoothstep(0.6, 0.0, a.x);
  var m: Matiere;
  m.c = vec3(0.36, 0.31, 0.23) * (0.45 + 0.9 * a.z) * (0.3 + 0.8 * bombe) + vec3(0.05) * b.z;
  m.h = bombe * 0.014 + smoothstep(0.5, 0.0, b.x) * 0.004; m.r = 0.95; m.m = 0.0;
  return m;
}

// Tuile de 9 m : clapot du port.
fn vagues(uv: vec2<f32>) -> Matiere {
  let tord = vec2(fbm(uv * 4.0, 4.0, 3, 191u), fbm(uv * 4.0, 4.0, 3, 193u));
  let a = fbm(uv * 10.0 + tord * 2.0, 10.0, 4, 195u);
  let b = 1.0 - abs(fbm(uv * 16.0 + tord * 1.5, 16.0, 3, 197u) * 2.0 - 1.0);
  var m: Matiere;
  m.c = vec3(0.5); m.h = a * 0.35 + b * 0.12; m.r = 0.1; m.m = b;
  return m;
}
fn matiere(uv: vec2<f32>) -> Matiere {
  switch (COUCHE) {
    case 0u: { return asphalte(uv); }
    case 1u: { return dalles(uv); }
    case 2u: { return enduit(uv); }
    case 3u: { return pierre(uv); }
    case 4u: { return tuiles(uv); }
    case 5u: { return travee(uv, 0); }
    case 6u: { return travee(uv, 1); }
    case 7u: { return travee(uv, 2); }
    case 8u: { return vitrage(uv); }
    case 9u: { return rez(uv); }
    case 10u: { return beton(uv); }
    case 11u: { return peinture(uv); }
    case 12u: { return herbe(uv); }
    case 15u: { return vagues(uv); }
    default: { return gravier(uv); }
  }
}
struct Images { @location(0) a: vec4<f32>, @location(1) h: vec4<f32> }
@fragment fn fs(s: Sortie) -> Images {
  var o: Images;
  if (COUCHE == 14u) { // quatre bruits à grande échelle, contre la répétition
    o.a = vec4(fbm(s.uv * 4.0, 4.0, 5, 201u), fbm(s.uv * 8.0, 8.0, 5, 211u), fbm(s.uv * 16.0, 16.0, 5, 221u), fbm(s.uv * 3.0, 3.0, 3, 231u));
    o.h = vec4(0.0, 0.9, 0.0, 0.0);
    return o;
  }
  let m = matiere(s.uv);
  o.a = vec4(sqrt(clamp(m.c, vec3(0.0), vec3(1.0))), m.m);
  o.h = vec4(m.h, m.r, 0.0, 0.0);
  return o;
}
