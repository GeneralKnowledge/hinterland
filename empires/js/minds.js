// What people believe and what they find out. Beliefs begin where people have suffered and travel with goods and rulers; knowledge begins where
// somebody is free to think and has a reason to, travels the same ways, and can be lost with the town that held it.
import { hash, clamp, ln } from '../../history/sums.js';
import { most, mix } from './ages.js';
const { min, max, sqrt } = Math;

// needs: what has to be known first. when(p, w): how much this place has a reason to look for it, 0 for none.
export const KNOWS = [
  { id: 'letters', name: 'writing', when: (p, w) => 0.3 + p.trade / 250 + (w.realms[p.realm]?.places.length ?? 0) / 12 },
  { id: 'steel', name: 'steel', when: p => (p.ore.iron ? 2 : 0.15) },
  { id: 'ditches', name: 'leading rivers onto dry fields', when: p => p.ditch / 60 },
  { id: 'ships', name: 'ships with a keel and sails', when: (p, w) => (w.isle.shore[p.at] === 1 ? 1.3 : 0.05) },
  { id: 'arches', name: 'the arch', needs: ['letters'], when: p => (p.ore.stone ? 1.3 : 0.4) + p.pop / 9000 },
  { id: 'stars', name: 'reckoning by the stars', needs: ['letters'], when: (p, w) => 0.5 + (w.isle.shore[p.at] === 1 ? 0.5 : 0) + p.temple / 900 },
  { id: 'plough', name: 'the heavy plough', needs: ['steel'], when: p => 0.4 + p.crowd * 0.8 },
  { id: 'mills', name: 'mills driven by water', needs: ['steel'], when: (p, w) => (w.isle.river[p.at] || w.isle.fresh[p.at] ? 1 : 0.1) },
  { id: 'water', name: 'clean water led into towns', needs: ['arches'], when: p => p.pop / 5000 + p.sick },
  { id: 'rotation', name: 'resting fields under clover', needs: ['plough', 'letters'], when: p => p.crowd * 0.9 },
  { id: 'remedies', name: 'remedies that work', needs: ['letters', 'stars'], when: p => 0.3 + 1.5 * p.sick + p.pop / 20000 },
  { id: 'print', name: 'printing', needs: ['letters', 'mills'], when: p => 0.1 + p.school / 2500 },
  { id: 'lenses', name: 'lenses', needs: ['stars', 'arches'], when: p => (p.school < 500 ? 0 : 0.2 + p.school / 3000) },
  { id: 'powder', name: 'black powder', needs: ['remedies', 'steel'], when: (p, w) => 0.2 + (w.realms[p.realm]?.wars.length ?? 0) * 0.5 },
  { id: 'engines', name: 'engines driven by steam', needs: ['print', 'lenses', 'mills', 'powder'], when: p => (p.school < 4000 ? 0 : p.ore.iron || p.mine > 50 ? 1.3 : 0.3) },
]; // prettier-ignore
export const KNOW = Object.fromEntries(KNOWS.map((k, i) => [k.id, i]));
const NEED = KNOWS.map(k => (k.needs ?? []).reduce((a, n) => a | (1 << KNOW[n]), 0));

const OLD = ['the Old Ways', 'the Hearth Spirits', 'the River Mothers', 'the Standing Stones', 'the Ancestors', 'the Horned Moon'],
  // what a belief says follows from what people had been through where it began
  NEW = {
    famine: ['the Full Hand', 'the Shared Loaf', 'the Green Mother'],
    plague: ['the White Healer', 'the Clean Water', 'the Last Candle'],
    war: ['the Broken Sword', 'the Iron Judge', 'the Empty Throne'],
    fear: ['the Waking Light', 'the One Below the Mountain', 'the Turning Wheel'],
    new: ['the Open Book', 'the Plain Word', 'the Bare Altar'],
  };
export function oldWays(w, folk) {
  const l = OLD.filter(n => !w.creeds.some(c => c?.name === n)),
    id = w.creeds.length;
  w.creeds.push({ id, name: l.length ? l[hash(w.seed, 'old', folk) % l.length] : 'the Old Ways of the ' + w.folks[folk].name, zeal: 0.18, since: w.year, place: 0, by: 0, from: 'old', hue: hash(w.seed, 'creed', id) / 4294967296 });
  return id;
}

export function year(w) {
  faith(w);
  learning(w);
}
function faith(w) {
  const c = w.c('faith');
  for (const p of w.alive) {
    const mine = w.creeds[p.creed];
    // somebody has an answer to all this
    const doubt = p.known & (1 << KNOW.print) && p.school > 250 && p.creeds[p.creed] > 0.8 ? 0.35 : 0;
    if (p.pop > 260 && (p.dread > 0.42 || doubt) && c() < 0.0035 * (p.dread * 1.4 - 0.3 + doubt) * sqrt(p.pop / 700) * (mine.from === 'old' ? 1.5 : 0.25)) {
      const from = p.dread < 0.42 ? 'new' : p.sick > 0 || w.events[p.hurt]?.kind === 'plague' ? 'plague' : p.lean > w.year - 12 ? 'famine' : w.events[p.hurt] ? 'war' : 'fear',
        free = NEW[from].filter(n => !w.creeds.some(k => k?.name === n));
      if (free.length) {
        const id = w.creeds.length,
          by = w.person(p.folk, { pious: 1.6 });
        w.creeds.push({ id, name: c.pick(free), zeal: clamp(0.45 + 0.5 * c() * (0.5 + p.dread), 0.3, 1), since: w.year, place: p.id, by: by.id, from, hue: hash(w.seed, 'creed', id) / 4294967296 });
        mix(p.creeds, { [id]: 1 }, 0.12 + 0.2 * p.dread);
        p.creed = most(p.creeds);
        w.log('creed', { place: p.id, who: by.id, creed: id, what: from }, [p.lean > w.year - 12 ? p.famine : p.hurt], 3);
      }
    }
    // it goes from mouth to mouth along the roads: faster where people are afraid, and where it burns brighter than what is there
    for (const { to, l } of p.links) {
      if (l.vol < 2 || (w.year + p.id) % 3) continue;
      for (const k in p.creeds) {
        const K = w.creeds[k],
          pull = K.zeal * (0.35 + to.dread + (w.realms[to.realm]?.creed === +k ? 0.7 : 0)) - w.creeds[to.creed].zeal * 0.5 * (to.creeds[to.creed] ?? 0) - (w.realms[to.realm]?.creed !== +k && w.realms[to.realm]?.rule === 'priests' ? 0.3 : 0);
        if (p.creeds[k] > 0.1 && pull > 0) mix(to.creeds, { [k]: 1 }, min(0.05, 0.05 * pull * p.creeds[k] * min(1, l.vol / 25)));
      }
    }
    p.creed = most(p.creeds);
    p.zeal = clamp(w.creeds[p.creed].zeal * (0.55 + 0.9 * p.dread) + 0.1 * ln(1 + p.temple / 200) + 0.15 * w.folks[p.folk].pious, 0, 1.3);
  }
}
function learning(w) {
  const c = w.c('learn');
  for (const p of w.alive) {
    // scholars look things up; craftsmen stumble on them
    const minds = 0.02 * ln(1 + p.pop / 250) + 0.055 * (p.school / 100) ** 0.7,
      chance = 0.0028 * minds * (1 + 0.5 * w.folks[p.folk].keen) * (p.zeal > 0.85 ? 0.5 : 1) * (p.known & (1 << KNOW.print) ? 1.4 : 1);
    if (c() < chance * 4) {
      const l = KNOWS.map((k, i) => [i, p.known & (1 << i) || (p.known & NEED[i]) !== NEED[i] ? 0 : k.when(p, w)]).filter(a => a[1] > 0),
        all = l.reduce((s, a) => s + a[1], 0);
      if (all && c() < all / 7) {
        let t = c() * all;
        const i = (l.find(a => (t -= a[1]) <= 0) ?? l[l.length - 1])[0];
        p.known |= 1 << i;
        const first = !((w.ever ??= 0) & (1 << i));
        w.ever |= 1 << i;
        if (first) w.log('learned', { place: p.id, know: i, school: p.school > 60 }, [], 2);
        if (first && KNOWS[i].id === 'ships') w.boatsKnown = true;
      }
    }
    // and it goes with whoever travels
    for (const { to, l } of p.links) {
      const news = p.known & ~to.known;
      if (!news || l.vol < 1.5 || c() > 0.012 + 0.0009 * min(60, l.vol) + (p.realm === to.realm ? 0.02 : 0)) continue;
      const all = KNOWS.map((_, i) => i).filter(i => news & (1 << i) && (to.known & NEED[i]) === NEED[i]);
      if (all.length) to.known |= 1 << c.pick(all);
    }
  }
}
// A town that burns can forget what it knew.
export function forget(w, p, much) {
  const c = w.c('learn');
  for (let i = 0; i < KNOWS.length; i++) if (p.known & (1 << i) && c() < much && !KNOWS.some((_, k) => p.known & (1 << k) && NEED[k] & (1 << i))) p.known &= ~(1 << i);
}
export const knows = (p, id) => (p.known >> KNOW[id]) & 1;
export { max };
