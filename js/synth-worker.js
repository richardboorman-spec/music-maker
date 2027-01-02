import { render } from './render.js';
import { string } from './guitar.js';
self.onmessage = e => {
  if (e.data.string) return string(...e.data.string); // something for the guitars to play on
  const { key, clip } = e.data, out = render(key, clip);
  self.postMessage({ key, ...out }, out ? [out.data, out.right].filter(Boolean).map(x => x.buffer) : []);
};
