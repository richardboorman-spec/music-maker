/* Electric guitars. The strings are real: ten notes of an electric guitar, plugged straight in, with no amplifier
   (sounds/string40.mp3 and so on, where 40 is the note). On their own they sound thin and plinky. Everything that
   makes them roar is in here: each guitar is a way of using the strings, and an amplifier to put them through. */
import { hz, Biquad, filt } from './synth.js';

export const STRINGS = [40, 45, 50, 55, 59, 64, 67, 72, 77, 82];
const RATE = 32000, FAST = RATE * 2; // the amplifier works at double speed, or its highest overtones would come back down as a whistle
const LONG = 4.4; // seconds: a whole bar at the slowest speed

/* notes: [semitones up, how loud, how late]. All of them go through one amplifier together, which is what makes a power chord growl.
   amp:   tight = how much bass is taken off on the way in (Hz), push = what gets pushed hardest, drive = how hard, soft = how gently it
          bends the sound (1) or how flat it squashes it (0), lean = a little lopsided, which is warmer.
   box:   the tone knobs, then the loudspeaker and the microphone in front of it.
   wide:  played twice, once for each ear, as on most rock records.
   hush:  the side of the hand resting on the strings. keep = how much it's helped to ring on. wob = vibrato */
const SPEAKER = [['hp', 70, 0.9], ['peak', 110, 1, 5], ['peak', 450, 0.8, -3], ['peak', 2700, 1.1, 6], ['peak', 3600, 2, 2.5], ['lp', 4800, 0.9], ['lp', 5300, 0.65], ['lp', 6400, 0.6]];
const AMPS = {
  rock:   { tight: 110, push: [['peak', 720, 0.6, 6]], drive: [14, 3], lean: 0.18, soft: 1, box: [['peak', 170, 0.8, 3], ['peak', 1050, 0.6, -6], ...SPEAKER] },
  garage: { tight: 60, push: [['peak', 1000, 0.5, 5], ['lp', 3800, 0.7]], drive: [60, 7], lean: 0.32, soft: 0, box: [['peak', 900, 0.8, -6], ['hp', 78, 0.8], ['peak', 170, 0.9, 4], ['peak', 1900, 1.1, 5], ['peak', 3200, 1.6, 6], ['lp', 4500, 0.9], ['lp', 5400, 0.6]] },
  metal:  { tight: 200, push: [['peak', 1100, 0.55, 9]], drive: [60, 9], lean: 0.1, soft: 1, box: [['peak', 100, 0.8, 8], ['peak', 180, 1, 4], ['peak', 700, 0.6, -10], ...SPEAKER, ['peak', 4200, 1.5, 3]] },
  bass:   { tight: 50, push: [['peak', 800, 0.5, 8], ['lp', 3800, 0.7]], drive: [40, 6], lean: 0.32, soft: 0, box: [['hp', 48, 0.8], ['peak', 90, 0.8, 3], ['peak', 850, 0.6, 3], ['peak', 2200, 1, 6], ['lp', 3900, 0.8], ['lp', 4600, 0.6]] },
  lead:   { tight: 180, push: [['peak', 900, 0.6, 7]], drive: [40, 6], lean: 0.25, soft: 1, box: [['peak', 1000, 0.6, -2], ...SPEAKER, ['peak', 2900, 1, 4]] },
};
const POWER = [[0, 1, 0], [7.02, 0.9, 0.007], [12.03, 0.65, 0.013]], MUTED = [[0, 1, 0], [7.02, 0.8, 0.003]], ONE = [[0, 1, 0]];
export const GUITARS = {
  crunch: { amp: 'rock', notes: POWER, wide: 0.7 }, crunchMute: { amp: 'rock', notes: MUTED, wide: 0.7, hush: 1 }, crunchOne: { amp: 'rock', notes: ONE },
  garage: { amp: 'garage', notes: POWER }, garageMute: { amp: 'garage', notes: MUTED, hush: 1 }, garageOne: { amp: 'garage', notes: ONE },
  metal: { amp: 'metal', notes: POWER, wide: 1 }, metalMute: { amp: 'metal', notes: MUTED, wide: 1, hush: 1 }, metalOne: { amp: 'metal', notes: ONE },
  lead: { amp: 'lead', notes: ONE, keep: 0.75, wob: 0.0055 },
  riff: { amp: 'garage', notes: [[0, 1, 0], [-12, 0.8, 0]], keep: 0.4 },
  fuzz: { amp: 'bass', notes: ONE, keep: 0.4 },
};
const LOUD = { crunch: 0.17, garage: 0.16, metal: 0.175, lead: 0.14, riff: 0.15, fuzz: 0.2 }; // how loud it feels next to everyone else

// ---------------------------------------------------------------- the strings
export const electric = key => key[0] === 'n' && key.split(':')[1] in GUITARS;
const strings = new Map(); // note -> { data, rate, calm }
export function string(note, data, rate) { // calm = how loud it is, fifty times a second, so that it can be helped to ring on
  const hop = Math.round(rate / 50), calm = new Float32Array(Math.ceil(data.length / hop) + 2); let top = 0;
  for (let k = 0; k < calm.length; k++) { let sum = 0; for (let i = k * hop; i < (k + 2) * hop && i < data.length; i++) sum += data[i] * data[i]; calm[k] = Math.sqrt(sum / hop / 2); top = Math.max(top, calm[k]); }
  for (let k = 0; k < calm.length; k++) calm[k] = Math.max(calm[k] / top, 0.012);
  strings.set(note, { data, rate, calm, hop });
}
// The recording nearest to a note. The second nearest is a different string, for playing the same thing again in the other ear.
const pick = (m, second) => [...strings.keys()].sort((a, b) => Math.abs(a - m) - Math.abs(b - m) || a - b)[second ? 1 : 0];

function strum(out, sr, m, amp, late, second, { keep = 0, wob = 0, hush }) {
  const from = pick(m, second), s = strings.get(from); if (!s) return;
  const go = hz(m) / hz(from) * s.rate / sr, d = s.data, n = d.length - 3, lp = new Biquad(); let p = 1, g = 1;
  for (let i = Math.floor(late * sr), k = 0; i < out.length && p < n; i++, k++) {
    const t = k / sr, j = p | 0, u = p - j, a = d[j - 1], b = d[j], c = d[j + 1], e = d[j + 2];
    let v = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a))); // a smooth curve through four points
    if (keep) { if (k % 64 === 0) { const q = p / s.hop, h = q | 0; g = Math.pow(s.calm[h] + (s.calm[h + 1] - s.calm[h]) * (q - h), -keep); } v *= g; }
    if (hush) { if (k % 32 === 0) { const y = [lp.x1, lp.x2, lp.y1, lp.y2]; lp.set('lp', 480 + 7000 * Math.exp(-t / 0.018), 0.7, sr); [lp.x1, lp.x2, lp.y1, lp.y2] = y; } v = lp.run(v) * Math.exp(-t / 0.085) * (1 + 1.2 * Math.exp(-t / 0.03)); }
    out[i] += v * amp; p += wob ? go * (1 + wob * Math.min(1, Math.max(0, (t - 0.25) / 0.45)) * Math.sin(Math.PI * 2 * 5.3 * t)) : go;
  }
}

// ---------------------------------------------------------------- the amplifiers
const HALF = Float32Array.from({ length: 31 }, (_, i) => { const d = i - 15, z = Math.PI * d / 2.15; return (z ? Math.sin(z) / z : 1) / 2.15 * (0.5 + 0.5 * Math.cos(Math.PI * d / 16)); });
function halve(x) { const o = new Float32Array(x.length >> 1); for (let i = 0; i < o.length; i++) { let v = 0; for (let k = 0; k < 31; k++) v += (x[2 * i + k - 15] || 0) * HALF[k]; o[i] = v; } return o; }
const flat = v => { const c = v > 1 ? 1 : v < -1 ? -1 : v; return c * (1.5 - 0.5 * c * c); };
function amplify(x, { tight, push, drive, lean, soft, box }) {
  const into = [filt('hp', tight, 0.55, FAST), ...push.map(([t, f, q, g]) => filt(t, f, q, FAST, g))], mid = filt('hp', 90, 0.6, FAST), dull = filt('lp', 7000, 0.6, FAST), bend = soft ? Math.tanh : flat, rest = bend(lean);
  let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); const g = top ? 1 / top : 0;
  for (let i = 0; i < x.length; i++) {
    let v = x[i] * g; for (const b of into) v = b.run(v);
    v = bend(v * drive[0] + lean) - rest; v = bend(dull.run(mid.run(v)) * drive[1] - lean * 0.5); x[i] = v;
  }
  const o = halve(x), cab = box.map(([t, f, q, gain]) => filt(t, f, q, RATE, gain));
  for (let i = 0; i < o.length; i++) { let v = o[i]; for (const b of cab) v = b.run(v); o[i] = v; }
  return o;
}

// Match its loudest third of a second, as for every other instrument. Both ears are changed together.
function even(ears, target) {
  const w = Math.floor(RATE * 0.3), n = ears[0].length, all = ears.length; let sum = 0, loud = 0, top = 0;
  for (let i = 0; i < n; i++) for (const o of ears) { sum += o[i] * o[i]; if (i >= w) sum -= o[i - w] * o[i - w]; if (sum > loud) loud = sum; top = Math.max(top, Math.abs(o[i])); }
  const g = Math.min(target / Math.sqrt(loud / Math.min(w, n) / all), 0.95 / top); for (const o of ears) for (let i = 0; i < n; i++) o[i] *= g;
}

/* key: "n:crunch:45". Comes back as one sound, or as a left and a right if it's wide. */
export function renderGuitar(key) {
  if (!strings.size) return null; // couldn't be fetched: quiet for now, and another try next time
  const [, id, note] = key.split(':'), G = GUITARS[id], sec = G.hush ? 0.5 : LONG, end = Math.floor((G.hush ? 0.1 : 0.4) * RATE);
  const take = again => { // the second time through, the hand's a little later and the strings are different ones
    const x = new Float32Array(Math.ceil(sec * FAST)); for (const [up, loud, late] of G.notes) strum(x, FAST, +note + up, loud, late * (again ? 1.5 : 1) + (again ? 0.004 : 0), again, G);
    const o = amplify(x, AMPS[G.amp]); for (let i = 0; i < o.length; i++) o[i] *= (0.8 + 0.2 * Math.exp(-i / RATE / 0.15)) * Math.min(1, (o.length - i) / end); return o;
  };
  const a = take(false); if (!G.wide) { even([a], LOUD[id.replace(/One|Mute/, '')]); return { rate: RATE, data: a }; }
  const b = take(true), far = (1 + G.wide) / 2, near = (1 - G.wide) / 2; for (let i = 0; i < a.length; i++) { const l = a[i], r = b[i]; a[i] = l * far + r * near; b[i] = r * far + l * near; }
  even([a, b], LOUD[id.replace(/One|Mute/, '')]); return { rate: RATE, data: a, right: b };
}
