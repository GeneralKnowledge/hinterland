// Until the walls and the street people of the new plans are here: the same calls, and nothing behind them.
import { along, long } from 'base/townplan.js';
export class Rampart {
  constructor(city, { site }) {
    this.site = site;
    this.fine = [];
    const l = [...site.plan.line, site.plan.line[0]],
      n = Math.ceil(long(l) / 6),
      all = Array.from({ length: n }, (_, i) => along(l, i * 6).slice(0, 2));
    this.ways = [0, 1, 2, 3].map(i =>
      all.slice(Math.floor((i * n) / 4) + 2, Math.floor(((i + 1) * n) / 4) - 2),
    );
  }
  tend() {
    return false;
  }
  around() {
    return [];
  }
  walk() {
    return null;
  }
  within(x, z, by = 0) {
    return Math.max(Math.abs(x), Math.abs(z)) < 340 && this.site.outside(x, z) <= by;
  }
  update() {}
  look() {}
}
export class StreetLife {
  look = { lamps: [] };
  today = true;
  mine() {
    return false;
  }
  hauls() {
    return [];
  }
  around() {
    return [];
  }
  hands() {
    return [];
  }
  each() {}
  draw() {}
  tend() {}
  moved() {}
  load() {}
  save() {}
  says() {}
}
