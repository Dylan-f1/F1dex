// Pas de simulation de la conduite : portage de `substep` / `stepDrive` de `lib/car-drive.js` avec ce qu'ils appellent :
// recherche du point de piste le plus proche et pente (`lib/drive-track.js`, `lib/relief.js`), surface sous la voiture,
// pneus (`lib/tyres.js`), voie des stands et arrêt (`lib/pit-lane.js`, `lib/pit-stop.js`), glissières de rue, tours,
// secteurs et profil du tour. Tranche 5 de docs/SPEC-MOTEUR.md.
//
// L'état reste ici (`Course`). Le JS pousse les tables de la piste **une fois** (`ConduiteNoyau::new`) puis appelle
// `avancer` une fois par image. `hitsScenery` (tribunes, immeubles, eau, poteaux) reste en JS : quand la voiture est
// hors du revêtement, `avancer` s'arrête avec la question « ce point touche-t-il le décor ? » (état 1), le JS répond par
// `reprendre`, le noyau termine le sous-pas et continue. Aucun rappel JS depuis Rust.
//
// Règle de portage : même ordre d'opérations que le JS ; `Math.hypot` = `hypot_js` ; `null` = `None` ou NaN dans les
// tampons ; en JS `null` vaut 0 dans une somme ou une comparaison (`sum + null`, `null < 5`) : recopié là où ça compte.

use crate::trace::hypot_js;
use crate::voiture::{
    clamp_js, max_js, max_lateral_accel, min_js, signe_js, step_car, Commandes, EtatVoiture, Sol, Surface, SOL_PLAT,
};
use wasm_bindgen::prelude::*;

const SEARCH_WINDOW: f64 = 80.0;
const WINDOW_FALLBACK_DISTANCE: f64 = 60.0;
const CAR_HALF_WIDTH: f64 = 1.0;
const GRAVITY: f64 = 9.81;
const LOAD_MIN: f64 = 0.55;
const LOAD_MAX: f64 = 1.7;
const START_FALLBACK: f64 = 0.0;
const SLIDE_FULL: f64 = 0.12;

// Indices dans `reglages` (voir `Reglages::depuis`).
#[derive(Clone, Debug)]
struct Reglages {
    sub_step: f64,
    max_step: f64,
    lap_min_progress: f64,
    lights_count: f64,
    lights_interval: f64,
    track_limit_margin: f64,
    recover_distance: f64,
    car_half: f64,
    jump_distance: f64,
    profile_bin: f64,
    sectors: usize,
    // PIT_RULES
    pit_limit: f64,
    pit_limiter_decel: f64,
    pit_box_decel: f64,
    pit_creep: f64,
    pit_box_half: f64,
    pit_stopped: f64,
    pit_service: f64,
    pit_entry_margin: f64,
    pit_wall_turn: f64,
    pit_wall_friction: f64,
    kerb_width: f64,
    // COMPOUNDS : [grip, life] × 3 (SOFT, MEDIUM, HARD)
    compounds: [[f64; 2]; 3],
    // TYRE_WEAR
    free_laps: f64,
    min_distance: f64,
    fade: f64,
    cliff_from: f64,
    cliff: f64,
    off_grass: f64,
    off_gravel: f64,
}

impl Reglages {
    fn depuis(r: &[f64]) -> Reglages {
        Reglages {
            sub_step: r[0],
            max_step: r[1],
            lap_min_progress: r[2],
            lights_count: r[3],
            lights_interval: r[4],
            track_limit_margin: r[5],
            recover_distance: r[6],
            car_half: r[7],
            jump_distance: r[8],
            profile_bin: r[9],
            sectors: r[10] as usize,
            pit_limit: r[11],
            pit_limiter_decel: r[12],
            pit_box_decel: r[13],
            pit_creep: r[14],
            pit_box_half: r[15],
            pit_stopped: r[16],
            pit_service: r[17],
            pit_entry_margin: r[18],
            pit_wall_turn: r[19],
            pit_wall_friction: r[20],
            kerb_width: r[21],
            compounds: [[r[22], r[23]], [r[24], r[25]], [r[26], r[27]]],
            free_laps: r[28],
            min_distance: r[29],
            fade: r[30],
            cliff_from: r[31],
            cliff: r[32],
            off_grass: r[33],
            off_gravel: r[34],
        }
    }
}

/// Voie des stands (`lane` de lib/pit-lane.js, seulement ce que la conduite lit).
#[derive(Clone, Debug)]
struct Voie {
    entry: f64,
    exit: f64,
    wall_start: f64,
    wall_end: f64,
    box_pos: f64,
    sign: f64,
    wall: f64,
    wall_ease: f64,
    wall_half: f64,
    end_zone: f64,
    width: f64,
    building: Option<(f64, f64)>,
    profile: Option<Vec<(f64, f64)>>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Nature {
    Asphalte = 0,
    Herbe = 1,
    Vibreur = 2,
    Gravier = 3,
}

#[derive(Clone, Copy, Debug)]
struct SurfaceSous {
    kind: Nature,
    grip: f64,
    drag: f64,
    rolling: f64,
}

/// `SURFACES` de lib/car-physics.js : grip, drag, rolling.
fn surface_de(kind: Nature) -> (f64, f64, f64) {
    match kind {
        Nature::Asphalte => (1.0, 0.0, 0.0),
        Nature::Herbe => (0.4, 0.35, 1.5),
        Nature::Vibreur => (0.9, 0.0, 0.6),
        Nature::Gravier => (0.45, 0.9, 2.5),
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
struct Pit {
    in_lane: bool,
    served: bool,
    service: f64,
}

const PIT_NEUF: Pit = Pit { in_lane: false, served: false, service: 0.0 };

#[derive(Clone, Copy, Debug, PartialEq)]
struct Relais {
    compound: usize,
    from: f64,
    lap: f64,
}

type Secteurs = [Option<f64>; 3];
type Profil = Vec<Option<f64>>;

/// État de course complet : l'objet `state` de `createDriveState`.
#[derive(Clone, Debug)]
struct Course {
    car: EtatVoiture,
    speed: f64,
    distance: f64,
    on_track: bool,
    offset: f64,
    surface: Nature,
    crashes: f64,
    s: f64,
    travelled: f64,
    racing: bool,
    t: f64,
    hold: f64,
    lights_lit: f64,
    lap_time: f64,
    running: bool,
    lap_valid: bool,
    sector: usize,
    sectors: Secteurs,
    last_sectors: Option<Secteurs>,
    best_sectors: Secteurs,
    profile: Profil,
    best_profile: Option<Profil>,
    delta: Option<f64>,
    laps: f64,
    last_lap: Option<f64>,
    last_lap_valid: bool,
    best_lap: Option<f64>,
    best_serial: f64,
    recoveries: f64,
    race_laps: Option<f64>,
    finished: bool,
    race_time: f64,
    tyre_compound: usize,
    tyre_wear: f64,
    next_compound: usize,
    stints: Vec<Relais>,
    pit: Pit,
}

/// Les 59 premières cases du tampon d'état (voir `Course::ecrire` et lib/conduite-rust.js).
const ENTETE: usize = 59;

fn nan_si_vide(v: Option<f64>) -> f64 {
    v.unwrap_or(f64::NAN)
}
fn option_de(v: f64) -> Option<f64> {
    if v.is_nan() { None } else { Some(v) }
}
fn nul_en_zero(v: Option<f64>) -> f64 {
    v.unwrap_or(0.0)
}

impl Course {
    fn ecrire(&self) -> Vec<f64> {
        let b = |v: bool| if v { 1.0 } else { 0.0 };
        let mut o = vec![0.0; ENTETE];
        let c = &self.car;
        o[0] = c.x;
        o[1] = c.z;
        o[2] = c.heading;
        o[3] = c.u;
        o[4] = c.v;
        o[5] = c.r;
        o[6] = c.steer;
        o[7] = c.gear as f64;
        o[8] = c.rpm;
        o[9] = c.shift;
        o[10] = c.fx;
        o[11] = c.side;
        o[12] = c.brake_pedal;
        o[13] = self.speed;
        o[14] = self.distance;
        o[15] = b(self.on_track);
        o[16] = self.offset;
        o[17] = self.surface as u8 as f64;
        o[18] = self.crashes;
        o[19] = self.s;
        o[20] = self.travelled;
        o[21] = b(self.racing);
        o[22] = self.t;
        o[23] = self.hold;
        o[24] = self.lights_lit;
        o[25] = self.lap_time;
        o[26] = b(self.running);
        o[27] = b(self.lap_valid);
        o[28] = self.sector as f64;
        for i in 0..3 {
            o[29 + i] = nan_si_vide(self.sectors[i]);
            o[33 + i] = nan_si_vide(self.last_sectors.map(|l| l[i]).flatten());
            o[36 + i] = nan_si_vide(self.best_sectors[i]);
        }
        o[32] = b(self.last_sectors.is_some());
        o[39] = nan_si_vide(self.delta);
        o[40] = self.laps;
        o[41] = nan_si_vide(self.last_lap);
        o[42] = b(self.last_lap_valid);
        o[43] = nan_si_vide(self.best_lap);
        o[44] = self.best_serial;
        o[45] = self.recoveries;
        o[46] = nan_si_vide(self.race_laps);
        o[47] = b(self.finished);
        o[48] = self.race_time;
        o[49] = self.tyre_compound as f64;
        o[50] = self.tyre_wear;
        o[51] = self.next_compound as f64;
        o[52] = b(self.pit.in_lane);
        o[53] = b(self.pit.served);
        o[54] = self.pit.service;
        o[55] = b(self.best_profile.is_some());
        o[56] = self.stints.len() as f64;
        o[57] = self.profile.len() as f64;
        o[58] = self.best_profile.as_ref().map_or(0, |p| p.len()) as f64;
        o.extend(self.profile.iter().map(|v| nan_si_vide(*v)));
        if let Some(p) = &self.best_profile {
            o.extend(p.iter().map(|v| nan_si_vide(*v)));
        }
        for s in &self.stints {
            o.extend([s.compound as f64, s.from, s.lap]);
        }
        o
    }

    fn lire(a: &[f64]) -> Course {
        let t = |v: f64| v != 0.0;
        let profile_len = a[57] as usize;
        let best_len = a[58] as usize;
        let profile: Profil = a[ENTETE..ENTETE + profile_len].iter().map(|v| option_de(*v)).collect();
        let best_profile = if t(a[55]) {
            Some(a[ENTETE + profile_len..ENTETE + profile_len + best_len].iter().map(|v| option_de(*v)).collect())
        } else {
            None
        };
        let base = ENTETE + profile_len + best_len;
        let stints = (0..a[56] as usize)
            .map(|i| Relais { compound: a[base + 3 * i] as usize, from: a[base + 3 * i + 1], lap: a[base + 3 * i + 2] })
            .collect();
        let tri = |i: usize| [option_de(a[i]), option_de(a[i + 1]), option_de(a[i + 2])];
        Course {
            car: EtatVoiture {
                x: a[0],
                z: a[1],
                heading: a[2],
                u: a[3],
                v: a[4],
                r: a[5],
                steer: a[6],
                gear: a[7] as u32,
                rpm: a[8],
                shift: a[9],
                fx: a[10],
                side: a[11],
                brake_pedal: a[12],
            },
            speed: a[13],
            distance: a[14],
            on_track: t(a[15]),
            offset: a[16],
            surface: match a[17] as u8 {
                1 => Nature::Herbe,
                2 => Nature::Vibreur,
                3 => Nature::Gravier,
                _ => Nature::Asphalte,
            },
            crashes: a[18],
            s: a[19],
            travelled: a[20],
            racing: t(a[21]),
            t: a[22],
            hold: a[23],
            lights_lit: a[24],
            lap_time: a[25],
            running: t(a[26]),
            lap_valid: t(a[27]),
            sector: a[28] as usize,
            sectors: tri(29),
            last_sectors: if t(a[32]) { Some(tri(33)) } else { None },
            best_sectors: tri(36),
            profile,
            best_profile,
            delta: option_de(a[39]),
            laps: a[40],
            last_lap: option_de(a[41]),
            last_lap_valid: t(a[42]),
            best_lap: option_de(a[43]),
            best_serial: a[44],
            recoveries: a[45],
            race_laps: option_de(a[46]),
            finished: t(a[47]),
            race_time: a[48],
            tyre_compound: a[49] as usize,
            tyre_wear: a[50],
            next_compound: a[51] as usize,
            stints,
            pit: Pit { in_lane: t(a[52]), served: t(a[53]), service: a[54] },
        }
    }
}

/// Résultat de `closestOnTrack`.
#[derive(Clone, Copy)]
struct Proche {
    distance: f64,
    s: f64,
}

/// La piste et ses équipements, tels que la conduite les lit.
struct Route {
    points: Vec<[f64; 2]>,
    cumulative: Vec<f64>,
    length: f64,
    spacing: f64,
    width: f64,
    grade: Vec<f64>,
    bend: Vec<f64>,
    street: bool,
    kerb: [Vec<f64>; 2],
    gravel: [Vec<f64>; 2],
    wall: [Vec<f64>; 2],
    voie: Option<Voie>,
}

fn smoothstep(from: f64, to: f64, value: f64) -> f64 {
    let t = clamp_js((value - from) / (to - from), 0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn wrap_angle(angle: f64) -> f64 {
    angle.sin().atan2(angle.cos())
}

impl Route {
    fn wrapped(&self, s: f64) -> f64 {
        ((s % self.length) + self.length) % self.length
    }

    /// `indexAt`.
    fn index_at(&self, s: f64) -> usize {
        let wrapped = self.wrapped(s);
        let mut low = 0usize;
        let mut high = self.points.len() - 1;
        while low < high {
            let middle = (low + high + 1) >> 1;
            if self.cumulative[middle] <= wrapped {
                low = middle;
            } else {
                high = middle - 1;
            }
        }
        low
    }

    /// `pointAt` : (x, z, cap).
    fn point_at(&self, s: f64) -> (f64, f64, f64) {
        let wrapped = self.wrapped(s);
        let index = self.index_at(wrapped);
        let a = self.points[index];
        let b = self.points[(index + 1) % self.points.len()];
        let span = self.cumulative[index + 1] - self.cumulative[index];
        let t = if span == 0.0 { 0.0 } else { (wrapped - self.cumulative[index]) / span };
        (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (-(b[1] - a[1])).atan2(b[0] - a[0]))
    }

    fn nearest_among(&self, x: f64, z: f64, first: i64, count: usize) -> Proche {
        let total = self.points.len() as i64;
        let mut best = Proche { distance: f64::INFINITY, s: 0.0 };
        for offset in 0..count as i64 {
            let index = (((first + offset) % total) + total) % total;
            let index = index as usize;
            let a = self.points[index];
            let b = self.points[(index + 1) % total as usize];
            let dx = b[0] - a[0];
            let dz = b[1] - a[1];
            let length_squared = dx * dx + dz * dz;
            let t = if length_squared == 0.0 { 0.0 } else { clamp_js(((x - a[0]) * dx + (z - a[1]) * dz) / length_squared, 0.0, 1.0) };
            let distance = hypot_js(x - (a[0] + dx * t), z - (a[1] + dz * t));
            if distance < best.distance {
                best = Proche { distance, s: self.cumulative[index] + (self.cumulative[index + 1] - self.cumulative[index]) * t };
            }
        }
        best
    }

    /// `closestOnTrack(track, x, z, hintS)`.
    fn closest(&self, x: f64, z: f64, hint: f64) -> Proche {
        let total = self.points.len();
        let radius = (SEARCH_WINDOW / self.spacing).ceil() as i64;
        let local = self.nearest_among(x, z, self.index_at(hint) as i64 - radius, (radius * 2 + 1) as usize);
        if local.distance <= WINDOW_FALLBACK_DISTANCE { local } else { self.nearest_among(x, z, 0, total) }
    }

    fn signed_offset(&self, x: f64, z: f64, s: f64) -> f64 {
        let (sx, sz, heading) = self.point_at(s);
        (x - sx) * heading.sin() + (z - sz) * heading.cos()
    }

    /// `sample` de lib/relief.js.
    fn sample(&self, values: &[f64], s: f64) -> f64 {
        let n = self.points.len();
        let wrapped = self.wrapped(s);
        let mut index = (n - 1).min(((wrapped / self.length) * n as f64).floor() as usize);
        while index > 0 && self.cumulative[index] > wrapped {
            index -= 1;
        }
        while index < n - 1 && self.cumulative[index + 1] <= wrapped {
            index += 1;
        }
        let span = self.cumulative[index + 1] - self.cumulative[index];
        let share = if span == 0.0 { 0.0 } else { (wrapped - self.cumulative[index]) / span };
        let m = values.len() as i64;
        let next = ((((index + 1) as i64) % m) + m) % m;
        values[index] * (1.0 - share) + values[next as usize] * share
    }

    /// `groundUnder(track, state)` : None si la piste est plate (le JS rend `undefined`, donc `FLAT_GROUND`).
    fn ground_under(&self, c: &Course) -> Option<Sol> {
        if self.grade.is_empty() {
            return None;
        }
        let (.., heading) = self.point_at(c.s);
        let turned = c.car.heading - heading;
        let grade = self.sample(&self.grade, c.s);
        let along = c.car.u * turned.cos() - c.car.v * turned.sin();
        Some(Sol {
            forward: grade * turned.cos(),
            left: -grade * turned.sin(),
            load: clamp_js(1.0 + (along * along * self.sample(&self.bend, c.s)) / GRAVITY, LOAD_MIN, LOAD_MAX),
        })
    }

    fn rel_of(&self, s: f64) -> f64 {
        let wrapped = self.wrapped(s);
        if wrapped > self.length / 2.0 { wrapped - self.length } else { wrapped }
    }

    /// `laneOuter`.
    fn lane_outer(&self, voie: &Voie, rel: f64) -> f64 {
        if let Some(profile) = &voie.profile {
            let (first_rel, first_width) = profile[0];
            let width = if rel <= first_rel {
                first_width
            } else {
                let mut found = None;
                for at in 1..profile.len() {
                    let (to, width_to) = profile[at];
                    if rel > to {
                        continue;
                    }
                    let (from, width_from) = profile[at - 1];
                    found = Some(width_from + (width_to - width_from) * smoothstep(from, to, rel));
                    break;
                }
                found.unwrap_or(profile[profile.len() - 1].1)
            };
            return self.width / 2.0 + width;
        }
        let share = smoothstep(voie.entry, voie.wall_start, rel) * (1.0 - smoothstep(voie.wall_end, voie.exit, rel));
        self.width / 2.0 + voie.width * share
    }

    /// `onPitSurface(track, s, offset)`.
    fn on_pit_surface(&self, s: f64, offset: f64) -> bool {
        let Some(voie) = &self.voie else { return false };
        let rel = self.rel_of(s);
        let p = offset * voie.sign;
        rel >= voie.entry && rel <= voie.exit && p > self.width / 2.0 - 1.0 && p <= self.lane_outer(voie, rel) + 0.4
    }

    /// `pitContact(track, lane, rel, from, p)`.
    fn pit_contact(&self, voie: &Voie, rel: f64, from: f64, p: f64) -> Option<f64> {
        let edge = self.width / 2.0;
        let end_on = voie.end_zone != 0.0 && (rel - voie.wall_start < voie.end_zone || voie.wall_end - rel < voie.end_zone);
        if rel >= voie.wall_start && rel <= voie.wall_end && !end_on {
            let axis = edge + voie.wall;
            let ease = clamp_js(min_js(rel - voie.wall_start, voie.wall_end - rel) / voie.wall_ease, 0.0, 1.0);
            let half = (voie.wall_half + CAR_HALF_WIDTH) * ease;
            if p > axis - half && p < axis + half {
                return Some(if from < axis { axis - half } else { axis + half });
            }
        }
        if let Some((b_from, b_to)) = voie.building {
            let limit = edge + voie.width + 0.15;
            if rel >= b_from && rel <= b_to && from <= limit + 0.2 && p > limit && p < limit + 1.5 {
                return Some(limit);
            }
        }
        None
    }

    fn in_limited_lane(&self, voie: &Voie, g: &Reglages, rel: f64, p: f64) -> bool {
        if rel < voie.entry || rel > voie.wall_end {
            return false;
        }
        let margin = if rel < voie.wall_start { g.pit_entry_margin } else { voie.wall };
        p > self.width / 2.0 + margin
    }

    fn wall_offset_at(&self, s: f64, side: usize) -> f64 {
        let wall = &self.wall[side];
        let index = self.index_at(s);
        let next = (index + 1) % wall.len();
        if wall[index] > 0.0 && wall[next] > 0.0 { wall[index] } else { 0.0 }
    }
}

/// Voiture arrêtée : `halt`.
fn halt(c: &EtatVoiture) -> EtatVoiture {
    EtatVoiture { u: 0.0, v: 0.0, r: 0.0, steer: 0.0, gear: 1, shift: 0.0, fx: 0.0, side: 0.0, brake_pedal: 0.0, ..*c }
}

/// État en attente d'une réponse de `hitsScenery` (le sous-pas est fini sauf la dernière décision).
struct EnAttente {
    suivant: Course,
    mur: bool,
}

/// Conduite résidente : un objet par piste et par partie. Voir l'en-tête du fichier.
#[wasm_bindgen]
pub struct ConduiteNoyau {
    route: Route,
    g: Reglages,
    etat: Course,
    commandes: Commandes,
    restants: u32,
    dt_sub: f64,
    attente: Option<EnAttente>,
}

#[wasm_bindgen]
impl ConduiteNoyau {
    /// `points` [x0, z0, …] ; `cumulative` (n + 1) ; `grade` et `bend` du relief (vides si la piste est plate) ;
    /// `equipements` = [rue, kerb G (n), kerb D (n), gravier G (n), gravier D (n), mur G (n), mur D (n)] ;
    /// `voie` = [] ou [entry, exit, wallStart, wallEnd, box, sign, wall, wallEase, wallHalf, endZone, width, bâtiment
    /// (0/1), de, à, profil (0/1)] ; `profil_voie` = [rel, largeur, …] ; `reglages` : voir `Reglages::depuis`.
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        points: &[f64],
        cumulative: Vec<f64>,
        length: f64,
        width: f64,
        spacing: f64,
        grade: Vec<f64>,
        bend: Vec<f64>,
        equipements: &[f64],
        voie: &[f64],
        profil_voie: &[f64],
        reglages: &[f64],
    ) -> ConduiteNoyau {
        let points: Vec<[f64; 2]> = points.chunks_exact(2).map(|p| [p[0], p[1]]).collect();
        let n = points.len();
        let part = |k: usize| equipements[1 + k * n..1 + (k + 1) * n].to_vec();
        let voie = if voie.is_empty() {
            None
        } else {
            Some(Voie {
                entry: voie[0],
                exit: voie[1],
                wall_start: voie[2],
                wall_end: voie[3],
                box_pos: voie[4],
                sign: voie[5],
                wall: voie[6],
                wall_ease: voie[7],
                wall_half: voie[8],
                end_zone: voie[9],
                width: voie[10],
                building: if voie[11] != 0.0 { Some((voie[12], voie[13])) } else { None },
                profile: if voie[14] != 0.0 { Some(profil_voie.chunks_exact(2).map(|p| (p[0], p[1])).collect()) } else { None },
            })
        };
        let route = Route {
            points,
            cumulative,
            length,
            spacing,
            width,
            grade,
            bend,
            street: equipements[0] != 0.0,
            kerb: [part(0), part(1)],
            gravel: [part(2), part(3)],
            wall: [part(4), part(5)],
            voie,
        };
        let g = Reglages::depuis(reglages);
        let depart = Course::lire(&Course::vide(&route).ecrire());
        ConduiteNoyau { route, g, etat: depart, commandes: Commandes { throttle: 0.0, brake: 0.0, steer: 0.0, assist: 0 }, restants: 0, dt_sub: 0.0, attente: None }
    }

    /// Remplace l'état (nouvelle course, remise en piste du menu, choix du train : l'état JS n'est plus celui rendu).
    pub fn poser_etat(&mut self, tampon: &[f64]) {
        self.etat = Course::lire(tampon);
        self.attente = None;
        self.restants = 0;
    }

    /// L'état entier, dans le format de `Course::ecrire` (voir lib/conduite-rust.js).
    pub fn etat(&self) -> Vec<f64> {
        self.etat.ecrire()
    }

    /// `stepDrive` : fait avancer de `dt_brut` secondes. `aides` : 0 high, 1 normal, 2 off. Rend 0 (fini) ou 1 (question :
    /// `question_x` / `question_z`, puis `reprendre`).
    pub fn avancer(&mut self, dt_brut: f64, gaz: f64, frein: f64, volant: f64, aides: f64, remise: bool) -> u32 {
        let dt = clamp_js(dt_brut, 0.0, self.g.max_step);
        let steps = (dt / self.g.sub_step - 1e-9).ceil();
        self.commandes = Commandes { throttle: gaz, brake: frein, steer: volant, assist: aides as usize };
        if remise && self.etat.racing {
            self.etat = reset_to_track(&self.route, &self.etat);
        }
        self.restants = if steps > 0.0 { steps as u32 } else { 0 };
        self.dt_sub = dt / steps;
        self.attente = None;
        self.poursuivre()
    }

    /// Réponse à la question de `avancer` : le point touche-t-il le décor ?
    pub fn reprendre(&mut self, touche: bool) -> u32 {
        if let Some(attente) = self.attente.take() {
            self.etat = self.terminer(attente.suivant, attente.mur || touche);
            self.restants -= 1;
        }
        self.poursuivre()
    }

    pub fn question_x(&self) -> f64 {
        self.attente.as_ref().map_or(0.0, |a| a.suivant.car.x)
    }

    pub fn question_z(&self) -> f64 {
        self.attente.as_ref().map_or(0.0, |a| a.suivant.car.z)
    }
}

impl Course {
    /// État de `createDriveState` sans feux ni course (sert seulement à initialiser l'objet avant `poser_etat`).
    fn vide(route: &Route) -> Course {
        let (x, z, heading) = route.point_at(START_FALLBACK);
        Course {
            car: EtatVoiture::neuf(x, z, heading),
            speed: 0.0,
            distance: 0.0,
            on_track: true,
            offset: 0.0,
            surface: Nature::Asphalte,
            crashes: 0.0,
            s: 0.0,
            travelled: 0.0,
            racing: true,
            t: 0.0,
            hold: 1.0,
            lights_lit: 0.0,
            lap_time: 0.0,
            running: true,
            lap_valid: true,
            sector: 0,
            sectors: [None; 3],
            last_sectors: None,
            best_sectors: [None; 3],
            profile: Vec::new(),
            best_profile: None,
            delta: None,
            laps: 0.0,
            last_lap: None,
            last_lap_valid: true,
            best_lap: None,
            best_serial: 0.0,
            recoveries: 0.0,
            race_laps: None,
            finished: false,
            race_time: 0.0,
            tyre_compound: 1,
            tyre_wear: 0.0,
            next_compound: 2,
            stints: Vec::new(),
            pit: PIT_NEUF,
        }
    }
}

/// `resetToTrack`.
fn reset_to_track(route: &Route, c: &Course) -> Course {
    let (x, z, heading) = route.point_at(c.s);
    let mut n = c.clone();
    n.car = EtatVoiture::neuf(x, z, heading);
    n.speed = 0.0;
    n.distance = 0.0;
    n.on_track = true;
    n.offset = 0.0;
    n.surface = Nature::Asphalte;
    n.lap_valid = false;
    n.recoveries = c.recoveries + 1.0;
    n.pit = PIT_NEUF;
    n
}

fn wrap_delta(from: f64, to: f64, length: f64) -> f64 {
    let mut delta = to - from;
    if delta > length / 2.0 {
        delta -= length;
    }
    if delta < -length / 2.0 {
        delta += length;
    }
    delta
}

impl ConduiteNoyau {
    /// Enchaîne les sous-pas restants ; s'arrête sur une question.
    fn poursuivre(&mut self) -> u32 {
        while self.restants > 0 {
            let dt = self.dt_sub;
            let (suivant, mur, question) = self.sous_pas_a(dt);
            if question {
                self.attente = Some(EnAttente { suivant, mur });
                return 1;
            }
            self.etat = self.terminer(suivant, mur);
            self.restants -= 1;
        }
        0
    }

    fn progress_of(&self, c: &Course) -> f64 {
        max_js(0.0, c.laps + c.travelled / self.route.length)
    }

    /// `surfaceAt(track, s, offset)`.
    fn surface_at(&self, s: f64, offset: f64) -> SurfaceSous {
        let r = &self.route;
        let out = offset.abs() - r.width / 2.0;
        if out <= -1.0 || r.on_pit_surface(s, offset) {
            let (grip, drag, rolling) = surface_de(Nature::Asphalte);
            return SurfaceSous { kind: Nature::Asphalte, grip, drag, rolling };
        }
        let index = r.index_at(s);
        let side = if offset > 0.0 { 1 } else { 0 };
        let gravel = r.gravel[side][index];
        let mut kind = Nature::Herbe;
        if r.kerb[side][index] != 0.0 && out <= self.g.kerb_width {
            kind = Nature::Vibreur;
        } else if gravel > 0.0 && out <= self.g.kerb_width + gravel {
            kind = Nature::Gravier;
        }
        let (tg, td, tr) = surface_de(kind);
        let (ag, ad, ar) = surface_de(Nature::Asphalte);
        let blend = clamp_js((out + 1.0) / 2.0, 0.0, 1.0);
        SurfaceSous {
            kind: if blend > 0.5 { kind } else { Nature::Asphalte },
            grip: ag + (tg - ag) * blend,
            drag: ad + (td - ad) * blend,
            rolling: ar + (tr - ar) * blend,
        }
    }

    fn tyre_grip(&self, compound: usize, wear: f64) -> f64 {
        let used = clamp_js(wear, 0.0, 1.0);
        let collapse = max_js(0.0, (used - self.g.cliff_from) / (1.0 - self.g.cliff_from));
        self.g.compounds[compound][0] * (1.0 - self.g.fade * used - self.g.cliff * collapse)
    }

    fn tyre_life(&self, compound: usize, race_laps: Option<f64>) -> f64 {
        let distance = max_js(race_laps.unwrap_or(self.g.free_laps) * self.route.length, self.g.min_distance);
        distance * self.g.compounds[compound][1]
    }

    fn wear_stress(&self, car: &EtatVoiture) -> f64 {
        let speed = car.u.abs();
        let lateral = min_js(1.0, (car.u * car.r).abs() / max_lateral_accel(speed, 1.0));
        let slide = min_js(1.0, car.v.abs() / max_js(speed, 8.0) / SLIDE_FULL);
        0.8 + 0.5 * lateral + 0.8 * slide
    }

    fn add_wear(&self, wear: f64, distance: f64, life: f64, stress: f64, kind: Nature) -> f64 {
        let off = match kind {
            Nature::Herbe => self.g.off_grass,
            Nature::Gravier => self.g.off_gravel,
            _ => 0.0,
        };
        min_js(1.0, wear + distance * (stress / life + off))
    }

    /// `pitSpeedCap(toBox, served)`.
    fn pit_speed_cap(&self, to_box: f64, served: bool) -> f64 {
        let g = &self.g;
        if served || to_box < -g.pit_box_half {
            return g.pit_limit;
        }
        min_js(g.pit_limit, max_js(g.pit_creep, (2.0 * g.pit_box_decel * max_js(0.0, to_box)).sqrt()))
    }

    /// `applyPitLane(car, pit, toBox, dt)`.
    fn apply_pit_lane(&self, car: EtatVoiture, pit: Pit, to_box: f64, dt: f64) -> (EtatVoiture, Pit) {
        let g = &self.g;
        let cap = self.pit_speed_cap(to_box, pit.served);
        let (mut u, mut v, r) = (car.u, car.v, car.r);
        let speed = hypot_js(u, v);
        if speed > cap {
            let scale = max_js(cap, speed - g.pit_limiter_decel * dt) / speed;
            u *= scale;
            v *= scale;
        }
        let arrived = !pit.served && to_box <= 0.4 && to_box >= -g.pit_box_half;
        let halted = !pit.served && to_box.abs() <= g.pit_box_half && hypot_js(u, v) <= g.pit_stopped;
        let moved = EtatVoiture { u, v, r, ..car };
        if arrived || halted {
            return (halt(&moved), Pit { in_lane: true, served: false, service: g.pit_service });
        }
        (moved, Pit { in_lane: true, ..pit })
    }

    /// `slideAlong(track, s, car, offset, target, dt)`.
    fn slide_along(&self, s: f64, car: EtatVoiture, offset: f64, target: f64, dt: f64) -> EtatVoiture {
        let g = &self.g;
        let (.., along) = self.route.point_at(s);
        let nx = along.sin();
        let nz = along.cos();
        let into = signe_js(offset - target);
        let mut vx = car.u * car.heading.cos() - car.v * car.heading.sin();
        let mut vz = -(car.u * car.heading.sin() + car.v * car.heading.cos());
        let across = vx * nx + vz * nz;
        if across * into > 0.0 {
            vx -= across * nx;
            vz -= across * nz;
        }
        let keep = max_js(0.0, 1.0 - g.pit_wall_friction * dt);
        vx *= keep;
        vz *= keep;
        let wanted = if wrap_angle(along - car.heading).abs() <= std::f64::consts::PI / 2.0 { along } else { along + std::f64::consts::PI };
        let turn = g.pit_wall_turn * dt;
        let heading = car.heading + clamp_js(wrap_angle(wanted - car.heading), -turn, turn);
        EtatVoiture {
            x: car.x + (target - offset) * nx,
            z: car.z + (target - offset) * nz,
            heading,
            u: vx * heading.cos() - vz * heading.sin(),
            v: -vx * heading.sin() - vz * heading.cos(),
            r: 0.0,
            ..car
        }
    }

    /// Première moitié de `substep` : tout sauf la décision finale (mur, décor, remise en piste). Rend l'état suivant,
    /// si un mur est touché, et si la question du décor se pose.
    fn sous_pas_a(&self, dt: f64) -> (Course, bool, bool) {
        let g = &self.g;
        let r = &self.route;
        let state = &self.etat;
        let edge = r.width / 2.0;
        let t = state.t + dt;
        let mut racing = state.racing;
        let mut lights_lit = state.lights_lit;
        let mut lap_time = state.lap_time;
        let mut running = state.running;
        if !state.racing {
            lights_lit = min_js(g.lights_count, (t / g.lights_interval).floor());
            if t >= g.lights_count * g.lights_interval + state.hold {
                racing = true;
                lights_lit = 0.0;
                running = true;
                lap_time = 0.0;
            }
        }

        // `IDLE` du JS n'a pas d'`assist` : aides par défaut (high, indice 0).
        let controls = if state.racing { self.commandes } else { Commandes { throttle: 0.0, brake: 0.0, steer: 0.0, assist: 0 } };
        let surface = self.surface_at(state.s, state.offset);
        let mut pit = state.pit;
        let mut tyre_compound = state.tyre_compound;
        let mut tyre_wear = state.tyre_wear;
        let mut stints = state.stints.clone();
        let mut car;
        if pit.service > 0.0 {
            car = EtatVoiture::neuf(state.car.x, state.car.z, state.car.heading);
            let left = pit.service - dt;
            if left > 1e-9 {
                pit = Pit { service: left, ..pit };
            } else {
                pit = Pit { in_lane: true, served: true, service: 0.0 };
                tyre_compound = state.next_compound;
                tyre_wear = 0.0;
                if !state.finished {
                    stints.push(Relais { compound: tyre_compound, from: self.progress_of(state), lap: state.laps + 1.0 });
                }
            }
        } else {
            let tyre = self.tyre_grip(state.tyre_compound, state.tyre_wear);
            let sol = r.ground_under(state);
            car = step_car(
                &state.car,
                &controls,
                &Surface { grip: surface.grip, drag: surface.drag, rolling: surface.rolling, tyre },
                dt,
                sol.as_ref().unwrap_or(&SOL_PLAT),
            );
        }

        let mut now = r.closest(car.x, car.z, state.s);
        let mut offset = r.signed_offset(car.x, car.z, now.s);
        if let Some(voie) = &r.voie {
            if state.pit.service == 0.0 {
                if let Some(target) = r.pit_contact(voie, r.rel_of(now.s), state.offset * voie.sign, offset * voie.sign) {
                    car = self.slide_along(now.s, car, offset, target * voie.sign, dt);
                    now = r.closest(car.x, car.z, now.s);
                    offset = r.signed_offset(car.x, car.z, now.s);
                }
                let rel = r.rel_of(now.s);
                if state.racing && r.in_limited_lane(voie, g, rel, offset * voie.sign) {
                    (car, pit) = self.apply_pit_lane(car, pit, voie.box_pos - rel, dt);
                } else {
                    pit = PIT_NEUF;
                }
            }
        }
        let mut rubbed = false;
        if r.street && state.pit.service == 0.0 {
            let side = if offset > 0.0 { 1 } else { 0 };
            let wall = r.wall_offset_at(now.s, side);
            if wall > 0.0 && offset.abs() > wall - g.car_half && offset.abs() < wall + 4.0 && wrap_delta(state.s, now.s, r.length).abs() <= g.jump_distance {
                car = self.slide_along(now.s, car, offset, signe_js(offset) * (wall - g.car_half), dt);
                now = r.closest(car.x, car.z, now.s);
                offset = r.signed_offset(car.x, car.z, now.s);
                rubbed = true;
            }
        }
        let in_pits = r.on_pit_surface(now.s, offset);
        if state.racing && !state.finished && state.pit.service == 0.0 {
            let life = self.tyre_life(tyre_compound, state.race_laps);
            tyre_wear = self.add_wear(tyre_wear, hypot_js(car.u, car.v) * dt, life, self.wear_stress(&car), surface.kind);
        }

        let mut delta = wrap_delta(state.s, now.s, r.length);
        let mut lap_valid = state.lap_valid;
        if delta.abs() > g.jump_distance {
            delta = 0.0;
            lap_valid = false;
        }
        if state.racing && now.distance > edge + g.track_limit_margin && !in_pits {
            lap_valid = false;
        }
        if state.racing && rubbed {
            lap_valid = false;
        }

        let mut travelled = state.travelled;
        let mut sector = state.sector;
        let mut sectors = state.sectors;
        let mut last_sectors = state.last_sectors;
        let mut best_sectors = state.best_sectors;
        let mut profile = state.profile.clone();
        let mut best_profile = state.best_profile.clone();
        let mut laps = state.laps;
        let mut last_lap = state.last_lap;
        let mut last_lap_valid = state.last_lap_valid;
        let mut best_lap = state.best_lap;
        let mut best_serial = state.best_serial;
        let mut finished = state.finished;
        let mut race_time = state.race_time;
        travelled += delta;
        if running {
            lap_time += dt;
            race_time += dt;
        }

        let sector_length = r.length / g.sectors as f64;
        if running && sector < g.sectors - 1 && travelled >= (sector as f64 + 1.0) * sector_length {
            let before: f64 = sectors[..sector].iter().fold(0.0, |sum, time| sum + nul_en_zero(*time));
            for (index, time) in sectors.iter_mut().enumerate() {
                if index == sector {
                    *time = Some(lap_time - before);
                }
            }
            sector += 1;
        }

        let bin = (travelled / g.profile_bin).floor();
        if running && bin >= 0.0 && (bin as usize) < profile.len() && profile[bin as usize].is_none() {
            profile[bin as usize] = Some(lap_time);
        }
        let best = if bin >= 0.0 { best_profile.as_ref().and_then(|p| p.get(bin as usize).copied().flatten()) } else { None };
        let gap = if running { best.map(|b| lap_time - b) } else { None };

        let crossed_forward = state.s > r.length / 2.0 && now.s < r.length / 2.0 && delta > 0.0;
        if crossed_forward && !finished && travelled >= r.length * g.lap_min_progress {
            let mut done: Secteurs = [None; 3];
            for index in 0..3 {
                done[index] = if index == g.sectors - 1 {
                    Some(lap_time - sectors[..index].iter().fold(0.0, |sum, value| sum + nul_en_zero(*value)))
                } else {
                    sectors[index]
                };
            }
            laps += 1.0;
            last_lap = Some(lap_time);
            last_lap_valid = lap_valid;
            last_sectors = Some(done);
            if lap_valid {
                for index in 0..3 {
                    // `time === null || done[index] < time ? done[index] : time` ; `null < x` compare 0 à x en JS.
                    best_sectors[index] = match best_sectors[index] {
                        None => done[index],
                        Some(time) => {
                            if nul_en_zero(done[index]) < time { done[index] } else { Some(time) }
                        }
                    };
                }
                if best_lap.is_none_or(|b| lap_time < b) {
                    best_lap = Some(lap_time);
                    best_profile = Some(profile.clone());
                    best_serial += 1.0;
                }
            }
            travelled -= r.length;
            lap_time = 0.0;
            lap_valid = true;
            sector = 0;
            sectors = [None; 3];
            profile = vec![None; ((r.length / g.profile_bin).ceil() as usize) + 2];
            if let Some(race) = state.race_laps {
                if race != 0.0 && laps >= race {
                    finished = true;
                    running = false;
                }
            }
        }

        let next = Course {
            car,
            speed: hypot_js(car.u, car.v),
            distance: now.distance,
            on_track: now.distance <= edge || in_pits,
            offset,
            surface: surface.kind,
            s: now.s,
            travelled,
            racing,
            t,
            hold: state.hold,
            lights_lit,
            lap_time,
            running,
            lap_valid,
            sector,
            sectors,
            last_sectors,
            best_sectors,
            profile,
            best_profile,
            delta: gap,
            laps,
            last_lap,
            last_lap_valid,
            best_lap,
            best_serial,
            crashes: state.crashes,
            recoveries: state.recoveries,
            race_laps: state.race_laps,
            finished,
            race_time,
            tyre_compound,
            tyre_wear,
            next_compound: state.next_compound,
            stints,
            pit,
        };
        // Mur de pneus, tribune, bâtiment des stands, poteau : contre eux, remise en piste.
        let side = if offset > 0.0 { 1 } else { 0 };
        let wall = r.wall_offset_at(now.s, side);
        let hit_wall = !r.street && wall > 0.0 && offset.abs() > wall && delta.abs() <= g.jump_distance;
        let question = !hit_wall && offset.abs() > edge;
        (next, hit_wall, question)
    }

    /// Fin de `substep` : `hit` = mur touché ou décor touché.
    fn terminer(&self, next: Course, hit: bool) -> Course {
        let edge = self.route.width / 2.0;
        if hit {
            let mut reset = reset_to_track(&self.route, &next);
            reset.crashes = next.crashes + 1.0;
            return reset;
        }
        if next.distance > edge + self.g.recover_distance { reset_to_track(&self.route, &next) } else { next }
    }
}
