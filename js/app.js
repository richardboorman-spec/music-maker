import { LANES, ROLES, ORDER, INST, MOODS, MOOD_ORDER, STYLES, TUNE_ROWS, BASS_ROWS, BASS_NAMES, chordName, keyName, tuneNote, tuneName, bassNote, isHomeRow, rowFitsChord, convertRow, tempoWord } from './theory.js';
import { EMPTY, PARTS, MAX_BLOCKS, MAX_PARTS, newSong, newBlock, blankPattern, pat, progOf, chordsOf, setAt, hits, blockEmpty, songEmpty, hasChorus, editable, clone, tidy, uid, shelf, found, toLink, fromLink, inventName } from './song.js';
import { beatIdea, chordIdea, bassIdea, tuneIdea } from './ideas.js';
import { beatNudge, chordNudge, bassNudge, tuneNudge, studioNudge, songNudge, nextPart, restFor, DISCOVERIES, newlyTrue } from './guide.js';
import { Engine, LOOP, songSteps, songSeconds } from './engine.js';
import { SHAPE, LANE_ICON, ICON, ringShape, tileArt, cover, picture, styleIcon } from './art.js';
import { el, icon, pop, calm, sheet, closeSheet, sheetOpen, confirmSheet, toast, slider, choice, paintable } from './ui.js';

const root = document.getElementById('app');
let song = null, preview = null, part = 'a', view = { name: 'home' }, undo = [], live = {}, fine = false, guest = false;
const engine = new Engine(() => preview || song);

// ================================================================ keeping things in step
const blockOf = id => song.blocks.find(b => b.id === id);
function save() { if (!guest && song && !songEmpty(song)) { if (!shelf.put(song) && !save.told) { save.told = true; toast('This device won’t let songs be saved. They’ll last until you close the app.', 6000); } } }
let saveSoon = 0;
function touch({ redraw = true, remember } = {}) {
  if (remember) { undo.push(remember); if (undo.length > 60) undo.shift(); }
  clearTimeout(saveSoon); saveSoon = setTimeout(save, 250);
  engine.prepare(); if (redraw && live.refresh) live.refresh(); undoLooks(); discover();
}
// Every change goes through here, so every change can be undone.
function change(fn, opts = {}) { const before = JSON.stringify(song); fn(song); if (JSON.stringify(song) !== before) touch({ ...opts, remember: before }); }
function goBack() {
  const s = undo.pop(); if (!s) return;
  song = tidy(JSON.parse(s)); clearTimeout(saveSoon); saveSoon = setTimeout(save, 250); engine.prepare();
  if (view.block && !blockOf(view.block)) return go('studio');
  render();
}
// Discoveries borrow the nudge's space for a few seconds, one at a time, and only when
// they're about what's on screen. They never cover a button.
const ABOUT = { beat: ['downbeat', 'backbeat', 'four', 'synco'], chords: ['major', 'minor', 'prog', 'cadence', 'arp'], bass: ['pocket', 'octave', 'staccato'], tune: ['motif', 'leap', 'staccato', 'harmony'] };
let finding = null, looking = 0; const deeds = new Set();
function discover(...ids) { ids.forEach(i => deeds.add(i)); clearTimeout(looking); looking = setTimeout(lookForFinds, 1100); }
function lookForFinds() {
  if (guest || !song || finding) return;
  if (sheetOpen() || !root.querySelector('.nudge') || view.name === 'feel') { looking = setTimeout(lookForFinds, 1200); return; }
  const have = found.all(), role = view.name === 'editor' && blockOf(view.block) && blockOf(view.block).role;
  const id = [...deeds, ...newlyTrue(song, have)].find(i => !have.includes(i) && (deeds.has(i) || !role || (ABOUT[role] || []).includes(i)));
  if (!id || !found.add(id)) return;
  finding = DISCOVERIES.find(d => d.id === id); finding.until = setTimeout(endFind, 7000); if (live.refresh) live.refresh();
}
function endFind() { if (!finding) return; clearTimeout(finding.until); finding = null; if (live.refresh) live.refresh(); clearTimeout(looking); looking = setTimeout(lookForFinds, 4000); }

// ================================================================ getting about
function go(name, opts = {}) { closeSheet(); preview = null; view = { name, ...opts }; if (name !== 'home') arm(); render(); window.scrollTo(0, 0); }
let armed = false;
function arm() { if (armed) return; try { history.pushState({ mm: 1 }, ''); armed = true; } catch { /* not allowed in some embeds */ } }
window.addEventListener('popstate', () => { armed = false; if (view.name === 'home' && !sheetOpen()) return; if (sheetOpen()) closeSheet(); else up(); if (view.name !== 'home') arm(); });
function up() {
  if (view.name === 'editor' || view.name === 'feel') return go('studio', { tab: 'blocks' });
  if (view.name === 'listen' && view.from === 'studio') { engine.stop(); return go('studio', { tab: 'song' }); }
  engine.stop(); save(); song = null; guest = false; undo = []; go('home');
}
function render() {
  live = {};
  const s = SCREENS[view.name](); const mood = (preview || song || {}).mood;
  document.documentElement.dataset.mood = view.name === 'home' || view.name === 'found' ? 'blank' : mood || 'blank';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
  root.replaceChildren(s); if (live.refresh) live.refresh(); playLooks(); undoLooks();
}
const undoLooks = () => root.querySelectorAll('.undo').forEach(b => { b.disabled = !undo.length; });
function flood() { document.documentElement.dataset.mood = (preview || song).mood || 'blank'; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(); }

// ================================================================ playing
let awake = null;
async function stayAwake(on) { try { if (on && !awake) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } else if (!on && awake) { awake.release(); awake = null; } } catch { /* nice to have */ } }
function play(mode, from = 0) { engine.play(mode, part, from); stayAwake(true); playLooks(); }
function halt() { engine.stop(); stayAwake(false); playLooks(); if (live.still) live.still(); }
engine.onend = () => { stayAwake(false); playLooks(); if (live.still) live.still(); if (live.ended) live.ended(); };
const modeHere = () => (view.name === 'listen' || (view.name === 'studio' && view.tab === 'song') ? 'song' : 'loop');
function toggle() { if (engine.playing) halt(); else play(modeHere(), view.cue || 0); }
function playLooks() { root.classList.toggle('playing', engine.playing); root.querySelectorAll('.play').forEach(b => { b.innerHTML = engine.playing ? ICON.stop : ICON.play; b.setAttribute('aria-label', engine.playing ? 'Stop' : 'Play'); }); }
const playButton = (cls = '') => el('button', { cls: `play ${cls}`, 'aria-label': 'Play', onclick: toggle, html: ICON.play });
// Adding something while it's quiet? Start the music so you can hear it in place.
const startIfQuiet = () => { if (!engine.playing) play('loop'); };
(function frame() {
  const now = engine.look((id, info, ev) => { if (live.hit) live.hit(id, info, ev); });
  if (now && live.frame) live.frame(now);
  requestAnimationFrame(frame);
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (engine.playing) halt(); clearTimeout(saveSoon); save(); } });
window.addEventListener('pagehide', save);
// Phones disagree about which part of a touch is allowed to start sound, so try them all.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => { if (engine.ctx && engine.ctx.state !== 'running') engine.wake(); }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheetOpen()) return closeSheet();
  if (e.key === ' ' && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && song) { e.preventDefault(); toggle(); }
  if (e.key === 'z' && (e.ctrlKey || e.metaKey) && song) { e.preventDefault(); goBack(); }
});

// Tiles that dance
function dance(scope) {
  return (id, info) => {
    const t = scope.querySelector(`[data-block="${id}"]`); if (!t || calm()) return;
    const n = t.querySelector(`[data-h="${info}"]`); if (n) pop(n, info === 'boom' ? 1.16 : info === 'tick' ? 1.07 : 1.24, 240);
    if (info === 'boom') pop(t.querySelector('svg'), 1.035, 200);
  };
}
const spinHands = (scope, now) => scope.querySelectorAll('.hand').forEach(h => h.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 50 50)`));

// ================================================================ bits shared by screens
const roundBtn = (name, label, onclick, cls = '') => el('button', { cls: `round ${cls}`, 'aria-label': label, title: label, onclick }, icon(name));
const dockBtn = (name, label, onclick, props = {}) => el('button', { cls: 'dockbtn', onclick, ...props }, icon(name), el('span', {}, label));
const undoBtn = () => { const b = roundBtn('undo', 'Undo', goBack); b.classList.add('undo'); return b; };
function partSwitch() {
  const use = song.blocks.length >= 3 || hasChorus(song); if (!use) { part = 'a'; return null; }
  return choice([['a', 'Verse'], ['b', 'Chorus']], part, v => { part = v; if (engine.playing) play('loop'); render(); }, 'Which part you are making');
}
function nudgeBox() { return el('div', { cls: 'nudge', 'aria-live': 'polite' }); }
function setNudge(box, n, extra) {
  if (finding) {
    if (box.dataset.find === finding.id) return; box.dataset.find = finding.id;
    box.replaceChildren(el('button', { cls: 'found', onclick: endFind }, icon('star', 'spin-in'), el('span', {}, el('b', {}, finding.word), el('span', {}, finding.about)))); return;
  }
  delete box.dataset.find; box.replaceChildren(el('p', {}, n.say), ...(extra ? [extra] : []));
}

const SCREENS = {};
// ================================================================ home: the record shelf
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

SCREENS.home = () => {
  const songs = shelf.all(), n = found.all().filter(id => DISCOVERIES.some(d => d.id === id)).length;
  const start = () => { engine.wake(); song = newSong(); song.blocks.push(newBlock('beat')); part = 'a'; undo = []; guest = false; go('editor', { block: song.blocks[0].id }); };
  const mark = el('button', { cls: 'newsong', onclick: start },
    el('span', { cls: 'newart', html: `<svg viewBox="0 0 400 400" aria-hidden="true"><rect width="400" height="400" fill="var(--beat)"/><g class="hero-spin">${ringShape([0, 3, 6, 10, 12], 142, 200, 'fill="var(--paper)" stroke="var(--paper)" stroke-width="24"')}${ringShape([4, 12, 15], 96, 200, 'fill="var(--ink)" stroke="var(--ink)" stroke-width="20"')}</g><g fill="var(--ink)">${[...Array(16).keys()].map(i => `<circle cx="${(200 + 178 * Math.sin(i / 8 * Math.PI)).toFixed(1)}" cy="${(200 - 178 * Math.cos(i / 8 * Math.PI)).toFixed(1)}" r="${i % 4 ? 4 : 8}"/>`).join('')}</g></svg>` }),
    el('span', { cls: 'newlabel' }, icon('plus'), songs.length ? 'New song' : 'Make your first song'));
  const cards = songs.map(s => el('div', { cls: 'card', data: { mood: s.mood || 'blank' } },
    el('button', { cls: 'card-open', 'aria-label': `Open ${s.name || 'untitled song'}`, onclick: () => { engine.wake(); song = s; part = 'a'; undo = []; guest = false; engine.prepare(); go('listen', { from: 'home' }); } }, el('span', { html: cover(s) })),
    el('div', { cls: 'card-foot' }, el('span', { cls: 'card-name' }, s.name || 'Untitled'), roundBtn('more', `More about ${s.name || 'this song'}`, () => songMenu(s), 'small'))));
  return el('main', { cls: 'screen home' },
    el('header', { cls: 'home-top' }, el('h1', {}, 'Music', el('br'), 'Maker'), el('div', { cls: 'row' },
      n > 0 && el('button', { cls: 'pill quiet', onclick: () => go('found') }, icon('star'), `${n} of ${DISCOVERIES.length} discovered`),
      !installed() && el('button', { cls: 'pill quiet', onclick: installHelp }, icon('phone'), 'Put on home screen'))),
    el('div', { cls: 'shelf' }, mark, cards));
};
function songMenu(s) {
  const item = (i, label, go, cls = '') => el('button', { cls: `item ${cls}`, onclick: go }, icon(i), label);
  sheet(s.name || 'Untitled', el('div', { cls: 'items' },
    item('blocks', 'Change it', () => { song = s; part = 'a'; undo = []; go('studio', { tab: 'blocks' }); }),
    item('pencil', 'Rename', () => { song = s; nameSheet(() => { song = null; go('home'); }); }),
    item('copy', 'Make a copy to remix', () => { const c = clone(s); c.id = uid() + uid(); c.name = `${s.name || 'Untitled'} remix`.slice(0, 40); c.named = true; shelf.put(c); go('home'); }),
    item('share', 'Share', () => shareSheet(s)),
    item('bin', 'Throw away', () => confirmSheet(`Throw away “${s.name || 'Untitled'}”?`, 'It can’t be brought back.', 'Throw away', () => { shelf.drop(s.id); go('home'); }), 'danger')));
}
function installHelp() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), fire = /Silk|KF[A-Z]{2,}/.test(ua);
  if (installEvent) { installEvent.prompt(); installEvent = null; return; }
  const steps = ios ? ['Open this page in Safari.', 'Tap the Share button (a square with an arrow).', 'Choose “Add to Home Screen”.']
    : fire ? ['Open the browser menu.', 'Choose “Add to Home Screen” if you see it. If not, bookmark this page.', 'It works the same either way.']
      : ['Open the browser menu (three dots).', 'Choose “Install app” or “Add to Home screen”.'];
  sheet('Put it on your home screen', [el('ol', { cls: 'steps' }, steps.map(s => el('li', {}, s))), el('p', {}, 'After that it opens like any other app, even without internet. Songs are kept on this device, so do this before you make lots of them.')]);
}

SCREENS.found = () => {
  const have = found.all(), left = DISCOVERIES.filter(d => !have.includes(d.id)).length;
  return el('main', { cls: 'screen found-page' }, el('header', { cls: 'top' }, roundBtn('back', 'Back', () => go('home')), el('h1', {}, 'Discoveries')),
    el('p', { cls: 'lede' }, 'You find these by making music, not by reading about it.'),
    have.length > 0 && el('div', { cls: 'finds' }, DISCOVERIES.map((d, i) => have.includes(d.id) && el('div', { cls: `find ${ORDER[i % 5]}` }, el('span', { cls: 'find-shape', html: SHAPE[ORDER[i % 5]] }), el('b', {}, d.word), el('p', {}, d.about)))),
    left > 0 && el('h2', {}, `${left} still hiding`), el('div', { cls: 'hiding', 'aria-hidden': 'true' }, DISCOVERIES.map((d, i) => !have.includes(d.id) && el('span', { html: SHAPE[ORDER[i % 5]] }))));
};

// ================================================================ the studio
SCREENS.studio = () => {
  view.tab = view.tab || 'blocks';
  const nudge = nudgeBox(), body = el('div', { cls: 'studio-body' });
  const setTab = t => { if (view.tab === t) return; view.tab = t; view.cue = 0; if (engine.playing) halt(); render(); };
  const page = el('main', { cls: `screen studio tab-${view.tab}` },
    el('header', { cls: 'top' }, roundBtn('back', 'My songs', up),
      el('button', { cls: 'title', onclick: () => nameSheet() }, el('span', {}, song.name || 'Untitled'), icon('pencil')),
      undoBtn(), el('button', { cls: 'pill strong', onclick: () => nameSheet() }, 'Save')),
    nudge, view.tab === 'blocks' && partSwitch(), body,
    el('footer', { cls: 'dock' },
      dockBtn('blocks', 'Blocks', () => setTab('blocks'), { 'aria-pressed': String(view.tab === 'blocks') }),
      dockBtn('song', 'Song', () => setTab('song'), { 'aria-pressed': String(view.tab === 'song') }),
      playButton(), dockBtn('speed', 'Speed', speedSheet),
      view.tab === 'song' ? dockBtn('star', 'Listen', () => { halt(); go('listen', { from: 'studio' }); }) : dockBtn('heart', 'Feeling', () => go('feel'))));
  live.hit = dance(body); live.frame = now => { spinHands(body, now); if (live.column) live.column(now); };
  live.refresh = () => (view.tab === 'song' ? drawSong(body, nudge) : drawBlocks(body, nudge));
  live.still = () => { view.cue = 0; body.querySelectorAll('.now').forEach(n => n.classList.remove('now')); };
  return page;
};
function follow(role) { if (role === 'chords' && !song.mood) go('feel'); else soundSheet(role); }

function drawBlocks(body, nudge) {
  const tip = studioNudge(song, part), scroll = body.scrollTop;
  setNudge(nudge, tip, tip.song ? el('button', { cls: 'pill strong', onclick: () => { halt(); view.tab = 'song'; render(); } }, 'Build the song', icon('right')) : tip.name ? el('button', { cls: 'pill strong', onclick: () => nameSheet() }, 'Name it') : null);
  const tiles = song.blocks.map(b => el('div', { cls: `tile-wrap ${b.mute ? 'muted' : ''} ${tip.block === b.id ? 'wanted' : ''}` },
    el('button', { cls: `tile ${b.role}`, data: { block: b.id }, 'aria-label': `${INST[b.inst].name}. Open`, html: tileArt(song, b, part), onclick: () => go('editor', { block: b.id }) }),
    el('div', { cls: 'tile-foot' }, el('span', { cls: 'tile-pic', html: picture(b.inst) }), el('span', { cls: 'tile-name' }, INST[b.inst].name),
      roundBtn(b.mute ? 'mute' : 'sound', b.mute ? `Unmute ${INST[b.inst].name}` : `Mute ${INST[b.inst].name}`, () => change(() => { b.mute = !b.mute; }), 'small'))));
  if (song.blocks.length < MAX_BLOCKS) {
    const r = tip.role;
    tiles.push(el('div', { cls: 'tile-wrap' }, el('button', { cls: `tile add ${r || ''} ${r ? 'wanted' : ''}`, onclick: () => (r ? follow(r) : addSheet()) },
      el('span', { cls: 'add-shape', html: r ? SHAPE[r] : ICON.plus })),
    el('div', { cls: 'tile-foot' }, r ? [el('span', { cls: 'tile-name' }, `Add ${ROLES[r].name.toLowerCase()}`), el('button', { cls: 'linkish', onclick: addSheet }, 'or…')] : el('span', { cls: 'tile-name' }, 'Add a block'))));
  }
  body.replaceChildren(el('div', { cls: 'tiles' }, tiles)); body.scrollTop = scroll;
  const c = document.querySelector('.studio .choice'); if (c) c.classList.toggle('wanted', !!tip.chorus);
}
function addSheet() {
  sheet('Add a block', el('div', { cls: 'families' }, ORDER.map(r => el('button', { cls: `family ${r}`, onclick: () => follow(r) }, el('span', { html: SHAPE[r] }), el('span', {}, el('b', {}, ROLES[r].name), el('small', {}, ROLES[r].line))))));
}

// Pick an instrument, either for a new block or to swap the voice of one you have.
function soundSheet(role, block) {
  let chosen = block ? block.inst : null;
  const grid = el('div', { cls: 'sounds' });
  const audition = inst => {
    engine.wake(); const b = block || { ...newBlock(role, inst), id: `try${inst}` }; const s = preview || song;
    if (role === 'beat') [['boom', 0], ['tick', 180], ['crack', 360], ['tick', 540]].forEach(([l, t]) => setTimeout(() => engine.tapDrum(b, l), t));
    else if (role === 'chords') engine.tapChord(b, 0, 1.3);
    else if (role === 'bass') [0, 2, 4].forEach((r, k) => setTimeout(() => engine.tapNote(b, bassNote(s.mood, s.key, 0, r), 0.3), k * 230));
    else if (role === 'tune') [0, 2, 3, 5].forEach((r, k) => setTimeout(() => engine.tapNote(b, tuneNote(s.mood, s.key, 5, r), 0.28), k * 170));
  };
  const draw = () => grid.replaceChildren(...ROLES[role].insts.map(id => el('button', { cls: `sound ${role}`, 'aria-pressed': String(id === chosen), onclick: () => {
    chosen = id;
    if (block) { const was = block.inst; change(() => { block.inst = id; }); if (was !== id) discover('timbre'); }
    if (!(block && engine.playing) && role !== 'air') audition(id);
    draw(); addBtn.disabled = false;
  } }, el('span', { html: picture(id) }), el('b', {}, INST[id].name))));
  const addBtn = el('button', { cls: 'pill strong big', disabled: !chosen, onclick: () => {
    if (block) return closeSheet();
    if (role !== 'beat' && role !== 'air' && !song.mood) { song.mood = 'sunny'; song.key = MOODS.sunny.key; }
    const b = newBlock(role, chosen); change(s => { s.blocks.push(b); }, { redraw: false });
    if (role === 'air') { startIfQuiet(); go('studio'); } else go('editor', { block: b.id });
  } }, block ? 'Done' : `Add ${ROLES[role].name.toLowerCase()}`);
  draw(); sheet(block ? 'Change the sound' : `Pick a ${ROLES[role].name.toLowerCase()} sound`.replace('a air', 'an air'), [grid, el('div', { cls: 'row end' }, addBtn)], { onclose: () => { if (!block && engine.rig) ROLES[role].insts.forEach(i => setTimeout(() => engine.rig.drop(`try${i}`), 2500)); } });
}

function speedSheet() {
  const slow = bpm => `${tempoWord(bpm).kid} · ${bpm}`;
  let before = JSON.stringify(song);
  const commit = done => { if (!done) return; const now = JSON.stringify(song); if (now !== before) { undo.push(before); before = now; touch({ redraw: false }); } };
  sheet('Speed', [
    slider('Speed', song.bpm, 60, 170, (v, done) => { song.bpm = v; commit(done); if (done) discover('tempo'); }, slow, ['Slow', 'Fast']),
    slider('Swing', song.swing, 0, 60, (v, done) => { song.swing = v; commit(done); }, v => (v < 6 ? 'Straight' : v < 32 ? 'A little lilt' : 'Skipping'), ['Marching', 'Skipping']),
  ]);
}

// ================================================================ choosing a feeling: colour arrives
SCREENS.feel = () => {
  const had = song.blocks.find(b => b.role === 'chords'), fresh = !song.mood; let pick = song.mood || null;
  const grid = el('div', { cls: 'moods' }), useBtn = el('button', { cls: 'pill strong big', disabled: !pick }, 'Pick one to hear it');
  const keyBox = el('div', { cls: 'keybox' });
  const show = id => {
    const p = clone(song); const same = id === song.mood;
    p.mood = id; p.key = same ? song.key : MOODS[id].key;
    if (!had) { p.blocks.push({ ...newBlock('chords', 'piano'), id: 'demo', style: 'long' }); p.prog = { a: MOODS[id].demo.join(''), b: null }; }
    preview = p; pick = id; flood(); engine.prepare().then(() => {}); if (!engine.playing) play('loop');
    draw();
  };
  const draw = () => {
    grid.replaceChildren(...MOOD_ORDER.map(id => el('button', { cls: 'mood', data: { mood: id }, 'aria-pressed': String(id === pick), onclick: () => show(id) },
      el('span', { cls: 'mood-art', html: moodArt(id) }), el('b', {}, MOODS[id].name), el('small', {}, MOODS[id].word))));
    useBtn.disabled = !pick; useBtn.textContent = pick ? (fresh ? `Make it ${MOODS[pick].name.toLowerCase()}` : 'Use this') : 'Pick one to hear it';
    const p = preview || song;
    keyBox.replaceChildren(...(!fresh && pick ? [el('span', {}, 'Home note'), roundBtn('left', 'Lower', () => shift(-1)), el('b', {}, keyName(pick, p.key)), roundBtn('right', 'Higher', () => shift(1))] : []));
  };
  const shift = d => { if (!preview) show(pick); preview.key = (preview.key + d + 12) % 12; engine.prepare(); draw(); };
  useBtn.addEventListener('click', () => {
    const key = preview ? preview.key : song.key; let b = had;
    change(s => {
      s.mood = pick; s.key = key;
      if (!had) { b = newBlock('chords', 'piano'); s.blocks.push(b); }
    }, { redraw: false });
    if (had) go('studio'); else go('editor', { block: b.id });
  });
  live.refresh = draw;
  return el('main', { cls: 'screen feel' }, el('header', { cls: 'top' }, roundBtn('back', 'Back', () => go('studio')), el('span', { cls: 'grow' }), playButton('mini')),
    el('div', { cls: 'nudge' }, el('p', {}, fresh ? 'How should your song feel?' : 'Change the feeling. Your notes will follow.')), grid, el('div', { cls: 'row end foot' }, keyBox, useBtn));
};
// Drawn in a square that sits bottom right; the ground runs on past its edges to fill any shape of tile.
const hills = (y, h, c) => `<path d="M-500 200V${y}${`q25 ${-h} 50 0t50 0`.repeat(11)}V200Z" fill="var(--${c})"/>`;
const MOOD_ART = {
  sunny: '<circle cx="64" cy="72" r="24" fill="var(--beat)"/><path d="M-500 80H200V200H-500Z" fill="var(--bass)"/>',
  dreamy: '<circle cx="54" cy="66" r="18" fill="var(--paper)"/><circle cx="78" cy="56" r="12" fill="var(--beat)"/><ellipse cx="50" cy="112" rx="150" ry="32" fill="var(--bass)"/>',
  brave: '<circle cx="84" cy="44" r="8" fill="var(--beat)"/><path d="M-500 200V96L-40 96 0 82 20 90 52 48 70 76 82 64 112 94 200 100V200Z" fill="var(--bass)"/><path d="M52 48 61.500 63 52 68 41.500 62Z" fill="var(--paper)"/>',
  groovy: `<circle cx="80" cy="46" r="11" fill="var(--tune)"/>${hills(76, 22, 'beat')}${hills(90, 22, 'bass')}`,
  moonlit: `<path d="M76 38a22 22 0 1 0 15 32A18 18 0 0 1 76 38Z" fill="var(--tune)"/>${hills(88, 14, 'bass')}<circle cx="34" cy="60" r="1.800" fill="var(--paper)"/><circle cx="46" cy="74" r="1.400" fill="var(--paper)"/><circle cx="20" cy="74" r="1.400" fill="var(--paper)"/>`,
  spooky: '<path d="M48 104V60a21 21 0 0 1 42 0V104l-7-7-7 7-7-7-7 7-7-7Z" fill="var(--paper)"/><circle cx="62" cy="61" r="4.300" fill="var(--ink)"/><circle cx="77" cy="61" r="4.300" fill="var(--ink)"/><circle cx="26" cy="86" r="8" fill="var(--chords)"/>',
};
const moodArt = id => `<svg viewBox="0 0 100 100" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${MOOD_ART[id]}</svg>`;

// ================================================================ the editors
SCREENS.editor = () => {
  const b = blockOf(view.block); if (!b) { view = { name: 'studio' }; return SCREENS.studio(); }
  const nudge = nudgeBox(), stage = el('div', { cls: 'stage' }), tools = el('div', { cls: 'tools' }), switches = el('div', { cls: 'switches' }, partSwitch());
  const page = el('main', { cls: `screen editor ed-${b.role}` },
    el('header', { cls: 'top' }, roundBtn('back', 'Back to blocks', () => go('studio')),
      el('button', { cls: 'title voice', onclick: () => soundSheet(b.role, blockOf(view.block)) }, el('span', { cls: `voice-pic ${b.role}`, html: picture(b.inst) }), el('span', {}, INST[b.inst].name)),
      undoBtn(), el('button', { cls: 'pill strong', onclick: () => go('studio') }, 'Done')),
    nudge, switches, stage, tools,
    el('footer', { cls: 'dock' }, dockBtn('sound', 'Sound', () => soundSheet(b.role, blockOf(view.block))),
      b.role !== 'air' ? dockBtn('idea', 'Idea', () => idea(blockOf(view.block))) : el('span'),
      playButton(), dockBtn('speed', 'Speed', speedSheet), dockBtn('tweak', 'More', () => tweakSheet(blockOf(view.block)))));
  const make = { beat: beatEditor, chords: chordEditor, bass: bassEditor, tune: tuneEditor, air: airEditor }[b.role];
  const redraw = make(stage, tools, nudge, switches);
  const pic = page.querySelector('.voice-pic'), nm = page.querySelector('.voice > span:last-child');
  live.refresh = () => { const x = blockOf(view.block); if (!x) return; pic.innerHTML = picture(x.inst); nm.textContent = INST[x.inst].name; redraw(x); };
  return page;
};
function idea(b) {
  change(s => {
    if (b.role === 'beat') { const p = beatIdea(); if (part === 'b') b.b = p; else b.a = p; }
    if (b.role === 'chords') { const p = chordIdea(s); if (part === 'b') s.prog.b = p; else s.prog.a = p; }
    if (b.role === 'bass') { const p = bassIdea(s, part); if (part === 'b') b.b = p; else b.a = p; }
    if (b.role === 'tune') { const p = tuneIdea(s, b, part); if (part === 'b') b.b = p; else b.a = p; }
  });
  startIfQuiet();
}
function tweakSheet(b) {
  let before = JSON.stringify(song);
  const later = done => { if (!done) return; undo.push(before); before = JSON.stringify(song); touch({ redraw: false }); };
  const items = [slider('Loudness', b.vol, 0, 100, (v, done) => { b.vol = v; if (engine.rig && engine.rig.chains.has(b.id)) engine.rig.chain(b, song); later(done); }, v => (v < 1 ? 'Silent' : v < 40 ? 'Quiet' : v < 75 ? 'Middle' : 'Loud'), ['Quiet', 'Loud'])];
  if ('touch' in b) items.push(el('div', { cls: 'field' }, el('b', {}, 'Touch'), choice([['smooth', 'Smooth'], ['bouncy', 'Bouncy']], b.touch, v => change(() => { b.touch = v; }), 'Touch')));
  if ('scale' in b) items.push(el('div', { cls: 'field' }, el('b', {}, 'Notes to choose from'), choice([['5', '5, always friendly'], ['7', '7, more colours']], String(b.scale), v => change(() => {
    const to = +v; for (const k of ['a', 'b']) if (b[k]) b[k] = b[k].map(s => [...s].map(c => (c === '.' ? c : convertRow(song.mood, b.scale, to, parseInt(c, 36)).toString(36))).join('')); b.scale = to;
  }), 'Notes')));
  if (b.role === 'bass' || b.role === 'tune') items.push(el('div', { cls: 'field' }, el('b', {}, 'Steps in a bar'), choice([['8', '8'], ['16', '16, for fast fingers']], fine ? '16' : '8', v => { fine = v === '16'; render(); }, 'Steps')));
  items.push(el('div', { cls: 'items' },
    part === 'b' && (b.role === 'chords' ? song.prog.b : b.b) && el('button', { cls: 'item', onclick: () => { change(s => { if (b.role === 'chords') s.prog.b = null; else b.b = null; }); closeSheet(); } }, icon('copy'), 'Go back to the verse version'),
    b.role !== 'air' && el('button', { cls: 'item', onclick: () => { change(s => { if (b.role === 'chords') { if (part === 'b') s.prog.b = '0...'; else s.prog.a = '0...'; } else if (part === 'b') b.b = blankPattern(b.role); else b.a = blankPattern(b.role); }); closeSheet(); } }, icon('close'), 'Rub it all out'),
    el('button', { cls: 'item danger', onclick: () => { change(s => { s.blocks = s.blocks.filter(x => x.id !== b.id); s.parts.forEach(p => { p.off = p.off.filter(i => i !== b.id); }); }, { redraw: false }); if (engine.rig) engine.rig.drop(b.id); if (!song.blocks.length) halt(); go('studio'); } }, icon('bin'), 'Remove this block')));
  sheet(INST[b.inst].name, items);
}

// ---------------------------------------------------------------- beat: the wheel
let lane = 'boom', recording = false;
const LANE_COL = { boom: 'beat', crack: 'bass', tick: 'fg', tss: 'tune', pop: 'air' };
function beatEditor(stage, tools, nudge) {
  if (blockEmpty(blockOf(view.block))) lane = 'boom'; recording = false;
  const wheel = el('div', { cls: 'wheel', role: 'group', 'aria-label': 'Beat wheel, sixteen steps', tabIndex: 0 }), pads = el('div', { cls: 'pads' });
  const recBtn = el('button', { cls: 'pill quiet rec', 'aria-label': 'Record', 'aria-pressed': 'false', onclick: () => { recording = !recording; recBtn.setAttribute('aria-pressed', String(recording)); if (recording) startIfQuiet(); } }, icon('rec'), el('span', {}, 'Record'));
  recBtn.classList.add('corner'); recBtn.title = 'Tap the drums in time and they’ll be written down'; stage.append(wheel, recBtn); tools.append(pads);
  const RAD = 166, INNER = [122, 98, 74, 50], xy = (s, r) => [200 + r * Math.sin(s / 8 * Math.PI), 200 - r * Math.cos(s / 8 * Math.PI)].map(v => v.toFixed(1));
  const rings = () => { const rest = LANES.map(l => l.id).filter(l => l !== lane); return Object.fromEntries([[lane, RAD], ...rest.map((l, i) => [l, INNER[i]])]); };
  let hand = null, count = null, nodes = [], ringG = {};
  const draw = b => {
    const p = pat(b, part), r = rings(), tip = beatNudge(p), ghost = tip.lane === lane ? tip.ghost || [] : [];
    let s = '';
    for (const l of LANES.map(x => x.id).filter(x => x !== lane)) {
      const h = hits(p[l]), col = `var(--${LANE_COL[l]})`;
      s += `<g data-ring="${l}"><circle cx="200" cy="200" r="${r[l]}" fill="none" stroke="var(--fg)" stroke-width="1" opacity=".16"/>`
        + (h.length > 1 && h.length < 9 ? ringShape(h, r[l], 200, `fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="3" stroke-opacity=".55"`) : '')
        + h.map(i => { const [x, y] = xy(i, r[l]); return `<circle cx="${x}" cy="${y}" r="6.500" fill="${col}"/>`; }).join('') + '</g>';
    }
    const h = hits(p[lane]), col = `var(--${LANE_COL[lane]})`;
    s += `<g data-ring="${lane}">${h.length > 1 ? ringShape(h, RAD, 200, `fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="5"`) : ''}</g>`;
    s += '<line class="hand" x1="200" y1="158" x2="200" y2="16" stroke="var(--fg)" stroke-width="3" stroke-linecap="round" opacity="0"/>';
    for (let i = 0; i < 16; i++) {
      const [x, y] = xy(i, RAD), on = p[lane][i] === 'x', beat = i % 4 === 0;
      s += `<g data-n="${i}">${ghost.includes(i) && !on ? `<circle class="ghost" cx="${x}" cy="${y}" r="21" fill="${col}"/>` : ''}<circle cx="${x}" cy="${y}" r="${on ? 21 : beat ? 14 : 8}" fill="${on ? col : 'var(--dot)'}"/>`
        + (beat ? `<text x="${x}" y="${(+y + 6).toFixed(1)}" text-anchor="middle" fill="${on ? 'var(--on-' + LANE_COL[lane] + ')' : 'var(--fg)'}">${i / 4 + 1}</text>` : '') + '</g>';
    }
    wheel.innerHTML = `<svg viewBox="10 10 380 380" aria-hidden="true">${s}<text class="count" x="200" y="219" text-anchor="middle" fill="var(--fg)"></text></svg>`;
    hand = wheel.querySelector('.hand'); count = wheel.querySelector('.count'); nodes = [...wheel.querySelectorAll('[data-n]')]; ringG = Object.fromEntries([...wheel.querySelectorAll('[data-ring]')].map(g => [g.dataset.ring, g]));
    LANES.forEach((l, i) => { pads.children[i].classList.toggle('wanted', tip.lane === l.id && lane !== l.id); pads.children[i].setAttribute('aria-pressed', String(l.id === lane)); });
    setNudge(nudge, tip);
  };
  pads.append(...LANES.map(l => el('button', { cls: `pad ${LANE_COL[l.id]}`, data: { pad: l.id }, onpointerdown: e => { e.preventDefault(); hitPad(l.id); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hitPad(l.id); } } }, el('span', { html: LANE_ICON[l.id] }), el('b', {}, l.name), el('small', {}, l.real))));
  const hitPad = id => {
    const b = blockOf(view.block); engine.tapDrum(b, id); const same = lane === id; lane = id;
    const q = recording && engine.nearest();
    if (q) { engine.hush(b.id, id, q.abs); change(() => { const p = editable(b, part); p[id] = setAt(p[id], q.n % 16, 'x'); }); }
    if (!same) draw(b); pop(pads.querySelector(`[data-pad="${id}"]`), 0.9, 160);
  };
  let stroke = null;
  paintable(wheel, (x, y, r) => {
    const k = 380 / Math.min(r.width, r.height), dx = (x - 0.5) * r.width * k, dy = (y - 0.5) * r.height * k, d = Math.hypot(dx, dy); if (d < 34 || d > 215) return null;
    const step = Math.round(((Math.atan2(dx, -dy) / Math.PI * 8) + 16)) % 16;
    if (d > 143 || stroke) return { step, key: step };
    const q = rings(), near = Object.keys(q).filter(l => l !== lane).sort((a, b) => Math.abs(q[a] - d) - Math.abs(q[b] - d))[0];
    return { swap: near, key: `s${near}` };
  }, s => {
    if (s.swap) { hitPad(s.swap); return null; }
    stroke = JSON.stringify(song); engine.wake(); return pat(blockOf(view.block), part)[lane][s.step] === 'x' ? 'rub' : 'draw';
  }, (s, mode) => {
    const b = blockOf(view.block), p = editable(b, part), was = p[lane][s.step];
    p[lane] = setAt(p[lane], s.step, mode === 'draw' ? 'x' : '.');
    if (was !== p[lane][s.step]) { if (mode === 'draw' && !engine.playing) engine.tapDrum(b, lane); draw(b); if (mode === 'draw') pop(nodes[s.step].lastElementChild.tagName === 'text' ? nodes[s.step].children[0] : nodes[s.step].lastElementChild, 1.3); }
  }, mode => { const b4 = stroke; stroke = null; if (b4 !== JSON.stringify(song)) { touch({ remember: b4 }); if (mode === 'draw') startIfQuiet(); } });
  let key = 0;
  wheel.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') key = (key + (e.key === 'ArrowRight' ? 1 : 15)) % 16;
    else if (e.key === 'Enter' || e.key === ' ') change(() => { const p = editable(blockOf(view.block), part); p[lane] = setAt(p[lane], key, p[lane][key] === 'x' ? '.' : 'x'); });
    else return;
    e.preventDefault(); e.stopPropagation(); pop(nodes[key].lastElementChild, 1.5, 400);
  });
  live.hit = (id, info) => { if (id !== view.block || calm()) return; pop(ringG[info], info === 'tick' || info === 'tss' ? 1.02 : 1.05, 200); };
  live.frame = now => { if (!hand) return; hand.setAttribute('transform', `rotate(${(now.i + now.frac) * 22.5} 200 200)`); hand.setAttribute('opacity', '.55'); const c = String(Math.floor(now.i / 4) + 1); if (count.textContent !== c) count.textContent = c; };
  live.still = () => { hand.setAttribute('opacity', '0'); count.textContent = ''; };
  return draw;
}

// ---------------------------------------------------------------- chords: how far from Home?
function chordEditor(stage, tools, nudge) {
  const grid = el('div', { cls: 'chordgrid' }); stage.append(grid);
  const styles = el('div', { cls: 'styles' }); tools.append(styles);
  const draw = b => {
    const m = MOODS[song.mood], pr = progOf(song, part), ch = chordsOf(song, part), tip = chordNudge(song, part);
    grid.replaceChildren(...[0, 1, 2, 3].map(bar => el('div', { cls: 'chordcol', data: { bar } }, [5, 4, 3, 2, 1, 0].map(i => {
      const on = pr[bar] === String(i), held = pr[bar] === '.' && ch[bar] === i, glow = tip.bar === bar && (tip.glow || []).includes(i) && !on;
      return el('button', { cls: `chord c${i} ${held ? 'held' : ''} ${glow ? 'glow' : ''}`, 'aria-pressed': String(on), 'aria-label': `Bar ${bar + 1}: ${m.chords[i].n}, ${chordName(song.mood, song.key, i)}`, onclick: () => {
        change(s => { const now = progOf(s, part), next = on && bar ? setAt(now, bar, '.') : setAt(now, bar, String(i)); if (part === 'b') s.prog.b = next; else s.prog.a = next; });
        if (!on) { if (!engine.playing) { engine.wake(); engine.tapChord(blockOf(view.block), i, 1.4); } }
      } }, el('b', {}, m.chords[i].n), el('small', {}, chordName(song.mood, song.key, i)));
    }))));
    styles.replaceChildren(...Object.entries(STYLES).map(([id, st]) => el('button', { cls: 'style', 'aria-pressed': String(b.style === id), onclick: () => { change(() => { b.style = id; }); startIfQuiet(); } }, el('span', { html: styleIcon(id) }), el('b', {}, st.name), el('small', {}, st.word))));
    setNudge(nudge, tip);
  };
  let nowBar = -1;
  live.frame = now => { if (now.bar === nowBar) return; nowBar = now.bar; grid.querySelectorAll('.chordcol').forEach((c, i) => c.classList.toggle('now', i === now.bar)); };
  live.hit = (id, bar) => { if (id === view.block) pop(grid.querySelector(`[data-bar="${bar}"] [aria-pressed=true], [data-bar="${bar}"] .held`), 1.05, 200); };
  live.still = () => { nowBar = -1; grid.querySelectorAll('.now').forEach(c => c.classList.remove('now')); };
  return draw;
}

// ---------------------------------------------------------------- the dot grid shared by bass and tune
function noteGrid({ rows, bars, first, read, write, midi, label, tint, homeRow, onend, ghosts }) {
  const cols = fine ? 16 : 8, per = 16 / cols, total = bars * 16;
  const field = el('div', { cls: `field-grid ${bars > 1 ? 'many' : ''}`, style: `--rows:${rows};--cols:${cols * bars};--bars:${bars}` }), back = el('div', { cls: 'lanes' }), notes = el('div', { cls: 'notes' }), head = el('div', { cls: 'playhead' });
  field.append(back, notes, head); let stroke = null;
  const at = (step) => [first() + Math.floor(step / 16), step % 16];
  const draw = () => {
    const smooth = blockOf(view.block).touch === 'smooth'; const bg = [];
    for (let r = rows - 1; r >= 0; r--) for (let k = 0; k < bars; k++) bg.push(el('i', { cls: `${tint(r, first() + k) ? 'fits' : ''} ${homeRow(r) ? 'homerow' : ''}` }));
    back.replaceChildren(...bg);
    const all = []; for (let s = 0; s < total; s++) { const [bar, i] = at(s), c = read(bar)[i]; if (c !== '.') all.push([s, parseInt(c, 36)]); }
    notes.replaceChildren(...all.map(([s, r], k) => {
      const next = k + 1 < all.length ? all[k + 1][0] : total, len = smooth ? Math.max(per, Math.min(next - s, 8)) : per;
      return el('span', { cls: `note ${homeRow(r) ? 'home' : ''}`, data: { step: s }, style: `left:${s / total * 100}%;width:${len / total * 100}%;top:${(rows - 1 - r) / rows * 100}%` }, el('em', {}, label(r)));
    }), ...(ghosts ? ghosts().map(([s, r]) => el('span', { cls: 'note ghost', style: `left:${s / total * 100}%;width:${per / total * 100}%;top:${(rows - 1 - r) / rows * 100}%` })) : []));
  };
  const put = (step, r, mode) => {
    const [bar, i] = at(step); const p = read(bar);
    if (mode === 'rub') { if (p[i] !== '.' && (parseInt(p[i], 36) === r)) write(bar, setAt(p, i, '.')); else return; }
    else { let q = p; for (let k = 1; k < per; k++) q = setAt(q, i + k, '.'); q = setAt(q, i, r.toString(36)); if (q === p) return; write(bar, q); if (!engine.playing) engine.tapNote(blockOf(view.block), midi(r), 0.3); }
    draw();
  };
  paintable(field, (x, y) => {
    x = Math.min(0.9999, Math.max(0, x)); y = Math.min(0.9999, Math.max(0, y));
    let step = Math.floor(x * cols * bars) * per; const r = rows - 1 - Math.floor(y * rows);
    if (!stroke && per > 1) { const [bar, i] = at(step); if (parseInt(read(bar)[i + 1], 36) === r) step += 1; } // a note tapped in between the dots
    return { step, r, key: `${step}:${r}` };
  }, s => { stroke = JSON.stringify(song); engine.wake(); const [bar, i] = at(s.step); return parseInt(read(bar)[i], 36) === s.r ? 'rub' : 'draw'; },
  (s, mode, from) => {
    // fill in anything a fast finger skipped over
    if (from && Math.abs(s.step - from.step) > per) { const d = Math.sign(s.step - from.step) * per, n = Math.abs(s.step - from.step) / per; for (let k = 1; k < n; k++) put(from.step + d * k, Math.round(from.r + (s.r - from.r) * k / n), mode); }
    put(s.step, s.r, mode);
  }, mode => { const b4 = stroke; stroke = null; if (b4 !== JSON.stringify(song)) { touch({ remember: b4 }); if (mode === 'draw') startIfQuiet(); } if (onend) onend(); });
  const frame = (step, on) => { head.style.opacity = on ? 1 : 0; if (on) head.style.transform = `translateX(${Math.floor(step / per) * 100}%)`; };
  const lit = step => { const n = notes.querySelector(`[data-step="${step}"]`); if (n) pop(n, 1.18, 200); };
  return { field, draw, frame, lit };
}

function bassEditor(stage, tools, nudge) {
  let ghost = [];
  const g = noteGrid({
    rows: BASS_ROWS, bars: 1, first: () => 0, read: () => pat(blockOf(view.block), part),
    write: (_, v) => { const b = blockOf(view.block); if (part === 'b') b.b = v; else b.a = v; },
    midi: r => bassNote(song.mood, song.key, 0, r), label: r => BASS_NAMES[r], tint: r => r === 0 || r === 2 || r === 4, homeRow: r => r === 0 || r === 4, ghosts: () => ghost,
  });
  // The kick drum, shown underneath, so bass can line up with it.
  const kick = el('div', { cls: 'kickline', 'aria-hidden': 'true' }); stage.append(el('div', { cls: 'gridwrap' }, g.field, kick));
  const chips = el('div', { cls: 'chips' }); tools.append(chips);
  let bar = -1; const cur = () => chips.querySelectorAll('span').forEach((c, i) => c.classList.toggle('now', i === bar));
  live.frame = now => { g.frame(now.i, true); if (bar !== now.bar) { bar = now.bar; cur(); } };
  live.hit = (id, s) => { if (id === view.block) g.lit(s); }; live.still = () => { g.frame(0, false); bar = -1; cur(); };
  return b => {
    const tip = bassNudge(song, b, part); ghost = tip.ghost || []; g.draw(); setNudge(nudge, tip);
    const beat = song.blocks.find(x => x.role === 'beat'), h = beat ? hits(pat(beat, part).boom) : [];
    kick.replaceChildren(...h.map(i => el('i', { style: `left:${(i + 1) / 16 * 100}%` })), el('small', {}, h.length ? 'your Boom' : ''));
    chips.replaceChildren(el('small', {}, 'Your bass moves with the chords'), el('div', { cls: 'row' }, chordsOf(song, part).map(c => el('span', {}, chordName(song.mood, song.key, c))))); cur();
  };
}

// ---------------------------------------------------------------- tune: draw it, or play it
let tuneBar = 0, hands = 'draw';
function tuneEditor(stage, tools, nudge, switches) {
  const room = () => { const w = Math.min(innerWidth, 1200) - 32, land = innerWidth > innerHeight && innerHeight < 520; return fine ? (w > 1000 ? 2 : 1) : w > 1000 ? 4 : w > (land ? 620 : 660) ? 2 : 1; };
  const bars = room(); if (tuneBar + bars > 4) tuneBar = 4 - bars; tuneBar -= tuneBar % bars; recording = false;
  const me = () => blockOf(view.block), chords = () => chordsOf(song, part);
  const g = noteGrid({
    rows: TUNE_ROWS, bars, first: () => tuneBar, read: bar => pat(me(), part)[bar], write: (bar, v) => { editable(me(), part)[bar] = v; },
    midi: r => tuneNote(song.mood, song.key, me().scale, r), label: r => tuneName(song.mood, song.key, me().scale, r),
    tint: (r, bar) => rowFitsChord(song.mood, song.key, me().scale, r, chords()[bar]), homeRow: r => isHomeRow(song.mood, me().scale, r),
  });
  const tabs = el('div', { cls: 'bartabs' }), bell = el('div', { cls: 'keys' }), holder = el('div', { cls: 'gridwrap' });
  const recBtn = el('button', { cls: 'pill quiet rec', 'aria-label': 'Record', 'aria-pressed': 'false', onclick: () => { recording = !recording; recBtn.setAttribute('aria-pressed', String(recording)); if (recording) startIfQuiet(); } }, icon('rec'), el('span', {}, 'Record'));
  const mode = choice([['draw', 'Draw', icon('draw')], ['play', 'Play', icon('keys')]], hands, v => { hands = v; recording = false; layout(); live.refresh(); }, 'Draw or play');
  stage.append(tabs, holder); switches.append(mode); tools.append(recBtn);
  const layout = () => { holder.replaceChildren(hands === 'draw' ? g.field : bell); recBtn.hidden = hands === 'draw'; recBtn.setAttribute('aria-pressed', 'false'); };
  const strike = (r, node) => {
    const b = me(); engine.tapNote(b, tuneNote(song.mood, song.key, b.scale, r), 0.45); pop(node, 0.94, 180);
    const q = recording && engine.nearest(); if (!q) return;
    engine.hush(b.id, null, q.abs); change(() => { const p = editable(b, part), bar = Math.floor(q.n / 16); p[bar] = setAt(p[bar], q.n % 16, r.toString(36)); });
  };
  const drawKeys = () => { const n = innerWidth < 600 ? 8 : TUNE_ROWS, sig = [n, song.mood, song.key, me().scale].join(); if (bell.dataset.sig === sig) return; bell.dataset.sig = sig; bell.replaceChildren(...[...Array(n).keys()].map(r => el('button', { cls: `key ${isHomeRow(song.mood, me().scale, r) ? 'home' : ''}`, style: `--len:${100 - r * (n > 8 ? 4.2 : 5.5)}%`, data: { row: r }, onpointerdown: e => { e.preventDefault(); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); strike(r, e.currentTarget); }, onpointerenter: e => { if (e.buttons && e.pointerType !== 'mouse' || e.buttons === 1) strike(r, e.currentTarget); } }, el('span', {}, tuneName(song.mood, song.key, me().scale, r))))); };
  let nowBar = -1;
  const cur = () => tabs.querySelectorAll('button').forEach((t, i) => t.classList.toggle('now', i === nowBar));
  live.frame = now => { const s = (now.bar - tuneBar) * 16 + now.i; g.frame(s, s >= 0 && s < bars * 16); if (nowBar !== now.bar) { nowBar = now.bar; cur(); } };
  live.hit = (id, s) => { if (id !== view.block) return; if (hands === 'draw') g.lit(s - tuneBar * 16); else { const p = pat(me(), part), c = p[Math.floor(s / 16)][s % 16]; pop(bell.querySelector(`[data-row="${parseInt(c, 36)}"]`), 0.96, 180); } };
  live.still = () => { g.frame(0, false); nowBar = -1; cur(); };
  layout();
  return b => {
    const p = pat(b, part), tip = tuneNudge(song, b, part, tuneBar); g.draw(); if (hands === 'play') drawKeys();
    tabs.replaceChildren(...[0, 1, 2, 3].map(i => el('button', { 'aria-pressed': String(i >= tuneBar && i < tuneBar + bars), 'aria-label': `Bar ${i + 1}`, onclick: () => { tuneBar = i - (i % bars); live.refresh(); } },
      el('span', { cls: 'mini' }, hits(p[i]).map(s => el('i', { style: `left:${s / 16 * 100}%;bottom:${parseInt(p[i][s], 36) / TUNE_ROWS * 100}%` }))), el('small', {}, `${i + 1} · ${chordName(song.mood, song.key, chords()[i])}`)))); cur();
    setNudge(nudge, tip, tip.act ? el('button', { cls: 'pill strong', onclick: () => { change(() => { const q = editable(b, part); q[tip.act.to] = q[tip.act.from]; }); tuneBar = tip.act.to - (tip.act.to % bars); live.refresh(); startIfQuiet(); } }, tip.act.label) : null);
  };
}

function airEditor(stage, tools, nudge) {
  const t = el('div', { cls: 'bigtile' }); stage.append(t);
  return b => { t.innerHTML = `<div class="tile air" data-block="${b.id}">${tileArt(song, b, part)}</div>`; setNudge(nudge, { say: 'Close your eyes. Where are you?' }); };
}

// ================================================================ stacking blocks into a song
function drawSong(body, nudge) {
  const rows = [...song.blocks].sort((a, b) => ORDER.indexOf(b.role) - ORDER.indexOf(a.role)); // beat at the bottom: it holds the tower up
  setNudge(nudge, songNudge(song)); const old = body.querySelector('.towers'), keep = old ? old.scrollLeft : 0;
  const names = el('div', { cls: 'tower names', 'aria-hidden': 'true' }, el('div', { cls: 'tower-top' }), rows.map(b => el('div', { cls: `cell ${b.role}` }, el('span', { html: picture(b.inst) }))));
  const towers = song.parts.map((p, i) => el('div', { cls: `tower ${PARTS[p.kind].uses === 'b' ? 'loud' : ''}`, data: { part: i } },
    el('button', { cls: 'tower-top', 'aria-label': `${PARTS[p.kind].name}, part ${i + 1}. Options`, onclick: () => partSheet(i) }, p.fill && icon('roll', 'fill'), el('b', {}, PARTS[p.kind].name), el('i', { cls: 'bar' })),
    rows.map(b => { const on = !p.off.includes(b.id); return el('button', { cls: `cell ${b.role} ${b.mute ? 'muted' : ''}`, 'aria-pressed': String(on), 'aria-label': `${INST[b.inst].name} in ${PARTS[p.kind].name} ${i + 1}`, onclick: () => { change(s => { const q = s.parts[i]; q.off = on ? [...q.off, b.id] : q.off.filter(x => x !== b.id); }); } }, el('span', { html: SHAPE[b.role] })); })));
  const next = nextPart(song), full = song.parts.length >= MAX_PARTS, noIntro = song.parts[0].kind !== 'intro' && song.parts.length > 2;
  const ghost = kind => el('button', { cls: 'tower ghosted', onclick: () => addPart(kind, kind === 'intro' ? 0 : song.parts.length) }, icon('plus'), el('b', {}, PARTS[kind].name));
  const wrap = el('div', { cls: 'towers' }, !full && noIntro && ghost('intro'), towers, !full && next && ghost(next), !full && el('button', { cls: 'tower ghosted other', onclick: otherPart }, el('b', {}, next ? 'or…' : 'More…')));
  const t = Math.round(songSeconds(song));
  body.replaceChildren(el('div', { cls: 'songgrid', style: `--n:${rows.length}` }, names, wrap), el('p', { cls: 'length' }, t < 60 ? `${t} seconds long` : `${Math.floor(t / 60)} min ${t % 60} sec long`)); wrap.scrollLeft = keep;
  live.scrollEnd = () => { wrap.scrollTo({ left: wrap.scrollWidth, behavior: calm() ? 'auto' : 'smooth' }); };
  let cur = -1;
  live.column = now => {
    const all = wrap.querySelectorAll('[data-part]'), c = all[now.idx]; if (!c) return;
    if (cur !== now.idx) { cur = now.idx; all.forEach((x, i) => x.classList.toggle('now', i === cur)); const x = c.offsetLeft - wrap.offsetLeft; if (x < wrap.scrollLeft || x + c.offsetWidth > wrap.scrollLeft + wrap.clientWidth) wrap.scrollTo({ left: x - 12, behavior: calm() ? 'auto' : 'smooth' }); }
    c.querySelector('.bar').style.setProperty('--at', `${Math.min(100, ((now.n % LOOP) + now.frac) / LOOP * 100)}%`);
  };
}
function addPart(kind, i) {
  change(s => { s.parts.splice(i, 0, { kind, off: restFor(s, kind), fill: kind === 'chorus' && s.blocks.some(b => b.role === 'beat') }); });
  if (i && live.scrollEnd) live.scrollEnd();
}
function otherPart() { sheet('Add a part', el('div', { cls: 'items' }, Object.entries(PARTS).map(([k, p]) => el('button', { cls: 'item', onclick: () => { closeSheet(); addPart(k, k === 'intro' ? 0 : song.parts.length); } }, icon('plus'), p.name)))); }
function partSheet(i) {
  const p = song.parts[i], last = song.parts.length - 1;
  const move = d => { change(s => { const [x] = s.parts.splice(i, 1); s.parts.splice(i + d, 0, x); }); partSheet(i + d); };
  const act = (ic, label, fn, props = {}) => el('button', { cls: 'item', onclick: fn, ...props }, icon(ic), label);
  sheet(PARTS[p.kind].name, el('div', { cls: 'items' },
    act('play', 'Play from here', () => { closeSheet(); play('song', i); }),
    song.blocks.some(b => b.role === 'beat') && i > 0 && act('roll', p.fill ? 'Take away the drum roll' : 'Drum roll into this part', () => { change(s => { s.parts[i].fill = !s.parts[i].fill; }); closeSheet(); }),
    el('div', { cls: 'row' }, act('left', 'Move earlier', () => move(-1), { disabled: i === 0 }), act('right', 'Move later', () => move(1), { disabled: i === last })),
    song.parts.length < MAX_PARTS && act('copy', 'Repeat this part', () => { change(s => { s.parts.splice(i + 1, 0, clone(s.parts[i])); }); closeSheet(); }),
    song.parts.length > 1 && act('bin', 'Take it out', () => { change(s => { s.parts.splice(i, 1); }); closeSheet(); }, { cls: 'item danger' })));
}

// ================================================================ naming, listening, sharing
function nameSheet(after) {
  if (songEmpty(song)) return toast('Make a sound first, then give it a name.');
  const inp = el('input', { cls: 'name', type: 'text', value: song.name, maxLength: 40, placeholder: 'What’s it called?', 'aria-label': 'Song name', autocomplete: 'off', enterkeyhint: 'done' });
  const keep = () => {
    const n = inp.value.replace(/\s+/g, ' ').trim() || inventName();
    song.name = n; song.named = true; clearTimeout(saveSoon); save();
    if (after) { closeSheet(); return after(); }
    closeSheet(); render(); toast(el('div', { cls: 'saved' }, el('span', { data: { mood: song.mood || 'blank' }, html: cover(song) }), el('div', {}, el('small', {}, 'Saved in My songs'), el('b', {}, n))), 2600);
  };
  sheet('Name your song', [el('div', { cls: 'namebox', data: { mood: song.mood || 'blank' }, html: cover(song) }), el('form', { onsubmit: e => { e.preventDefault(); keep(); } }, inp,
    el('div', { cls: 'row between' }, el('button', { type: 'button', cls: 'pill', onclick: () => { inp.value = inventName(); } }, icon('idea'), 'Surprise me'), el('button', { type: 'submit', cls: 'pill strong' }, 'Save')))]);
}

SCREENS.listen = () => {
  const big = el('div', { cls: 'poster', html: cover(song) }), bar = el('div', { cls: 'progress' }, song.parts.map(p => el('span', { cls: PARTS[p.kind].uses === 'b' ? 'loud' : '', title: PARTS[p.kind].name }, el('i')))), say = el('p', { cls: 'where' }, ' ');
  const fills = [...bar.children].map(c => c.firstChild); let idx = -1, p = 'a';
  live.hit = dance(big);
  live.frame = now => {
    spinHands(big, now);
    if (now.idx !== idx) {
      idx = now.idx; const here = song.parts[idx]; if (!here) return; say.textContent = PARTS[here.kind].name;
      if (PARTS[here.kind].uses !== p) { p = PARTS[here.kind].uses; song.blocks.forEach(b => { const t = big.querySelector(`[data-block="${b.id}"]`); if (t) t.innerHTML = tileArt(song, b, p); }); }
      song.blocks.forEach(b => big.querySelector(`[data-block="${b.id}"]`).classList.toggle('resting', here.off.includes(b.id) || b.mute));
      fills.forEach((f, i) => { f.style.transform = `scaleX(${i < idx ? 1 : 0})`; });
    }
    if (fills[idx]) fills[idx].style.transform = `scaleX(${Math.min(1, (now.n - idx * LOOP + now.frac) / LOOP)})`;
  };
  live.still = () => { idx = -1; say.textContent = ' '; fills.forEach(f => { f.style.transform = 'scaleX(0)'; }); big.querySelectorAll('.resting').forEach(t => t.classList.remove('resting')); };
  const edit = () => { if (engine.playing) halt(); if (guest) { guest = false; song.id = uid() + uid(); song.made = Date.now(); save(); toast('It’s yours now. Change anything you like.'); } go('studio', { tab: 'blocks' }); };
  return el('main', { cls: 'screen listen' },
    el('header', { cls: 'top' }, roundBtn('back', view.from === 'studio' ? 'Back to the song' : 'My songs', up), el('span', { cls: 'grow' }), !guest && roundBtn('share', 'Share', () => shareSheet(song))),
    big, el('div', { cls: 'listen-side' }, guest && el('p', { cls: 'lede' }, 'Someone made this for you'), el('h1', {}, song.name || 'Untitled'), bar, say,
      el('div', { cls: 'listen-dock' }, el('button', { cls: 'pill', onclick: edit }, icon(guest ? 'copy' : 'blocks'), guest ? 'Keep and remix' : 'Change it'), playButton('huge'))));
};

function shareSheet(s) {
  const link = `${location.origin}${location.pathname}#s=${toLink(s)}`, name = s.name || 'My song', webby = /^https?:/.test(location.protocol);
  const status = el('p', { cls: 'status', role: 'status' });
  if (window.MM_PREVIEW) return sheet(`Share “${name}”`, el('p', {}, 'Sharing and recordings switch on once Music Maker is at its own web address.'));
  const sendLink = async () => {
    if (navigator.share) { try { await navigator.share({ title: name, text: `Listen to “${name}”`, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(link); status.textContent = 'Link copied. Paste it into a message.'; } catch { status.replaceChildren('Copy this link: ', el('input', { cls: 'name', readOnly: true, value: link, onfocus: e => e.target.select() })); }
  };
  let file = null;
  const fileBtn = el('button', { cls: 'item', onclick: async () => {
    if (!file) {
      fileBtn.disabled = true; status.textContent = 'Recording your song…';
      try { const blob = await engine.bounce(s); file = new File([blob], `${name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'My song'}.wav`, { type: 'audio/wav' }); }
      catch { status.textContent = 'That didn’t work this time. Close other apps and try again.'; fileBtn.disabled = false; return; }
      fileBtn.disabled = false; fileBtn.lastChild.textContent = 'Save the recording'; status.textContent = 'Ready. Tap again to save or send it.'; return;
    }
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.maxTouchPoints) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = el('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); status.textContent = 'Saved to your downloads.';
  } }, icon('file'), el('span', {}, 'Make a recording'));
  sheet(`Share “${name}”`, el('div', { cls: 'items' }, webby && el('button', { cls: 'item', onclick: sendLink }, icon('share'), 'Send a link to listen and remix'), fileBtn, status));
}

// ================================================================ off we go
let wide = innerWidth;
window.addEventListener('resize', () => { if (Math.abs(innerWidth - wide) > 40) { wide = innerWidth; if (view.name === 'editor' && !sheetOpen()) render(); } });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (e.target.closest('.stage,.dock,.tiles,.towers,.pads')) e.preventDefault(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const gift = /^#s=(.+)$/.exec(location.hash), given = gift && fromLink(gift[1]);
if (gift) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* leave it */ }
if (given) { song = given; guest = true; go('listen', { from: 'home' }); }
else { render(); if (gift) toast('That song link is broken. Ask them to send it again.', 5000); }
