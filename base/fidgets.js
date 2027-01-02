// The small things somebody does who only stands there: a yawn early and late, a hand over the eyes at noon, a scratch, a stretch, hands held to a fire.
// fidgets(list, now, hour, eye) changes `act` of those in a crowd's list who are free for it. now: seconds; hour: of the day, 0 to 1 from dawn, 0.75 it is dark.
// It follows from who it is and when, so nothing is kept. What each looks like is in gestures.js.
import { hash } from './random.js';
const FREE = /^(idle|stands|talk|interact)/,
  EVERY = 13, // seconds
  LONG = {
    yawns: 3.4,
    stretches: 3.6,
    scratches: 2.8,
    wipesbrow: 2,
    shadeseyes: 5,
    points: 3.2,
    whispers: 5,
  },
  // [what, how often, at that hour]
  OFTEN = h => [
    ['yawns', h < 0.12 || h > 0.66 ? 3 : 0.4],
    ['stretches', h < 0.15 ? 2 : 0.8],
    ['scratches', 1],
    ['wipesbrow', h > 0.25 && h < 0.55 ? 1.6 : 0.2],
    ['shadeseyes', h > 0.1 && h < 0.6 ? 1.2 : 0],
    ['points', h < 0.72 ? 0.7 : 0],
  ];
export function fidgets(list, now, hour, eye) {
  const l = OFTEN(hour),
    all = l.reduce((s, q) => s + q[1], 0);
  for (const o of list) {
    if (o.go || o.fray || o.dead || o.down || o.plays || o.piece || o.touch || o.seat || o.hauls || o.holds || o.load || o.bow || o.sit > 0 || !(o.gear === undefined || o.gear < 0)) continue; // prettier-ignore
    if (o.act ? !FREE.test(o.act) : o.work || (o.doing !== 'by the fire' && o.doing !== 'city')) continue;
    if (Math.hypot(o.x - eye.x, o.z - eye.z) > 45) continue;
    const t = now / EVERY + hash(o.id, 1, 6021),
      k = Math.floor(t),
      h = i => hash(o.id, k, 6022 + i);
    if (o.doing === 'by the fire' && h(0) < 0.3) {
      o.act = 'warmshands';
      continue;
    }
    if (h(1) > 0.2) continue;
    let v = h(2) * all;
    const [what] = l.find(q => (v -= q[1]) < 0) ?? l[0];
    if ((t - k) * EVERY < LONG[what]) o.act = what;
  }
}
