// What costs what: the triangles, drawing calls and shadows of every thing on screen, and the time of every part of the game. Nothing in a game has
// to be marked for it: a thing and a part are called by the way to them from the game's own object, `woods.things` or `plants.sets.grass`.
//   const p = new Probe({ game, stage });
//   p.begin()   from here on each part is timed; p.frame() after each frame: what took longest in it; p.take(): all since the last take; p.end()
//   p.weigh(draw)            one picture, thing by thing    p.unseen(draw, name)   how many dots of it change without that thing
// The names are shared by all results as numbers into `p.names`, for a long test has the same ones again and again.
const STEPS = [
    'update',
    'step',
    'tend',
    'walk',
    'within',
    'wake',
    'figure',
    'aloft',
    'live',
    'move',
    'draw',
    'hide',
    'advance',
    'settle',
    'light',
  ], // what is called every frame, whatever it belongs to
  DEEP = 6,
  MANY = 90000; // objects looked at, at the most: a world has more people in it than anybody wants to wait for
const kind = g => `${Math.round((g.index?.count ?? g.attributes.position?.count ?? 0) / 3)} triangles each`;
const plainly = o =>
  o.isMaterial ||
  o.isBufferGeometry ||
  o.isTexture ||
  ArrayBuffer.isView(o) ||
  (typeof Node !== 'undefined' && o instanceof Node);

// Much of what is drawn is kept where nobody else can reach it. So whatever is put on the stage remembers who put it there: only that it happened,
// which costs next to nothing; the words are read when somebody asks.
const BY = new WeakMap();
export function signed(group) {
  const add = group.add;
  group.add = function (...l) {
    const e = new Error();
    for (const o of l) if (o && !BY.has(o)) BY.set(o, e);
    return add.apply(this, l);
  };
  return group;
}
const PLAIN =
  /^(new )?(Object|Array|group|Map|Set|Promise|Error|Group|Scene|Stage|signed|add|put|forEach|map|flatMap|anonymous|<anonymous>|begin|join)$/;
// `at new Grove (…/trees.js:3:4)`, `at #ground (…)`, and in Safari `Grove@…`: "trees: Grove", the first name that says something.
export function maker(stack = '') {
  for (const line of String(stack).split('\n').slice(0, 12)) {
    const m = /^\s*at (?:async )?((?:new )?[^\s(]+) \(/.exec(line) ?? /^([^@\s]+)@/.exec(line);
    if (!m) continue;
    const [a, b] = m[1].replace(/^new /, '').split('.');
    if (PLAIN.test(a) || (b && /^(add|put)$/.test(b))) continue;
    const file = /([\w-]+)\.js\b/.exec(line)?.[1],
      name = (b && !PLAIN.test(b) ? `${a}.${b}` : a).replace(/#/g, '');
    return file && !/-[A-Z0-9]{8}$/.test(file) ? `${file}: ${name}` : name; // a file that has been joined together says nothing
  }
  return '';
}

// Every object that hangs on the game, nearest first: see(object, its name, how deep). The stage comes last, for whatever is on it belongs to somebody.
export function wander(game, stage, see) {
  const seen = new Set(),
    line = [[game, '', 0]];
  let last = false;
  for (let n = 0; n < line.length || !last; n++) {
    if (n >= line.length) {
      last = true;
      line.push([stage, 'stage', 1]);
    }
    const [o, way, deep] = line[n];
    if (!o || typeof o !== 'object' || seen.has(o) || seen.size > MANY) continue;
    if (o === stage && !last) continue;
    seen.add(o);
    see(o, way, deep);
    if (o.isObject3D) {
      for (const c of o.children) line.push([c, way, deep]);
      continue;
    }
    if (deep > DEEP || plainly(o)) continue;
    const add = (k, v) =>
      v && typeof v === 'object' && line.push([v, k === '*' ? way : way ? `${way}.${k}` : k, deep + 1]);
    if (o instanceof Map) for (const v of o.values()) add('*', v);
    else if (o instanceof Set) for (const v of o) add('*', v);
    else if (Array.isArray(o)) {
      if (o.length <= 400) for (const v of o) add('*', v);
    } else
      for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(o)))
        if ('value' in d && k !== 'g' && k !== 'game' && (k !== 'stage' || !deep)) add(k, d.value);
  }
}

export class Probe {
  constructor({ game, stage }) {
    Object.assign(this, { game, stage });
    this.names = [];
    this.nth = new Map();
    this.undo = [];
    this.now = new Map(); // part: ms in this frame, without the parts that it calls itself
    this.sum = new Map(); // part: [ms, longest]
    this.frames = 0;
    this.sent = 0; // bytes given to the graphics chip in this frame
    this.made = 0; // programs made in it
    this.all = { sent: 0, made: 0 };
    this.stack = [];
    this.met = new WeakSet(); // shapes that have been drawn before
  }
  number(name) {
    let n = this.nth.get(name);
    if (n === undefined) {
      n = this.names.push(name) - 1;
      this.nth.set(name, n);
    }
    return n;
  }
  #wrap(o, key, name) {
    const own = Object.hasOwn(o, key),
      d = own && Object.getOwnPropertyDescriptor(o, key),
      f = o[key],
      me = this;
    if (
      typeof f !== 'function' ||
      f.timed ||
      (own ? !d.writable || !d.configurable : !Object.isExtensible(o))
    )
      return;
    const timed = function (...a) {
      const { stack } = me,
        mine = { within: 0 },
        t = performance.now();
      stack.push(mine);
      try {
        return f.apply(this, a);
      } finally {
        const ms = performance.now() - t;
        stack.pop();
        if (stack.length) stack.at(-1).within += ms;
        me.now.set(name, (me.now.get(name) ?? 0) + ms - mine.within);
      }
    };
    timed.timed = true;
    o[key] = timed;
    this.undo.push(() => {
      if (o[key] !== timed) return; // somebody has put something else there since
      if (own) Object.defineProperty(o, key, d);
      else delete o[key];
    });
  }
  begin() {
    if (this.undo.length) return;
    const { game, stage } = this,
      r = stage.renderer;
    if (stage.clip) this.#wrap(stage.clip, 'update', 'the ground');
    if (stage.before)
      stage.before.forEach((f, i) => this.#wrap(stage.before, i, 'getting the picture ready'));
    if (r?.render) this.#wrap(r, 'render', 'handing the picture to the graphics chip');
    wander(game, stage, (o, way, deep) => {
      if (o.isObject3D || plainly(o) || o === stage || Array.isArray(o) || deep > 4) return;
      for (const k of STEPS)
        if (k in o && !(o === game && ['update', 'draw'].includes(k))) this.#wrap(o, k, way || k);
    });
    const gl = r?.getContext?.();
    if (gl)
      for (const [k, at] of [
        ['bufferData', 1],
        ['bufferSubData', 2],
        ['texSubImage2D', 8],
        ['texSubImage3D', 10],
        ['linkProgram', -1],
      ]) {
        // prettier-ignore
        const f = gl[k],
          me = this;
        if (typeof f !== 'function' || Object.hasOwn(gl, k)) continue;
        gl[k] = function (...a) {
          if (at < 0) me.made++;
          else {
            const b = a[at],
              only = // so many numbers of it, if that is said: often a few rows of a large picture
                k === 'bufferSubData'
                  ? a[4]
                  : b?.BYTES_PER_ELEMENT && at > 7
                    ? Math.min(
                        b.length,
                        a.slice(at === 8 ? 4 : 5, at - 2).reduce((v, n) => v * n, 4),
                      )
                    : 0;
            me.sent +=
              typeof b === 'number' ? 0 : only ? only * (b.BYTES_PER_ELEMENT ?? 1) : (b?.byteLength ?? 0);
          }
          return f.apply(this, a);
        };
        this.undo.push(() => delete gl[k]);
      }
  }
  end() {
    for (const f of this.undo.splice(0).reverse()) f();
    this.stack.length = 0;
    this.now.clear();
  }
  // After each frame: { parts: [[number, ms]] the three that took longest, sent: MB, made: programs }.
  frame() {
    const { now, sum, all } = this,
      parts = [];
    for (const [k, ms] of now) {
      const s = sum.get(k);
      if (s) {
        s[0] += ms;
        s[1] = Math.max(s[1], ms);
      } else sum.set(k, [ms, ms]);
      if (ms >= 1) parts.push([k, ms]);
    }
    now.clear();
    const r = { sent: this.sent / 1e6, made: this.made };
    all.sent += this.sent;
    all.made += this.made;
    this.sent = this.made = 0;
    this.frames++;
    r.parts = parts.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, ms]) => [this.number(k), Math.round(ms)]); // prettier-ignore
    return r;
  }
  // All since the last time: the parts that took the most, [number, ms a frame, longest], and MB given to the graphics chip a frame.
  take(most = 8) {
    const n = Math.max(1, this.frames),
      parts = [...this.sum]
        .map(([k, [ms, long]]) => [k, ms / n, long])
        .filter(p => p[1] > 0.04)
        .sort((a, b) => b[1] - a[1])
        .slice(0, most)
        .map(([k, ms, long]) => [this.number(k), +ms.toFixed(2), Math.round(long)]),
      r = { parts, sent: +(this.all.sent / n / 1e6).toFixed(2) };
    this.sum.clear();
    this.frames = 0;
    this.all.sent = this.all.made = 0;
    return r;
  }

  // ---------------------------------------------------------------- things
  #called() {
    const called = new Map();
    wander(this.game, this.stage, (o, way) => {
      if (o.isObject3D && !called.has(o)) called.set(o, way);
    });
    return called;
  }
  // One picture with something done around each thing that is drawn: each(name, draw it, camera, shape, material, object).
  #with(draw, each) {
    const { stage } = this,
      r = stage.renderer,
      own = r.renderBufferDirect,
      called = this.#called();
    r.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
      let o = obj;
      while (o && !(called.get(o) && !/^stage/.test(called.get(o))) && o.parent) o = o.parent;
      const way = called.get(o) ?? '';
      let q = obj;
      while (q && !BY.has(q)) q = q.parent;
      const by = way && !/^stage/.test(way) ? '' : maker(BY.get(q)?.stack);
      each(
        way && !/^stage/.test(way)
          ? way
          : obj.name ||
              (by ? (geo.isInstancedBufferGeometry ? `${by} (${kind(geo)})` : by) : `unnamed, ${kind(geo)}`), // what is built differs in every world: its number would be a new name each time
        () => own.call(r, cam, scene, geo, mat, obj, group),
        cam,
        geo,
        mat,
        obj,
      );
    };
    try {
      draw();
    } finally {
      r.renderBufferDirect = own;
    }
  }
  // { triangles, calls, things: Map(name -> { seen, sun (for shadows), calls, copies, each, shapes: Set, fresh }) }. fresh: triangles in shapes never drawn before.
  weigh(draw) {
    const { info } = this.stage.renderer,
      things = new Map(),
      { autoReset } = info;
    info.autoReset = false;
    info.reset();
    this.#with(draw, (name, go, cam, geo, mat, obj) => {
      const t = info.render.triangles,
        c = info.render.calls;
      go();
      let e = things.get(name);
      if (!e)
        things.set(
          name,
          (e = { seen: 0, sun: 0, calls: 0, copies: 0, each: 0, fresh: 0, shapes: new Set() }),
        );
      const n = info.render.triangles - t,
        each = Math.round((geo.index?.count ?? geo.attributes.position?.count ?? 0) / 3);
      e[cam.isOrthographicCamera ? 'sun' : 'seen'] += n;
      e.calls += info.render.calls - c;
      if (!cam.isOrthographicCamera)
        e.copies += obj.isInstancedMesh
          ? obj.count
          : geo.isInstancedBufferGeometry
            ? Math.min(geo.instanceCount, 1e7)
            : 1;
      e.each = Math.max(e.each, each);
      e.shapes.add(geo);
      if (!this.met.has(geo)) {
        this.met.add(geo);
        e.fresh += each;
      }
    });
    const r = { triangles: info.render.triangles, calls: info.render.calls, things };
    info.autoReset = autoReset;
    return r;
  }
  // The heaviest of them, short enough to be sent: [number, thousand triangles seen, thousand for shadows, calls].
  brief({ things }, most = 8) {
    const k = v => Math.round(v / 100) / 10;
    return [...things]
      .sort((a, b) => b[1].seen + b[1].sun - a[1].seen - a[1].sun)
      .slice(0, most)
      .map(([n, e]) => [this.number(n), k(e.seen), k(e.sun), e.calls]);
  }
  // What share of the picture, in dots, looks different without this thing. Many triangles and hardly a dot is waste. Nothing may move meanwhile.
  unseen(draw, name) {
    const gl = this.stage.renderer.getContext(),
      w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight,
      look = () => {
        const d = new Uint8Array(w * h * 4);
        this.stage.renderer.setRenderTarget(null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
        return d;
      };
    draw();
    const a = look();
    this.#with(draw, (n, go, cam) => {
      if (n !== name || cam.isOrthographicCamera) go();
    });
    const b = look();
    let n = 0;
    for (let i = 0; i < a.length; i += 4)
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
    return { dots: n, of: w * h };
  }
}
