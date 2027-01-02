// Why somebody of the thousand in one of the two big cities is where one meets them. Where they go is settled by city.js, as it was; this is looked for only when somebody
// stops them and asks, out of what is so at that moment: what their household has, who is at home, whom they stand with, whether there is a war or nobody to rule. So it costs
// nothing for all those nobody asks, and nothing of it is kept: whoever asks again in the same hour is told the same.
// What there is to say is in base/ordinary.js, like everybody's.
// Whoever has an hour of their own (cityday.js: water, errands, trays, the corner of a gang) is asked about that.
//   reason(city, m)    { task, why, of?, it? } for somebody of city.folk, or null for whoever has work that speaks for itself
import { hash } from 'base/random.js';
import { drought, dry } from 'base/climate.js';

const { hypot, floor } = Math,
  POOR = 4, // coin in a house
  BAKED = new Set(['pies', 'candles']), // what somebody at home can have made this morning
  WARES = ['thread', 'a needle', 'an onion', 'salt', 'candles', 'a pot', 'a strap', 'lamp oil'];

export function reason(city, m) {
  const { B, k } = m,
    own = m.role ? null : (city.hours?.now?.(m, city.now)?.o ?? null);
  if (own || city.pigeons?.keeps?.(m)) return busy(city, m, own);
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
// Those with something to do at that hour: o is what cityday.js has for them, and nothing for whoever keeps the birds.
function busy(city, m, o) {
  const T = city.thousand,
    day = floor(city.now),
    has = T?.of?.(T.mind(m.i)) ?? null,
    r = n => hash(m.i, day, 980 + n),
    any = l => l.filter(Boolean)[floor(r(1) * l.filter(Boolean).length)],
    big = (T?.family?.(m.i) ?? []).filter(i => i !== m.i).map(i => city.folk[i]).filter(q => q && !q.p.dead && q.job !== 'child'), // prettier-ignore
    old = big[floor(r(2) * big.length)]?.p.name,
    poor = has && (has.coin < POOR || has.bread < 2),
    to = (task, why, of, it) => ({ task, why, ...(of && { of }), ...(it && { it }) });
  if (!o) {
    const { s } = city.pigeons.loft;
    return to('keepsbirds', s.hungry ? 'eaten' : city.pigeons.loft.post.next ? 'letter' : 'fed');
  }
  if (m.does?.to?.live) return to('plays', 'child');
  switch (o.as) {
    case 'bearer':
      return to(
        'carrieswater',
        city.g?.st && (dry(day, city.g.st.seed) || drought(day, city.g.st.seed))
          ? 'dry'
          : any([o.s.kind === 'out' && 'sweet', poor && 'poor', 'paid']),
      );
    case 'fetch':
      return m.job === 'child' ? (old ? to('sentout', 'water', old) : null) : to('waters', 'empty');
    case 'hawk':
      return any([
        poor && to('trays', 'poor'),
        old && BAKED.has(o.ware.what) && to('trays', 'made', old, o.ware.one ?? 'some candles'),
        to('trays', 'left', null, o.ware.one ?? 'some candles'),
      ]);
    case 'errand':
      return any([old && to('sentout', 'word', old), to('sentout', 'paid')]);
    case 'play':
      return to('plays', 'child');
    case 'echo':
      return to('retells', 'penny');
    case 'sweep':
      return to('sweepsfor', poor ? 'poor' : 'penny');
    case 'spit':
      return to('turnsspit', 'bite');
    case 'out':
      return to('begs', any(['nobody', day % 2 && 'bread']) ?? 'nobody');
  }
  return o.c ? to('loiters', any(['ours', 'seen'])) : null; // a gang (crewlife.js); the crier and those who listen have something else to say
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
