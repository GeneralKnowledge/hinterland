// Why somebody who lives by themselves, off the land, is at what one sees them at: from the list of their day (offland.js, where each thing is fetched, made or carried because
// something else needs it). Looked for when somebody asks; nothing is kept. The words are in base/ordinary.js.
//   lonely(s, { kind, i, of, cold })   { task, why, of? }, or null. s: the place in their day (base/daily.js stage) they are at or on the way to; kind: what sort of house;
//                                      i: which of the two; of: what the other one is called, if there is one; cold: whether it freezes at night
import { GEAR } from 'base/crowd.js';

export function lonely(s, { kind, i, of, cold }) {
  const to = (task, why, of) => ({ task, why, ...(of && { of }) }),
    { act, carry, gear } = s;
  if (s.boat) return to('fishes', 'bite');
  if (s.in) return null;
  if (carry === 'buckets' || carry === 'bucket') return to('waters', 'empty');
  if (carry === 'faggot' || act === 'bundle' || (carry === 'armful' && kind !== 'coal')) return to('gathers', cold ? 'cold' : 'fire'); // prettier-ignore
  if (carry === 'catch') return to('hangsup', 'keeps');
  if (carry === 'sack' && (kind === 'mill' || kind === 'wheel')) return to('heaves', 'grinds');
  if (carry === 'sack' || carry === 'hamper' || (carry === 'basket' && act === 'idle-talking')) return kind === 'wheel' ? to('digs', 'silt') : to('takesdown', 'sells'); // prettier-ignore
  switch (act) {
    case 'mend':
      return to('mendsnet', 'torn');
    case 'split':
      return to('splits', cold ? 'cold' : 'low');
    case 'sweep':
      return to('sweeps', 'dirt');
    case 'saw':
      return to('saws', 'stack');
    case 'rake':
      return to('rakesout', 'cold');
    case 'scrape':
      return to('scrapes', 'stiff');
    case 'shovel-dig':
      return to('digs', 'silt');
    case 'whittle':
      return to('whittles', 'evening');
    case 'sup':
    case 'bread':
    case 'munch':
      return of ? to('eatsout', 'both', of) : to('eatsout', 'hungry');
    case 'sitting-idle':
    case 'sit-ground-idle':
      return to('rests', 'done');
    case 'tie':
      return kind === 'mill' || kind === 'wheel' ? to('tiesup', 'fetched') : to('hangsup', 'keeps');
  }
  if (kind === 'coal') return carry === 'armful' || act === 'pick-up' ? to('saws', 'stack') : act ? to('mindsstack', 'breaks') : null; // prettier-ignore
  if (act === 'interact' && kind === 'mill') return to('turnsmill', 'wind');
  if (act === 'interact' && kind === 'wheel') return to('turnsmill', 'gate');
  if (act === 'pick-up') return kind === 'mill' || kind === 'wheel' ? to('heaves', 'grinds') : to('gathers', cold ? 'cold' : 'fire'); // prettier-ignore
  if (kind === 'fish' && i && of && act?.startsWith('idle')) return to('waitsfor', 'boat', of);
  if (act === 'fixing-kneeling')
    return kind === 'fish' || gear === GEAR.spear ? to('snares', 'fox') : to('waters', 'empty');
  if (gear === GEAR.spear) return to('hunts', s.p[0] & 1 ? 'eats' : 'hides');
  return null;
}
