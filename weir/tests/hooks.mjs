// Lets Node find what a page finds through its import map: node --import ./weir/tests/hooks.mjs ...
import { register } from 'module';
const base = new URL('../../base/', import.meta.url).href;
register(
  'data:text/javascript,' +
    encodeURIComponent(`export const resolve=(s,c,n)=>n(s.startsWith('base/')?${JSON.stringify(base)}+s.slice(5):s,c)`),
);
