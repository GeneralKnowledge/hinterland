// The trial: base/weave.js, base/random.js noise and base/townplan.js beside, the same sums line for line.
const SEED: i32 = 7919;
fn mixh(mut a: i32) -> f64 {
    a = (a ^ ((a as u32) >> 13) as i32).wrapping_mul(1274126177);
    a = (a ^ ((a as u32) >> 15) as i32).wrapping_mul(2246822519u32 as i32);
    (a ^ ((a as u32) >> 16) as i32) as u32 as f64
}
#[inline]
pub fn noise(x: f64, z: f64, s: i32) -> f64 {
    let (ix, iz) = (x.floor(), z.floor());
    let (mut fx, mut fz) = (x - ix, z - iz);
    fx = fx * fx * fx * (fx * (fx * 6. - 15.) + 10.);
    fz = fz * fz * fz * (fz * (fz * 6. - 15.) + 10.);
    let xx = (ix as i64 as i32).wrapping_mul(374761393);
    let u = xx.wrapping_add(374761393);
    let sd = s.wrapping_add(SEED).wrapping_mul(1442695041);
    let z0 = (iz as i64 as i32).wrapping_mul(668265263);
    let v = z0.wrapping_add(668265263) ^ sd;
    let w = z0 ^ sd;
    let (a, b, c, d) = (mixh(xx ^ w), mixh(u ^ w), mixh(xx ^ v), mixh(u ^ v));
    ((a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 4294967296.) * 2. - 1.
}
#[unsafe(no_mangle)]
pub extern "C" fn noise1(x: f64, z: f64, s: i32) -> f64 { noise(x, z, s) }
#[unsafe(no_mangle)]
pub extern "C" fn alloc(n: usize) -> *mut f64 { let mut v = vec![0f64; n]; let p = v.as_mut_ptr(); std::mem::forget(v); p }
// five octaves over n x n points
#[unsafe(no_mangle)]
pub unsafe extern "C" fn field(out: *mut f64, n: usize, step: f64) {
    let o = unsafe { std::slice::from_raw_parts_mut(out, n * n) };
    for j in 0..n { for i in 0..n {
        let (x, z) = (i as f64 * step, j as f64 * step);
        let (mut a, mut h, mut f) = (1., 0., 1. / 64.);
        for k in 0..5 { h += a * noise(x * f, z * f, 2100 + k); a *= 0.5; f *= 2.; }
        o[j * n + i] = h;
    } }
}
#[unsafe(no_mangle)]
pub unsafe extern "C" fn beside(pts: *const f64, m: usize, out: *mut f64, n: usize, step: f64) {
    let p = unsafe { std::slice::from_raw_parts(pts, m * 2) };
    let o = unsafe { std::slice::from_raw_parts_mut(out, n * n) };
    for j in 0..n { for i in 0..n {
        let (x, z) = (i as f64 * step, j as f64 * step);
        let mut b = f64::INFINITY;
        for k in 1..m {
            let (ax, az) = (p[k * 2 - 2], p[k * 2 - 1]);
            let (dx, dz) = (p[k * 2] - ax, p[k * 2 + 1] - az);
            let mut ll = dx * dx + dz * dz; if ll == 0. { ll = 1e-12 }
            let t = (((x - ax) * dx + (z - az) * dz) / ll).min(1.).max(0.);
            let (u, v) = (x - ax - dx * t, z - az - dz * t);
            let d = u * u + v * v; if d < b { b = d }
        }
        o[j * n + i] = b.sqrt();
    } }
}

pub const IN: usize = 8; // x z r flags tag y of -   flags: 1 going 2 heavy 4 minds 8 firm
#[derive(Clone, Copy, Default)]
struct O { x: f64, z: f64, now: f64, r: f64, tag: i32, of: i32, going: bool, heavy: bool, minds: bool, firm: bool, known: bool,
  ox: f64, oz: f64, ux: f64, uz: f64, vx: f64, vz: f64, amp: f64, fx: f64, fz: f64, turn: f64, px: f64, pz: f64, ax: f64, az: f64, next: u32 }
pub struct W { o: Vec<O>, now: f64, turn: i32, keys: Vec<i64>, head: Vec<u32>, tail: Vec<u32>, mask: usize, pub input: Vec<f64>, pub out: Vec<f64> }
const NO: u32 = u32::MAX;
fn hyp(a: f64, b: f64) -> f64 { (a * a + b * b).sqrt() }
fn drift(w: f64, x: f64, z: f64) -> f64 {
    0.42 * noise(x / 7.3 + w * 0.317, z / 7.3 - w * 0.193, 2111) + 0.2 * noise(x / 2.9 - w * 0.071, z / 2.9 + w * 0.137, 2112)
}
impl W {
    pub fn new(max: usize) -> W { let c = (max * 2).next_power_of_two();
        W { o: vec![O::default(); max], now: 0., turn: 0, keys: vec![i64::MIN; c], head: vec![NO; c], tail: vec![NO; c], mask: c - 1, input: vec![0.; max * IN], out: vec![0.; max * 3] } }
    fn slot(&self, k: i64) -> usize { let mut i = ((k as u64).wrapping_mul(0x9E3779B97F4A7C15) >> 40) as usize & self.mask;
        while self.keys[i] != k && self.keys[i] != i64::MIN { i = (i + 1) & self.mask } i }
    fn push(&self, o: &O) -> (f64, f64) {
        let (x, z) = (o.x + o.ox, o.z + o.oz);
        let (i, j) = ((x / 4.).floor() as i64, (z / 4.).floor() as i64);
        let mut l: [(f64, u32); 10] = [(0., 0); 10]; let mut n = 0; // the nine nearest, kept in order as they are found
        for a in -2..=2 { for b in -2..=2 {
            let mut q = self.head[self.slot((i + a) * 100003 + j + b)];
            while q != NO { let p = &self.o[q as usize];
                if !std::ptr::eq(p, o) && !(o.of != 0 && p.of == o.of) {
                    let d = hyp(p.x + p.ox - x, p.z + p.oz - z);
                    if d < 6. + p.r { let mut k = n; while k > 0 && l[k - 1].0 > d { l[k] = l[k - 1]; k -= 1 } l[k] = (d, q); if n < 9 { n += 1 } }
                }
                q = p.next } } }
        let (mut ax, mut az) = (0., 0.);
        for &(d, q) in &l[..n] { let q = &self.o[q as usize];
            let wary = if q.firm && !o.firm && o.tag % 30 != 0 { 1. } else { 0. };
            let (mut dx, mut dz) = (q.x + q.ox - x, q.z + q.oz - z);
            let r = o.r + q.r + 0.4 * wary;
            let (wx, wz) = (o.vx + o.ux - q.vx - q.ux, o.vz + o.uz - q.vz - q.uz);
            let mine = (if q.going && !q.heavy && hyp(q.vx, q.vz) > 0.25 { 1. } else { 1.5 }) + 0.7 * wary;
            if d < r + 0.12 {
                let k = ((26. * (r + 0.12 - d)).min(9.) * mine) / if d == 0. { 1. } else { d };
                if d < 0.01 { dx = o.vz; dz = -o.vx }
                ax -= dx * k; az -= dz * k; if d < r { continue }
            }
            let (a, b, c) = (wx * wx + wz * wz, dx * wx + dz * wz, d * d - r * r);
            let e = b * b - a * c;
            if a < 0.01 || b <= 0. || e <= 0. { continue }
            let t = ((b - e.sqrt()) / a).max(0.12);
            if t > 3. * 1.4 { continue }
            let (mut nx, mut nz) = (-(dx - wx * t), -(dz - wz * t));
            let w = a.sqrt(); let s = (dx * wz - dz * wx) / w; let mut l = hyp(nx, nz); if l == 0. { l = 1. }
            let side = (if s < 0.03 { 0.9 } else { -0.9 }) * (1. - s.abs() / r).max(0.);
            nx = nx / l + (wz / w) * side; nz = nz / l - (wx / w) * side;
            let f = (((1.5 * (-t / 3.).exp()) / (t * t)) * (2. / t + 1. / 3.)).min(7.) * mine;
            ax += nx * f; az += nz * f;
        }
        (ax, az)
    }
    pub fn step(&mut self, now: f64, n: usize) {
        let gone = now - self.now; self.now = now;
        self.keys.fill(i64::MIN); self.head.fill(NO);
        for i in 0..n {
            let q = &self.input[i * IN..i * IN + IN]; let (x, z) = (q[0], q[1]); let fl = q[3] as i32;
            let o = &mut self.o[i]; let dt = if o.known { now - o.now } else { 0. };
            if !o.known || dt < 0. || dt > 0.6 || hyp(x - o.x, z - o.z) > 0.6 + 8. * dt { *o = O { px: x, pz: z, known: true, ..O::default() } }
            else if dt > 0. { let k = (dt * 6.).min(1.); o.vx += ((x - o.x) / dt - o.vx) * k; o.vz += ((z - o.z) / dt - o.vz) * k }
            o.x = x; o.z = z; o.now = now; o.r = q[2]; o.tag = q[4] as i32; o.of = q[6] as i32;
            o.going = fl & 1 != 0; o.heavy = fl & 2 != 0; o.minds = fl & 4 != 0; o.firm = fl & 8 != 0; o.next = NO;
            let c = ((x + o.ox) / 4.).floor() as i64 * 100003 + ((z + o.oz) / 4.).floor() as i64;
            let s = self.slot(c);
            if self.head[s] == NO { self.keys[s] = c; self.head[s] = i as u32 } else { let t = self.tail[s] as usize; self.o[t].next = i as u32 }
            self.tail[s] = i as u32;
        }
        let dt = gone.min(0.1); if dt <= 0. { return }
        self.turn ^= 1;
        for i in 0..n { let o = self.o[i];
            if !o.going { let k = (1. - 4. * dt).max(0.); let o = &mut self.o[i]; o.ox *= k; o.oz *= k; o.ux = 0.; o.uz = 0.; o.amp *= k; continue }
            let v = hyp(o.vx, o.vz); let (mut fx, mut fz) = (o.fx, o.fz);
            if v <= 0.25 || !o.minds { fx = 0.; fz = 0. }
            else if o.tag % 2 == self.turn { let (a, b) = self.push(&self.o[i]); fx += (a - fx) * 0.5; fz += (b - fz) * 0.5 }
            let k = if o.heavy { 0.45 } else if o.firm { 0.25 } else { 1. };
            let o = &mut self.o[i]; o.fx = fx; o.fz = fz;
            o.amp += ((if v > 0.35 { if o.heavy { 0.4 } else { 1. } } else { 0. }) - o.amp) * (dt * 1.2).min(1.);
            let by = if o.amp > 0.01 { o.amp * drift(o.tag as f64, o.x, o.z) / if v == 0. { 1. } else { v } } else { 0. };
            o.ax = fx * k - 1.1 * (o.ox + o.vz * by) - 2.1 * o.ux;
            o.az = fz * k - 1.1 * (o.oz - o.vx * by) - 2.1 * o.uz;
        }
        for (i, o) in self.o[..n].iter_mut().enumerate() {
            if o.going {
                let v = hyp(o.vx, o.vz); let (fx, fz) = if v > 0.05 { (o.vx / v, o.vz / v) } else { (0., 0.) };
                o.ux += o.ax * dt; o.uz += o.az * dt;
                let (mut on, mut by) = (o.ux * fx + o.uz * fz, o.uz * fx - o.ux * fz);
                let w = (if o.heavy { 0.18 } else { 0.3 }) + (if o.heavy { 0.12 } else { 0.4 }) * v;
                by = by.min(w).max(-w); on = on.min(0.35 * v + 0.15).max(-0.75 * v - 0.1);
                if v > 0.05 { o.ux = on * fx - by * fz; o.uz = on * fz + by * fx }
                else { let h = hyp(o.ux, o.uz); let k = (0.35 / if h == 0. { 1. } else { h }).min(1.); o.ux *= k; o.uz *= k }
                let (mut ox, mut oz) = (o.ox + o.ux * dt, o.oz + o.uz * dt); let l = hyp(ox, oz);
                if l > 1.5 { ox *= 1.5 / l; oz *= 1.5 / l }
                o.ox = ox; o.oz = oz;
                let (dx, dz) = (o.x + ox - o.px, o.z + oz - o.pz); let mut turn = 0.;
                if v > 0.25 && hyp(dx, dz) > 0.2 * dt { turn = (-dx).atan2(-dz) - (-o.vx).atan2(-o.vz);
                    turn = (turn - 6.2831853 * (turn / 6.2831853 + 0.5).floor()).min(0.9).max(-0.9) }
                o.turn += (turn - o.turn) * (dt * 5.).min(1.); o.px = o.x + ox; o.pz = o.z + oz;
            }
            self.out[i * 3] = o.x + o.ox; self.out[i * 3 + 1] = o.z + o.oz; self.out[i * 3 + 2] = o.turn;
        }
    }
}
#[unsafe(no_mangle)] pub extern "C" fn weave_new(max: usize) -> *mut W { Box::into_raw(Box::new(W::new(max))) }
#[unsafe(no_mangle)] pub unsafe extern "C" fn weave_in(w: *mut W) -> *mut f64 { unsafe { (&mut *w).input.as_mut_ptr() } }
#[unsafe(no_mangle)] pub unsafe extern "C" fn weave_out(w: *mut W) -> *mut f64 { unsafe { (&mut *w).out.as_mut_ptr() } }
#[unsafe(no_mangle)] pub unsafe extern "C" fn weave_step(w: *mut W, now: f64, n: usize) { unsafe { (&mut *w).step(now, n) } }
