// A world as something to be put away and taken out again: made small, laid over with changes, or told as what is different from another.
import { LISTED, LISTS, FORM, VERSION, listOf, record, upgrade } from './form.js';

const bytes = async (data, how) =>
  new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(how)).arrayBuffer());
// As text, about a seventh as long. A browser's storage takes text.
export async function pack(o) {
  const b = await bytes(JSON.stringify(o), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
export async function unpack(text) {
  const b = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await bytes(b, new DecompressionStream('gzip'))));
}

// The same world with the name of each field said once and not in every record, and what is as usual at the end of one left out: less than half as long, and at once, unlike pack().
// What is usual: nothing; and for what people know, that they saw it themselves and are sure.
const USUAL = { knows: { how: 'saw', from: null, sure: 1, as: null } };
const names = list => ['id', ...Object.keys(Object.values(LISTS[list])[0]), 'more'];
export function terse(w) {
  const o = { ...w, terse: {}, usual: USUAL };
  for (const list of LISTED) {
    o.terse[list] = names(list);
    o[list] = w[list].map(r => {
      if ('more' in r) return o.terse[list].map(k => r[k]);
      const l = o.terse[list].slice(0, -1).map(k => r[k]);
      while (l.length > 1 && l.at(-1) === (USUAL[list]?.[o.terse[list][l.length - 1]] ?? null)) l.pop();
      return l;
    });
  }
  return o;
}
export function wordy({ terse: names, usual = {}, ...o }) {
  for (const list in names)
    o[list] = o[list].map(l => {
      const r = {};
      names[list].forEach((k, i) =>
        i < l.length ? (r[k] = l[i]) : k !== 'more' && (r[k] = usual[list]?.[k] ?? null),
      );
      return r;
    });
  return o;
}

// A short sign for a world as it is, to know it again by.
export function sign(w) {
  const s = JSON.stringify(w);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = (Math.imul(b, 33) + c) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

// ---- a kept world and a game in it. The world everybody begins with is kept once; a game keeps only what is different from it.
const OPEN = ['clock', 'luck', 'next', 'made', 'land', 'rest'];
export function difference(base, w) {
  const d = { form: FORM, version: w.version, of: sign(base), set: {}, gone: {} };
  if (base.version !== w.version) throw Error('These two worlds are not written the same way.');
  for (const k of OPEN) if (JSON.stringify(base[k]) !== JSON.stringify(w[k])) d[k] = w[k];
  for (const list of LISTED) {
    const was = new Map(base[list].map(r => [r.id, r])),
      set = [];
    for (const r of w[list]) {
      const o = was.get(r.id);
      if (!o || (o !== r && JSON.stringify(o) !== JSON.stringify(r))) set.push(r);
      was.delete(r.id);
    }
    if (set.length) d.set[list] = set;
    if (was.size) d.gone[list] = [...was.keys()];
  }
  return copy(d);
}
// The world of a game again. base may be older than the game or as old: both are brought up to now.
export function restore(base, d, steps) {
  if (base.version > d.version)
    throw Error('This game is older than the world it is laid on. Keep the older world with it.');
  const w = upgrade(copy(base), d.version, steps);
  if (sign(w) !== d.of) throw Error('This game belongs to another world.');
  for (const k of OPEN) if (k in d) w[k] = copy(d[k]);
  for (const list of LISTED) {
    const set = new Map((d.set[list] ?? []).map(r => [r.id, copy(r)])),
      gone = new Set(d.gone[list]);
    if (!set.size && !gone.size) continue;
    w[list] = w[list]
      .filter(r => !gone.has(r.id))
      .map(r => {
        const n = set.get(r.id);
        set.delete(r.id);
        return n ?? r;
      });
    w[list].push(...set.values());
  }
  return upgrade(w, VERSION, steps);
}

// ---- changes made by hand. A list laid over a world, which itself stays as it was made. One change is one of
//   { on: 's4', set: { name: 'Ford' }, was: { name: 'Fjord' }, note }    { on: 'land', set, was }
//   { on: 's90', add: { name: 'Ford', ... } }    { on: 's4', gone: true }
// Gives the new world, and the changes that no longer fit (somebody else changed that, or it is not there), which are left out and never lost silently.
export function lay(world, changes) {
  const w = copy(world),
    left = [],
    same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  for (const c of changes) {
    const list = c.on === 'land' ? null : listOf[c.on[0]],
      at = list ? w[list].findIndex(r => r.id === c.on) : -1,
      r = list ? w[list][at] : w.land,
      no = why => left.push({ change: c, why });
    if (c.add) {
      const n = +c.on.slice(1);
      if (r) no('there already');
      else if (n < (w.next[list] ?? 1)) no('this id has been used');
      else {
        w[list].push(record(list, c.on, copy(c.add)));
        w.next[list] = n + 1;
      }
    } else if (!r) no('not there');
    else if (list === 'events') no('what has happened has happened');
    else if (c.gone) w[list].splice(at, 1);
    else if (Object.keys(c.set).some(k => !(k in r) && list)) no('no such field');
    else if (Object.keys(c.set).some(k => !same(r[k], c.was?.[k]))) no('it is not as it was');
    else Object.assign(r, copy(c.set));
  }
  return { world: w, left };
}
const copy = o => structuredClone(o);
