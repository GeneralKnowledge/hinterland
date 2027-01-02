// Worlds that have already lived for years with nobody playing, and were kept because of what came of them: a beginning for whoever wants one with a past,
// and the same ground every time for whoever wants to try something out (tools/worlds.mjs, tools/longrun.mjs with FROM).
// Each is a whole game as it was put away, in ../worlds/<id>.json, and not a seed: a change to the rules makes another world of the same seed, but these stay what
// they are, until a game is written down in another way (VERSION in game/state.js); then they have to be looked for again.
//   WORLDS          { id, title, about: one line, at: near which place one begins (an id of the roads), tells: what anybody there could say }, all of it out of its own books
//   kept(id)        that game, as shell.state() gave it, on the day it was put away, and the traveller as somebody who has only just come
//   fitting(s, v)   can this version go on with it?
import { WORLDS } from '../worlds/list.js';
import { fresh } from './game/state.js';

export { WORLDS };
export async function opened({ zip, ...o }) {
  const s = atob(zip),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const text = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); // prettier-ignore
  return { ...fresh(), ...o, ...JSON.parse(text) };
}
export const fitting = (s, version) => s.version === version;
export async function kept(id, from = new URL('../worlds/', import.meta.url)) {
  const r = await fetch(new URL(`${id}.json`, from));
  if (!r.ok) throw new Error(`no world ${id}`);
  return opened(await r.json());
}
