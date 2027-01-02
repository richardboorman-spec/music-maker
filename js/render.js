// One door for every sound the app can make. Runs in the worker, or on the page if there isn't one.
import { render as instrument } from './synth.js';
import { renderVoice } from './voice.js';
import { electric, renderGuitar } from './guitar.js';
export function render(key, clip) {
  if (electric(key)) return renderGuitar(key);
  if (key[1] !== ':' || !'stwp'.includes(key[0])) return instrument(key);
  try { return renderVoice(key, clip); } catch { return null; } // one bad recording mustn't stop the band
}
