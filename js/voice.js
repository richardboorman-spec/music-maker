// Voices, made or changed entirely on the device.
//  1. Singers: a pretend throat (a buzzing source shaped by a mouth) that sings syllables.
//  2. Your voice: recordings are cut into single vibrations of the vocal cords, which can then be
//     put back closer together (higher), further apart (lower) or resized (a bigger or smaller throat).
import { MOODS, chordPcs } from './theory.js';
import { LINES } from './extras.js';
import { hz, rng, noiseFrom, Biquad, filt, sawOsc, finish, buf, burst, level } from './synth.js';

const TAU = Math.PI * 2;
export const VOICE_RATE = 32000;
export const LEAD = 0.1; // a line may start this much before its beat, because words start with a consonant
export const HEAD = 0.25, TAIL = 0.5; // recordings keep a little before the first beat and after the last

// ================================================================ singers
// Where the mouth resonates for each vowel (Hz), and how strongly.
const MOUTH = {
  a: [[830, 1220, 2750, 3700], [1, 0.62, 0.2, 0.1]],
  A: [[760, 1720, 2700, 3700], [1, 0.55, 0.24, 0.1]],
  e: [[520, 2050, 2850, 3750], [1, 0.46, 0.26, 0.12]],
  i: [[320, 2550, 3200, 3900], [1, 0.4, 0.3, 0.12]],
  o: [[500, 880, 2700, 3600], [1, 0.52, 0.09, 0.05]],
  u: [[370, 880, 2550, 3500], [1, 0.3, 0.06, 0.03]],
};
// Consonants: how the mouth starts before it opens. d = seconds held, g = loudness, f = resonances, move = seconds to open.
const START = {
  l: { d: 0.07, g: 0.42, f: [360, 1150, 2700, 3500], move: 0.045 },
  n: { d: 0.08, g: 0.34, f: [270, 1500, 2500, 3300], move: 0.03, dull: 0.35 },
  d: { d: 0.022, g: 0.1, f: [300, 1800, 2850, 3700], move: 0.045, burst: 3600 },
  b: { d: 0.022, g: 0.12, f: [300, 780, 2250, 3400], move: 0.04, burst: 700 },
  h: { d: 0.075, g: 0, move: 0.035, air: true },
};
const SYLLABLE = {
  la: ['l', 'a'], na: ['n', 'a'], ba: ['b', 'a'], doo: ['d', 'u'], be: ['b', 'i'],
  hey: ['h', 'e', 'i', 0.22], ooh: ['', 'u'], aah: ['', 'a'], oh: ['', 'o', 'u', 0.5], woh: ['', 'u', 'o', 0.05],
};
const SINGER = {
  high:  { size: 1.08, cents: [0], breath: 0.03, vib: 0.0065 },
  low:   { size: 0.86, cents: [0], breath: 0.022, vib: 0.005 },
  crowd: { size: 1, cents: [-17, -6, 3, 12, 20], sizes: [0.86, 1.06, 0.95, 1.12, 1], late: [0, 0.012, 0.026, 0.006, 0.02], breath: 0.05, vib: 0.003 },
  bot:   { size: 0.95, cents: [0], breath: 0, vib: 0, flat: true },
};

function sing(who, syl, m, sr, r) {
  const S = SINGER[who], [c, v1, v2, turn] = SYLLABLE[syl], st = START[c], f0 = hz(m), out = buf(3.4, sr), B = 32; // a big breath, but not an endless one
  S.cents.forEach((ct, n) => {
    const size = (S.sizes || [S.size])[n], late = Math.floor((S.late || [0])[n] * sr), base = f0 * Math.pow(2, ct / 1200);
    const saw = sawOsc(r()), saw2 = sawOsc(0.5), noise = noiseFrom(r), tilt = filt('lp', 1500, 0.6, sr), body = filt('lp', Math.max(260, base * 1.3), 0.7, sr);
    const F = [0, 1, 2, 3].map(() => new Biquad()), ph = r() * 6, rate = 5.1 + r() * 0.7, hold = st ? st.d : 0, move = st ? st.move : 0.05;
    let amp = [1, 1, 1, 1], voiced = 0, airy = 0;
    for (let i = 0; i + late < out.length; i++) {
      const t = i / sr;
      if (i % B === 0) { // shape the mouth
        const open = Math.min(1, Math.max(0, (t - hold) / move)), ez = open * open * (3 - 2 * open);
        const g2 = v2 ? Math.min(1, Math.max(0, (t - hold - turn) / 0.13)) * (syl === 'woh' ? 1 : 0.75) : 0;
        const [va, ga] = MOUTH[v1], [vb, gb] = MOUTH[v2 || v1];
        for (let k = 0; k < 4; k++) {
          const target = va[k] + (vb[k] - va[k]) * g2, from = st && st.f ? st.f[k] : target;
          let f = (from + (target - from) * ez) * size;
          if (k === 0) f = Math.max(f, base * 1.04); // real singers open wider for high notes
          F[k].set('bp', Math.min(f, sr * 0.42), f / [90, 110, 160, 230][k], sr);
          amp[k] = (ga[k] + (gb[k] - ga[k]) * g2) * (k && st && st.dull ? st.dull + (1 - st.dull) * ez : 1) * (k % 2 ? -1 : 1);
        }
        voiced = st ? st.g + (1 - st.g) * ez : Math.min(1, t / 0.045);
        airy = st && st.air ? (1 - ez) * 0.5 * Math.min(1, t / 0.012) : 0;
      }
      const wob = S.vib * Math.min(1, Math.max(0, (t - 0.28) / 0.4)) * Math.sin(TAU * rate * t + ph), scoop = S.flat ? 0 : -0.03 * Math.exp(-t / 0.035);
      const dt = base * (1 + wob + scoop) / sr, buzz = S.flat ? saw(dt) - saw2(dt) : saw(dt), air = noise();
      const x = (buzz * 0.4 + tilt.run(buzz) * 0.6) * voiced + air * (airy + S.breath * voiced);
      let y = body.run(buzz) * 0.13 * voiced;
      for (let k = 0; k < 4; k++) y += F[k].run(x) * amp[k];
      out[i + late] += y * (0.8 + 0.2 * Math.exp(-t / 0.5));
    }
    if (st && st.burst) burst(out, sr, r, st.burst > 2000 ? 0.18 : 0.3, 0.006, hold * 0.7 + late / sr, [filt('bp', st.burst, 1.1, sr)]);
  });
  return finish(out, sr, 0.6, 0.5);
}

// ================================================================ tidying up a recording
export function clean(pcm, sr) {
  const x = Float32Array.from(pcm), a = filt('hp', 85, 0.7, sr), b = filt('peak', 3600, 0.8, sr, 2.5), H = Math.floor(sr * 0.01), N = Math.ceil(x.length / H), rms = new Float32Array(N);
  for (let i = 0; i < x.length; i++) { x[i] = b.run(a.run(x[i])); rms[Math.floor(i / H)] += x[i] * x[i] / H; }
  for (let k = 0; k < N; k++) rms[k] = Math.sqrt(rms[k]);
  const sorted = Float32Array.from(rms).sort(), floor = sorted[Math.floor(N * 0.1)], loud = sorted[Math.floor(N * 0.95)] || 1e-6;
  const gate = Math.min(floor * 2.4, loud * 0.14); let g = 0, env = loud * 0.3;
  for (let i = 0; i < x.length; i++) {
    const k = Math.min(N - 1, Math.floor(i / H)), near = Math.max(rms[k], rms[Math.min(N - 1, k + 1)], rms[Math.min(N - 1, k + 2)]);
    const want = near > gate ? 1 : 0.06; g += (want - g) * (want > g ? 0.004 : 0.0006);       // hush the gaps
    const e = Math.abs(x[i]); env += (e - env) * (e > env ? 0.006 : 0.00025);                  // even out loud and quiet
    x[i] *= g * Math.min(2.6, Math.pow(Math.max(env, loud * 0.12) / loud, -0.4));
  }
  return x;
}

// ================================================================ finding the pitch
export function analyse(x, sr) {
  const D = 4, lo = sr / D, lp1 = filt('lp', 900, 0.6, sr), lp2 = filt('lp', 900, 0.9, sr), soft = new Float32Array(x.length), d = new Float32Array(Math.ceil(x.length / D));
  for (let i = 0; i < x.length; i++) { soft[i] = lp2.run(lp1.run(x[i])); if (i % D === 0) d[i / D] = soft[i]; }
  const hop = Math.round(lo * 0.01), W = Math.round(lo * 0.032), Lmin = Math.floor(lo / 1100), Lmax = Math.ceil(lo / 72), n = Math.max(0, Math.floor((d.length - W - Lmax) / hop));
  const f0 = new Float32Array(n + 1), en = new Float32Array(n + 1), c = new Float32Array(Lmax + 2);
  for (let k = 0; k < n; k++) { let e = 0; for (let i = 0; i < W; i++) e += d[k * hop + i] ** 2; en[k] = Math.sqrt(e / W); }
  const top = Float32Array.from(en).sort()[Math.floor(n * 0.95)] || 0;
  /* Every moment has a few believable answers, usually an octave apart. Weigh them up along the
     whole phrase, since a voice glides far more often than it jumps. */
  const pastL = [], pastFrom = []; let L0 = null, cost0 = null;
  const settle = k => { if (!L0) return; let j = cost0.indexOf(Math.min(...cost0)); for (let q = k - 1; q >= 0 && pastL[q]; q--) { f0[q] = lo / pastL[q][j]; j = pastFrom[q][j]; } L0 = cost0 = null; };
  for (let k = 0; k < n; k++) {
    if (en[k] < top * 0.07) { settle(k); continue; }
    const s = k * hop, e0 = en[k] * en[k] * W; let el = 0, best = 0;
    for (let i = 0; i < W; i++) el += d[s + Lmin - 1 + i] ** 2;
    for (let L = Lmin - 1; L <= Lmax + 1; L++) {
      let v = 0; for (let i = 0; i < W; i++) v += d[s + i] * d[s + L + i];
      c[L] = v / Math.sqrt(e0 * el + 1e-12); if (L >= Lmin && L <= Lmax && c[L] > best) best = c[L];
      el += d[s + L + W] ** 2 - d[s + L] ** 2;
    }
    if (best < 0.55) { settle(k); continue; }
    const cand = [];
    for (let L = Lmin; L <= Lmax; L++) if (c[L] > best * 0.7 && c[L] >= c[L - 1] && c[L] >= c[L + 1]) {
      const q = c[L - 1] - 2 * c[L] + c[L + 1], off = q ? 0.5 * (c[L - 1] - c[L + 1]) / q : 0; cand.push([L + off, 1 - (c[L] - 0.25 * (c[L - 1] - c[L + 1]) * off) + 0.025 * Math.log2(L / Lmin)]);
    }
    cand.sort((p, q) => p[1] - q[1]); cand.length = Math.min(cand.length, 6); if (!cand.length) { settle(k); continue; }
    const from = [], cost = cand.map(([L, own], j) => { if (!L0) { from[j] = 0; return own; } let b = 1e9; L0.forEach((l, i) => { const v = cost0[i] + 0.4 * Math.abs(Math.log2(L / l)); if (v < b) { b = v; from[j] = i; } }); return b + own; });
    pastL[k] = L0 = cand.map(q => q[0]); pastFrom[k] = from; cost0 = cost;
  }
  settle(n);
  const smooth = Float32Array.from(f0); // knock out one-off mistakes
  for (let k = 2; k < n - 2; k++) if (f0[k]) { const w = [f0[k - 2], f0[k - 1], f0[k], f0[k + 1], f0[k + 2]].filter(v => v).sort((a, b) => a - b); if (w.length > 2) smooth[k] = w[w.length >> 1]; else smooth[k] = 0; }
  const at = i => smooth[Math.max(0, Math.min(n, Math.round((i / D - W / 2) / hop)))] || 0;
  // One mark per vibration, on its peak
  const pos = [], per = [], voiced = []; let up = 0; for (let i = 0; i < soft.length; i += 3) up += soft[i] ** 3; const sign = up < 0 ? -1 : 1;
  let i = 0, was = false; const step = Math.round(sr * 0.008);
  while (i < x.length) {
    const f = at(i);
    if (!f) { pos.push(i); per.push(step); voiced.push(false); i += step; was = false; continue; }
    const T = sr / f, a = Math.max(0, Math.round(was ? i - T * 0.22 : i)), b = Math.min(x.length - 1, Math.round(was ? i + T * 0.22 : i + T)); let m = a, top2 = -1e9;
    for (let j = a; j <= b; j++) if (soft[j] * sign > top2) { top2 = soft[j] * sign; m = j; }
    if (pos.length && m <= pos[pos.length - 1]) m = pos[pos.length - 1] + Math.round(T);
    pos.push(m); per.push(T); voiced.push(true); i = Math.round(m + T); was = true;
  }
  const said = Array.from(smooth).filter(v => v).sort((p, q) => p - q);
  return { x, sr, pos, per, voiced, mid: said.length ? said[said.length >> 1] : 0, share: said.length / Math.max(1, Array.from(en).filter(e => e > top * 0.07).length) };
}

/* Put the vibrations back together. pitch(seconds, was) says how high; stretch > 1 is slower;
   throat > 1 is smaller, like a mouse. */
export function rebuild(an, { pitch, stretch = 1, throat = 1, from = null, secs = 0 }) { // from(seconds out) = seconds in, if the speed changes along the way
  const { x, sr, pos, per, voiced } = an, out = new Float32Array(Math.ceil(from ? secs * sr : x.length * stretch)), sum = new Float32Array(out.length);
  let t = 0, k = 0, before = -1;
  while (t < out.length && pos.length) {
    if (from && from(t / sr) < 0) { t += 64; continue; } // nothing yet
    const want = from ? from(t / sr) * sr : t / stretch; while (k + 1 < pos.length && Math.abs(pos[k + 1] - want) <= Math.abs(pos[k] - want)) k++;
    const T = per[k], v = voiced[k], P = v ? sr / pitch(want / sr, sr / T) : T, h = Math.max(2, Math.round(T / throat)), c = Math.round(v ? t : t + (pos[k] - want) * stretch * (stretch === 1 ? 1 : 0));
    const flip = !v && before === k ? -1 : 1; before = k; // reversing repeated hiss stops it buzzing
    for (let j = -h; j <= h; j++) {
      const o = c + j; if (o < 0 || o >= out.length) continue;
      const s = pos[k] + j * throat * flip, i = Math.floor(s); if (i < 0 || i + 1 >= x.length) continue;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * j / h), fr = s - i; out[o] += (x[i] + (x[i + 1] - x[i]) * fr) * w; sum[o] += w;
    }
    t += P;
  }
  for (let i = 0; i < out.length; i++) out[i] /= Math.max(0.65, sum[i]);
  return out;
}

const midi = f => 69 + 12 * Math.log2(f / 440);
// Slide to the nearest note that belongs, and stay there until the singer clearly means another.
function toScale(pcs, sr, pick = m => m) {
  let note = null, now = null, last = 0;
  return (t, f) => {
    const m = midi(f); if (t - last > 0.12) { note = null; now = null; } const dt = Math.max(0, t - last); last = t;
    if (note === null || Math.abs(m - note) > 0.72) { let b = null; for (let q = Math.floor(m) - 3; q <= m + 4; q++) if (pcs.includes(((q % 12) + 12) % 12) && (b === null || Math.abs(q - m) < Math.abs(b - m))) b = q; note = b === null ? Math.round(m) : b; }
    const goal = pick(note, t); now = now === null ? goal : now + (goal - now) * (1 - Math.exp(-dt / 0.028));
    return hz(now + (m - note) * 0.12); // leave a trace of the wobble, so it's still a person
  };
}

/* "t:clip:effect:recorded bpm:bpm:shift:feeling:key:chords" -> four bars of singing */
function take(an, sr, [fx, was, bpm, shift, mood, key, prog]) {
  const stretch = was / bpm, k = Math.pow(2, shift / 12), M = MOODS[mood], pcs = M ? M.seven.map(s => (s + +key) % 12) : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const bar = 240 / was, chord = t => +prog[Math.max(0, Math.min(3, Math.floor((t - HEAD) / bar)))], tones = M ? [0, 1, 2, 3].map(b => chordPcs(mood, +key, +prog[b])) : null;
  const go = (pitch, throat = 1) => rebuild(an, { pitch, stretch, throat });
  if (fx === 'tuned') { const p = toScale(pcs, sr); return go((t, f) => p(t, f * k)); }
  if (fx === 'giant') return go((t, f) => f * k * 0.5, 0.8);
  if (fx === 'mouse') return go((t, f) => f * k * 2, 1.36);
  if (fx === 'robot') {
    const high = an.mid > 230 ? 12 : 0;
    return go(t => { const c = M ? chordPcs(mood, +key, chord(t))[0] : 0; return hz(45 + high + ((c - 9 + 12) % 12)); });
  }
  if (fx === 'trio') { // two friends who always pick the chord note above and below you
    const friend = dir => (n, t) => { if (!M) return n + dir * (dir > 0 ? 7 : 5); const c = tones[Math.max(0, Math.min(3, Math.floor((t - HEAD) / bar)))]; for (let d = 3; d < 13; d++) if (c.includes((((n + d * dir) % 12) + 12) % 12)) return n + d * dir; return n + 12 * dir; };
    const lead = toScale(pcs, sr), up = toScale(pcs, sr, friend(1)), down = toScale(pcs, sr, friend(-1));
    const a = go((t, f) => lead(t, f * k)), b = go((t, f) => up(t, f * k), 1.05), c = go((t, f) => down(t, f * k), 0.95), d1 = Math.round(sr * 0.017), d2 = Math.round(sr * 0.027);
    for (let i = a.length - 1; i >= 0; i--) a[i] = a[i] * 0.85 + (i >= d1 ? b[i - d1] * 0.42 : 0) + (i >= d2 ? c[i - d2] * 0.46 : 0);
    return a;
  }
  return k === 1 && stretch === 1 ? Float32Array.from(an.x) : go((t, f) => f * k);
}

// One word, sung on any note
function word(an, sr, fx, m) {
  if (an.share < 0.2 || !an.mid) { // a clap, a click, a "shh": just play it faster or slower
    const k = Math.pow(2, (m - 69) / 12), o = new Float32Array(Math.ceil(an.x.length / k)); for (let i = 0; i < o.length; i++) { const s = i * k, j = Math.floor(s); o[i] = (an.x[j] || 0) + ((an.x[j + 1] || 0) - (an.x[j] || 0)) * (s - j); } return o;
  }
  const near = 12 * Math.round((midi(an.mid) - 71) / 12), oct = Math.max(-24, Math.min(12, near)) + (fx === 'giant' ? -12 : fx === 'mouse' ? 12 : 0), f = hz(m + oct);
  return rebuild(an, { pitch: fx === 'robot' ? () => f : t => f * (1 - 0.02 * Math.exp(-t / 0.05)), throat: { giant: 0.8, mouse: 1.36 }[fx] || 1 });
}

/* "p:line:bpm:key:feeling" -> a line sung by a real singer, moved to fit the song. LINES says when each
   word was sung and which note it was, so every word lands on its beat and in the song's own scale. */
function line(an, sr, id, [bpm, key, mood]) {
  const { home, at, end } = LINES[id], beat = 60 / bpm, M = MOODS[mood] || MOODS.sunny, lead = LEAD, last = at.length - 1;
  const to = at.map(([, b]) => lead + b * beat), slow = Math.min(1.6, Math.max(0.6, beat * (at[last][1] - at[0][1]) / (at[last][0] - at[0][0]) || 1)), secs = to[last] + (end - at[last][0]) * slow + 0.05;
  const note = (scale, n) => scale[(n % 7 + 7) % 7] + 12 * Math.floor(n / 7), which = t => { let j = 0; while (j < last && t >= to[j + 1]) j++; return j; };
  const from = t => { const j = which(t); if (t < to[0]) return at[0][0] - (to[0] - t); return j < last ? at[j][0] + (t - to[j]) / (to[j + 1] - to[j]) * (at[j + 1][0] - at[j][0]) : at[last][0] + (t - to[last]) / slow; };
  // What was really sung on each word, so it can be put exactly in tune without ironing out the person
  const { pos, per, voiced } = an, sung = at.map(([s, , n], j) => { const e = j < last ? at[j + 1][0] : end, v = []; for (let k = 0; k < pos.length; k++) if (voiced[k] && pos[k] >= (s + (e - s) * 0.2) * sr && pos[k] < (s + (e - s) * 0.8) * sr) v.push(midi(sr / per[k])); v.sort((p, q) => p - q); return v.length ? v[v.length >> 1] : home + note(MOODS.sunny.seven, n); });
  const shift = ((+key - home) % 12 + 18) % 12 - 6, goal = at.map(([, , n]) => home + shift + note(M.seven, n));
  let now = null, was = 0; const pitch = (s, f) => { let j = 0; while (j < last && s >= at[j + 1][0]) j++; const off = Math.max(-1.5, Math.min(1.5, midi(f) - sung[j])); now = now === null ? goal[j] : now + (goal[j] - now) * (1 - Math.exp(-Math.max(0, s - was) / 0.018)); was = s; return hz(now + off * 0.5); };
  const out = rebuild(an, { pitch, from, secs }), f = Math.floor(sr * 0.04); for (let i = 0; i < f; i++) { out[out.length - 1 - i] *= i / f; if (i * 4 < f) out[i] *= i * 4 / f; } return out;
}

// ================================================================ fresh from the microphone
export function resample(x, from, to = VOICE_RATE) {
  if (from === to) return Float32Array.from(x);
  let g = from, r = to; while (r) [g, r] = [r, g % r];
  const L = to / g, M = from / g, cut = Math.min(1, to / from) * 0.94, W = Math.ceil(12 / cut), out = new Float32Array(Math.floor(x.length * to / from)), shapes = [];
  for (let i = 0; i < out.length; i++) {
    const base = Math.floor(i * M / L), ph = (i * M) % L;
    // Only a few hundred different shapes ever come up, so each is worked out once and kept.
    const h = shapes[ph] || (shapes[ph] = Float32Array.from({ length: 2 * W }, (_, q) => { const d = q - W + 1 - ph / L, z = Math.PI * d * cut; return cut * (z ? Math.sin(z) / z : 1) * (0.5 + 0.5 * Math.cos(Math.PI * d / W)); }));
    const s = base - W + 1, lo = Math.max(0, -s), hi = Math.min(2 * W, x.length - s); let v = 0;
    for (let q = lo; q < hi; q++) v += x[s + q] * h[q];
    out[i] = v;
  }
  return out;
}

export const CLICK = 2093; // the count-in, in Hz
/* How long does sound take to leave this device and come back in? If the microphone can hear the
   count-in, measure it. x starts when the first click was sent; returns seconds, or null if unsure. */
export function hearClicks(x, sr, gap, clicks = 4) {
  const hop = Math.round(sr * 0.001), W = Math.round(sr * 0.012), n = Math.floor((x.length - W) / hop), e = new Float32Array(Math.max(0, n)), w = 2 * Math.PI * CLICK / sr;
  const C = Float32Array.from({ length: W }, (_, i) => Math.cos(w * i)), S = Float32Array.from({ length: W }, (_, i) => Math.sin(w * i));
  for (let k = 0; k < n; k++) { let a = 0, b = 0, t = 0; for (let i = 0, j = k * hop; i < W; i++, j++) { const v = x[j]; a += v * C[i]; b += v * S[i]; t += v * v; } e[k] = t > 1e-9 ? (a * a + b * b) / Math.sqrt(t) : 0; }
  const span = 600, step = gap * 1000, sum = new Float32Array(span);
  for (let L = 0; L < span; L++) for (let c = 0; c < clicks; c++) sum[L] += Math.sqrt(e[Math.round(c * step) + L] || 0);
  let top = 0; for (let L = 1; L < span; L++) if (sum[L] > sum[top]) top = L;
  const usual = Float32Array.from(sum).sort()[span >> 1]; if (!(sum[top] > usual * 4)) return null;
  let agree = 0; // every click has to tell the same story
  for (let c = 0; c < clicks; c++) { const at = Math.round(c * step); let b = Math.max(0, top - 60); for (let L = b; L < top + 60; L++) if ((e[at + L] || 0) > (e[at + b] || 0)) b = L; if (Math.abs(b - top) <= 5) agree++; }
  if (agree < clicks - 1) return null;
  let L = top; while (L > 0 && sum[L - 1] > sum[top] * 0.5) L--; // back to where it begins
  return Math.max(0, (L + 6) / 1000);
}

// Just the word: nothing before it, nothing after.
export function trim(x, sr) {
  const H = Math.floor(sr * 0.01), N = Math.floor(x.length / H), r = new Float32Array(N);
  for (let k = 0; k < N; k++) { let e = 0; for (let i = 0; i < H; i++) e += x[k * H + i] ** 2; r[k] = Math.sqrt(e / H); }
  const top = Math.max(...r), low = Float32Array.from(r).sort()[Math.floor(N * 0.15)], over = Math.max(top * 0.1, Math.min(low * 3, top * 0.5));
  if (!(top > 0.004)) return null;
  const mid = r.indexOf(top); let a = mid, b = mid, quiet = 0;
  for (let k = mid; k >= 0 && quiet < 9; k--) if (r[k] > over) { a = k; quiet = 0; } else quiet++;
  quiet = 0; for (let k = mid; k < N && quiet < 14; k++) if (r[k] > over) { b = k; quiet = 0; } else quiet++;
  const s = Math.max(0, (a - 2) * H), e = Math.min(x.length, (b + 8) * H, s + sr * 2), out = x.slice(s, e), f = Math.min(Math.floor(sr * 0.006), out.length >> 2), g = Math.min(Math.floor(sr * 0.05), out.length >> 1);
  if (out.length < sr * 0.07) return null;
  for (let i = 0; i < f; i++) out[i] *= i / f; for (let i = 0; i < g; i++) out[out.length - 1 - i] *= i / g;
  let pk = 0; for (const v of out) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] *= 0.9 / pk;
  return out;
}

// The picture of a recording: how loud it was in each little slice, 0 to z.
export function outline(x, sr, from, secs, slices) {
  const v = new Float32Array(slices); let top = 0;
  for (let k = 0; k < slices; k++) { const a = Math.floor((from + secs * k / slices) * sr), b = Math.floor((from + secs * (k + 1) / slices) * sr); let e = 0; for (let i = a; i < b; i++) e += (x[i] || 0) ** 2; v[k] = Math.sqrt(e / (b - a)); top = Math.max(top, v[k]); }
  const low = Float32Array.from(v).sort()[Math.floor(slices * 0.1)];
  return { top, text: [...v].map(q => Math.round(35 * Math.pow(Math.max(0, (q - Math.min(low, top * 0.2)) / (top || 1)), 0.7)).toString(36)).join('') };
}

// Recordings are analysed once, then kept for the next change of effect.
const known = new Map();
function lookAt(id, clip) {
  if (!known.has(id)) {
    const pcm = new Float32Array(clip.length); for (let i = 0; i < pcm.length; i++) pcm[i] = clip[i] / 32768;
    known.set(id, analyse(clean(pcm, VOICE_RATE), VOICE_RATE)); if (known.size > 8) known.delete(known.keys().next().value);
  }
  return known.get(id);
}

export function renderVoice(key, clip) {
  const [kind, a, b, ...rest] = key.split(':'), sr = VOICE_RATE; let seed = 11; for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  if (kind === 's') return { rate: sr, data: level(sing(a, b, +rest[0], sr, rng(seed)), sr, 0.16) };
  if (!clip) return null;
  if (kind === 'p') return { rate: sr, data: level(line(lookAt(`p${a}`, clip), sr, a, [b, ...rest]), sr, 0.17) };
  const an = lookAt(a, clip), data = kind === 't' ? take(an, sr, [b, ...rest]) : word(an, sr, b, +rest[0]);
  return { rate: sr, data: level(data, sr, kind === 't' ? 0.17 : 0.18) };
}
