// Turns a song into sound. The Rig is the mixing desk (used live and for saving a
// sound file); the Engine keeps time.
import { LANES, INST, MOODS, STYLES, SAYS, chordVoicing, chordWide, chordThird, powerRoot, bassNote, tuneNote } from './theory.js';
import { impulse } from './synth.js';
import { render } from './render.js';
import { HEAD, TAIL, CLICK, LEAD, resample } from './voice.js';
import { LINES, CROWDS, FILLS, KIT, hitsIn, landsIn } from './extras.js';
import { STRINGS, string, electric } from './guitar.js';
import { clips } from './clips.js';
import { PARTS, usesOf, takeAt, fxOf, pat, chordsOf, chordIn, blockEmpty, isTake, isTune, SLICES, isNote, hits, lasts, nextNote, loose, extrasIn } from './song.js';

const ROOM = { beat: 0.07, chords: 0.26, bass: 0.03, tune: 0.3, voice: 0.2, air: 0.04, extra: 0.1 };
const ECHO = { tune: 0.14, voice: 0.09 };
const LEVEL = { beat: 1.0, chords: 1.25, bass: 1.0, tune: 1.05, voice: 1.15, air: 0.9, extra: 1.1 };
const LANE_PAN = { boom: 0, crack: 0.03, tick: 0.22, tss: 0.26, pop: -0.32 };
const LANE_VEL = { boom: 1, crack: 0.95, tick: 0.9, tss: 0.85, pop: 0.8 };
const FEEL = [1, 0.62, 0.8, 0.6]; // on the beat is stronger than in between: this is most of what "groove" is
const ROLL = { 8: 0.4, 10: 0.5, 12: 0.62, 13: 0.7, 14: 0.82, 15: 0.95 };
export const BAR = 16, LOOP = 64;

const volume = v => Math.pow(v / 100, 1.6);
const wobble = (v, n) => v * (1 - n / 2 + Math.random() * n);
// nth = which note of the bar this is, so singers know which syllable they're up to.
function noteKey(b, m, nth = 0) {
  if (b.role !== 'voice') return `n:${b.inst}:${m + (INST[b.inst].up || 0)}`;
  if (b.inst === 'word' && b.clip) return `w:${b.clip}:${b.fx}:${m}`;
  const who = b.inst === 'word' ? 'high' : b.inst, say = b.inst === 'word' ? ['la'] : SAYS[b.say].say; // no word yet: someone fills in
  return `s:${who}:${say[nth % say.length]}:${m + (INST[who].up || 0)}`;
}
// What a chord player has to press: the whole chord, or one low note if the sound does the rest.
const chordNotes = (song, b, chord) => { const wide = b.shape === 'wide'; return INST[b.inst].power ? [powerRoot(song.mood, song.key, chord, wide)] : (wide ? chordWide : chordVoicing)(song.mood, song.key, chord); };
// One note at a time, going up. A power chord has no middle, but picking out single notes can put the middle back.
const as = (b, way) => ({ ...b, inst: b.inst + way });
const rolled = (song, b, chord) => {
  const [n, ...rest] = chordNotes(song, b, chord); if (!INST[b.inst].power) return [n, ...rest, n + 12];
  const low = powerRoot(song.mood, song.key, chord) + 12; return b.shape === 'wide' ? [low, low + chordThird(song.mood, chord), low + 7, low + 12] : [low, low + 7, low + 12, low + 19];
};
// Every sound a chord player needs for one chord, played in any of these ways.
function chordKeys(song, b, chord, how) {
  const v = chordNotes(song, b, chord), power = INST[b.inst].power;
  return [...v.map(m => noteKey(b, m)), ...(how.includes('r') ? rolled(song, b, chord).map(m => noteKey(power ? as(b, 'One') : b, m)) : []), ...(power && how.includes('c') ? [noteKey(as(b, 'Mute'), v[0])] : [])];
}
// When each way of playing next makes a sound, counted in steps. (What it plays is in comp.)
const STRIKES = { long: [0], pulse: [0, 4, 8, 12], bounce: [2, 6, 10, 14], skip: [0, 3, 6, 11, 14], roll: [0, 2, 4, 6, 8, 10, 12, 14], chug: [0, 2, 4, 6, 8, 10, 12, 14] };
// What to play for an extra: a sound just as it is, the drums in a fill, or one or more singers fitted to this song's speed and scale.
export const extraKeys = (song, id) => (FILLS[id] ? [...new Set(hitsIn(id).map(h => `c:${KIT[h[1]][0]}`))] : LINES[id] || CROWDS[id] ? (CROWDS[id] || [id]).map(x => `p:${x}:${song.bpm}:${song.key}:${song.mood || 'sunny'}`) : [`c:${id}`]);
// A recording follows the song: its speed always, and its key and chords if the effect listens to them.
function takeKey(song, b, p, part) {
  if (!p.clip) return null; const fx = fxOf(b, p);
  const shift = song.mood && p.key !== null ? ((song.key - p.key + 18) % 12) - 6 : 0, m = song.mood && ['tuned', 'trio', 'robot'].includes(fx) ? `${song.mood}:${song.key}` : '-:0';
  return `t:${p.clip}:${fx}:${p.was}:${song.bpm}:${shift}:${m}:${song.mood && ['trio', 'robot'].includes(fx) ? chordsOf(song, part).join('') : '0000'}`;
}

let roomTone = null;
function roomSound(ctx) {
  if (!roomTone || roomTone.sampleRate !== ctx.sampleRate) {
    const [L, R] = impulse(ctx.sampleRate); roomTone = ctx.createBuffer(2, L.length, ctx.sampleRate);
    roomTone.copyToChannel(L, 0); roomTone.copyToChannel(R, 1);
  }
  return roomTone;
}

class Rig {
  constructor(ctx, bank, bpm) {
    this.ctx = ctx; this.bank = bank; this.chains = new Map(); this.tapes = new Map(); this.open = null;
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.sum = g(0.8);
    const glue = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -16, knee: 12, ratio: 2.6, attack: 0.012, release: 0.18 }).forEach(([k, v]) => { glue[k].value = v; });
    const stop = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.08 }).forEach(([k, v]) => { stop[k].value = v; });
    this.out = g(0.92);
    this.sum.connect(glue); glue.connect(stop); stop.connect(this.out); this.out.connect(ctx.destination);

    this.duck = g(1); this.duck.connect(this.sum);
    this.room = ctx.createConvolver();
    this.room.buffer = roomSound(ctx);
    const wet = g(0.9); this.room.connect(wet); wet.connect(this.sum);
    this.echo = ctx.createDelay(1.5); const fb = g(0.32), soft = ctx.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 2400;
    this.echo.connect(soft); soft.connect(fb); fb.connect(this.echo); soft.connect(this.sum); soft.connect(this.room);
    this.echo.delayTime.value = 45 / bpm;
  }
  tempo(bpm) { this.echo.delayTime.setTargetAtTime(45 / bpm, this.ctx.currentTime, 0.05); }

  chain(b, song) {
    let c = this.chains.get(b.id);
    if (!c) {
      const x = this.ctx, inn = x.createGain(), pan = x.createStereoPanner(), room = x.createGain(), echo = x.createGain();
      inn.connect(pan); pan.connect(b.role === 'chords' || b.role === 'air' ? this.duck : this.sum);
      pan.connect(room); room.connect(this.room);
      if (ECHO[b.role]) { pan.connect(echo); echo.connect(this.echo); echo.gain.value = ECHO[b.role]; }
      const nth = Math.max(0, song.blocks.filter(k => k.role === b.role).findIndex(k => k.id === b.id));
      pan.pan.value = b.role === 'chords' ? [-0.16, 0.34, -0.4][nth % 3] : b.role === 'tune' ? [0.12, -0.32, 0.4][nth % 3] : b.role === 'voice' ? [0, -0.3, 0.3][nth % 3] : 0;
      c = { in: inn, room, lanes: {}, vol: -1 }; this.chains.set(b.id, c);
    }
    if (c.inst !== b.inst) { c.inst = b.inst; c.room.gain.value = ROOM[b.role] * (INST[b.inst].dry || 1); }
    const v = volume(b.vol) * LEVEL[b.role] * (isTake(b) ? 1.28 : 1); // you're the star
    if (v !== c.vol) {
      if (c.vol < 0) c.in.gain.value = v; else c.in.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
      c.vol = v;
    }
    return c;
  }
  drop(id) { const c = this.chains.get(id); if (c) { c.in.disconnect(); this.chains.delete(id); } }
  // Let go of everything a player is holding. Whatever it plays next starts clean.
  cut(id, time) { const c = this.chains.get(id); if (!c) return; this.chains.delete(id); c.in.gain.cancelScheduledValues(time); c.in.gain.setTargetAtTime(0, time, 0.018); setTimeout(() => c.in.disconnect(), 2500); }

  // One sound, at one moment.
  voice(key, dest, time, { vel = 1, dur = 0, rel = 0.08, rate = 1, loop = false, skip = 0 } = {}) {
    let buf = this.bank.get(key);
    if (!buf) { const near = this.bank.nearest(key); if (!near) return null; buf = near.buf; rate *= near.rate; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate; s.loop = loop;
    g.gain.setValueAtTime(vel, time); s.connect(g); g.connect(dest); s.start(time, skip);
    if (dur) { g.gain.setTargetAtTime(0, time + dur, rel); s.stop(time + dur + rel * 7); }
    return { s, g };
  }
  stand(c, lane, where) { if (!c.lanes[lane]) { const p = this.ctx.createStereoPanner(); p.pan.value = where; p.connect(c.in); c.lanes[lane] = p; } return c.lanes[lane]; }
  drum(b, song, lane, time, vel) {
    const c = this.chain(b, song); this.stand(c, lane, LANE_PAN[lane]);
    if (lane === 'tick' || lane === 'tss') { // closing the hi-hat cuts the open one short, like the real thing
      if (this.open) this.open.g.gain.setTargetAtTime(0, time, 0.012);
      this.open = null;
    }
    const v = this.voice(`d:${b.inst}:${lane}`, c.lanes[lane], time, { vel: vel * LANE_VEL[lane], rate: lane === 'boom' ? 1 : wobble(1.01, 0.02) });
    if (lane === 'tss') this.open = v;
    if (lane === 'boom') {
      this.duck.gain.setTargetAtTime(0.74, time, 0.006); this.duck.gain.setTargetAtTime(1, time + 0.06, 0.09);
    }
  }
  note(b, song, midi, time, dur, vel, nth) {
    const i = INST[b.inst], bouncy = b.touch === 'bouncy';
    const hold = i.sustain || bouncy ? dur : Math.max(dur, 0.35) + 0.12;
    this.voice(noteKey(b, midi, nth), this.chain(b, song).in, time, { vel, dur: hold, rel: i.sustain ? 0.09 : bouncy ? 0.05 : 0.16 });
  }
  air(b, song, time, dur) {
    const v = this.voice(`a:${b.inst}`, this.chain(b, song).in, time, { vel: 1, loop: true });
    if (!v) return null;
    v.g.gain.setValueAtTime(0, time); v.g.gain.setTargetAtTime(1, time, 0.4);
    if (dur) { v.g.gain.setTargetAtTime(0, time + dur, 0.5); v.s.stop(time + dur + 3); }
    return v;
  }

  // A whole fill at once. Two snares in a row are never quite the same, so there are two recordings to take turns.
  fill(b, song, id, time) {
    const c = this.chain(b, song), beat = 60 / song.bpm; let n = 0;
    return hitsIn(id).map(([at, drum, hard]) => {
      const [f, loud, where] = KIT[drum], i = at * 4, late = Number.isInteger(i) ? swung(i, song.swing) / 4 : 0;
      return this.voice(`c:${f}`, this.stand(c, f, where), time + (at + late) * beat, { vel: wobble(loud * hard, 0.1), rate: wobble(1.01, 0.03) * (drum === 's' && n++ % 2 ? 0.985 : 1) });
    }).filter(Boolean);
  }
  extra(b, song, id, time) { // singers start a breath early, so that the word lands on the beat
    if (FILLS[id]) return this.fill(b, song, id, time);
    const keys = extraKeys(song, id), sung = keys[0][0] === 'p', from = Math.max(time - (sung ? LEAD : 0), this.ctx.currentTime);
    return keys.map(k => this.voice(k, this.chain(b, song).in, from, { vel: 1 / Math.sqrt(keys.length), skip: Math.max(0, from - time + LEAD) * sung })).filter(Boolean);
  }

  /* Everything that happens on one sixteenth. Returns what sounded, so the pictures can dance. */
  step(song, at, time, sps) {
    const { part, bar, i, rollIn, crash, skip, active, where, then = (bar + 1) % 4, trial } = at, out = [];
    const busy = filling(song, at);
    const chord = trial ? trial.chord : song.mood ? chordsOf(song, part)[bar] : 0, beat = i % 4;
    for (const b of active) {
      if (b.role === 'beat') {
        const p = pat(b, part);
        for (const { id } of LANES) {
          if (p[id][i] !== 'x' || (skip && skip.id === b.id && skip.lane === id)) continue;
          if (rollIn && !busy.fill && id === 'crack' && i >= 8) continue;
          if (id === 'boom' ? busy.feet : busy.hands) continue; // the drummer's playing a fill
          const v = id === 'boom' ? (beat ? 0.86 : 1) : FEEL[beat] * (i === 0 ? 1 : 0.95);
          this.drum(b, song, id, time, wobble(v, 0.12)); out.push([b.id, id]);
        }
      } else if (b.role === 'chords') {
        const c = trial ? trial.id === b.id && trial : chordIn(song, b, part, bar); if (c && this.comp(b, song, c.chord, c.how, i, time, sps)) out.push([b.id, trial ? trial.bar : bar]);
      } else if (b.role === 'bass') {
        const p = pat(b, part), c = p[i]; if (!isNote(c)) continue;
        const d = length(p, i) * (b.touch === 'bouncy' ? 0.55 : 0.96) * sps;
        this.note(b, song, bassNote(song.mood, song.key, chord, +c), time, d, wobble(beat ? 0.86 : 1, 0.08)); out.push([b.id, i]);
      } else if (b.role === 'extra') {
        const k = bar * 4 + i / 4, id = !beat && extrasIn(b, where)[k]; if (id && this.extra(b, song, id, time).length) out.push([b.id, k]);
      } else if (isTake(b)) { // the sound comes from sing(); this is for the pictures
        const p = takeAt(song, b, where, part), k = bar * 16 + i; if (p.clip && i % 2 === 0 && parseInt(p.peaks[k / LOOP * SLICES], 36) > 6) out.push([b.id, k / 2]);
      } else if (isTune(b)) {
        const p = pat(b, part), c = p[bar][i]; if (!isNote(c) || (skip && skip.id === b.id)) continue;
        // One bar going round by itself: a note stops at the end of it, even if it's written to carry on.
        const d = length(p[bar] + (then === bar ? loose(p[then]) : p[then]), i) * (b.touch === 'bouncy' ? 0.5 : 0.98) * sps;
        this.note(b, song, tuneNote(song.mood, song.key, b.scale, parseInt(c, 36)), time, d, wobble(beat ? 0.82 : 1, 0.1), i && hits(p[bar].slice(0, i)).length); out.push([b.id, bar * 16 + i]);
      }
    }
    const kit = (rollIn || crash) && song.blocks.find(b => b.role === 'beat' && !b.mute);
    if (kit && rollIn && !busy.fill && ROLL[i]) this.drum(kit, song, 'crack', time, ROLL[i]);
    if (kit && crash && !busy.landed) this.voice('crash', this.chain(kit, song).in, time, { vel: 0.8 });
    return out;
  }

  // How the chords are played: held, on the beat, off the beat, skipping, one at a time, or driving along.
  // hold = strike it once, whatever the rhythm says, and hold it for this many steps.
  comp(b, song, chord, how, i, time, sps, hold = 0) {
    const v = chordNotes(song, b, chord), power = INST[b.inst].power, loud = power ? 0.95 : 0.62, strum = b.inst === 'guitar' ? 0.02 : INST[b.inst].sustain ? 0 : 0.006;
    const all = (dur, vel, up) => { (up ? [...v].reverse() : v).forEach((m, k) => this.note(b, song, m, time + k * strum, dur * sps, wobble(vel, 0.1) * loud)); return true; };
    if (hold) return all(hold, 1);
    if (how === 'long') return i === 0 && all(15.6, 1);
    if (how === 'pulse') return i % 4 === 0 && all(INST[b.inst].sustain ? 3.2 : 3.6, i === 0 ? 1 : 0.8);
    if (how === 'bounce') return i % 4 === 2 && all(1.1, 0.92, true);
    if (how === 'skip') { const L = { 0: 2.4, 3: 2.4, 6: 3.4, 11: 2, 14: 1.6 }[i]; return !!L && all(L, i === 0 ? 1 : 0.82, i % 4 !== 0); }
    if (how === 'roll') {
      if (i % 2) return false;
      const up = rolled(song, b, chord), path = [0, 1, 2, 3, 2, 1, 2, 1], m = up[Math.min(path[i / 2], up.length - 1)];
      this.note(power ? as(b, 'One') : b, song, m, time, (INST[b.inst].sustain ? 2.2 : 4) * sps, wobble(i === 0 ? 1 : 0.8, 0.12) * 0.85); return true;
    }
    if (how === 'chug') {
      if (i % 2) return false; const lean = i % 6 === 0; // 3 + 3 + 2: what makes it push
      if (power && !lean) { this.note(as(b, 'Mute'), song, v[0], time, 1.7 * sps, wobble(i % 4 ? 0.74 : 0.84, 0.1)); return true; }
      return all(lean ? 1.8 : 1.1, i === 0 ? 1 : lean ? 0.88 : 0.66);
    }
    return false;
  }
  // An ending lands on Home and rings out.
  land(song, active, time, sps) {
    if (!song.mood) return;
    for (const b of active) {
      if (blockEmpty(b)) continue;
      if (b.role === 'chords') chordNotes(song, b, 0).forEach((m, k) => this.note(b, song, m, time + k * 0.03, 14 * sps, INST[b.inst].power ? 0.95 : 0.6));
      if (b.role === 'bass') this.note(b, song, bassNote(song.mood, song.key, 0, 0), time, 14 * sps, 0.9);
      if (isTune(b)) this.note(b, song, tuneNote(song.mood, song.key, b.scale, b.scale), time, 14 * sps, 0.7);
    }
  }

  /* Your own voice runs alongside the beat like a tape. Called on every step: it starts the tape,
     keeps it in time, swaps it when the effect changes, and lets it go when it should rest. */
  sing(song, active, at, t, sps) {
    const pos = at ? at.bar * BAR + at.i : 0, want = active.filter(isTake);
    for (const [id, k] of this.tapes) {
      const b = want.find(x => x.id === id), p = b && takeAt(song, b, at.where, at.part), key = p && takeKey(song, b, p, at.part);
      if (key && pos && Math.abs(k.zero - (t - pos * sps)) < 0.02 && k.slide === p.slide && (k.key === key || (k.clip === p.clip && !this.bank.get(key)))) { this.chain(b, song); continue; }
      this.tapes.delete(id); const out = pos ? 0.02 : 0.3; k.g.gain.setTargetAtTime(0, t + out, 0.04); k.s.stop(t + out + 0.4);
    }
    for (const b of want) {
      const p = takeAt(song, b, at.where, at.part), key = takeKey(song, b, p, at.part); if (this.tapes.has(b.id) || !key) continue;
      const buf = this.bank.get(key), got = buf ? { buf, rate: 1 } : this.bank.nearest(key); if (!got) continue;
      // Begin a touch before the bar does, so the start of the first word isn't cut off.
      const lead = pos ? 0 : Math.max(0, Math.min(0.1, t - this.ctx.currentTime - 0.005)); let from = HEAD * p.was / song.bpm + pos * sps - p.slide / 1000 - lead, start = t - lead; if (from < 0) { start -= from; from = 0; }
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = got.buf; s.playbackRate.value = got.rate; s.connect(g); g.connect(this.chain(b, song).in);
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(1, start + (pos ? 0.03 : 0.01)); s.start(start, from * got.rate);
      this.tapes.set(b.id, { s, g, key, clip: p.clip, zero: t - pos * sps, slide: p.slide });
    }
  }
}

/* Is there a drum fill going on right now? While there is, the song's own beat makes way for it, as if one drummer were
   playing both. A fill near the end of a section carries on into the next one, or round to the start if it's going round. */
function filling(song, { idx, where, bar, i, active }) {
  const now = bar * 4 + i / 4, out = { hands: false, feet: false, fill: false, landed: false };
  for (const b of song.blocks) if (b.role === 'extra' && !b.mute) for (const [s, late] of [[where, 0], [idx < 0 ? where : where - 1, 16]]) {
    if (!b.a[s] || !(late && idx >= 0 ? !song.parts[s].off.includes(b.id) : active.includes(b))) continue;
    for (const [k, id] of Object.entries(b.a[s])) {
      const F = FILLS[id], t = now + late - k; if (!F || t < 0 || t > F.beats) continue;
      if (t === F.beats) { if (landsIn(id)) out.landed = true; continue; }
      if (F.hands) { out.hands = out.fill = true; if (F.feet) out.feet = true; }
    }
  }
  return out;
}

// How long a note sounds, in steps: as long as it's written. The very shortest ring a touch longer if there's room.
const length = (s, i) => Math.max(lasts(s, i), nextNote(s, i, 2));

// Swing stretches the first half of each beat and squeezes the second.
export function swung(i, swing) {
  const p = i % 4, r = 2 + swing / 60 * 0.667;
  return (p < 2 ? p * r / 2 : r + (p - 2) * (4 - r) / 2) - p;
}
const sounding = (song, k) => song.blocks.filter(b => !b.mute && !(song.parts[k] && song.parts[k].off.includes(b.id)));
export const songSteps = song => song.parts.length * LOOP + (song.parts[song.parts.length - 1].kind === 'ending' ? BAR : 0);
export const songSeconds = song => songSteps(song) * 15 / song.bpm;

// Where are we, and who's playing? n counts sixteenths from the top.
// ears = { on, off }: while you're making one block you always hear it, and can hush the others.
// only = [first, last]: the bars being gone round, if it isn't all four.
// where = which section that is, for extras and your own voice, which can be different in every one.
function locate(song, mode, part, n, ears, only, where) {
  const i = n % BAR, bar = Math.floor(n / BAR) % 4;
  if (mode === 'loop') return { part, idx: -1, where, bar, i, then: only && bar === only[1] ? only[0] : (bar + 1) % 4, active: song.blocks.filter(b => b.id === ears.on || (!b.mute && !ears.off.has(b.id))) };
  const idx = Math.floor(n / LOOP), here = song.parts[idx], next = song.parts[idx + 1];
  if (!here) return { landing: true, i, bar, idx: song.parts.length - 1, part: 'a', active: sounding(song, song.parts.length - 1) };
  return { part: PARTS[here.kind].uses, idx, where: idx, bar, i, active: sounding(song, idx), rollIn: bar === 3 && !!next && next.fill, crash: n % LOOP === 0 && here.fill };
}

// Everything a song needs to be ready before it's played.
export function keysFor(song) {
  const k = new Set();
  for (const b of song.blocks) {
    if (b.role === 'beat') LANES.forEach(l => k.add(`d:${b.inst}:${l.id}`));
    else if (b.role === 'air') k.add(`a:${b.inst}`);
    else if (b.role === 'extra') Object.values(b.a).forEach(q => Object.values(q).forEach(id => extraKeys(song, id).forEach(x => k.add(x))));
    else if (isTake(b)) [...song.parts.map((p, i) => [takeAt(song, b, i, usesOf(p)), usesOf(p)]), [pat(b, 'a'), 'a'], [pat(b, 'b'), 'b']].forEach(([p, part]) => { const t = takeKey(song, b, p, part); if (t) k.add(t); });
    else if (song.mood) {
      const chords = new Set([...chordsOf(song, 'a'), ...chordsOf(song, 'b'), 0]);
      if (b.role === 'chords') chords.forEach(c => chordKeys(song, b, c, `${b.a}${b.b || ''}`).forEach(x => k.add(x)));
      if (b.role === 'bass') chords.forEach(c => [0, 1, 2, 3, 4].forEach(r => k.add(noteKey(b, bassNote(song.mood, song.key, c, r)))));
      if (isTune(b)) {
        const note = (r, nth) => k.add(noteKey(b, tuneNote(song.mood, song.key, b.scale, r), nth));
        if (b.role === 'voice') for (const p of [b.a, b.b]) if (p) for (const bar of p) hits(bar).forEach((i, nth) => note(parseInt(bar[i], 36), nth)); // what's needed first, first
        for (let nth = 0; nth < (b.role === 'voice' ? SAYS[b.say].say.length : 1); nth++) for (let r = 0; r < 11; r++) note(r, nth);
      }
    }
  }
  if (song.parts.some(p => p.fill) && song.blocks.some(b => b.role === 'beat')) k.add('crash');
  return [...k];
}

// ---------------------------------------------------------------- the store of rendered sounds
// Recordings that come with the app. Any silence the file starts with is taken off, so they land on the beat.
const files = new Map();
function file(ctx, id) {
  if (!files.has(id)) {
    const job = fetch(new URL(`../sounds/${id}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(raw => new Promise((yes, no) => ctx.decodeAudioData(raw, yes, no))).then(b => {
        const x = b.getChannelData(0); let top = 0, a = 0; for (const v of x) top = Math.max(top, Math.abs(v)); while (a < x.length && Math.abs(x[a]) < top * 0.02) a++;
        return { data: x.slice(Math.max(0, a - 40)), rate: b.sampleRate };
      });
    files.set(id, job); job.catch(() => {}).then(() => files.delete(id)); // the bank remembers it from here
  }
  return files.get(id);
}
class Bank {
  constructor() { this.map = new Map(); this.waiting = new Map(); this.queue = []; this.size = 0; this.keep = new Set(); this.ctx = null; }
  start(ctx) {
    this.ctx = ctx;
    try {
      this.worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = e => this.done(e.data);
      this.worker.onerror = () => { this.worker = null; this.strung = null; [...this.waiting.keys()].forEach(k => this.ask(k)); };
    } catch { this.worker = null; }
  }
  get(k) { return this.map.get(k); }
  nearest(key) { // not ready yet? borrow the closest note and bend it
    const [kind, a, b, c, d] = key.split(':'); let best = null, gap = 13;
    if (kind === 't') { for (const [k, buf] of this.map) { const q = k.split(':'); if (q[0] === 't' && q[1] === a && q[2] === b) best = { buf, rate: d / q[4] }; } return best; }
    if (kind === 's' || kind === 'w') {
      for (const [k, buf] of this.map) { const q = k.split(':'), far = Math.abs(q[3] - c) + (q[2] === b ? 0 : 0.5); if (q[0] === kind && q[1] === a && (kind === 's' || q[2] === b) && far < gap) { gap = far; best = { buf, rate: Math.pow(2, (c - q[3]) / 12) }; } }
      return best;
    }
    if (kind === 'p') { for (const [k, buf] of this.map) if (k.startsWith(`p:${a}:`)) best = { buf, rate: 1 }; return best; }
    if (kind !== 'n') return null; const inst = a, m = b;
    for (const [k, buf] of this.map) { const [t, i, q] = k.split(':'); if (t === 'n' && i === inst && Math.abs(q - m) < gap) { gap = Math.abs(q - m); best = { buf, rate: Math.pow(2, (m - q) / 12) }; } }
    return best;
  }
  want(keys) {
    const jobs = keys.filter(k => !this.map.has(k)).map(k => {
      let w = this.waiting.get(k);
      if (!w) {
        w = {}; w.promise = new Promise(r => { w.resolve = r; }); this.waiting.set(k, w);
        this.ask(k);
      }
      return w.promise;
    });
    return Promise.all(jobs);
  }
  async ask(key) {
    if (key.startsWith('c:')) return this.done({ key, ...await file(this.ctx, key.slice(2)).catch(() => null) });
    if (key.startsWith('p:')) { // the recording comes from a file, then gets fitted to the song in the background
      const f = await file(this.ctx, LINES[key.split(':')[1]].file).catch(() => null); if (!f) return this.done({ key });
      return this.send(key, Int16Array.from(resample(f.data, f.rate), v => Math.max(-1, Math.min(1, v)) * 32767));
    }
    if (electric(key)) { await this.restring(); return this.send(key); }
    const clip = key[1] === ':' && 'tw'.includes(key[0]) ? await clips.get(key.split(':')[1]) : undefined; this.send(key, clip);
  }
  // The guitars need real strings to play on. They're fetched once, the first time anyone picks one up.
  restring() {
    if (!this.strung) this.strung = Promise.all(STRINGS.map(n => file(this.ctx, `string${n}`).then(({ data, rate }) => { if (this.worker) this.worker.postMessage({ string: [n, data, rate] }); else string(n, data, rate); }))).catch(() => { this.strung = null; });
    return this.strung;
  }
  send(key, clip) {
    if (this.worker) this.worker.postMessage({ key, clip }); else { this.queue.push({ key, clip }); if (this.queue.length === 1) this.grind(); }
  }
  grind() { setTimeout(() => { const j = this.queue[0]; if (!j) return; if (!this.map.has(j.key)) this.done({ key: j.key, ...render(j.key, j.clip) }); this.queue.shift(); if (this.queue.length) this.grind(); }, 0); }
  done({ key, data, right, rate }) {
    if (!data) { const w = this.waiting.get(key); if (w) { this.waiting.delete(key); w.resolve(); } return; } // a recording that isn't on this device
    const b = this.ctx.createBuffer(right ? 2 : 1, data.length, rate); b.copyToChannel(data, 0); if (right) b.copyToChannel(right, 1);
    this.map.set(key, b); this.size += data.length * b.numberOfChannels;
    const w = this.waiting.get(key); if (w) { this.waiting.delete(key); w.resolve(); }
    for (const [k, v] of this.map) { if (this.size < 2.4e7) break; if (!this.keep.has(k)) { this.map.delete(k); this.size -= v.length * v.numberOfChannels; } }
  }
}

// ---------------------------------------------------------------- keeping time
export class Engine {
  constructor(getSong) { this.getSong = getSong; this.bank = new Bank(); this.playing = false; this.events = []; this.last = null; this.airs = new Map(); this.onend = () => {}; this.said = 0; this.ears = { on: null, off: new Set() }; this.where = 0; this.jump = null; this.only = null; this.tick = 0; this.trial = null; }

  // Phones only allow sound after a touch, so this is called from one.
  wake() {
    if (!this.ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only Safari has this: lets sound through the mute switch */ }
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.bank.start(this.ctx); this.rig = new Rig(this.ctx, this.bank, this.getSong() ? this.getSong().bpm : 100);
      this.prepare();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  prepare() {
    const s = this.getSong(); if (!s || !this.ctx) return Promise.resolve();
    const k = keysFor(s); this.bank.keep = new Set(k); return this.bank.want(k);
  }
  lag() { return Math.min(0.3, this.ctx.outputLatency || this.ctx.baseLatency || 0); }

  /* take = { without, soft, onzero, ondone }: count in four beats, go round once for someone to
     sing over, then stop. onzero(time, seconds per step) says exactly when the first beat lands. */
  play(mode, part = 'a', from = 0, take = null) {
    this.wake(); this.quiet(); this.take = take;
    this.mode = mode; this.part = part; this.n = from * LOOP; this.playing = true; this.events = []; this.last = null; this.stopping = false; this.jump = null; this.trial = this.asked = null;
    // The very first sounds may still be being made: wait a moment for them, but never for long.
    const token = this.token = {};
    Promise.race([this.prepare(), new Promise(r => setTimeout(r, 700))]).then(() => {
      if (this.token !== token) return;
      this.next = this.ctx.currentTime + 0.06; this.rig.out.gain.value = 0.92 * (take ? take.soft : 1);
      if (take) { this.n = -BAR; this.next += 0.1; const sps = 15 / this.getSong().bpm; take.onzero(this.next + BAR * sps, sps); }
      this.timer = setInterval(() => this.pump(), 25); this.pump();
    });
  }
  // Settle into going round one section, without missing a beat.
  settle(part) { if (!this.playing || this.take || this.stopping) return; this.mode = 'loop'; this.part = part; }
  // Go to a bar of the loop, in time: the beat carries on and the new bar starts where the next one would have.
  // Setting `only` to [first, last] goes round just those bars, in the same way.
  hop(bar) { if (this.playing && this.mode === 'loop' && !this.take) this.jump = bar; }
  /* Hear a chord as soon as it's picked. It takes over straight away from whatever chord was being held, and
     lasts for the rest of this bar. Then its own box comes round. Without a bar, it's the one playing now. */
  hear(b, bar) {
    if (!this.playing || this.mode !== 'loop' || this.take) return; if (bar !== undefined) this.hop(bar);
    const song = this.getSong(), at = bar === undefined ? Math.floor(this.n / BAR) % 4 : bar, c = chordIn(song, b, this.part, at), turn = this.asked = {}; if (!c) return;
    this.bank.want(chordKeys(song, b, c.chord, STYLES[c.how].key)).then(() => {
      if (this.asked !== turn || !this.playing || !(this.last || this.events.length)) return; // it's only just starting: that's soon enough
      const from = this.n % BAR, sps = 15 / song.bpm, now = this.ctx.currentTime + 0.01, wait = this.next + ((STRIKES[c.how].find(i => i >= from) ?? BAR) - from) * sps - now; if (!from) return; // the new bar is about to begin
      const soon = wait < 0.3; for (const x of song.blocks) if (x.role === 'chords' || x.role === 'bass') this.rig.cut(x.id, soon || x.role === 'bass' ? this.next : now);
      if (!soon) this.rig.comp(b, song, c.chord, c.how, 0, now, sps, wait / sps * 0.96); // its rhythm won't get there for a while, so strike it now
      this.trial = { id: b.id, ...c, bar: at, until: this.tick + BAR - from };
    });
  }
  // Get every chord this player could be asked for ready in the background, so that each tap is heard at once.
  ready(b) { const s = this.getSong(); if (this.ctx && s && s.mood) this.bank.want(MOODS[s.mood].chords.flatMap((c, i) => chordKeys(s, b, i, `${b.a}${b.b || ''}`))); }
  stop() { this.playing = false; this.token = null; this.take = null; this.quiet(); }
  click(t, loud) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = CLICK; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.002); g.gain.setTargetAtTime(0, t + 0.006, 0.012); o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.12); }
  quiet() {
    clearInterval(this.timer);
    if (!this.ctx) return;
    // Fade the whole desk and wheel in a fresh one, so nothing already queued is heard.
    const old = this.rig, t = this.ctx.currentTime;
    if (old && (this.airs.size || this.last || this.events.length)) {
      old.out.gain.setTargetAtTime(0, t, 0.03); for (const k of old.tapes.values()) k.s.stop(t + 0.3); setTimeout(() => old.out.disconnect(), 300);
      this.rig = new Rig(this.ctx, this.bank, this.getSong() ? this.getSong().bpm : 100);
    }
    this.airs.clear(); this.events = []; this.last = null;
  }

  pump() {
    const song = this.getSong(); if (!song || !this.playing) return;
    const sps = 15 / song.bpm, now = this.ctx.currentTime;
    if (song.bpm !== this.bpm) { this.bpm = song.bpm; this.rig.tempo(song.bpm); }
    if (this.next < now - 0.25 && !this.stopping) { this.next = now + 0.05; if (this.take) this.take.onzero(this.next - this.n * sps, sps); } // the tablet had a hiccup: carry on rather than cram
    while (this.next < now + 0.14) {
      if (this.stopping) { if (now > this.stopAt) { const k = this.take; this.stop(); if (k) k.ondone(); else this.onend(); } return; }
      if (this.n < 0) { const i = this.n + BAR; if (i % 4 === 0) this.click(this.next, 0.5); this.events.push({ t: this.next, sps, n: this.n, i, bar: -1, idx: -1, count: i / 4 + 1 | 0, hits: [] }); this.n++; this.next += sps; continue; }
      const total = this.mode === 'song' ? songSteps(song) : LOOP;
      if ((this.mode === 'song' || this.take) && this.n >= total) { this.stopping = true; this.stopAt = this.next + (this.take ? TAIL : 1.6); this.tendAir(song, [], this.next); this.rig.sing(song, [], null, this.next, sps); return; }
      const only = this.mode === 'loop' && !this.take ? this.only : null;
      if (this.n % BAR === 0) {
        const bar = this.n / BAR % 4; if (this.jump !== null) this.n = this.jump * BAR; else if (only && (bar < only[0] || bar > only[1])) this.n = only[0] * BAR;
        this.jump = null;
      }
      const n = this.mode === 'loop' ? this.n % LOOP : this.n, at = locate(song, this.mode, this.part, n, this.ears, only, this.where);
      if (this.take) at.active = at.active.filter(b => b.id !== this.take.without);
      const t = this.next + swung(n, song.swing) * sps;
      if (this.skip && this.skip.tick === this.tick) at.skip = this.skip;
      if (this.trial) { if (this.tick < this.trial.until) at.trial = this.trial; else this.trial = null; }
      if (at.landing) { if (at.i === 0) this.rig.land(song, at.active, t, sps); }
      this.tendAir(song, at.landing ? [] : at.active, t); this.rig.sing(song, at.landing ? [] : at.active, at.landing ? null : at, this.next, sps);
      const sounded = at.landing ? (at.i === 0 ? at.active.map(b => [b.id, 0]) : []) : this.rig.step(song, at, t, sps);
      this.events.push({ t, sps, n, tick: this.tick++, i: at.i, bar: at.bar, idx: at.idx, part: at.part, hits: sounded });
      this.n++; this.next += sps;
    }
  }
  tendAir(song, active, t) {
    const want = new Map(active.filter(b => b.role === 'air').map(b => [b.id, b]));
    for (const [id, a] of this.airs) {
      const b = want.get(id);
      if (!b || b.inst !== a.inst) { a.v.g.gain.setTargetAtTime(0, t, 0.25); a.v.s.stop(t + 1.6); this.airs.delete(id); }
      else this.rig.chain(b, song);
    }
    for (const [id, b] of want) if (!this.airs.has(id)) { const v = this.rig.air(b, song, t); if (v) this.airs.set(id, { v, inst: b.inst }); }
  }

  // For the pictures: what's due to be seen right now.
  look(onHit) {
    if (!this.playing || !this.ctx) return null;
    const t = this.ctx.currentTime - this.lag();
    while (this.events.length && this.events[0].t <= t) { this.last = this.events.shift(); this.last.hits.forEach(h => onHit(h[0], h[1], this.last)); }
    if (!this.last) return null;
    return { ...this.last, frac: Math.min(1, (t - this.last.t) / this.last.sps) };
  }

  // Playing by hand.
  tapDrum(b, lane) { this.wake(); this.bank.want([`d:${b.inst}:${lane}`]).then(() => this.rig.drum(b, this.getSong(), lane, this.ctx.currentTime, 1)); }
  tapNote(b, midi, sec = 0.35) { this.wake(); const s = this.getSong(); const nth = this.said++; this.bank.want([noteKey(b, midi, nth)]).then(() => this.rig.note(b, s, midi, this.ctx.currentTime, sec, 0.9, nth)); }
  // A key held down sounds until it's let go. Gives back the letting go.
  holdNote(b, midi) {
    this.wake(); const s = this.getSong(), key = noteKey(b, midi, this.said++), long = INST[b.inst].sustain; let v = null, done = false, from = 0;
    const end = () => { if (!v) return; const t = Math.max(this.ctx.currentTime, from + (long ? 0.16 : 0.5)), rel = long ? 0.09 : 0.16; v.g.gain.setTargetAtTime(0, t, rel); v.s.stop(t + rel * 7); };
    this.bank.want([key]).then(() => { from = this.ctx.currentTime; v = this.rig.voice(key, this.rig.chain(b, s).in, from, { vel: 0.9 }); if (done) end(); });
    return () => { done = true; end(); };
  }
  tapChord(b, chord, sec = 0.9) { const s = this.getSong(); chordNotes(s, b, chord).forEach(m => this.tapNote(b, m, sec)); }
  // Try out an extra. Only one at a time, or it's a riot.
  tapExtra(b, id) {
    this.wake(); const s = this.getSong(), turn = this.trying = {};
    return this.bank.want(extraKeys(s, id)).then(() => {
      if (this.trying !== turn) return; this.hushExtra(); this.tried = this.rig.extra(b, s, id, this.ctx.currentTime + 0.02);
    });
  }
  // A few seconds of a place, to see if you'd like to be there.
  tapAir(b) {
    this.wake(); const s = this.getSong(), turn = this.trying = {};
    this.bank.want([`a:${b.inst}`]).then(() => { if (this.trying !== turn) return; this.hushExtra(); this.tried = [this.rig.air(b, s, this.ctx.currentTime, 3)].filter(Boolean); });
  }
  hushExtra() { this.trying = null; if (this.tried) { const t = this.ctx.currentTime; this.tried.forEach(v => { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.03); v.s.stop(t + 0.3); }); this.tried = null; } }
  // Which sixteenth did that tap belong to?
  nearest() {
    if (!this.playing || !this.last) return null;
    const t = this.ctx.currentTime - this.lag(), past = Math.round((t - this.last.t) / this.last.sps), [a, b] = this.only || [0, 3], from = a * BAR, long = (b - a + 1) * BAR;
    return { n: from + (((this.last.n + past - from) % long) + long) % long, tick: this.last.tick + past };
  }
  // Don't play a freshly tapped note twice.
  hush(id, lane, tick) { this.skip = { id, lane, tick }; }

  // ---------------------------------------------------------------- saving a sound file
  async bounce(song, progress = () => {}) {
    this.wake(); await this.bank.want(keysFor(song));
    const sr = 44100, sps = 15 / song.bpm, steps = songSteps(song), sec = 0.05 + steps * sps + 2.4;
    const off = new OfflineAudioContext(2, Math.ceil(sec * sr), sr), rig = new Rig(off, this.bank, song.bpm);
    const airs = new Map();
    for (let n = 0; n < steps; n++) {
      const at = locate(song, 'song', 'a', n), t = 0.05 + (n + swung(n, song.swing)) * sps;
      if (at.landing) { if (at.i === 0) rig.land(song, at.active, t, sps); } else rig.step(song, at, t, sps);
      rig.sing(song, at.landing ? [] : at.active, at.landing ? null : at, 0.05 + n * sps, sps);
      const on = new Set(at.landing ? [] : at.active.filter(b => b.role === 'air').map(b => b.id));
      for (const [id, v] of airs) if (!on.has(id)) { v.g.gain.setTargetAtTime(0, t, 0.5); v.s.stop(t + 3); airs.delete(id); }
      for (const id of on) if (!airs.has(id)) { const v = rig.air(song.blocks.find(b => b.id === id), song, t); if (v) airs.set(id, v); }
    }
    for (const v of airs.values()) v.g.gain.setTargetAtTime(0, sec - 2.2, 0.5);
    progress(); const out = await off.startRendering();
    return wav(out);
  }
}

function wav(b) {
  const L = b.getChannelData(0), R = b.getChannelData(1), n = L.length, v = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) { v.setInt16(o, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(o + 2, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Blob([v], { type: 'audio/wav' });
}
