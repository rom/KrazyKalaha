// Placeholder for the gameroom venue (replaced by the real painting).
import { linear } from './kit.js';

export default {
  id: 'gameroom',
  name: { en: 'gameroom', sv: 'gameroom' },
  mood: 'day',
  vignette: 0.5,
  setup() { return {}; },
  bake(g, env) {
    g.fillStyle = linear(g, 0, 0, 0, env.H, [[0, '#335'], [1, '#112']]);
    g.fillRect(0, 0, env.W, env.H);
  },
};
