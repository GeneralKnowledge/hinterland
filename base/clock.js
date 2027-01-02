// The one clock of a world that is made of several parts: the roads and towns, a country with its peoples, the streets of a city, the farms. None of them may look at
// how things stand elsewhere on another day than its own, so nobody goes on alone: an hour goes by for all of them, one after the other in the same order, and then
// the next one. Whoever draws only asks. It makes no difference to anybody whether somebody is looking, or whether a year goes by at once.
//   new Clock([{ name, hour(day), day(day), ready(), tend(ms) }, ...])
//     hour: lives until then, every hour; day: the same, once at every midnight, after everybody's hour; both may be asked for a day they have had already
//     ready(day), tend(ms, day): whether it has its past behind it, and living a little more of that (ms: for how long). Nothing begins before all are ready.
//     day: where the clock stands. Nobody may go further than that there, or they would have lived an hour before the others have.
//   begin(day)          from here on it goes by itself
//   advance(day, ms)    until then, no longer than ms at a time if that is given. True when it is that day.
//   settle(ms)          only the past, for the spare time of the first seconds. True when nobody has any left.
const HOURS = 24;
export class Clock {
  constructor(parts) {
    this.parts = parts;
    this.h = 0;
    this.running = false; // somebody who is asked something in the middle of an hour asks back: it is that hour for them too
  }
  begin(day) {
    this.h = Math.floor(day * HOURS);
    this.running = false;
  }
  get day() {
    return this.h / HOURS;
  }
  settle(ms = Infinity) {
    const end = performance.now() + ms;
    for (const p of this.parts)
      while (p.ready && !p.ready(this.day)) {
        const left = end - performance.now();
        if (left <= 0) return false;
        p.tend(left, this.day);
      }
    return true;
  }
  advance(day, ms = Infinity) {
    if (this.running) return false;
    const to = Math.floor(day * HOURS),
      end = performance.now() + ms;
    if (this.h >= to) return true;
    this.running = true;
    try {
      // What has not caught up by the first hour does so now, all at once.
      this.settle();
      while (this.h < to) {
        if (performance.now() > end) return false;
        this.h++;
        const d = this.day;
        for (const p of this.parts) p.hour?.(d);
        if (this.h % HOURS === 0) for (const p of this.parts) p.day?.(d);
      }
    } finally {
      this.running = false;
    }
    return true;
  }
}
