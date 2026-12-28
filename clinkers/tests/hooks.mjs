// Lets node find the files the way a page names them. Import it first.
import { registerHooks } from 'node:module';
const root = new URL('../../', import.meta.url).href;
registerHooks({
  resolve: (s, c, next) =>
    /^(base|clinkers)\//.test(s) ? { url: root + s, shortCircuit: true } : next(s, c),
});
