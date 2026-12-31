// Sounds that aren't instruments: cheers, animals, clinks and crashes. Each is a small file in
// sounds/, and plays once, exactly where it's put. Where they all came from is in sounds/CREDITS.md.
export const SETS = {
  people:  { name: 'People',  of: ['cheer', 'clap', 'laugh', 'evil', 'sip', 'sneeze', 'snore', 'burp'] },
  animals: { name: 'Animals', of: ['dog', 'cat', 'rooster', 'cow', 'pig', 'crow'] },
  things:  { name: 'Things',  of: ['cork', 'can', 'pour', 'smash', 'knock', 'creak', 'bell', 'alarm', 'horn', 'siren', 'till', 'flush', 'splash', 'thunder', 'bang'] },
  stage:   { name: 'Stage',   of: ['badum', 'roll', 'airhorn', 'scratch', 'rewind', 'tada', 'womp', 'boing', 'whistle', 'laser', 'sparkle', 'whoosh'] },
};
// name, and how many seconds it lasts
export const EXTRAS = Object.fromEntries([
  ['cheer', 'Big cheer', 4.5], ['clap', 'Applause', 3.6], ['laugh', 'Giggles', 2.3], ['evil', 'Evil laugh', 2.2], ['sip', 'Ahhh', 1.2], ['sneeze', 'Sneeze', 0.9], ['snore', 'Snore', 1.8], ['burp', 'Burp', 0.4],
  ['dog', 'Woof', 0.9], ['cat', 'Miaow', 1.3], ['rooster', 'Cockerel', 2.1], ['cow', 'Moo', 2.1], ['pig', 'Oink', 1.1], ['crow', 'Caw', 0.5],
  ['cork', 'Bottle pop', 2.3], ['can', 'Fizzy can', 1], ['pour', 'Pouring', 2.9], ['smash', 'Smash', 0.9], ['knock', 'Knock knock', 1.3], ['creak', 'Creaky door', 1], ['bell', 'Big bell', 3.3], ['alarm', 'Alarm clock', 1.9],
  ['horn', 'Beep beep', 1.8], ['siren', 'Siren', 2.9], ['till', 'Ker-ching', 1.9], ['flush', 'Toilet', 4.4], ['splash', 'Splash', 0.9], ['thunder', 'Thunder', 3.7], ['bang', 'Firework', 1.5],
  ['badum', 'Ba-dum tss', 2.6], ['roll', 'Drum roll', 3.2], ['airhorn', 'Air horn', 2], ['scratch', 'Scratch', 0.2], ['rewind', 'Rewind', 2.5], ['tada', 'Ta-da!', 2], ['womp', 'Womp womp', 3.1], ['boing', 'Boing', 1.5],
  ['whistle', 'Whoop', 1.1], ['laser', 'Pew pew', 0.9], ['sparkle', 'Sparkle', 2.6], ['whoosh', 'Whoosh', 0.3],
].map(([id, name, sec]) => [id, { name, sec }]));
export const setOf = id => Object.keys(SETS).find(k => SETS[k].of.includes(id));
// How many of the sixteen beats it takes up, at this speed.
export const beatsLong = (id, bpm) => Math.max(1, Math.ceil(EXTRAS[id].sec * bpm / 60 - 0.35));
