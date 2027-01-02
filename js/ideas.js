// The "Idea" button. Not random: each idea follows the habits real songs follow,
// and is meant as something to change, not something to keep.
import { LANES, MOODS, TUNE_ROWS, rowFitsChord } from './theory.js';
import { EMPTY, setAt, chordsOf, hits, pat } from './song.js';

const rand = n => Math.floor(Math.random() * n);
const one = a => a[rand(a.length)];
const chance = p => Math.random() < p;
const steps = (list, c = 'x') => list.reduce((s, i) => setAt(s, i, typeof c === 'function' ? c(i) : c), EMPTY);
const every = (n, from = 0) => { const a = []; for (let i = from; i < 16; i += n) a.push(i); return a; };

export function beatIdea() {
  const boom = one([[0, 8], [0, 8, 10], [0, 4, 8, 12], [0, 6, 10], [0, 7, 8], [0, 3, 8, 11], [0, 6, 8, 14], [0, 10]]);
  const four = boom.length === 4 && boom[1] === 4;
  const crack = one([[4, 12], [4, 12], [4, 12], [4, 12, 15], [4, 7, 12]]);
  const tss = four ? every(4, 2) : one([[], [], [14], [6], [10]]);
  const tick = (four ? every(4) : one([every(2), every(2), every(1).filter(() => chance(0.8)), every(4, 2), [0, 2, 4, 6, 7, 8, 10, 12, 14]])).filter(i => !tss.includes(i));
  const pop = one([[], [], [3, 11], [6, 14], [7, 10], [3, 6, 10], [15]]);
  return Object.fromEntries(LANES.map(l => [l.id, steps({ boom, crack, tick, tss, pop }[l.id])]));
}

export function chordIdea(song) {
  const m = MOODS[song.mood]; let out;
  for (let t = 0; t < 40; t++) {
    out = [0]; for (let i = 1; i < 4; i++) out.push(one(m.next[out[i - 1]]));
    const last = out[3];
    if (new Set(out).size >= 3 && m.next[last].includes(0)) break; // has to want to come home again
  }
  return out.join('');
}

// How to play them: mostly one way, with something different to finish.
export const rhythmIdea = rocky => one(rocky ? ['cccc', 'cccl', 'cclp', 'llcc', 'cccs', 'llls', 'pccc'] : ['llll', 'pppp', 'pppb', 'llls', 'bbbb', 'rrrr', 'rrrl', 'sssp', 'pspb', 'lrlr', 'bbbs']);

export function bassIdea(song, part) {
  const beat = song.blocks.find(b => b.role === 'beat');
  const kicks = beat ? hits(pat(beat, part).boom).map(i => i - (i % 2)) : [];
  const at = new Set([0, ...(kicks.length ? kicks : [8]), ...one([[], [6], [14], [10], [6, 14], [4, 12], [2, 8]])]);
  const flavour = one([[0, 0, 0, 4], [0, 0, 2, 4], [0, 0, 0, 2], [0, 2, 3, 4], [0, 0, 4, 4]]);
  return steps([...at], i => String(i === 0 ? 0 : i === 8 ? one([0, 0, 2]) : one(flavour)));
}

// A drum fill goes at the end of a line, so that it lands on the start of the next one.
export function fillIdea(taken, fills) {
  const spots = fills.filter(([, beats]) => beats > 1).flatMap(([id, beats]) => [16, 8].map(end => [end - beats, id, beats])).filter(([k, , beats]) => Object.keys(taken).every(t => t < k || t >= k + beats));
  const last = spots.filter(([k]) => k >= 8); return spots.length ? one(last.length ? last : spots).slice(0, 2) : null;
}

// Something daft, somewhere nothing's happening yet. Most often at the end of a line, where there's a gap to fill.
export function extraIdea(taken, sounds) {
  const free = [...Array(16).keys()].filter(k => !(k in taken)); if (!free.length) return null; const best = free.filter(k => [6, 7, 12, 14, 15].includes(k));
  return [one(best.length ? best : free), one(sounds)];
}

// Somewhere to start. Every one is meant to be crossed out and improved.
const LINES = {
  sunny: [['Shoes on the wrong feet', 'Dancing down the whole street', 'Nothing that we have to do', 'Only me and only you'], ['Jam on the ceiling', 'What a funny feeling', 'Open every window wide', 'Let the morning come inside']],
  dreamy: [['Paper boats and pillow seas', 'Floating anywhere we please', 'Count the clouds and close your eyes', 'Sail across the sleepy skies'], ['Slow the clock and dim the light', 'Save a little of tonight', 'Hold it like a falling star', 'Keep it safe, wherever you are']],
  brave: [['Mountains look so small from here', 'Pack your bag and leave your fear', 'If you fall then try again', 'One more step and count to ten'], ['Here we come, we’re not too late', 'Open up the garden gate', 'Shout it till the windows shake', 'Look at all the noise we make']],
  groovy: [['Two left feet and I don’t care', 'Got the disco in my hair', 'Kitchen floor is all I need', 'Turn it up and follow me'], ['Hey you, in the squeaky shoes', 'Come and shake away the blues', 'Clap your hands and tap your toe', 'Everybody ready? Go!']],
  moonlit: [['Street lights hum and foxes creep', 'All the grown-ups fast asleep', 'Me and you and one bright moon', 'Morning always comes too soon'], ['I can see your window glow', 'Tell me everything you know', 'Whisper so the stars can’t hear', 'Stay a little longer here']],
  spooky: [['Something’s tapping on the door', 'Something’s creaking on the floor', 'If you hear it, don’t look round', 'Tiptoe out without a sound'], ['Midnight in the empty hall', 'Shadows dancing on the wall', 'Don’t be frightened, come and see', 'It’s only my old cat and me']],
};
export function wordsIdea(song, now) { const all = song.mood ? LINES[song.mood] : LINES.groovy, rest = all.filter(w => w.join() !== now.join()); return [...one(rest)]; }

// from = the notes already in bar 1, if there are any, so the rest can grow out of them.
export function tuneIdea(song, block, part, from) {
  const chords = chordsOf(song, part), per = block.scale;
  const fits = (r, bar) => rowFitsChord(song.mood, song.key, block.scale, r, chords[bar]);
  const nearFit = (r, bar) => { for (let d = 0; d < 6; d++) for (const q of [r - d, r + d]) if (q >= 0 && q < TUNE_ROWS && fits(q, bar)) return q; return r; };
  const rhythm = () => one([[0, 4, 6, 8], [0, 2, 4, 8], [0, 4, 8, 10, 12], [0, 6, 8, 12], [2, 4, 6, 8], [0, 2, 4, 6, 8], [0, 6, 12], [0, 4, 6, 10]]);
  const phrase = (rh, start, bar) => {
    let r = start; const dir = chance(0.5) ? 1 : -1;
    return rh.map((s, i) => {
      if (i) r += chance(0.72) ? (chance(0.7) ? dir : -dir) : dir * -3;
      if (r < 1) r = 2; if (r > TUNE_ROWS - 1) r = TUNE_ROWS - 3;
      if (s % 8 === 0) r = nearFit(r, bar);
      return [s, r];
    });
  };
  const write = (notes, bar, fix) => notes.reduce((s, [i, r]) => setAt(s, i, (fix && i % 8 === 0 ? nearFit(r, bar) : r).toString(36)), EMPTY);
  // say it, answer it, say it again, finish it
  const a = from && from.length ? from : phrase(rhythm(), 3 + rand(4), 0), rh = a.map(n => n[0]), b = phrase(chance(0.6) ? rh : rhythm(), 4 + rand(4), 1);
  const end = [...a.slice(0, 2).map(([s, r]) => [s, r]), [8, chance(0.5) ? 0 : per]];
  return [write(a, 0), write(b, 1, true), write(a, 2, true), write(end, 3, false)];
}
