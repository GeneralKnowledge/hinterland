// What the open country sounds like: wind that comes and goes, leaves, water, rain, insects, birds in their trees, fires, voices, tools.
// Recordings (licences/nature-CC0.txt), each heard from where the thing itself is. Knows nothing about any game: the game says, as often as
// it likes, what there is round the walker, and this sees to loops, distance, gusts, and who sings next. Off unless a game makes one:
//
//   const nature = new Nature(sound);
//   nature.update(dt, { ear: { x, y, z, yaw }, wind, open, leaves, rain, insects, inside, spots, calls, place });
//
// wind: how hard it blows. open: how much of that is heard as wind. leaves: how much there is to rustle. rain, insects. All of them 0..1.
// inside: 0 under the sky, 1 behind walls.
// spots: what sounds without a pause and where: [{ kind: 'brook' | 'river' | 'fall' | 'fire' | 'crowd', x, y, z, loud: 0..1, near }]. The
//   loudest of each kind is heard. near: metres at which it has lost half its strength, if it is not the usual (NEAR).
// calls: how much there is of whoever calls now and then, 0..1: { song, cricket, owl, wolf, frog, wave }.
// place(kind): where one of those could be just now, { x, y, z }, or nothing. It calls from there a few times before it is somebody else's turn.
//
// nature.loud: how loud somebody wants all of it, 1 as it is meant; the made wind and water of sound.js go by it too.
//
// The recordings are 1.3 MB and are fetched when the sound has started; until `ready` nothing is heard of all this.
import { smooth, hash } from './random.js';
import { Lead, Tap } from './lead.js';

const TICK = 0.12, // how often anything is worked out, in seconds
  PAD = 0.3; // what stands of the loop before it begins, see tools/make-nature.py
// All of it together. Reuben found 1 a touch too loud, and the wind distracting (28 December 2026).
export const ALL = 0.7;
// How loud each loop is at its loudest, and how far it carries.
export const LOUD = {
    wind: 0.26,
    leaves: 0.3,
    rain: 0.6,
    crickets: 0.12,
    brook: 0.6,
    river: 0.7,
    fall: 2.2,
    fire: 0.4,
    crowd: 0.34,
  },
  NEAR = { brook: 7, river: 16, fall: 40, fire: 4, crowd: 14 };
// Who calls now and then. loud and near as above; most: how many at once; times: how often one calls from its place; rest: the seconds
// between; far: from how far off it can still be heard; echo; bend: how much higher or lower than recorded.
export const CALLS = {
  song: {
    loud: 0.2,
    near: 16,
    most: 4,
    times: [2, 6],
    rest: [3, 11],
    far: 110,
    echo: 0.12,
    bend: [0.86, 1.06],
  },
  cricket: { loud: 0.07, near: 7, most: 2, times: [3, 8], rest: [1, 6], far: 40, echo: 0, bend: [0.85, 1] },
  owl: {
    loud: 0.26,
    near: 30,
    most: 1,
    times: [1, 4],
    rest: [9, 30],
    far: 220,
    echo: 0.4,
    bend: [0.88, 1.02],
  },
  wolf: {
    loud: 0.42,
    near: 60,
    most: 2,
    times: [1, 2],
    rest: [14, 45],
    far: 500,
    echo: 0.6,
    bend: [0.86, 1],
  },
  frog: {
    loud: 0.09,
    near: 9,
    most: 3,
    times: [3, 12],
    rest: [0.8, 5],
    far: 50,
    echo: 0,
    bend: [0.75, 1.05],
  },
  wave: { loud: 0.42, near: 14, most: 2, times: [3, 5], rest: [2.5, 6], far: 70, echo: 0, bend: [0.7, 0.95] },
};
// Steps on ground that gives: how loud. They are to be felt more than listened to: Reuben found crunching leaves far too loud (28 December
// 2026). Until the recordings are there, sound.js has something else for them. RUSTLE: the few leaves that shift under a foot.
export const STEPS = { grass: 0.034, earth: 0.036, splash: 0.07 },
  RUSTLE = 0.012;
// What is done once, and is heard once: [how loud, near]. More: which recording it is made from, how it is bent, how much of it comes back off the hills.
const STRIKES = {
  hammer: [0.24, 12],
  chop: [0.4, 14],
  howl: [0.26, 52, { of: 'wolf', bend: [0.6, 0.78], echo: 0.6 }], // a man's throat, lower than a wolf's
  roar: [0.34, 16, { of: 'wolf', bend: [0.36, 0.42], echo: 0.25 }],
  drum: [0.42, 17, { of: 'chop', bend: [0.36, 0.4], echo: 0.16 }],
};

// How a sound over there arrives here: how loud (gain), from which side (pan, -1 to 1), and how much of its height is left (dull, in Hz).
export function heard(spot, ear, near) {
  const dx = spot.x - ear.x,
    dz = spot.z - ear.z,
    flat = Math.hypot(dx, dz),
    d = Math.hypot(flat, (spot.y ?? ear.y) - ear.y),
    side = flat < 0.01 ? 0 : (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / flat,
    ahead = flat < 0.01 ? 1 : (-dx * Math.sin(ear.yaw) - dz * Math.cos(ear.yaw)) / flat,
    behind = Math.max(0, -ahead) * smooth(0, near, d);
  return {
    d,
    // half at `near`, and gone rather than whispering for ever
    gain: ((spot.loud ?? 1) / (1 + (d / near) ** 1.7)) * (1 - 0.18 * behind),
    pan: side * 0.8 * (flat / (flat + near * 0.35)), // whoever stands in the middle of it has it all round
    dull: Math.max(500, (11000 / (1 + d / (near * 5))) * (1 - 0.35 * behind)),
  };
}
// Slow, uneven swelling, 0..1, for the time t in seconds.
export function swell(t, s) {
  const w = (t, s) => {
    const i = Math.floor(t);
    return hash(i, s, 77) + (hash(i + 1, s, 77) - hash(i, s, 77)) * smooth(0, 1, t - i);
  };
  return Math.min(1, w(t / 5.3, s) * (0.3 + 0.9 * w(t / 19, s + 1)) + 0.12 * w(t / 1.7, s + 2));
}
const R = (a, b) => a + (b - a) * Math.random(),
  any = l => l[Math.floor(Math.random() * l.length)];

export class Nature {
  constructor(sound) {
    Object.assign(this, {
      sound,
      ready: false,
      asked: false,
      loud: 1,
      t: R(0, 500),
      due: 0,
      callers: [],
      loops: {},
    });
    this.ear = { x: 0, y: 0, z: 0, yaw: 0 };
    sound.nature = this; // whose birds then sing with real voices, see Sound.bird
  }
  async #load() {
    this.asked = true;
    try {
      const c = this.sound.ctx,
        { LOOPS, ONES } = await import('./nature-data.js'),
        read = s => c.decodeAudioData(Uint8Array.from(atob(s), k => k.charCodeAt(0)).buffer),
        ones = {},
        all = (this.out = c.createGain()),
        wall = (this.wall = c.createBiquadFilter());
      wall.type = 'lowpass';
      wall.Q.value = 0.3;
      wall.frequency.value = 16000;
      wall.connect(all).connect(this.sound.out);
      for (const k in ONES) {
        ones[k] = [];
        for (const s of ONES[k]) ones[k].push(await read(s));
      }
      // Wind, leaves, rain and insects are all round: the same loop twice, begun at two places, one for each ear.
      for (const k in LOOPS) {
        const [long, s] = LOOPS[k],
          b = await read(s);
        this.loops[k] = NEAR[k]
          ? [this.#run(b, long, 0)]
          : [this.#run(b, long, -0.75, 0), this.#run(b, long, 0.75, 0.43)];
      }
      this.ones = ones;
      this.ready = true;
    } catch (e) {
      console.warn('no sounds of nature', e);
    }
  }
  #run(buffer, long, pan, at = Math.random()) {
    const c = this.wall.context, // the sound may have been turned off meanwhile
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      p = c.createStereoPanner(),
      g = c.createGain();
    Object.assign(s, { buffer, loop: true, loopStart: PAD, loopEnd: PAD + long });
    f.type = 'lowpass';
    f.Q.value = 0.3;
    f.frequency.value = 11000;
    p.pan.value = pan;
    g.gain.value = 0;
    s.connect(f).connect(p).connect(g);
    s.start(0, PAD + at * long);
    return { gain: new Tap(g, this.wall), pan: new Lead(p.pan), dull: new Lead(f.frequency) };
  }
  // One recording, once. h: as heard() gives it.
  #once(kind, h, { loud = 1, echo = 0, rate = 1, one = null, after = 0 } = {}) {
    const v = h.gain * loud;
    if (!this.ready || v < 0.0015 || !this.sound.ctx) return;
    const c = this.sound.ctx,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      p = c.createStereoPanner(),
      g = c.createGain();
    s.buffer = one ?? any(this.ones[kind]);
    s.playbackRate.value = rate;
    f.type = 'lowpass';
    f.Q.value = 0.3;
    f.frequency.value = h.dull ?? 11000;
    p.pan.value = h.pan;
    g.gain.value = v;
    s.connect(f).connect(p).connect(g).connect(this.wall);
    if (echo) {
      const w = c.createGain();
      w.gain.value = echo * ALL * this.loud;
      g.connect(w).connect(this.sound.verb);
      s.onended = () => w.disconnect();
    }
    s.start(c.currentTime + after);
  }
  // A flock's own bird, as Sound.bird is asked for it. False when there is no recording to give yet.
  bird(kind, size, own, near, pan) {
    if (!this.ready) return false;
    const h = { gain: near, pan, dull: 2500 + 8500 * near },
      { song, crow } = this.ones;
    if (kind === 'alarm') this.#once('wings', h, { loud: 0.3, rate: R(0.9, 1.15) - 0.25 * size });
    if (size > 0.45) {
      if (kind === 'alarm' || own > 0.4)
        this.#once('crow', h, { loud: 0.15, echo: 0.2, rate: 1.12 - 0.35 * size + 0.1 * own, one: crow[0] });
    } else if (kind !== 'alarm')
      this.#once('song', h, {
        loud: 0.22,
        echo: 0.1,
        rate: 0.9 + 0.15 * own,
        one: song[Math.floor(own * 5)],
      });
    return true;
  }
  // The walker's own foot. leaves: how much lies on the ground there, 0..1. No two alike, some hardly heard at all. False if it can't play it.
  step(kind, loud = 1, { jog = false, up = 0, side = 1, leaves = 0 } = {}) {
    if (!this.ready || !STEPS[kind]) return false;
    const all = this.ones[kind],
      v = loud * R(0.35, 1) * (jog ? 1.25 : 1) * (1 + 0.2 * Math.abs(up)),
      h = { gain: v, pan: side * R(0.03, 0.13), dull: R(900, 2200) };
    // the one before is not played again
    this.foot = ((this.foot ?? 0) + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length;
    this.#once(kind, h, { loud: STEPS[kind], rate: R(0.8, 1.08), one: all[this.foot], after: R(0, 0.03) });
    if (Math.random() < 0.55 * leaves)
      this.#once(
        'rustle',
        { ...h, dull: R(1500, 2600) },
        { loud: RUSTLE, rate: R(0.7, 1.05), after: R(0.02, 0.12) },
      );
    return true;
  }
  // A blow with a tool, somewhere: hammer or chop; or a voice or a drum. rate: how high, if it is always to be the same one.
  strike(kind, at, rate) {
    const [loud, near, { of = kind, bend = [0.9, 1.08], echo = 0.08 } = {}] = STRIKES[kind];
    this.#once(of, heard(at, this.ear, near), { loud, echo, rate: rate ?? R(...bend) });
  }
  update(dt, w) {
    const c = this.sound.ctx;
    Object.assign(this.ear, w.ear);
    if (!c) return;
    if (!this.asked) this.#load();
    if (!this.ready || (this.due -= dt) > 0) return;
    const past = TICK - this.due;
    this.due = TICK;
    this.t += past;
    const now = c.currentTime,
      { wind = 0, open = 1, leaves = 0, rain = 0, insects = 0, inside = 0, spots = [], calls = {} } = w,
      set = (l, v, k = 0.35) => l.gain.setTargetAtTime(v, now, k);
    (this.shut ??= new Lead(this.wall.frequency)).setTargetAtTime(16000 * (650 / 16000) ** inside, now, 0.4);
    (this.all ??= new Lead(this.out.gain)).setTargetAtTime(ALL * this.loud * (1 - 0.45 * inside), now, 0.4);
    // A gust goes over from one side to the other: the right ear has it a moment later. Leaves answer to it more than the wind itself is heard.
    [0, 1].forEach(i => {
      const g = swell(this.t - i * 0.9, 3),
        calm = swell(this.t * 0.35 + 90, 8);
      this.gust = g;
      set(this.loops.wind[i], LOUD.wind * open * wind * (0.25 + 1.1 * g));
      this.loops.wind[i].dull.setTargetAtTime(500 + 1500 * wind * g, now, 0.4);
      set(this.loops.leaves[i], LOUD.leaves * leaves * Math.min(1, wind * 1.15) * (0.14 + 1.5 * g * g));
      this.loops.leaves[i].dull.setTargetAtTime(1500 + 4200 * g, now, 0.4);
      set(this.loops.rain[i], LOUD.rain * rain * (0.85 + 0.3 * g), 0.6);
      set(this.loops.crickets[i], LOUD.crickets * insects * (0.35 + 0.65 * calm), 0.9);
    });
    for (const k in NEAR) {
      let best = null;
      for (const s of spots)
        if (s.kind === k && s.loud > 0) {
          const h = heard(s, this.ear, s.near ?? NEAR[k]);
          if (!best || h.gain > best.gain) best = h;
        }
      const [l] = this.loops[k];
      set(l, best && best.gain > 0.004 ? LOUD[k] * best.gain : 0);
      if (best) {
        l.pan.setTargetAtTime(best.pan, now, 0.25);
        l.dull.setTargetAtTime(best.dull, now, 0.3);
      }
    }
    this.#call(past, calls, w.place);
  }
  #call(dt, calls, place) {
    for (const k in CALLS) {
      const C = CALLS[k],
        much = calls[k] ?? 0,
        // there are times when they all sing, and times when hardly one does
        busy = much * (0.25 + 0.75 * swell(this.t * 0.2, k.length * 7)),
        mine = this.callers.filter(o => o.k === k);
      if (much > 0 && mine.length < Math.ceil(C.most * much) && Math.random() < dt * 0.5 * busy) {
        const at = place?.(k);
        if (at)
          this.callers.push({
            k,
            x: at.x,
            y: at.y,
            z: at.z,
            one: any(this.ones[k]),
            rate: R(...C.bend),
            loud: R(0.6, 1),
            left: Math.round(R(...C.times)),
            wait: R(0, 1.5),
          });
      }
    }
    this.callers = this.callers.filter(o => {
      const C = CALLS[o.k],
        h = heard(o, this.ear, C.near);
      if (!calls[o.k] || h.d > C.far) return false;
      if ((o.wait -= dt) > 0) return true;
      this.#once(o.k, h, {
        loud: C.loud * o.loud,
        echo: C.echo,
        rate: o.rate * R(0.985, 1.015),
        one: o.k === 'wave' ? null : o.one, // a bird keeps its song, no two waves are alike
      });
      o.wait = o.one.duration / o.rate + R(...C.rest);
      return --o.left > 0;
    });
  }
}
