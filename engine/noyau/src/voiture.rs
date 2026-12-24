// Dynamique de la monoplace : portage de `lib/car-physics.js` (`stepCar` et les fonctions qu'il appelle).
//
// Règle de portage (docs/SPEC-MOTEUR.md, tranche 5) : même ordre d'opérations que le JavaScript, parenthèses
// comprises (`a * b * c` du JS est `(a * b) * c`), pas de multiplication-addition fusionnée, `Math.min` / `Math.max` /
// `Math.sign` / `Math.tanh` recopiés (`min_js`, `max_js`, `signe_js`, `tanh_js`) parce que leurs cas limites
// (NaN, zéros signés, branches de fdlibm) ne sont pas ceux des méthodes de `f64`.

pub const G: f64 = 9.81;

pub mod car {
    pub const MASS: f64 = 800.0;
    pub const WHEELBASE: f64 = 3.6;
    pub const FRONT_AXLE: f64 = 2.0;
    pub const REAR_AXLE: f64 = 1.6;
    pub const CG_HEIGHT: f64 = 0.3;
    pub const YAW_INERTIA: f64 = 1100.0;
    pub const TYRE_GRIP: f64 = 1.9;
    pub const FRONT_STIFFNESS: f64 = 12.0;
    pub const REAR_STIFFNESS: f64 = 16.0;
    pub const DOWNFORCE: f64 = 2.7;
    pub const FRONT_DOWNFORCE_SHARE: f64 = 0.45;
    pub const DRAG: f64 = 0.72;
    pub const ROLLING: f64 = 120.0;
    pub const POWER: f64 = 560e3;
    pub const ENGINE_TORQUE: f64 = 520.0;
    pub const WHEEL_RADIUS: f64 = 0.34;
    pub const REVERSE_FORCE: f64 = 3500.0;
    pub const REVERSE_MAX: f64 = 10.0;
    pub const ENGINE_BRAKING: f64 = 110.0;
    pub const BRAKE_BIAS: f64 = 0.7;
}

pub const GEARS: [f64; 8] = [21.0, 14.5, 11.2, 9.0, 7.5, 6.4, 5.65, 5.03];
const IDLE_RPM: f64 = 5000.0;
const REV_LIMIT: f64 = 13000.0;
const UPSHIFT_RPM: f64 = 12200.0;
const DOWNSHIFT_RPM: f64 = 7000.0;
const SHIFT_TIME: f64 = 0.08;

const STABILITY_GAIN: f64 = 12.0;
const STABILITY_MAX_TORQUE: f64 = 7000.0;
const STABILITY_FULL_SPEED: f64 = 12.0;

/// Niveaux d'aides (`ASSISTS`) : steer, stability, traction, brakeSteer. Indice 0 = `high` (le défaut), 1 = `normal`, 2 = `off`.
struct Aides {
    steer: f64,
    stability: f64,
    traction: bool,
    brake_steer: f64,
}
const AIDES: [Aides; 3] = [
    Aides { steer: 1.0, stability: 1.6, traction: true, brake_steer: 0.6 },
    Aides { steer: 1.15, stability: 1.0, traction: true, brake_steer: 0.4 },
    Aides { steer: 1.3, stability: 0.0, traction: false, brake_steer: 0.15 },
];
const TRACTION_MAX_SHARE: f64 = 0.92;
const TRACTION_LATERAL_MARGIN: f64 = 1.15;

const LATERAL_FLOOR: f64 = 0.75;
const FRONT_FLOOR: f64 = 0.2;
const BRAKE_RATE_PRESS: f64 = 5.0;
const BRAKE_RATE_RELEASE: f64 = 15.0;
const STEER_RATE_PRESS: f64 = 6.0;
const STEER_RATE_RELEASE: f64 = 10.0;
const MIN_SLIP_SPEED: f64 = 4.0;
const MAX_STEER_ANGLE: f64 = 0.45;
const HOLD_SPEED: f64 = 0.5;

/// `Math.min(a, b)` : NaN si l'un des deux l'est, et −0 avant +0.
pub fn min_js(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        return f64::NAN;
    }
    if a == 0.0 && b == 0.0 {
        return if a.is_sign_negative() { a } else { b };
    }
    if a < b { a } else { b }
}

/// `Math.max(a, b)` : NaN si l'un des deux l'est, et +0 avant −0.
pub fn max_js(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        return f64::NAN;
    }
    if a == 0.0 && b == 0.0 {
        return if a.is_sign_negative() { b } else { a };
    }
    if a > b { a } else { b }
}

/// `Math.sign` : 0, −0 et NaN inchangés.
pub fn signe_js(x: f64) -> f64 {
    if x > 0.0 {
        1.0
    } else if x < 0.0 {
        -1.0
    } else {
        x
    }
}

/// `clamp = Math.min(max, Math.max(min, value))` des modules JS.
pub fn clamp_js(value: f64, min: f64, max: f64) -> f64 {
    min_js(max, max_js(min, value))
}

/// `Math.tanh` de V8 (fdlibm `s_tanh.c`, `src/base/ieee754.cc`) : les branches ne sont pas celles de la bibliothèque
/// mathématique de Rust (musl), qui peut différer au dernier bit.
pub fn tanh_js(x: f64) -> f64 {
    let bits = x.to_bits();
    let jx = (bits >> 32) as u32 as i32;
    let ix = jx & 0x7FFF_FFFF;
    if ix >= 0x7FF0_0000 {
        return if jx >= 0 { 1.0 / x + 1.0 } else { 1.0 / x - 1.0 };
    }
    let z;
    if ix < 0x4036_0000 {
        if ix < 0x3E30_0000 {
            return x; // |x| < 2^-28
        }
        if ix >= 0x3FF0_0000 {
            let t = (2.0 * x.abs()).exp_m1();
            z = 1.0 - 2.0 / (t + 2.0);
        } else {
            let t = (-2.0 * x.abs()).exp_m1();
            z = -t / (t + 2.0);
        }
    } else {
        z = 1.0 - 1.0e-300;
    }
    if jx >= 0 { z } else { -z }
}

#[inline]
fn pow2(x: f64) -> f64 {
    x * x
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct EtatVoiture {
    pub x: f64,
    pub z: f64,
    pub heading: f64,
    pub u: f64,
    pub v: f64,
    pub r: f64,
    pub steer: f64,
    pub gear: u32,
    pub rpm: f64,
    pub shift: f64,
    pub fx: f64,
    pub side: f64,
    pub brake_pedal: f64,
}

impl EtatVoiture {
    /// `createCarState`.
    pub fn neuf(x: f64, z: f64, heading: f64) -> EtatVoiture {
        EtatVoiture { x, z, heading, u: 0.0, v: 0.0, r: 0.0, steer: 0.0, gear: 1, rpm: IDLE_RPM, shift: 0.0, fx: 0.0, side: 0.0, brake_pedal: 0.0 }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Commandes {
    pub throttle: f64,
    pub brake: f64,
    pub steer: f64,
    /// 0 = high (défaut), 1 = normal, 2 = off.
    pub assist: usize,
}

#[derive(Clone, Copy, Debug)]
pub struct Surface {
    pub grip: f64,
    pub drag: f64,
    pub rolling: f64,
    /// Adhérence des pneus montés (`surface.tyre ?? 1`).
    pub tyre: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct Sol {
    pub forward: f64,
    pub left: f64,
    pub load: f64,
}

pub const SOL_PLAT: Sol = Sol { forward: 0.0, left: 0.0, load: 1.0 };

pub fn downforce_at(speed: f64) -> f64 {
    car::DOWNFORCE * speed * speed
}

pub fn max_lateral_accel(speed: f64, surface_grip: f64) -> f64 {
    (car::TYRE_GRIP * surface_grip * (car::MASS * G + downforce_at(speed))) / car::MASS
}

pub fn max_steer_angle(speed: f64) -> f64 {
    let needed = (1.15 * car::WHEELBASE * max_lateral_accel(speed, 1.0)) / max_js(speed * speed, 4.0);
    clamp_js(needed, 0.04, MAX_STEER_ANGLE)
}

pub fn rpm_at(speed: f64, gear: u32) -> f64 {
    let rpm = ((speed.abs() / car::WHEEL_RADIUS) * GEARS[(gear - 1) as usize] * 60.0) / (2.0 * std::f64::consts::PI);
    clamp_js(rpm, IDLE_RPM, REV_LIMIT)
}

pub fn engine_force(speed: f64, gear: u32) -> f64 {
    let by_torque = (car::ENGINE_TORQUE * GEARS[(gear - 1) as usize]) / car::WHEEL_RADIUS;
    let by_power = car::POWER / max_js(speed.abs(), 5.0);
    min_js(by_torque, by_power)
}

pub fn engine_brake_force(rpm: f64, gear: u32) -> f64 {
    let torque = car::ENGINE_BRAKING * clamp_js(rpm / REV_LIMIT, 0.35, 1.0);
    (torque * GEARS[(gear - 1) as usize]) / car::WHEEL_RADIUS
}

/// `stepCar(car, input, surface, dt, ground)`.
pub fn step_car(c: &EtatVoiture, input: &Commandes, surface: &Surface, dt: f64, ground: &Sol) -> EtatVoiture {
    let (mass, wheelbase, a, b) = (car::MASS, car::WHEELBASE, car::FRONT_AXLE, car::REAR_AXLE);
    let throttle = clamp_js(input.throttle, 0.0, 1.0);
    let brake = clamp_js(input.brake, 0.0, 1.0);
    let steer_target = clamp_js(input.steer, -1.0, 1.0);
    let previous_pedal = c.brake_pedal;
    let brake_rate = if brake > previous_pedal { BRAKE_RATE_PRESS } else { BRAKE_RATE_RELEASE };
    let brake_pedal = previous_pedal + (brake - previous_pedal) * (1.0 - (-brake_rate * dt).exp());
    let (mut u, mut v, mut r, mut gear, mut shift) = (c.u, c.v, c.r, c.gear, c.shift);
    let tune = &AIDES[input.assist.min(2)];

    let rate = if steer_target.abs() > c.steer.abs() { STEER_RATE_PRESS } else { STEER_RATE_RELEASE };
    let steer = c.steer + (steer_target - c.steer) * (1.0 - (-rate * dt).exp());
    let speed = u.abs();
    let tyre = surface.tyre;
    let delta = steer * max_steer_angle(speed) * tune.steer * min_js(1.0, tyre);

    // Boîte automatique.
    let mut rpm = rpm_at(u, gear);
    if shift <= 0.0 && u > 0.0 {
        if rpm > UPSHIFT_RPM && (gear as usize) < GEARS.len() {
            gear += 1;
            shift = SHIFT_TIME;
        } else if rpm < DOWNSHIFT_RPM && gear > 1 {
            gear -= 1;
            shift = SHIFT_TIME;
        }
        rpm = rpm_at(u, gear);
    }
    shift = max_js(0.0, shift - dt);

    // Charges verticales.
    let down = downforce_at(speed);
    let transfer = (c.fx * car::CG_HEIGHT) / wheelbase;
    let weight = mass * G * ground.load;
    let load_front = max_js(300.0, (weight * b) / wheelbase + car::FRONT_DOWNFORCE_SHARE * down - transfer);
    let load_rear = max_js(300.0, (weight * a) / wheelbase + (1.0 - car::FRONT_DOWNFORCE_SHARE) * down + transfer);
    let mu = car::TYRE_GRIP * surface.grip * tyre;
    let cap_front = mu * load_front;
    let cap_rear = mu * load_rear;

    // Demandes longitudinales.
    let mut drive = 0.0;
    if throttle > 0.0 && shift <= 0.0 && rpm < REV_LIMIT {
        drive = throttle * engine_force(speed, gear);
    } else if throttle == 0.0 && brake > 0.0 && u <= 0.5 && u > -car::REVERSE_MAX {
        drive = -car::REVERSE_FORCE * brake;
    } else if throttle == 0.0 && u > 0.5 {
        drive = -engine_brake_force(rpm, gear) * (1.0 - min_js(1.0, steer.abs() * 4.0));
    }
    let brake_force = brake_pedal * (1.0 - tune.brake_steer * steer.abs());
    let brake_total = if brake > 0.0 && u > 0.5 { brake_force * mu * (weight + down) } else { 0.0 };
    let force_front = clamp_js(-brake_total * car::BRAKE_BIAS, -cap_front, cap_front);
    let lateral_used = min_js(c.side.abs() * TRACTION_LATERAL_MARGIN, cap_rear);
    let drive_room = if tune.traction {
        min_js(TRACTION_MAX_SHARE * cap_rear, (pow2(cap_rear) - pow2(lateral_used)).sqrt())
    } else {
        cap_rear
    };
    let drive_limited = clamp_js(drive, -drive_room, drive_room);
    let force_rear = clamp_js(drive_limited - brake_total * (1.0 - car::BRAKE_BIAS), -cap_rear, cap_rear);

    // Cercle de frottement.
    let lateral_front = max_js(pow2(cap_front) - pow2(force_front), pow2(FRONT_FLOOR * cap_front)).sqrt();
    let lateral_rear = max_js(pow2(cap_rear) - pow2(force_rear), pow2(LATERAL_FLOOR * cap_rear)).sqrt();

    // Dérives.
    let slip_speed = max_js(speed, MIN_SLIP_SPEED);
    let direction = if u >= 0.0 { 1.0 } else { -1.0 };
    let slip_front = (v + a * r).atan2(slip_speed) - delta * direction * (speed / slip_speed);
    let slip_rear = (v - b * r).atan2(slip_speed);
    let side_front = -lateral_front * tanh_js(car::FRONT_STIFFNESS * slip_front);
    let side_rear = -lateral_rear * tanh_js(car::REAR_STIFFNESS * slip_rear);

    // Aide à la stabilité.
    let wanted_yaw = (u * delta.tan()) / wheelbase;
    let excess = r - wanted_yaw;
    let speed_factor = clamp_js(speed / STABILITY_FULL_SPEED, 0.0, 1.0);
    let max_assist = STABILITY_MAX_TORQUE * max_js(1.0, tune.stability);
    let assist = if excess * r > 0.0 {
        clamp_js(-car::YAW_INERTIA * STABILITY_GAIN * tune.stability * excess * speed_factor, -max_assist, max_assist)
    } else {
        0.0
    };

    // Pesanteur dans la pente.
    let held = speed < HOLD_SPEED && throttle == 0.0 && brake == 0.0;
    let incline = if held { 0.0 } else { G / (1.0 + pow2(ground.forward) + pow2(ground.left)).sqrt() };

    let force_x = force_front + force_rear - side_front * delta.sin();
    u += (force_x / mass + r * v - incline * ground.forward) * dt;
    v += ((side_front * delta.cos() + side_rear) / mass - r * u - incline * ground.left) * dt;
    r += ((a * side_front * delta.cos() - b * side_rear + assist) / car::YAW_INERTIA) * dt;

    // Résistances.
    let resist = ((car::ROLLING + car::DRAG * u * u) / mass + surface.rolling + surface.drag * u.abs()) * dt;
    u = if u.abs() <= resist { 0.0 } else { u - signe_js(u) * resist };
    if surface.drag > 0.0 {
        v -= v * min_js(1.0, surface.drag * dt);
    }

    let heading = c.heading + r * dt;
    let x = c.x + (u * heading.cos() - v * heading.sin()) * dt;
    let z = c.z - (u * heading.sin() + v * heading.cos()) * dt;
    EtatVoiture { x, z, heading, u, v, r, steer, gear, rpm, shift, fx: force_front + force_rear, side: side_rear, brake_pedal }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn min_max_signe_comme_math() {
        assert!(min_js(f64::NAN, 1.0).is_nan());
        assert!(min_js(0.0, -0.0).is_sign_negative());
        assert!(max_js(-0.0, 0.0).is_sign_positive());
        assert_eq!(signe_js(-3.0), -1.0);
        assert!(signe_js(f64::NAN).is_nan());
        assert!(signe_js(-0.0).is_sign_negative());
    }

    #[test]
    fn tanh_est_borne_et_impair() {
        assert!((tanh_js(0.5) + tanh_js(-0.5)).abs() < 1e-18);
        assert!(tanh_js(40.0) < 1.0 + 1e-15 && tanh_js(40.0) > 0.999999);
        assert_eq!(tanh_js(1e-30), 1e-30);
    }

    #[test]
    fn depart_plein_gaz_accelere_en_ligne_droite() {
        let mut c = EtatVoiture::neuf(0.0, 0.0, 0.0);
        let input = Commandes { throttle: 1.0, brake: 0.0, steer: 0.0, assist: 0 };
        let surface = Surface { grip: 1.0, drag: 0.0, rolling: 0.0, tyre: 1.0 };
        for _ in 0..240 {
            c = step_car(&c, &input, &surface, 1.0 / 240.0, &SOL_PLAT);
        }
        assert!(c.u > 8.0, "u = {}", c.u);
        assert!(c.v.abs() < 1e-9 && c.z.abs() < 1e-9, "v = {}, z = {}", c.v, c.z);
    }
}
