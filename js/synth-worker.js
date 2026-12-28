import { render } from './synth.js';
self.onmessage = e => {
  const { data, rate } = render(e.data);
  self.postMessage({ key: e.data, data, rate }, [data.buffer]);
};
