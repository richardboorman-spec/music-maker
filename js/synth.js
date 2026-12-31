// Every instrument in the app is made here from maths. (Singers are in voice.js, and extras are recordings.)
// Notes are rendered once into plain arrays, then simply played back, which keeps
// slower tablets happy.

const TAU = Math.PI * 2;
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export const noiseFrom = r => () => r() * 2 - 1;

// A decaying sine, as a resonator. Very cheap, and the backbone of anything struck or plucked.
function ring(out, sr, f, amp, tau, { at = 0, phase = 0, attack = 0 } = {}) {
  if (f > sr * 0.46 || amp === 0) return;
  const w = TAU * f / sr, r = Math.exp(-1 / (tau * sr));
  const a1 = 2 * r * Math.cos(w), a2 = -r * r;
  let y1 = amp * Math.sin(phase - w) / r, y2 = amp * Math.sin(phase - 2 * w) / (r * r);
  const start = Math.floor(at * sr), atk = Math.max(1, attack * sr);
  const end = Math.min(out.length, start + Math.ceil(tau * 7.5 * sr));
  for (let i = start, k = 0; i < end; i++, k++) {
    const y = a1 * y1 + a2 * y2;
    y2 = y1; y1 = y;
    out[i] += k < atk ? y * (k / atk) : y;
  }
}

export class Biquad {
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  set(type, f, q, sr, gain = 0) {
    const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { // peak
      const A = Math.pow(10, gain / 40);
      b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
export const filt = (type, f, q, sr, gain) => new Biquad().set(type, f, q, sr, gain);
export function filter(out, ...bqs) {
  for (let i = 0; i < out.length; i++) { let v = out[i]; for (const b of bqs) v = b.run(v); out[i] = v; }
  return out;
}

// Smooth-edged sawtooth, so high notes don't fizz.
export function sawOsc(phase0) {
  let p = phase0;
  return dt => {
    p += dt; if (p >= 1) p -= 1;
    let v = 2 * p - 1;
    if (p < dt) { const t = p / dt; v -= t + t - t * t - 1; }
    else if (p > 1 - dt) { const t = (p - 1) / dt; v -= t * t + t + t + 1; }
    return v;
  };
}

export function finish(out, sr, level, fade = 0.02) {
  let peak = 0;
  for (let i = 0; i < out.length; i++) { const a = Math.abs(out[i]); if (a > peak) peak = a; }
  const g = peak > 0 ? level / peak : 0, n = Math.min(out.length, Math.floor(fade * sr));
  for (let i = 0; i < out.length; i++) out[i] *= g;
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}
export const HELD = 4.4; // seconds. Long enough to hold a whole bar at the slowest speed.
export const buf = (sec, sr) => new Float32Array(Math.ceil(sec * sr));
export function burst(out, sr, r, amp, tau, at = 0, filters = [], attack = 0) {
  const n = noiseFrom(r), s = Math.floor(at * sr), end = Math.min(out.length, s + Math.ceil(tau * 7 * sr));
  const k = Math.exp(-1 / (tau * sr)); let e = amp; const atk = attack * sr;
  for (let i = s, j = 0; i < end; i++, j++) {
    let v = n(); for (const f of filters) v = f.run(v);
    out[i] += v * e * (j < atk ? j / atk : 1);
    if (j >= atk) e *= k;
  }
}
// A drum skin: pitch falls quickly as it settles.
function thump(out, sr, f1, f0, drop, amp, tau, drive = 1) {
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr, f = f0 + (f1 - f0) * Math.exp(-t / drop);
    ph += TAU * f / sr;
    const a = Math.exp(-t / tau) * Math.min(1, t / 0.0008);
    out[i] += amp * Math.tanh(Math.sin(ph) * a * drive) / Math.tanh(drive);
  }
}
function metal(out, sr, base, amp, tau, r, hp = 7000) {
  const ratios = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523], ph = ratios.map(() => r());
  const n = noiseFrom(r), h = filt('hp', hp, 0.8, sr), b = filt('bp', 10000, 0.7, sr);
  const k = Math.exp(-1 / (tau * sr)); let e = amp;
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    for (let j = 0; j < 6; j++) { ph[j] += base * ratios[j] / sr; ph[j] -= Math.floor(ph[j]); v += ph[j] < 0.5 ? 1 : -1; }
    v = v / 6 + n() * 0.45;
    out[i] += (h.run(v) + b.run(v) * 0.4) * e; e *= k;
  }
}

// ---------------------------------------------------------------- drums
const DRUMS = {
  band: {
    boom(sr, r) { const o = buf(0.5, sr); thump(o, sr, 165, 52, 0.022, 1, 0.13, 1.6); burst(o, sr, r, 0.35, 0.006, 0, [filt('lp', 3800, 0.7, sr)]); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.4, sr); ring(o, sr, 188, 0.55, 0.055); ring(o, sr, 331, 0.3, 0.035); burst(o, sr, r, 0.8, 0.075, 0, [filt('hp', 1400, 0.7, sr), filt('peak', 4200, 0.8, sr, 5)]); burst(o, sr, r, 0.5, 0.008, 0, [filt('hp', 2500, 0.7, sr)]); return finish(o, sr, 0.72); },
    tick(sr, r) { const o = buf(0.14, sr); metal(o, sr, 420, 1, 0.022, r, 7500); return finish(o, sr, 0.3); },
    tss(sr, r) { const o = buf(0.7, sr); metal(o, sr, 420, 1, 0.15, r, 6800); return finish(o, sr, 0.32); },
    pop(sr, r) { const o = buf(0.45, sr); thump(o, sr, 250, 148, 0.03, 1, 0.12, 1.2); burst(o, sr, r, 0.2, 0.008, 0, [filt('lp', 3000, 0.7, sr)]); return finish(o, sr, 0.62); },
  },
  rock: { // a big kit in a big room
    boom(sr, r) { const o = buf(0.6, sr); thump(o, sr, 210, 49, 0.02, 1, 0.15, 2.4); burst(o, sr, r, 0.6, 0.0045, 0, [filt('bp', 3300, 0.8, sr)]); ring(o, sr, 98, 0.22, 0.08); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.7, sr); ring(o, sr, 196, 0.75, 0.075); ring(o, sr, 287, 0.35, 0.05); burst(o, sr, r, 1, 0.09, 0, [filt('hp', 900, 0.7, sr), filt('peak', 2300, 0.8, sr, 5)]); burst(o, sr, r, 0.34, 0.17, 0.012, [filt('bp', 1500, 0.5, sr)], 0.01); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.3); return finish(o, sr, 0.62, 0.1); },
    tick(sr, r) { const o = buf(0.2, sr); metal(o, sr, 330, 1, 0.034, r, 5200); return finish(o, sr, 0.32); },
    tss(sr, r) { const o = buf(1.3, sr); metal(o, sr, 330, 1, 0.33, r, 4200); burst(o, sr, r, 0.5, 0.25, 0, [filt('hp', 5200, 0.7, sr)]); return finish(o, sr, 0.33, 0.1); },
    pop(sr, r) { const o = buf(0.5, sr); [[562, 1, 0.09], [845, 0.75, 0.075], [1410, 0.25, 0.03], [2270, 0.18, 0.02]].forEach(([f, a, t]) => ring(o, sr, f, a, t)); burst(o, sr, r, 0.35, 0.003, 0, [filt('hp', 1200, 0.7, sr)]); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.6); return finish(o, sr, 0.42); },
  },
  boombox: {
    boom(sr, r) { const o = buf(1.0, sr); thump(o, sr, 190, 47, 0.03, 1, 0.3, 2.6); burst(o, sr, r, 0.25, 0.003); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.4, sr); for (const t of [0, 0.011, 0.022]) burst(o, sr, r, 0.8, 0.005, t, [filt('bp', 1300, 1.1, sr), filt('hp', 600, 0.7, sr)]); burst(o, sr, r, 1, 0.075, 0.032, [filt('bp', 1500, 0.8, sr), filt('hp', 700, 0.7, sr)]); return finish(o, sr, 0.75); },
    tick(sr, r) { const o = buf(0.1, sr); metal(o, sr, 540, 1, 0.014, r, 8500); return finish(o, sr, 0.28); },
    tss(sr, r) { const o = buf(0.5, sr); metal(o, sr, 540, 1, 0.11, r, 8000); return finish(o, sr, 0.3); },
    pop(sr) { const o = buf(0.45, sr); const bp = filt('bp', 950, 1.6, sr); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; a += 562 / sr; b += 845 / sr; const v = ((a % 1) < 0.5 ? 1 : -1) + ((b % 1) < 0.5 ? 1 : -1); o[i] = bp.run(v) * (0.7 * Math.exp(-t / 0.018) + 0.3 * Math.exp(-t / 0.09)); } return finish(o, sr, 0.42); },
  },
  dusty: {
    boom(sr, r) { const o = buf(0.5, sr); thump(o, sr, 120, 56, 0.028, 1, 0.12, 2.2); burst(o, sr, r, 0.3, 0.01, 0, [filt('lp', 1200, 0.7, sr)]); filter(o, filt('lp', 2600, 0.7, sr)); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.4, sr); ring(o, sr, 172, 0.6, 0.06); burst(o, sr, r, 0.9, 0.06, 0, [filt('bp', 1900, 0.6, sr)]); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 2.2); filter(o, filt('lp', 5200, 0.7, sr)); return finish(o, sr, 0.68); },
    tick(sr, r) { const o = buf(0.12, sr); metal(o, sr, 360, 1, 0.02, r, 4500); filter(o, filt('lp', 8000, 0.7, sr)); return finish(o, sr, 0.24); },
    tss(sr, r) { const o = buf(0.5, sr); burst(o, sr, r, 1, 0.045, 0, [filt('bp', 6200, 0.9, sr)], 0.03); burst(o, sr, r, 0.7, 0.03, 0.09, [filt('bp', 5600, 0.9, sr)], 0.012); return finish(o, sr, 0.3); },
    pop(sr, r) { const o = buf(0.16, sr); ring(o, sr, 1720, 0.8, 0.014); ring(o, sr, 520, 0.6, 0.018); burst(o, sr, r, 0.3, 0.003); filter(o, filt('lp', 6000, 0.7, sr)); return finish(o, sr, 0.5); },
  },
  kitchen: {
    boom(sr, r) { const o = buf(0.6, sr); thump(o, sr, 130, 82, 0.02, 1, 0.13, 1.4); ring(o, sr, 247, 0.22, 0.09); ring(o, sr, 431, 0.1, 0.05); burst(o, sr, r, 0.4, 0.006, 0, [filt('lp', 2000, 0.7, sr)]); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.55, sr); [[611, .8, .09], [947, .7, .12], [1523, .55, .08], [2210, .4, .06], [3170, .35, .045], [4420, .2, .03]].forEach(([f, a, t]) => ring(o, sr, f, a, t, { phase: r() * 6 })); burst(o, sr, r, 0.9, 0.006, 0, [filt('hp', 1500, 0.7, sr)]); return finish(o, sr, 0.5); },
    tick(sr, r) { const o = buf(0.25, sr); ring(o, sr, 3890, 0.8, 0.02); ring(o, sr, 6420, 0.5, 0.028); ring(o, sr, 9100, 0.25, 0.012); burst(o, sr, r, 0.35, 0.002); return finish(o, sr, 0.25); },
    tss(sr, r) { const o = buf(0.4, sr); burst(o, sr, r, 1, 0.055, 0, [filt('bp', 5400, 1.1, sr)], 0.025); for (let i = 0; i < o.length; i++) o[i] *= 0.6 + 0.8 * Math.abs(Math.sin(i * 0.013) * Math.sin(i * 0.0047)); return finish(o, sr, 0.34); },
    pop(sr, r) { const o = buf(0.2, sr); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; ph += TAU * (420 + 900 * (1 - Math.exp(-t / 0.025))) / sr; o[i] = Math.sin(ph) * Math.exp(-t / 0.028) * Math.min(1, t / 0.001); } burst(o, sr, r, 0.15, 0.003); return finish(o, sr, 0.5); },
  },
  mouth: { // beatboxing: lips, tongue and teeth
    boom(sr, r) { const o = buf(0.4, sr); thump(o, sr, 150, 64, 0.03, 1, 0.09, 2); burst(o, sr, r, 0.7, 0.012, 0, [filt('lp', 900, 0.8, sr)]); burst(o, sr, r, 0.25, 0.03, 0.004, [filt('bp', 420, 2.5, sr)]); return finish(o, sr, 0.95); },
    crack(sr, r) { const o = buf(0.35, sr); burst(o, sr, r, 1, 0.012, 0, [filt('bp', 1700, 1.6, sr)]); burst(o, sr, r, 0.8, 0.055, 0.008, [filt('bp', 2600, 0.9, sr), filt('peak', 1200, 2, sr, 8)], 0.004); return finish(o, sr, 0.72); },
    tick(sr, r) { const o = buf(0.12, sr); burst(o, sr, r, 1, 0.004, 0, [filt('bp', 4200, 1.5, sr)]); burst(o, sr, r, 0.8, 0.018, 0.004, [filt('bp', 7600, 1.6, sr)]); return finish(o, sr, 0.32); },
    tss(sr, r) { const o = buf(0.6, sr); burst(o, sr, r, 0.7, 0.004, 0, [filt('bp', 4200, 1.5, sr)]); burst(o, sr, r, 0.8, 0.12, 0.006, [filt('bp', 7000, 1.4, sr), filt('hp', 3500, 0.7, sr)], 0.012); return finish(o, sr, 0.3); },
    pop(sr) { const o = buf(0.18, sr); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; ph += TAU * (720 + 620 * Math.exp(-t / 0.008)) / sr; o[i] = Math.sin(ph) * Math.exp(-t / 0.022) * Math.min(1, t / 0.0006); } ring(o, sr, 1460, 0.4, 0.012); return finish(o, sr, 0.55); },
  },
};
function crash(sr, r) {
  const o = buf(2.2, sr);
  metal(o, sr, 310, 0.8, 0.5, r, 3800);
  burst(o, sr, r, 0.8, 0.38, 0, [filt('hp', 5000, 0.7, sr)]);
  return finish(o, sr, 0.36, 0.2);
}

// ---------------------------------------------------------------- electric guitars
/* Strings, driven hard into a small amplifier. Worked out at double speed, because an amplifier this
   loud makes overtones too high to keep, and they'd come back down as a nasty whistle. */
const HALF = Float32Array.from({ length: 31 }, (_, i) => { const d = i - 15, z = Math.PI * d / 2.15; return (z ? Math.sin(z) / z : 1) / 2.15 * (0.5 + 0.5 * Math.cos(Math.PI * d / 16)); });
function halve(x) { const o = new Float32Array(x.length >> 1); for (let i = 0; i < o.length; i++) { let v = 0; for (let k = 0; k < 31; k++) v += (x[2 * i + k - 15] || 0) * HALF[k]; o[i] = v; } return o; }
function wah(x, sr, { gain, even = 0.16, bite = 2800, dark = 4600 }) { // the amplifier, then the wooden box with the loudspeaker in it
  const into = [filt('hp', 95, 0.7, sr), filt('peak', 780, 0.7, sr, 5)], mid = filt('hp', 60, 0.7, sr), box = [filt('hp', 82, 0.8, sr), filt('peak', 130, 1.1, sr, 3), filt('peak', 420, 0.9, sr, -3), filt('peak', bite, 1.1, sr, 5), filt('lp', dark, 0.75, sr), filt('lp', dark * 1.15, 0.6, sr)];
  let top = 0; for (const v of x) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < x.length; i++) {
    let v = x[i] / top * gain; for (const b of into) v = b.run(v);
    v = Math.tanh(v + even) - Math.tanh(even); v = Math.tanh(mid.run(v) * 2.2); for (const b of box) v = b.run(v); x[i] = v;
  }
  return x;
}
function strung(sec, sr, notes) { // [note in semitones, how loud, how late, how long it rings, vibrato]
  const o = buf(sec, sr);
  for (const [m, amp, at, tau, vib] of notes) {
    const f = hz(m), saw = sawOsc(0.3), lp = filt('lp', Math.min(5200, 1100 + f * 4), 0.6, sr), notch = Math.round(sr / f * 0.21), s = Math.floor(at * sr), past = new Float32Array(notch);
    for (let i = s, k = 0; i < o.length; i++, k++) {
      const t = k / sr, v = saw(f * (1 + 0.004 * Math.exp(-t / 0.03) + vib * Math.min(1, Math.max(0, (t - 0.22) / 0.4)) * Math.sin(TAU * 5.6 * t)) / sr), w = v - 0.55 * past[k % notch]; past[k % notch] = v;
      o[i] += lp.run(w) * amp * Math.min(1, t / 0.0015) * (0.3 * Math.exp(-t / 0.06) + 0.7 * Math.exp(-t / tau));
    }
  }
  return o;
}
function palm(o, sr, r, amp = 0.5) { burst(o, sr, r, amp, 0.004, 0, [filt('bp', 2100, 0.9, sr)]); return o; } // the scrape of the pick

// ---------------------------------------------------------------- pitched instruments
const PITCHED = {
  piano(m, sr, r) {
    const f = hz(m), len = Math.min(3.6, 3.4 * Math.pow(2, (62 - m) / 30)), o = buf(len, sr);
    const B = 0.00035 * Math.pow(2, (m - 60) / 9), base = 1.5 * Math.pow(2, (62 - m) / 26);
    const N = Math.min(18, Math.floor(7500 / f));
    for (let n = 1; n <= N; n++) {
      const fn = n * f * Math.sqrt(1 + B * n * n);
      const a = Math.exp(-(n - 1) * (0.30 + (m - 40) * 0.006)) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * n * 0.137))) ;
      const tau = base / (1 + 0.32 * (n - 1));
      ring(o, sr, fn * 0.9998, a * 0.62, tau * 0.35, { attack: 0.002, phase: r() * 0.6 });
      ring(o, sr, fn * 1.0003, a * 0.38, tau, { attack: 0.002, phase: r() * 0.6 });
    }
    burst(o, sr, r, 0.16, 0.009, 0, [filt('lp', 900 + f, 0.7, sr)]);
    ring(o, sr, 96, 0.1, 0.03);
    return finish(o, sr, 0.8, 0.3);
  },
  softkeys(m, sr) {
    const f = hz(m), o = buf(3.2, sr), w = TAU * f / sr;
    const tau = 1.25 * Math.pow(2, (60 - m) / 36), bright = 1.35 * Math.pow(2, (60 - m) / 30);
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, p = w * i;
      const body = Math.sin(p + bright * Math.exp(-t / 0.55) * Math.sin(p));
      const tine = Math.sin(p + 0.9 * Math.exp(-t / 0.05) * Math.sin(p * 13.98));
      o[i] = (body * 0.75 + tine * 0.28 * Math.exp(-t / 0.35)) * Math.exp(-t / tau) * Math.min(1, t / 0.002);
    }
    return finish(o, sr, 0.75, 0.4);
  },
  guitar(m, sr, r) {
    const o = pluck(m, sr, r, { len: 2.8, bright: 0.52, pos: 0.18, t60: 2.6 });
    filter(o, filt('peak', 108, 1.6, sr, 4), filt('peak', 210, 1.8, sr, 3), filt('peak', 2600, 0.9, sr, 3), filt('hp', 80, 0.7, sr));
    return finish(o, sr, 0.8, 0.3);
  },
  crunch(m, sr, r) { // a power chord: root, fifth, and the root again higher up
    const o = halve(wah(palm(strung(HELD, sr * 2, [[m, 1, 0, 3.2, 0], [m + 7.02, 0.85, 0.006, 2.9, 0], [m + 12.03, 0.6, 0.011, 2.4, 0]]), sr * 2, r), sr * 2, { gain: 5.5 }));
    for (let i = 0; i < o.length; i++) o[i] *= 0.6 + 0.4 * Math.exp(-i / sr / 0.8); // it hits hard, then settles
    return finish(o, sr, 0.7, 0.4);
  },
  chug(m, sr, r) { // the same, with the side of the hand resting on the strings
    return finish(halve(wah(palm(strung(0.42, sr * 2, [[m, 1, 0, 0.055, 0], [m + 7.02, 0.7, 0.003, 0.045, 0]]), sr * 2, r, 0.8), sr * 2, { gain: 6, bite: 2100, dark: 3000 })), sr, 0.7, 0.1);
  },
  lead(m, sr, r) { return finish(halve(wah(palm(strung(HELD, sr * 2, [[m, 1, 0, 6, 0.0052], [m + 0.05, 0.3, 0, 6, 0.0052]]), sr * 2, r, 0.35), sr * 2, { gain: 9, even: 0.24, bite: 2300, dark: 4200 })), sr, 0.6, 0.4); },
  growl(m, sr, r) { // a bass played with a pick, through an amplifier that's slightly too small
    const o = pluck(m, sr, r, { len: HELD, bright: 0.7, pos: 0.13, t60: 4.2 }), f = hz(m); let top = 0; for (const v of o) top = Math.max(top, Math.abs(v));
    const mid = filt('bp', 900, 0.5, sr), lp = filt('lp', 2900, 0.7, sr), low = filt('lp', 240, 0.7, sr), w = TAU * f / sr;
    for (let i = 0; i < o.length; i++) { const t = i / sr, x = o[i] / top; o[i] = low.run(x) * 1.1 + 0.42 * Math.sin(w * i) * Math.exp(-t / 1.6) * Math.min(1, t / 0.005) + lp.run(Math.tanh(mid.run(x) * 9)) * 0.4 * Math.exp(-t / 1.8); }
    return finish(o, sr, 0.85, 0.3);
  },
  organ(m, sr, r) { // nine pipes made of spinning wheels, and a loudspeaker going round
    const f = hz(m), o = buf(HELD, sr), bars = [[0.5, 0.55], [1.5, 0.5], [1, 1], [2, 0.6], [3, 0.4], [4, 0.28], [6, 0.12], [8, 0.1]].filter(([k]) => f * k < 9000), ph = bars.map(() => r() * 6), lp = filt('lp', 4800, 0.7, sr), hp = filt('hp', 90, 0.7, sr);
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, spin = Math.sin(TAU * 6.3 * t); let v = 0; for (let k = 0; k < bars.length; k++) v += bars[k][1] * Math.sin(TAU * f * bars[k][0] * t + ph[k] + 0.09 * bars[k][0] * spin);
      v += 0.5 * Math.sin(TAU * f * 3 * t) * Math.exp(-t / 0.09); // the little tap at the start of every note
      o[i] = hp.run(lp.run(Math.tanh(v * 0.62))) * (1 + 0.1 * spin) * Math.min(1, t / 0.004);
    }
    return finish(o, sr, 0.5, 0.3);
  },
  strings(m, sr, r) {
    const f = hz(m), o = buf(5.5, sr), V = 5;
    const osc = [], det = [-9, -4, 0, 5, 10], ph = [], rate = [];
    for (let v = 0; v < V; v++) { osc.push(sawOsc(r())); ph.push(r() * 6); rate.push(4.6 + r() * 1.2); }
    const lp = filt('lp', Math.min(5200, 1500 + f * 2.2), 0.6, sr), hp = filt('hp', f * 0.7, 0.7, sr), pk = filt('peak', 700, 0.8, sr, 2);
    const d = det.map(c => Math.pow(2, c / 1200));
    for (let i = 0; i < o.length; i++) {
      const t = i / sr; let s = 0;
      for (let v = 0; v < V; v++) s += osc[v](f * d[v] * (1 + 0.0022 * Math.min(1, t / 0.6) * Math.sin(TAU * rate[v] * t + ph[v])) / sr);
      o[i] = pk.run(hp.run(lp.run(s))) * (1 - Math.exp(-t / 0.09));
    }
    return finish(o, sr, 0.6, 0.6);
  },
  choir(m, sr, r) {
    const f = hz(m), o = buf(5.5, sr), V = 4;
    const osc = [], ph = [], rate = [], d = [-11, -3, 4, 12].map(c => Math.pow(2, c / 1200));
    for (let v = 0; v < V; v++) { osc.push(sawOsc(r())); ph.push(r() * 6); rate.push(4.8 + r() * 0.9); }
    // vowel shape: somewhere between "ooh" and "aah"
    const F = [[560, 5, 1], [950, 7, 0.55], [2550, 9, 0.16], [3300, 9, 0.08]].map(([fr, q, a]) => [filt('bp', fr, q, sr), a]);
    const tilt = filt('lp', 900, 0.6, sr), body = filt('lp', f * 1.4, 0.8, sr), n = noiseFrom(r), nb = filt('bp', 2400, 1, sr);
    for (let i = 0; i < o.length; i++) {
      const t = i / sr; let s = 0;
      for (let v = 0; v < V; v++) s += osc[v](f * d[v] * (1 + 0.0045 * Math.min(1, t / 0.5) * Math.sin(TAU * rate[v] * t + ph[v])) / sr);
      const src = s * 0.35 + tilt.run(s) * 0.65;
      let y = body.run(s) * 0.16;
      for (const [b, a] of F) y += b.run(src) * a;
      o[i] = (y + nb.run(n()) * 0.02) * (1 - Math.exp(-t / 0.07));
    }
    return finish(o, sr, 0.62, 0.6);
  },
  deep(m, sr) {
    const f = hz(m), o = buf(HELD, sr), w = TAU * f / sr;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, p = w * i;
      const v = Math.sin(p) + 0.32 * Math.sin(2 * p) * Math.exp(-t / 0.5) + 0.16 * Math.sin(3 * p) * Math.exp(-t / 0.25);
      o[i] = Math.tanh(v * 1.7) * (0.35 + 0.65 * Math.exp(-t / 0.5)) * Math.min(1, t / 0.004);
    }
    return finish(o, sr, 0.85, 0.3);
  },
  upright(m, sr, r) {
    const o = pluck(m, sr, r, { len: 2.0, bright: 0.24, pos: 0.28, t60: 1.7 });
    const f = hz(m), amp = 0.5;
    let peak = 0; for (const v of o) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < o.length; i++) o[i] /= peak;
    ring(o, sr, f, amp, 0.42, { attack: 0.006 }); ring(o, sr, 2 * f, amp * 0.4, 0.22, { attack: 0.004 });
    burst(o, sr, r, 0.12, 0.008, 0, [filt('lp', 1500, 0.7, sr)]);
    for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.3);
    return finish(o, sr, 0.85, 0.3);
  },
  rubber(m, sr) {
    const f = hz(m), o = buf(HELD, sr), a = sawOsc(0.1), b = sawOsc(0.6);
    let ic1 = 0, ic2 = 0; const k = 1 / 1.9;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, x = (a(f / sr) + b(f * 1.004 / sr) * 0.6) * 0.5 + 0.5 * Math.sin(TAU * f * t);
      const fc = 130 + f * 1.6 + 1900 * Math.exp(-t / 0.11), g = Math.tan(Math.PI * Math.min(fc, sr * 0.4) / sr);
      const a1 = 1 / (1 + g * (g + k)), v3 = x - ic2, v1 = a1 * ic1 + g * a1 * v3, v2 = ic2 + g * v1;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      o[i] = Math.tanh(v2 * 1.5) * (0.4 + 0.6 * Math.exp(-t / 0.35)) * Math.min(1, t / 0.003);
    }
    return finish(o, sr, 0.8, 0.3);
  },
  musicbox(m, sr, r) {
    const f = hz(m), o = buf(2.4, sr), T = 0.75 * Math.pow(2, (72 - m) / 30);
    [[1, 1, 1], [1.001, .3, 1.4], [2.002, .16, .7], [3.01, .22, .4], [5.42, .16, .16], [8.9, .07, .07]].forEach(([k, a, t]) => ring(o, sr, f * k, a, T * t, { phase: r() * 0.5, attack: 0.0008 }));
    burst(o, sr, r, 0.1, 0.003, 0, [filt('hp', 2500, 0.7, sr)]);
    return finish(o, sr, 0.62, 0.3);
  },
  marimba(m, sr, r) {
    const f = hz(m), o = buf(1.3, sr), T = 0.34 * Math.pow(2, (60 - m) / 22);
    ring(o, sr, f, 1, T, { attack: 0.0015 }); ring(o, sr, f * 3.93, 0.3, T * 0.24, { attack: 0.001 }); ring(o, sr, f * 9.4, 0.1, T * 0.09);
    burst(o, sr, r, 0.2, 0.006, 0, [filt('lp', 1400, 0.7, sr)]);
    return finish(o, sr, 0.85, 0.2);
  },
  flute(m, sr, r) {
    const f = hz(m), o = buf(HELD, sr), n = noiseFrom(r), b1 = filt('bp', f, 3, sr), b2 = filt('bp', f * 2.6, 1.2, sr);
    let p = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, vd = Math.min(1, Math.max(0, (t - 0.18) / 0.35)), vib = Math.sin(TAU * 5.1 * t);
      p += TAU * f * (1 + 0.0038 * vd * vib - 0.012 * Math.exp(-t / 0.018)) / sr;
      const e = (1 - Math.exp(-t / 0.028)) * (1 + 0.1 * vd * vib), x = n();
      const breath = (b1.run(x) * 0.5 + b2.run(x) * 0.12) * (0.16 + 0.75 * Math.exp(-t / 0.035));
      o[i] = e * (Math.sin(p) + 0.26 * Math.sin(2 * p) + 0.09 * Math.sin(3 * p) + 0.03 * Math.sin(4 * p)) + breath * (1 - Math.exp(-t / 0.006));
    }
    return finish(o, sr, 0.55, 0.4);
  },
  synth(m, sr) {
    const f = hz(m), o = buf(HELD, sr), a = sawOsc(0), b = sawOsc(0.4), c = sawOsc(0.5);
    let ic1 = 0, ic2 = 0; const k = 1 / 1.3;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr, v = 1 + 0.003 * Math.min(1, t / 0.4) * Math.sin(TAU * 5.4 * t);
      const pulse = a(f * v / sr) - c(f * v / sr); // two saws half a cycle apart: a hollow square
      const x = pulse * 0.5 + b(f * 1.006 * v / sr) * 0.45;
      const fc = 700 + f * 1.8 + 2600 * Math.exp(-t / 0.16), g = Math.tan(Math.PI * Math.min(fc, sr * 0.42) / sr);
      const a1 = 1 / (1 + g * (g + k)), v3 = x - ic2, v1 = a1 * ic1 + g * a1 * v3, v2 = ic2 + g * v1;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      o[i] = v2 * (0.55 + 0.45 * Math.exp(-t / 0.4)) * Math.min(1, t / 0.004);
    }
    return finish(o, sr, 0.5, 0.4);
  },
};

// A plucked string: a burst of noise going round and round a loop as long as the note.
function pluck(m, sr, r, { len, bright, pos, t60 }) {
  const f = hz(m), o = buf(len, sr), period = sr / f - 0.5 * 1;
  let N = Math.floor(period - 0.1), frac = period - N;
  const C = (1 - frac) / (1 + frac), line = new Float64Array(N);
  let lp = 0; const n = noiseFrom(r);
  for (let i = 0; i < N; i++) { lp += bright * (n() - lp); line[i] = lp; }
  const p = Math.max(1, Math.floor(N * pos)), src = Float64Array.from(line);
  for (let i = 0; i < N; i++) line[i] = src[i] - 0.85 * src[(i - p + N) % N];
  let dc = 0; for (const v of line) dc += v / N; for (let i = 0; i < N; i++) line[i] -= dc;
  const loss = Math.pow(0.001, 1 / (f * t60 * Math.pow(2, (55 - m) / 40)));
  let idx = 0, prev = 0, apx = 0, apy = 0;
  for (let i = 0; i < o.length; i++) {
    const x = line[idx], s = 0.5 * (x + prev); prev = x;
    const y = C * s + apx - C * apy; apx = s; apy = y;
    line[idx] = y * loss; o[i] = x; idx = idx + 1 === N ? 0 : idx + 1;
  }
  return o;
}

// ---------------------------------------------------------------- places (seamless loops)
function loopable(make, sec, sr) { // overlap the tail onto the head so it never clicks
  const x = Math.floor(sr * 0.5), n = Math.floor(sec * sr), src = make(n + x), o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = src[i];
  for (let i = 0; i < x; i++) { const a = Math.sqrt(i / x), b = Math.sqrt(1 - i / x); o[i] = src[i] * a + src[n + i] * b; }
  return o;
}
const AIR = {
  rain: (sr, r) => loopable(L => {
    const o = new Float32Array(L), n = noiseFrom(r), hp = filt('hp', 900, 0.6, sr), lp = filt('lp', 6500, 0.6, sr);
    for (let i = 0; i < L; i++) o[i] = lp.run(hp.run(n())) * 0.11;
    for (let k = 0; k < L / sr * 34; k++) ring(o, sr, 1400 + r() * 4200, 0.05 + 0.2 * r() * r(), 0.004 + r() * 0.012, { at: r() * (L / sr) });
    return o;
  }, 7, sr),
  waves: (sr, r) => {
    const sec = 9; return loopable(L => {
      const o = new Float32Array(L), n = noiseFrom(r), lp = new Biquad(), hp = filt('hp', 160, 0.6, sr);
      for (let i = 0; i < L; i++) {
        const u = (i / sr % sec) / sec, sw = Math.pow(Math.sin(Math.PI * u), 2.2);
        if (i % 64 === 0) { const s = [lp.x1, lp.x2, lp.y1, lp.y2]; lp.set('lp', 380 + 3600 * sw * sw, 0.6, sr);[lp.x1, lp.x2, lp.y1, lp.y2] = s; }
        o[i] = hp.run(lp.run(n())) * (0.12 + 0.88 * sw);
      }
      return o;
    }, sec, sr);
  },
  crackle: (sr, r) => loopable(L => {
    const o = new Float32Array(L), n = noiseFrom(r), bp = filt('bp', 1700, 0.5, sr), hum = TAU * 50 / sr;
    for (let i = 0; i < L; i++) o[i] = bp.run(n()) * 0.05 + 0.012 * Math.sin(hum * i);
    for (let k = 0; k < L / sr * 13; k++) burst(o, sr, r, 0.12 + 0.55 * Math.pow(r(), 4), 0.0007 + r() * 0.0014, r() * (L / sr), [filt('bp', 1200 + r() * 3800, 0.8, sr)]);
    return o;
  }, 6, sr),
  night: (sr, r) => {
    const sec = 8; return loopable(L => {
      const o = new Float32Array(L), n = noiseFrom(r), lp = filt('lp', 420, 0.6, sr);
      for (let i = 0; i < L; i++) {
        const t = i / sr; let c = 0;
        for (const [f, rate, on, off, a] of [[4150, 26, 0.5, 1, 0.10], [4620, 31, 0.4, 1.6, 0.06]]) {
          const g = (t % off) < on ? 1 : 0, e = Math.max(0, Math.sin(TAU * rate * t));
          c += g * a * e * e * Math.sin(TAU * f * t) * Math.sin(Math.PI * Math.min(1, (t % off) / on));
        }
        o[i] = c + lp.run(n()) * 0.16;
      }
      for (const at of [2.1, 6.0]) for (const [d, l, f] of [[0, .34, 392], [.55, .18, 392], [.8, .5, 370]]) owl(o, sr, at + d, l, f);
      return o;
    }, sec, sr);
  },
  birds: (sr, r) => {
    const sec = 9; return loopable(L => {
      const o = new Float32Array(L), n = noiseFrom(r), bp = filt('bp', 900, 0.4, sr);
      for (let i = 0; i < L; i++) o[i] = bp.run(n()) * 0.035;
      for (let k = 0; k < 11; k++) {
        const at = 0.2 + r() * (sec - 1.4), base = 2300 + r() * 1900, reps = 2 + Math.floor(r() * 4), amp = 0.05 + r() * 0.13, up = r() > 0.5 ? 1 : -1;
        for (let j = 0; j < reps; j++) chirp(o, sr, at + j * (0.11 + 0.03 * r()), 0.06 + 0.04 * r(), base * (1 + 0.05 * j * up), base * (1 + up * 0.28), amp);
      }
      return o;
    }, sec, sr);
  },
};
function chirp(o, sr, at, len, f0, f1, amp) {
  let p = 0; const s = Math.floor(at * sr), n = Math.floor(len * sr);
  for (let i = 0; i < n && s + i < o.length; i++) { const u = i / n; p += TAU * (f0 + (f1 - f0) * Math.sin(Math.PI * u * 0.8)) / sr; o[s + i] += Math.sin(p) * amp * Math.sin(Math.PI * u); }
}
function owl(o, sr, at, len, f) {
  let p = 0; const s = Math.floor(at * sr), n = Math.floor(len * sr);
  for (let i = 0; i < n && s + i < o.length; i++) { const u = i / n; p += TAU * f * (1 - 0.05 * u) / sr; o[s + i] += (Math.sin(p) + 0.15 * Math.sin(2 * p)) * 0.09 * Math.pow(Math.sin(Math.PI * u), 0.7); }
}

// Even out how loud the pitched instruments feel next to each other: match their loudest
// third of a second, not their peaks.
const LOUD = { piano: 0.2, softkeys: 0.2, guitar: 0.17, strings: 0.155, choir: 0.165, deep: 0.3, upright: 0.27, rubber: 0.24, musicbox: 0.17, marimba: 0.21, flute: 0.155, synth: 0.165, crunch: 0.2, chug: 0.24, lead: 0.15, growl: 0.26, organ: 0.15 };
export function level(o, sr, target) {
  const w = Math.floor(sr * 0.3); let sum = 0, top = 0, peak = 0;
  for (let i = 0; i < o.length; i++) {
    sum += o[i] * o[i]; if (i >= w) sum -= o[i - w] * o[i - w];
    if (sum > top) top = sum;
    const a = Math.abs(o[i]); if (a > peak) peak = a;
  }
  const g = Math.min(target / Math.sqrt(top / w), 0.95 / peak);
  for (let i = 0; i < o.length; i++) o[i] *= g;
  return o;
}

export const RATE = { drum: 44100, note: 32000, air: 22050 };

/* key: "d:band:boom", "n:piano:60", "a:rain", "crash" */
export function render(key) {
  const [kind, a, b] = key.split(':');
  let seed = 7; for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const r = rng(seed);
  if (kind === 'd') return { rate: RATE.drum, data: DRUMS[a][b](RATE.drum, r) };
  if (kind === 'crash') return { rate: RATE.drum, data: crash(RATE.drum, r) };
  if (kind === 'a') return { rate: RATE.air, data: finishLoop(AIR[a](RATE.air, r)) };
  return { rate: RATE.note, data: level(PITCHED[a](+b, RATE.note, r), RATE.note, LOUD[a]) };
}
function finishLoop(o) {
  let sum = 0; for (const v of o) sum += v * v;
  const g = 0.1 / Math.sqrt(sum / o.length);
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g);
  return o;
}

export function impulse(rate, seconds = 1.7) { // the "room" everything plays in
  const n = Math.floor(rate * seconds), L = new Float32Array(n), R = new Float32Array(n), r = rng(99), w = noiseFrom(r);
  const pre = Math.floor(rate * 0.012); let l = 0, q = 0;
  for (let i = pre; i < n; i++) {
    const t = (i - pre) / rate, e = Math.exp(-t / (seconds * 0.19)) * Math.min(1, t / 0.004), c = 0.62 * Math.exp(-t / 0.7) + 0.08;
    l += c * (w() - l); q += c * (w() - q);
    L[i] = l * e; R[i] = q * e;
  }
  return [L, R];
}
