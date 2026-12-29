// The spare time of one frame, shared by everybody who makes something in the background: ground, trees, streets, houses, what stands about. Each of them used to
// have a few milliseconds of its own, and when all were busy at once, as for the first half minute in a city, they took more together than a whole picture may last.
//   spare.begin(ms)            at the start of every frame: so much for all of them together. A game that never calls this has no limit but their own.
//   spare.work(who, ms, step)  step() again and again until it returns true, no longer than ms and no longer than what is left. True when it is finished.
//                              Whoever has got nothing for eight frames has a turn all the same, so nobody waits for ever.
//   spare.takes(f)             f() has to be done now, however long it lasts; the others have that much less
const PATIENCE = 8,
  TURN = 1.5;

export class Spare {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.left = Infinity;
    this.waited = new Map();
    this.end = null; // somebody is at work, until then
    this.thrifty = false; // whether people far off may move their limbs in every second or third picture only (crowd.js, people.js)
  }
  begin(ms = Infinity) {
    this.left = ms;
  }
  work(who, ms, step) {
    const from = this.now(),
      inner = this.end !== null; // a part of the work of somebody else, whose time it is
    let has = inner ? Math.min(ms, this.end - from) : Math.min(ms, this.left);
    if (!inner && has <= 0) {
      const n = (this.waited.get(who) ?? 0) + 1;
      this.waited.set(who, n);
      if (n < PATIENCE) return false;
      has = Math.min(ms, TURN);
    }
    if (inner) {
      do if (step()) return true;
      while (this.now() - from < has);
      return false;
    }
    this.waited.set(who, 0);
    this.end = from + has;
    try {
      do if (step()) return true;
      while (this.now() < this.end);
      return false;
    } finally {
      this.end = null;
      this.left -= this.now() - from;
    }
  }
  takes(f) {
    if (this.end !== null) return f();
    const from = this.now();
    this.end = Infinity; // what is done in it with work() is not made to wait
    try {
      return f();
    } finally {
      this.end = null;
      this.left -= this.now() - from;
    }
  }
}
export const spare = new Spare();
