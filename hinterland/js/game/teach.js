// How it is played, told a little at a time and only when it is of use: to walk first, to run once one walks, what the buttons mean when there is something
// to do, how to ward off a blow when somebody means to give one. Each is told once on a device, and not at all to whoever has done it already.
// All of it together can be read under “How it is played” (ways.js).
const W = { touch: 0, keys: 1, pad: 2 };
// [id, when, done already, how long it stands there, [thumbs, keys, controller]]
const TIPS = [
  ['walk', o => o.t > 2, o => o.walked > 6, 8, ['The stick on the left walks. Drag anywhere else to look round.', 'W A S D walks, and the mouse looks round.', 'The left stick walks, the right one looks round.']],
  ['run', o => o.knows('walk') && o.walked > 25, o => o.fast, 6, ['Push the stick past its edge to run. Tap it twice, and you keep walking.', 'Hold Shift to go faster. F keeps you walking.', 'Hold the left trigger to go faster.']],
  ['take', o => o.knows('walk') && o.offered, null, 7, [o => `“${o.offered}” is what you can do here. Such a button comes up wherever there is something to do.`, o => `T for “${o.offered}”. Wherever there is something to do, it says so.`, o => `A for “${o.offered}”. Wherever there is something to do, it says so.`]],
  ['fight', o => o.hunted, null, 7, ['Somebody is after you. Hold Block to ward off a blow, and tap the big button to strike.', 'Somebody is after you. Hold the right mouse button to ward off a blow, and click to strike.', 'Somebody is after you. Hold the left shoulder to ward off a blow. X strikes.']],
  ['bow', o => o.bow && !o.hunted, null, 7, ['Hold the big button to draw the bow, and let go to shoot.', 'Hold the mouse button to draw the bow, and let go to shoot.', 'Hold the right trigger to draw the bow, and let go to shoot.']],
  ['rest', o => o.dark > 0.5 && !o.hunted, o => o.resting, 7, ['It is getting dark. Hold Rest and the night goes by, or light a fire.', 'It is getting dark. Hold R and the night goes by, or light a fire.', 'It is getting dark. Hold B and the night goes by, or light a fire.']],
  ['book', o => o.t > 100 && !o.hunted, null, 7, ['What you have, what you have heard and who thinks what of you is in your book, beside the map.', 'What you have, what you have heard and who thinks what of you is in your book. Tab opens it.', 'What you have, what you have heard and who thinks what of you is in your book. Press the cross down.']],
]; // prettier-ignore

export class Teach {
  constructor({ hint, has = {}, put = () => {} }) {
    Object.assign(this, { hint, put, known: new Set(has.taught ?? []), t: 0, wait: 0, quiet: 0 });
  }
  // Somebody who goes on with a game knows how to walk.
  goesOn() {
    for (const id of ['walk', 'run', 'take']) this.known.add(id);
  }
  #knows(id) {
    this.known.add(id);
    this.put('taught', [...this.known]);
  }
  // o: { holds: 'touch' | 'keys' | 'pad', walked: metres, fast, offered: words or null, hunted, bow, dark: 0..1, resting, still: whether nothing is being said }
  update(dt, look) {
    this.t += dt;
    this.quiet -= dt;
    if ((this.wait -= dt) > 0 || this.known.size === TIPS.length) return;
    this.wait = 0.5;
    const o = { ...look(), t: this.t, knows: id => this.known.has(id) };
    for (const [id, when, done, s, words] of TIPS) {
      if (this.known.has(id)) continue;
      if (done?.(o)) {
        this.#knows(id);
        continue;
      }
      // one at a time, and not over what somebody is saying, unless it can't wait
      if (!when(o) || (id !== 'fight' && (this.quiet > 0 || !o.still))) continue;
      const w = words[W[o.holds]];
      this.hint(typeof w === 'function' ? w(o) : w, s, false);
      this.quiet = s + 4;
      return this.#knows(id);
    }
  }
}
