// What animals make of one another, whoever looks after them: one goes after another and gives up, one bolts, one stands its ground, two of a kind put their
// noses together, a hedgehog shuts, and anything right beside anything else at least turns its head to it.
//   meet(all, dt, say)   all: every beast that is drawn, from the yards, the woods and everywhere (the objects themselves). Call it once a picture, after
//   they have all moved. Where it makes one move it moves the beast itself; how it holds itself is left in b.pose = { look, low, v }, which bodies.js
//   draws over what the beast says of itself. say(what, b): something is heard.
const { sin, cos, atan2, hypot, min, max, PI } = Math,
  wrap = a => atan2(sin(a), cos(a)),
  set = s => new Set(s.split(' ')),
  SMALL_PREY = 'rat vole shrew';

// who goes after whom
export const HUNTS = {
  dog: set('cat rabbit hare rat squirrel hen cock pheasant partridge fox jackal marten'),
  cat: set(`${SMALL_PREY} lizard newt`),
  fox: set(`hen cock chick rabbit hare pheasant partridge ${SMALL_PREY}`),
  jackal: set(`hare rabbit ${SMALL_PREY}`),
  wildcat: set(`rabbit hare squirrel ${SMALL_PREY}`),
  lynx: set('rabbit hare roe'),
  marten: set(`squirrel ${SMALL_PREY}`),
  polecat: set(`rabbit ${SMALL_PREY} frog toad`),
  stoat: set(`rabbit ${SMALL_PREY}`),
  weasel: set(SMALL_PREY),
  ferret: set(`rabbit ${SMALL_PREY}`),
  otter: set('frog toad crayfish'),
};
// who does not give way, and to whom
const STANDS = {
  goose: set('dog cat fox jackal pig goat sheep'),
  swan: set('dog fox otter'),
  cow: set('dog fox jackal'),
  ox: set('dog'),
  auroch: set('dog wolf lynx'),
  boar: set('dog wolf fox'),
  pig: set('dog'),
  goat: set('dog'),
  badger: set('dog fox jackal'),
  adder: set('dog cat fox hen goat cow sheep hedgehog badger'),
  grassnake: set('dog cat hen'),
  scorpion: set('dog cat hen beetle'),
  crayfish: set('dog cat otter'),
  peacock: set('dog cat hen cock'),
  cock: set('cock cat'),
  crab: set('dog cat heron'),
};
const SHUTS = set('dog cat fox badger jackal boar'), // what a hedgehog rolls up for
  GREETS = set('dog cat horse donkey mule cow goat sheep camel'),
  SAYS = { dog: 'bark', goose: 'goose', cat: 'cat', cock: 'cock' };

// How fast it goes when it means it.
const PACE = { dog: 4.2, cat: 3.6, fox: 4.5, jackal: 4, rat: 2, vole: 1, shrew: 0.8, lizard: 1.4, newt: 0.3, frog: 0.9, toad: 0.3, crayfish: 0.3, rabbit: 4.5, hare: 6, hen: 2.4, cock: 2.4, chick: 1.2 }; // prettier-ignore
const pace = k => PACE[k] ?? 3;

// (wolves are left to their own rules)
const busy = b => b.kind === 'wolf' || b.fall > 0 || b.hidden || b.held || b.riding || b.on || b.work || b.noose || b.in === true || b.led || b.climb || b.fly;
// (a dog with its person, a ridden or led beast and the like are left to what they are doing)
const lying = b => (b.lie ?? 0) > 0.5;

export function meet(all, dt, say = () => {}) {
  // (nor one that carries somebody)
  const ridden = new Set(all.map(b => b.on)),
    l = all.filter(b => !busy(b) && !ridden.has(b) && !b.rider),
    here = new Set(l);
  for (const b of all) b.pose = null;
  for (const b of l) {
    b.cool = max(0, (b.cool ?? 0) - dt);
    const e = b.meets;
    if (e && ((e.t -= dt) <= 0 || !here.has(e.with) || far(b, e.with) > 16)) end(b);
  }
  l.sort((a, b) => a.x - b.x);
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length && l[j].x - l[i].x < 9; j++) {
      const a = l[i],
        b = l[j],
        d = far(a, b);
      if (d > 9 || Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2) continue;
      if (!start(a, b, d, say)) start(b, a, d, say);
      // right beside each other: a turn of the head at the least
      if (d < 2.4) {
        notice(a, b);
        notice(b, a);
      }
    }
  for (const b of l) if (b.meets) act(b, dt, say);
}

const far = (a, b) => hypot(a.x - b.x, a.z - b.z);
function end(b) {
  b.cool = b.meets.rest ?? 6;
  b.meets = null;
}
const give = (b, what, other, t, rest) => (b.meets = { do: what, with: other, t, rest });
const free = b => !b.meets && !b.cool;

// Whether a takes b up: the first thing that fits.
function start(a, b, d, say) {
  if ((a.kind === 'hedgehog' || (a.kind === 'turtle' && a.size > 0.5)) && d < 2.5 && SHUTS.has(b.kind)) {
    if (a.meets?.do !== 'shut') give(a, 'shut', b, 6, 2);
    if (free(b) && !lying(b)) give(b, 'sniff', a, 5, 25);
    return true;
  }
  if (STANDS[a.kind]?.has(b.kind) && d < (a.kind === 'adder' || a.kind === 'scorpion' ? 1.6 : 3.5)) {
    if (!free(a) || (b.meets && b.meets.do !== 'chase')) return !!a.meets;
    give(a, 'stand', b, 4, 8);
    give(b, 'back', a, 2.5, 15);
    if (SAYS[a.kind]) say(SAYS[a.kind], a);
    return true;
  }
  // most dogs have learnt to leave the hens alone
  const taught = a.kind === 'dog' && (b.kind === 'hen' || b.kind === 'cock') && (a.seed ?? 0) > 0.2;
  if (HUNTS[a.kind]?.has(b.kind) && !taught && d < (b.kind === 'cat' ? 6 : 8)) {
    if (!free(a) || lying(a)) return !!a.meets;
    // one cat in three will not be chased
    if (b.kind === 'cat' && (b.seed ?? 0) > 0.66) {
      if (d > 4 || b.meets) return true;
      give(b, 'arch', a, 4, 12);
      give(a, 'bay', b, 4, 25);
      say('cat', b);
      say('bark', a);
      return true;
    }
    give(a, 'chase', b, 3.5, 25);
    if (!b.meets || b.meets.do === 'greet' || b.meets.do === 'sniff') give(b, 'flee', a, 2.5, 3);
    if (a.kind === 'dog') say('bark', a);
    return true;
  }
  if (a.kind === b.kind && GREETS.has(a.kind) && d < 4 && free(a) && free(b) && !lying(a) && !lying(b) && (a.seed ?? 0) + (b.seed ?? 0) > 0.6) {
    give(a, 'greet', b, 4, 45);
    give(b, 'greet', a, 4, 45);
    return true;
  }
  return false;
}

function notice(a, b) {
  if (a.meets || lying(a) || a.v > 0.6) return;
  const turn = wrap(atan2(a.x - b.x, a.z - b.z) - (a.yaw ?? 0));
  // the head only goes so far: what is behind it, it does not see
  if (Math.abs(turn) < 2.2) a.pose ??= { look: max(-1, min(1, turn)) };
}

function step(b, dt, yaw, v) {
  b.yaw = yaw;
  b.x -= sin(yaw) * v * dt;
  b.z -= cos(yaw) * v * dt;
  b.step = (b.step ?? 0) + dt * v * (v > 3 ? 4 : 6);
}

function act(b, dt, say) {
  const e = b.meets,
    o = e.with,
    d = far(b, o),
    to = atan2(b.x - o.x, b.z - o.z), // facing the other
    face = () => (b.yaw = (b.yaw ?? 0) + wrap(to - (b.yaw ?? 0)) * min(1, dt * 6)),
    look = max(-1, min(1, wrap(to - (b.yaw ?? 0))));
  const pose = (b.pose = { look, v: 0 });
  if (e.do === 'chase') {
    // never quite up with it
    const v = d > 1 ? pace(b.kind) : 0;
    step(b, dt, to, v);
    Object.assign(pose, { v, look: 0, low: 0.15 });
  } else if (e.do === 'flee') {
    const v = pace(b.kind);
    step(b, dt, b.yaw + wrap(to + PI + 0.35 * sin(e.t * 4) - b.yaw) * min(1, dt * 10), v);
    Object.assign(pose, { v, look: 0, low: 0 });
  } else if (e.do === 'stand') {
    face();
    // a rush of a step or two, neck out
    const v = d > 1.3 && e.t < 3 && e.t > 2.4 && b.kind !== 'adder' && b.kind !== 'scorpion' ? 1.6 : 0;
    step(b, dt, b.yaw, v);
    Object.assign(pose, { v, low: b.kind === 'goose' || b.kind === 'swan' ? 0.45 : 0.3 });
  } else if (e.do === 'back') {
    face();
    const v = d < 3 ? 1.1 : 0;
    b.x += sin(to) * v * dt;
    b.z += cos(to) * v * dt;
    b.step = (b.step ?? 0) + dt * v * 6;
    Object.assign(pose, { v, low: 0.2 });
  } else if (e.do === 'arch') {
    // side on, up on its toes, and spitting
    b.yaw += wrap(to + PI / 2 - b.yaw) * min(1, dt * 8);
    Object.assign(pose, { look: max(-1, min(1, wrap(to - b.yaw))), low: -0.25, hop: 0.02 });
  } else if (e.do === 'bay') {
    face();
    const v = d > 1.6 ? 1.8 : 0;
    step(b, dt, b.yaw, v);
    Object.assign(pose, { v, low: 0.25 + 0.15 * sin(e.t * 9) });
    if ((e.bark = (e.bark ?? 0.6) - dt) < 0) {
      e.bark = 0.7;
      say('bark', b);
    }
  } else if (e.do === 'shut') Object.assign(pose, { look: 0, low: 1, lie: 1 });
  else if (e.do === 'sniff' || e.do === 'greet') {
    face();
    const near = e.do === 'sniff' ? 0.55 : 0.5 + (b.H?.wide ?? 0.2),
      v = d > near ? 0.9 : 0;
    step(b, dt, b.yaw, v);
    Object.assign(pose, { v, low: e.do === 'sniff' ? 0.6 : 0.2 + 0.15 * sin(e.t * 3 + (b.seed ?? 0) * 6), wag: b.kind === 'dog' ? 0.09 * sin(e.t * 18) : 0 }); // prettier-ignore
  }
}
