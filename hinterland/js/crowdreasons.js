// Why somebody of the thousand in one of the two big cities is where one meets them. Where they go is settled by city.js, as it was; this is looked for only when somebody
// stops them and asks, out of what is so at that moment: what their household has, who is at home, whom they stand with, whether there is a war or nobody to rule. So it costs
// nothing for all those nobody asks, and nothing of it is kept: whoever asks again in the same hour is told the same.
// What there is to say is in base/ordinary.js, like everybody's.
//   reason(city, m)    { task, why, of?, it? } for somebody of city.folk, or null for whoever has work that speaks for itself
import { hash } from 'base/random.js';

const { hypot, floor } = Math,
  POOR = 4, // coin in a house
  WARES = ['thread', 'a needle', 'an onion', 'salt', 'candles', 'a pot', 'a strap', 'lamp oil'];

export function reason(city, m) {
  const { B, k } = m;
  if (!B || m.role || m.job === 'guard') return null;
  const r = n => hash(m.i, k, 970 + n),
    T = city.thousand,
    has = T?.of?.(T.mind(m.i)) ?? null,
    others = (T?.family?.(m.i) ?? []).filter(i => i !== m.i).map(i => city.folk[i]).filter(q => q && !q.p.dead), // prettier-ignore
    child = others.find(q => q.job === 'child'),
    mate = others.find(q => q.job !== 'child'),
    day = city.now - floor(city.now),
    bare = has && has.bread < 2,
    poor = has && has.coin < POOR,
    war = city.trade?.atWar?.('throne', 'free'),
    any = l => l.filter(Boolean)[floor(r(1) * l.filter(Boolean).length)],
    to = (task, why, of, it) => ({ task, why, ...(of && { of: of.p?.name ?? of }), ...(it && { it }) });
  switch (B.what) {
    case 'home':
      return any([day > 0.6 && to('goeshome', 'evening'), child && to('goeshome', 'child', child), day < 0.6 && to('goeshome', 'tired'), day < 0.6 && mate && to('goeshome', 'asked', mate)]); // prettier-ignore
    case 'noon':
      return to('doorsits', bare ? 'little' : 'noon');
    case 'late':
      return to('doorsits', 'cool');
    case 'talks': {
      // they really stand there with somebody
      const q = city.folk[m.i ^ 1];
      if (!q || q.p.dead || q.B?.what !== 'talks') return to('strolls', 'air');
      return any([
        others.includes(q) && to('chats', 'home', q),
        war && to('chats', 'war', q),
        !city.books?.ruler && city.books && to('chats', 'nobody', q),
        poor && to('chats', 'owes', q),
        to('chats', 'met', q),
        to('chats', 'weather', q),
      ]);
    }
    case 'music':
      return to('hears', poor ? 'free' : 'likes');
    case 'plays':
      return to('busks', 'penny');
    case 'market':
      return bare ? to('shops', 'bread') : poor ? to('shops', 'looks') : any([to('shops', 'needs', null, WARES[floor(r(2) * WARES.length)]), to('shops', 'looks'), mate && to('shops', 'sent', mate)]); // prettier-ignore
    case 'trade':
      return m.job === 'trader' ? to('standsat', poor ? 'rent' : 'sells') : to('standsat', 'order');
    case 'load':
      return to('hauls', 'granary');
    case 'empty':
      return to('hauls', 'next');
    case 'holy':
      return any([war && to('prays', 'war'), poor && to('prays', 'poor'), to('prays', 'habit')]);
    case 'about': {
      if (m.job === 'child') return to('plays', 'child');
      if (poor && m.job === 'townsman' && r(3) < 0.6) return to('looksfor', 'work');
      // somebody who lives where they are going
      const near = !others.length || r(4) < 0.5 ? nearest(city, m, B) : null;
      return any([near && to('strolls', 'visit', near), child && to('looksfor', 'child', child), to('strolls', 'air'), others.length > 2 && to('strolls', 'houseful'), to('strolls', 'wrong'), to('strolls', 'late'), !near && to('strolls', 'avoids', nearest(city, m, B) ?? 'somebody they know')]); // prettier-ignore
    }
  }
  return null;
}
function nearest(city, m, at) {
  let b = null,
    far = 30;
  for (const q of city.folk) {
    if (q === m || q.p.dead || q.job === 'child' || !q.home || q.home === m.home) continue;
    const d = hypot(q.home.x - at.x, q.home.z - at.z);
    if (d < far) ((far = d), (b = q)); // prettier-ignore
  }
  return b;
}
