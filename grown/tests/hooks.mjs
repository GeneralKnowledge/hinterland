// Lets Node find what the page finds through its import map. Import it first.
import { registerHooks } from 'node:module';
const root = new URL('../../', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => (/^(base|weir|history|grown)\//.test(s) ? { url: root + s, shortCircuit: true } : next(s, c)) });
