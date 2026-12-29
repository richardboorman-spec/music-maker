import { render } from './render.js';
self.onmessage = e => {
  const { key, clip } = e.data, out = render(key, clip);
  self.postMessage({ key, ...out }, out ? [out.data.buffer] : []);
};
