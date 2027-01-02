// Why somebody of the harbour does what one sees them do. What they do follows from the tide (fleet.js) and who goes out and who does not from what their house has, owes
// and dares (base/ports.js); here the two are put together for whoever asks. Nothing is decided and nothing is kept. The words are in base/ordinary.js, like everybody's.
//   because(port, slot, o)   { task, why, of? }, or null. o: what fleet.js has them do, with { now: tells(date), swell, out: boats at sea, mate: what the other one of the boat does }
import { hash } from 'base/random.js';

export function because(port, slot, o) {
  const p = port?.at(slot),
    h = p && port.s.houses[p.house];
  if (!h) return null; // nobody has that place
  const day = Math.floor(port.day),
    k = +slot[1],
    any = l => l.filter(Boolean)[Math.floor(hash(p.id, day, 2951) * l.filter(Boolean).length)],
    to = (task, why, of) => ({ task, why, ...(of && { of }) }),
    rough = o.swell > 1.8,
    thin = h.thin > 3,
    fresh = port.s.salt < 2;
  switch (slot[0]) {
    case 'b': {
      const mate = port.at(`b${k}.${1 - +slot[3]}`);
      if (o.does === 'chats') return mate && o.mate === 'chats' ? to('chats', any([rough ? 'rough' : 'tide', 'weather']), mate.name) : to('looksup', rough ? 'rough' : 'wind'); // prettier-ignore
      if (o.does === 'looksup') return to('looksup', rough ? 'rough' : 'wind');
      if (o.does === 'mendsnet')
        return to('mendsnet', rough ? 'rough' : any(['torn', !o.now.up && 'mud', h.owes && 'owes']));
      if (o.does === 'setsout') return to('setsout', thin ? 'thin' : h.owes ? 'owes' : 'tide', h.owes?.name);
      if (o.does === 'lands') return to('lands', fresh ? 'salt' : thin ? 'thin' : 'keeps');
      return o.does ? to(o.does, 'next') : null;
    }
    case 's':
      return o.gleans || o.goes ? to('gleans', thin ? 'thin' : o.now.up ? 'turned' : o.now.big && o.now.springs > 1.7 ? 'far' : 'low') : null; // prettier-ignore
    case 't':
      return to('salts', fresh ? 'salt' : o.out ? 'before' : 'keeps');
    case 'f':
      return to('lights', o.out ? 'out' : 'habit');
  }
  return null;
}
