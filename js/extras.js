// Sounds that aren't instruments: cheers, animals, clinks and crashes. Each is a small file in
// sounds/, and plays once, exactly where it's put. Where they all came from is in sounds/CREDITS.md.
export const SETS = {
  people:  { name: 'People',  of: ['cheer', 'clap', 'laugh', 'evil', 'sip', 'sneeze', 'snore', 'burp'] },
  animals: { name: 'Animals', of: ['dog', 'cat', 'rooster', 'cow', 'pig', 'crow'] },
  things:  { name: 'Things',  of: ['cork', 'can', 'pour', 'smash', 'knock', 'creak', 'bell', 'alarm', 'horn', 'siren', 'till', 'flush', 'splash', 'thunder', 'bang'] },
  drums:   { name: 'Drums',   of: ['quick', 'round', 'tumble', 'stomp', 'gallop', 'build', 'finish', 'count', 'bellbeat', 'crash', 'china', 'roll'] },
  sing:    { name: 'Singing', of: ['row', 'gently', 'merrily', 'life', 'allrow', 'allmerry', 'dona', 'run', 'oar', 'merry', 'stream', 'dream'] },
  stage:   { name: 'Stage',   of: ['badum', 'airhorn', 'scratch', 'rewind', 'tada', 'womp', 'boing', 'whistle', 'laser', 'sparkle', 'whoosh'] },
};
// name, and how many seconds it lasts
export const EXTRAS = Object.fromEntries([
  ['cheer', 'Big cheer', 4.5], ['clap', 'Applause', 3.6], ['laugh', 'Giggles', 2.3], ['evil', 'Evil laugh', 2.2], ['sip', 'Ahhh', 1.2], ['sneeze', 'Sneeze', 0.9], ['snore', 'Snore', 1.8], ['burp', 'Burp', 0.4],
  ['dog', 'Woof', 0.9], ['cat', 'Miaow', 1.3], ['rooster', 'Cockerel', 2.1], ['cow', 'Moo', 2.1], ['pig', 'Oink', 1.1], ['crow', 'Caw', 0.5],
  ['cork', 'Bottle pop', 2.3], ['can', 'Fizzy can', 1], ['pour', 'Pouring', 2.9], ['smash', 'Smash', 0.9], ['knock', 'Knock knock', 1.3], ['creak', 'Creaky door', 1], ['bell', 'Big bell', 3.3], ['alarm', 'Alarm clock', 1.9],
  ['horn', 'Beep beep', 1.8], ['siren', 'Siren', 2.9], ['till', 'Ker-ching', 1.9], ['flush', 'Toilet', 4.4], ['splash', 'Splash', 0.9], ['thunder', 'Thunder', 3.7], ['bang', 'Firework', 1.5],
  ['badum', 'Ba-dum tss', 2.6], ['roll', 'Drum roll', 3.2], ['airhorn', 'Air horn', 2], ['scratch', 'Scratch', 0.2], ['rewind', 'Rewind', 2.5], ['tada', 'Ta-da!', 2], ['womp', 'Womp womp', 3.1], ['boing', 'Boing', 1.5],
  ['whistle', 'Whoop', 1.1], ['laser', 'Pew pew', 0.9], ['sparkle', 'Sparkle', 2.6], ['whoosh', 'Whoosh', 0.3],
  ['row', 'Row, row', 3], ['gently', 'Gently down', 3], ['merrily', 'Merrily x 4', 3], ['life', 'But a dream', 3], ['allrow', 'All: Row', 3], ['allmerry', 'All: Merrily', 3], ['dona', 'Dona nobis', 4], ['run', 'Up and down', 2],
  ['oar', 'Row!', 1], ['merry', 'Merrily!', 1], ['stream', 'Stream…', 1], ['dream', 'Dream…', 1],
].map(([id, name, sec]) => [id, { name, sec }]));
/* Drum fills: a drummer's way of saying that something new is coming. They're played live on a real rock kit, so they keep
   to the song's speed and its swing. beats = how long they last, per = how many steps to a beat. A letter is a drum (see KIT),
   big if it's hit hard, and letters side by side are hit together. What comes after the | lands on the beat after the fill.
   hands, feet = the drummer needs them, so the song's own beat leaves them free. */
export const FILLS = {
  quick:    { name: 'Quick fill',    beats: 1, per: 4, hands: true, play: 'S h m F | CK' },
  round:    { name: 'Tom-toms',      beats: 4, per: 4, hands: true, play: 'S s s S  H h h H  M m m M  F f F F | CK' },
  tumble:   { name: 'Tumble',        beats: 4, per: 3, hands: true, feet: true, play: 'S h K  S h K  M f K  M f K | CK' },
  stomp:    { name: 'Stomp',         beats: 4, per: 2, hands: true, feet: true, play: 'KF KF  S KF  KF KF  S S | CK' },
  gallop:   { name: 'Double kick',   beats: 4, per: 4, hands: true, feet: true, play: 'CK k k k  SK k k k  K k k k  SK k SK SK | XK' },
  build:    { name: 'Build up',      beats: 4, per: 4, hands: true, grow: true, play: 'SF - SF -  SF - SF -  S s S s  SF S SF SF | CK' },
  finish:   { name: 'Big finish',    beats: 4, per: 4, hands: true, feet: true, play: 'CK f s f  XK f s f  CF SF CF SF  F f F f | CXK' },
  count:    { name: '1, 2, 3, 4!',   beats: 4, per: 1, play: 'T T T T' },
  bellbeat: { name: 'Cowbell',       beats: 4, per: 2, play: 'B b B b B b B b' },
  crash:    { name: 'Crash',         beats: 1, per: 1, play: 'C' },
  china:    { name: 'Trash crash',   beats: 1, per: 1, play: 'X' },
};
for (const id of Object.keys(FILLS)) EXTRAS[id] = { name: FILLS[id].name };
// Each drum: its file, how loud, and where it stands, from left (-1) to right (1).
export const KIT = { k: ['dkick', 1, 0], s: ['dsnare', 0.9, 0.04], h: ['dtom1', 0.95, -0.4], m: ['dtom2', 0.95, 0.02], f: ['dtom3', 1, 0.42], c: ['dcrash', 0.62, -0.3], x: ['dchina', 0.5, 0.45], t: ['dstick', 0.6, 0.15], b: ['dbell', 0.4, 0.25] };
// Every hit in a fill: [when, in beats; which drum; how hard].
const written = new Map();
export function hitsIn(id) {
  if (!written.has(id)) {
    const { play, per, beats, grow } = FILLS[id], [run, land] = play.split('|').map(p => p.trim().split(/\s+/)), at = (word, beat, more = 1) => [...word].filter(c => c !== '-').map(c => [beat, c.toLowerCase(), (c === c.toLowerCase() ? 0.58 : 1) * more]);
    written.set(id, [...run.flatMap((w, i) => at(w, i / per, grow ? 0.45 + 0.55 * i / (run.length - 1) : 1)), ...(land ? at(land[0], beats) : [])]);
  }
  return written.get(id);
}
export const landsIn = id => hitsIn(id).some(([beat]) => beat === FILLS[id].beats);
export const setOf = id => Object.keys(SETS).find(k => SETS[k].of.includes(id));
// How many of the sixteen beats it takes up, at this speed.
export function beatsLong(id, bpm) {
  if (FILLS[id]) return FILLS[id].beats;
  const l = LINES[CROWDS[id] ? CROWDS[id][0] : id]; if (!l) return Math.max(1, Math.ceil(EXTRAS[id].sec * bpm / 60 - 0.35));
  const [s, b] = l.at[l.at.length - 1]; return Math.max(1, Math.ceil(b + (l.end - s) * bpm / 60 - 0.35)); // singers keep to the beat, whatever the speed
}

/* What the singers sing. home = the middle note of the scale they sang in (as a piano key number); at = when each
   word starts in the recording (seconds), the beat it belongs on, and which step of the scale it is; end = when they stop. */
export const LINES = {
  row: { file: 'row', home: 60, at: [[0.017, 0, 0], [0.827, 1, 0], [1.662, 2, 0], [2.237, 2.67, 1], [2.512, 3, 2]], end: 2.872 },
  gently: { file: 'gently', home: 47, at: [[0.16, 0, 2], [0.73, 0.67, 1], [0.98, 1, 2], [1.54, 1.67, 3], [1.9, 2, 4]], end: 3.12 },
  merrily: { file: 'merrily', home: 60, at: [[0.01, 0, 7], [0.325, 0.33, 7], [0.585, 0.67, 7], [0.905, 1, 4], [1.195, 1.33, 4], [1.45, 1.67, 4], [1.74, 2, 2], [2.02, 2.33, 2], [2.295, 2.67, 2], [2.595, 3, 0], [2.85, 3.33, 0], [3.125, 3.67, 0]], end: 3.45 },
  life: { file: 'life', home: 60, at: [[0.16, 0, 4], [0.645, 0.67, 3], [0.955, 1, 2], [1.475, 1.67, 1], [1.685, 2, 0]], end: 2.945 },
  row2: { file: 'row2', home: 60, at: [[0.019, 0, 0], [1.009, 1, 0], [1.764, 2, 0], [2.319, 2.67, 1], [2.559, 3, 2]], end: 3.179 },
  row3: { file: 'row3', home: 47, at: [[0.149, 0, 0], [1.069, 1, 0], [1.819, 2, 0], [2.314, 2.67, 1], [2.614, 3, 2]], end: 3.409 },
  merrily2: { file: 'merrily2', home: 60, at: [[0.008, 0, 7], [0.393, 0.33, 7], [0.733, 0.67, 7], [0.978, 1, 4], [1.233, 1.33, 4], [1.523, 1.67, 4], [1.723, 2, 2], [1.958, 2.33, 2], [2.258, 2.67, 2], [2.463, 3, 0], [2.673, 3.33, 0], [2.958, 3.67, 0]], end: 3.213 },
  merrily3: { file: 'merrily3', home: 47, at: [[0.094, 0, 7], [0.359, 0.33, 7], [0.629, 0.67, 7], [0.884, 1, 4], [1.169, 1.33, 4], [1.404, 1.67, 4], [1.689, 2, 2], [1.954, 2.33, 2], [2.269, 2.67, 2], [2.494, 3, 0], [2.769, 3.33, 0], [3.024, 3.67, 0]], end: 3.319 },
  dona: { file: 'dona', home: 65, at: [[0.065, 0, 2], [0.465, 0.5, 1], [0.925, 1, 0], [1.815, 2, -1], [2.695, 3, 0]], end: 4.075 },
  run: { file: 'run', home: 60, at: [[-0.003, 0, 0], [0.227, 0.5, 2], [0.442, 1, 4], [0.652, 1.5, 7], [0.897, 2, 4], [1.107, 2.5, 2], [1.347, 3, 0]], end: 1.807 },
  oar: { file: 'row2', home: 60, at: [[0.019, 0, 0]], end: 0.939 },
  merry: { file: 'merrily2', home: 60, at: [[0.008, 0, 7], [0.393, 0.33, 7], [0.733, 0.67, 7]], end: 0.908 },
  stream: { file: 'gently', home: 47, at: [[1.9, 0, 4]], end: 3.12 },
  dream: { file: 'life', home: 60, at: [[1.685, 0, 0]], end: 2.945 },
};
// Several singers at once
export const CROWDS = { allrow: ['row', 'row2', 'row3'], allmerry: ['merrily', 'merrily2', 'merrily3'] };
