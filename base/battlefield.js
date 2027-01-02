// A battle (battle.js) as it is seen. The nearest have bodies: whoever stands is handed to People's fighting, whoever lies there, or carries somebody, gets
// the pose for it. The others are drawn by a Throng (crowd.js), and fight by the same rules without bodies.
import { runs, waits } from './relief.js';
import { Rescues } from './rescues.js';
import { GEAR, WEAR, Throng } from './crowd.js';
import * as THREE from './vendor/three.module.min.js';
import { ward, PART, PARTS } from './moves.js';
import { Shielded } from './shielded.js';
import { armed, rings } from './brawl.js';
import { Down, Topples, wayDown } from './ends.js';
import { suit, under } from './suit.js';
import { shape, LONG } from './arms.js';
import { add, cross, dot, unit } from './grips.js';
import { some } from './acting.js';
import { ROUND } from './medley.js';
import { DROPS, LIES } from './plight.js';

let UNDER = null;
const TURN = new THREE.Matrix4(),
  FALLS = 1.9, // seconds until somebody who was knocked down is only hurt
  BOARDS = WEAR.shield | WEAR.tall,
  WALL = { shield: true, through: true, tall: true, side: 0, high: 0 },
  // What is seen of those further off: behind a tall shield, and lying there.
  behind = (name, clip, long) => ({
    name,
    long,
    pose: (M, t) => {
      const a = M.sample(clip, t);
      ward(M, a, 1, WALL, 0, 0);
      // and the sword beside it or over it, not through it
      const S = new Shielded(0),
        out = (M.spare ??= new Float32Array(PARTS * 8)),
        how = { on: true, busy: clip === 'spear-thrust', wall: true, strokes: 0 };
      S.weapon(M, a, 9, out, 0, how);
      S.clear(M, a, 9, out, 0, { gear: 4, tall: true });
      return a;
    },
  }),
  lying = (name, clip) => ({ name, long: 1, pose: M => M.sample(clip, M.long(clip)) }),
  // Whoever lies there and is too far off for a body of their own goes one of these ways: how many there are of each.
  WAYS = 6,
  // what is like enough to how they lie for somebody far off
  AFAR = { fours: 'belly', folded: 'curled', elbow: 'belly', kneels: 'sits' },
  // and how long it takes to be dead: after that they lie as nobody else does
  STILL = 1.2,
  sores = ['belly', 'leg', 'arm', 'head', 'chest', 'arm'].map((part, i) => ({ part, side: i % 2 ? 1 : -1 })),
  CLIPS = [
    'idle-sword',
    'fighting-idle',
    'polearm-idle',
    'walk',
    'jog',
    'sprint',
    'polearm-run',
    'spear-thrust',
    'sword-regular-a',
    'two-handed-overhead-slam',
    'punch-cross',
    'hit-chest',
    // a pike held out
    { name: 'hedge', long: 2, pose: (M, t) => M.sample('spear-thrust', 0.22 + 0.05 * Math.sin(Math.PI * t)), lays: [0, 0.2, -1] }, // prettier-ignore
    behind('wall', 'idle-sword', 2.042),
    behind('wall-walks', 'walk', 1.625),
    behind('wall-strikes', 'spear-thrust', 1.333),
    lying('lies-front', 'death-b'),
    lying('lies-behind', 'death-a'),
    ...some('back', WAYS, { sores }),
    ...some('belly', WAYS, { sores, moves: 1 }),
    ...some('curled', WAYS, { sores }),
    ...some('curled', WAYS, { sores, behind: true }, 'round'),
    ...some('sits', WAYS, {
      sores: [
        { part: 'leg', side: 1 },
        { part: 'leg', side: -1 },
      ],
    }),
  ];
export class Battlefield {
  // near: how many may have bodies.
  // mat: what iron is drawn with, as Fight has it; only needed for a man in plate.
  constructor(people, battle, { near = 64, mat = null } = {}) {
    this.mat = mat;
    this.people = people;
    this.battle = battle;
    this.most = near;
    this.look = 0;
    battle.things = people.pieces.list;
    battle.blocks = people.blocks; // whoever is too far off for a body goes round houses as well
    battle.onDrop = (m, it, hit) => this.#drops(m, it, hit);
    // an arrow has come down on somebody who can be seen
    battle.onShot = (m, hit, o) => {
      const q = m.near && people.list.find(q => q.id === m.id),
        stops = hit.part === 'shield',
        weight = o.kind === 'dart' ? 1.5 : 0.9;
      if (!q) return false;
      const into = this.#sticks(q, m, hit, o),
        n = weight / 6;
      hit.arrow = true;
      // where it went in there is a small wound from now on, also when the arrow is out again
      if (!stops && into) people.brawls.marks(q, hit, { n, weight, blunt: false, by: null, off: null });
      else if (!stops) people.wounds.struck(m.p, hit, { n, weight, wear: Math.max(0, m.wear) });
      people.brawls.feel(q, hit, { weight, n: stops ? 0 : weight / 6, arrow: true });
      if (battle.struck(m, hit, { weight, arrow: true, kind: o.kind, by: o.by }).out)
        people.fray.delete(m.id);
      return true;
    };
    // he in the plate (plated.js) has met somebody who can be seen
    battle.onIron = (m, q, hit, how) => {
      const [a, b] = [m, q].map(k => people.list.find(o => o.id === k.id));
      if (!q.near || !a || !b) return false;
      people.brawls.meet(a, b, hit, { ...how, hurt: 0.17 * how.weight });
      return true;
    };
    battle.onDown = (m, hit, by) => {
      if (!m.body || m.held) return;
      if (hit?.flung) return this.#flung(m, hit);
      const way = wayDown({ hit, front: m.falls === 'front', yaw: m.yaw, thrust: !!hit?.arrow || !!armed(by?.gear ?? GEAR.none).pierces || by?.gear === GEAR.spear, weight: hit?.weight ?? 1, off: hit?.off, luck: (m.hand * 977) % 1 }); // prettier-ignore
      if (!way) return;
      m.lies = way.lies;
      m.ends = new Down(way, {
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        tall: people.list.find(o => o.id === m.id)?.tall,
      });
    };
    battle.onTrod = (m, n, part) => people.wounds.add(m.p, { head: 'head', chest: 'back', belly: 'belly', leg: Math.random() < 0.5 ? 'legL' : 'legR', arm: Math.random() < 0.5 ? 'armL' : 'armR' }[part] ?? 'back', n * 1.2); // prettier-ignore
    battle.onFalls = (m, x, z) => {
      const o = people.list.find(o => o.id === m.id);
      if (o) people.brawls?.floor(o, x, z);
    };
    for (const m of battle.men) {
      m.p.kit = m; // what they carry can change: people throw down their shields
      m.body = true;
      const was = people.wounds.tells(m.p);
      if (was) battle.seasoned(m, was);
    }
    if (battle.men.length > near) this.throng = Battlefield.throng(people);
    this.rescues = new Rescues(people, battle);
    people.shown = dt => this.rescues.write(dt);
  }
  // One for all battles of the same People.
  static throng(people) {
    const { uFolk, uFire, uBounce } = people.homes.U;
    return (people.throng ??= new Throng(people.stage, people.crowd.moves, CLIPS, {
      armed: true,
      uFolk,
      uFire,
      uBounce,
    }));
  }
  // Where exactly it went in, on the body as that stands now, and there it stays; or it glances off iron and lies on the ground.
  // Whether it went in.
  #sticks(q, m, hit, o) {
    const { stuck, crowd } = this.people,
      S = stuck && crowd.solid(m.id);
    if (!S) return;
    const { dx, dy, dz, part } = hit,
      kind = o.kind ?? 'shaft',
      t = S.line([hit.x - dx * 1.4, hit.y - dy * 1.4, hit.z - dz * 1.4], [hit.x + dx * 0.8, hit.y + dy * 0.8, hit.z + dz * 0.8]); // prettier-ignore
    // what the battle reckoned with stands a little differently from the body one sees: then somewhere on that, never at one fixed place
    const board = part === 'shield',
      p =
        t && (t.part === 'shield') === board && t.part !== 'blade'
          ? t
          : S.anywhere([dx, dy, dz], board && part);
    if (!p) return;
    const { x, y, z } = p;
    if (!board) Object.assign(hit, { part: p.part, side: p.side, low: p.low, bone: p.bone, cap: p.cap });
    Object.assign(hit, { x, y, z });
    const way = [dx, dy, dz],
      wear = Math.max(0, m.wear);
    const slid = hit.part !== 'shield' && rings(hit.part, wear) && Math.random() < 0.75;
    if (slid || !stuck.body(this.people, m.id, hit, { kind, way, wear, man: m })) // prettier-ignore
      stuck.lies({ x: x - dx * 0.7, z: z - dz * 0.7, y: this.people.land.up(x - dx * 0.7, z - dz * 0.7) }, Math.random() * 6.28, { kind }); // prettier-ignore
    return !slid;
  }
  // Those in the air are told to whoever draws them, and what has come down is theirs from then on.
  #flying() {
    const { stuck, land } = this.people,
      { volleys } = this.battle;
    if (!stuck) return;
    if (!this.air) stuck.air.add((this.air = put => { for (const o of volleys.list) put(o.x, o.y, o.z, o.vx, o.vy, o.vz, o.kind); })); // prettier-ignore
    for (const { kind = 'shaft', flat, x, y, z, yaw, vx, vy, vz } of volleys.fell.splice(0)) {
      if (flat) stuck.lies({ x, y, z }, yaw, { kind });
      else {
        const v = Math.hypot(vx, vy, vz);
        stuck.ground({ x, y: land.up(x, z), z }, [vx / v, vy / v, vz / v], { kind });
      }
    }
  }
  // What somebody has let go of falls where they are. Far off nobody sees it fly.
  #drops(m, it, hit) {
    const { people } = this,
      o = people.list.find(o => o.id === m.id);
    if (it.wear && !(o && m.near)) people.stuck?.sheds(people, m.id, null);
    if (!o || !m.near) return;
    const p = people.pieces.drop(o, it, [m.x, o.y + 1, m.z], [(hit?.dx ?? 0) * 2 + Math.random() - 0.5, 0.6 + Math.random(), (hit?.dz ?? 0) * 2 + Math.random() - 0.5]); // prettier-ignore
    // with a throwing spear in it nobody has any use for it
    const heavy = it.wear && people.stuck?.load(people, m.id) >= 0.5;
    p.broken = it.broken || heavy;
    p.keeps = heavy;
    if (it.wear) people.stuck?.sheds(people, m.id, p);
  }
  update(dt) {
    this.battle.update(dt);
    for (const m of this.battle.men) if (m.ends) this.#falls(m, dt);
    this.rescues.step(dt);
  }
  // lies: whoever died here stays lying in the world they are of, for those who come to see to them
  stop(lies = false) {
    if (lies)
      for (const m of this.battle.men)
        if (m.mode === 'dead' && m.body) this.people.lie(m.world, m.p, m.x, m.z, m.world.s.hour / 24, m.yaw);
    this.people.shown = null;
    for (const o of this.steel ?? []) this.people.stage.take(o.put);
    this.steel = null;
    this.people.stuck?.air.delete(this.air);
    this.throng?.begin();
    this.throng?.end();
  }
  // Those nearest to whoever looks, a few times a second; somebody who stands counts for more than somebody who lies there.
  #choose(eye) {
    const l = this.battle.men.filter(m => m.mode !== 'gone');
    for (const m of l)
      m.off = m.iron
        ? -1
        : Math.hypot(m.x - eye.x, m.z - eye.z) *
          (m.mode === 'dead' ? 1.8 : m.mode === 'hurt' && !m.led ? 1.3 : 1) *
          (m.body ? 0.9 : 1);
    l.sort((a, b) => a.off - b.off).forEach((m, i) => (m.body = i < this.most));
  }
  // Hands those with bodies to People (its `more`), and draws the rest.
  show(add) {
    const { people, battle, throng } = this,
      { fray, stage } = people;
    if (throng && (this.look -= 1) < 0) {
      this.look = 8;
      this.#choose(stage.eye);
    }
    this.#flying();
    throng?.begin();
    for (const m of battle.men) {
      const up =
        (m.mode === 'fight' || m.mode === 'flee') &&
        !m.takes &&
        !m.pulls &&
        !m.iron &&
        !m.held &&
        !m.hangs &&
        !m.ladder &&
        !m.beholds &&
        !this.#idles(m);
      const near = up && m.body;
      if (near && !m.near) {
        // a blow begun without a body has no movement to go on with
        m.blow = null;
        m.lands = 0;
      }
      m.near = near;
      m.points = m.post && m.gear === GEAR.pike ? this.#points(m) : undefined;
      if (!near && m.pain) ((m.pain = null), (m.flat = Math.min(m.flat ?? 0, 1.5)));
      if (m.near) fray.set(m.id, m);
      else fray.delete(m.id);
      if (m.mode === 'gone') continue;
      if (m.iron) this.#suited(m);
      const how = up ? null : this.#does(m);
      // nobody lies there with a shield up, or carries somebody with a sword in the hand
      m.p.kit = how?.boarded
        ? (m.handed ??= { gear: GEAR.none, wear: m.wear }) // the other hand is wanted, the shield stays on his arm
        : how?.bare
          ? (m.stripped ??= { gear: GEAR.none, wear: m.wear & ~BOARDS })
          : m;
      // while they change from a body to a picture of one, or back, they are both for a moment
      const over = !m.body,
        body = !over || throng?.lingers(m),
        w = body ? (throng?.bodied(m, over) ?? 0) : 1;
      if (body)
        add(m.world, m.p, {
          x: m.x,
          z: m.z,
          yaw: m.yaw,
          lift: m.lift || undefined,
          man: m,
          exact: true,
          armed: true,
          flips: m.flips ?? 0,
          ...how,
        });
      if (over || w > 0) this.#afar(m, up, w);
    }
    throng?.end();
  }
  // His suit, a piece for each part of him, and the sword.
  #suited(m) {
    const { iron } = m,
      { stage, crowd, land } = this.people,
      M = crowd.moves;
    if (!iron.pose || !this.mat) return;
    this.steel ??= [...Object.entries(suit()), ['sword', shape(LONG)]].map(([part, g]) => {
      const mesh = new THREE.Mesh(g, this.mat),
        at = { x: 0, y: 0, z: 0 };
      mesh.frustumCulled = false;
      mesh.scale.setScalar(iron.S);
      return { part, mesh, at, put: stage.put(mesh, at) };
    });
    const y = land.up(m.x, m.z),
      a = iron.pose,
      S = iron.S;
    M.write(a, (this.out ??= new Float32Array(128)), 0);
    for (const { part, mesh, at } of this.steel) {
      if (part === 'sword') {
        const { at: p, way, edge } = iron.blade,
          Y = unit(way),
          X = unit(add(edge, Y, -dot(edge, Y))),
          v = k => new THREE.Vector3(...k);
        Object.assign(at, { x: m.x + p[0], y: y + p[1], z: m.z + p[2] });
        mesh.quaternion.setFromRotationMatrix(TURN.makeBasis(v(X), v(Y), v(cross(X, Y))));
        continue;
      }
      const i = PART[part];
      Object.assign(at, {
        x: m.x + S * M.at[i * 3],
        y: y + S * M.at[i * 3 + 1],
        z: m.z + S * M.at[i * 3 + 2],
      });
      mesh.quaternion.set(...a.slice(3 + i * 4, 7 + i * 4)).normalize();
    }
  }
  // They go down in a way of their own, and lie where that ends.
  // Thrown, and nothing of theirs has any say in it until they lie there (tumble.js).
  #flung(m, hit) {
    const { people, battle } = this,
      o = people.list.find(o => o.id === m.id),
      pose = o && people.crowd.posed(m.id);
    if (!pose) return;
    const y0 = battle.up(m.x, m.z) + (m.lift ?? 0);
    m.ends = new Topples(pose, { x: m.x, z: m.z, yaw: m.yaw, tall: o.tall }, hit, { flung: hit.flung, tone: 0.12, who: m.hand, floor: (x, z) => battle.up(x, z) - y0, stops: people.blocks && ((x, y, z, was) => people.blocks.out(x, y + y0, z, was)) }); // prettier-ignore
    m.lift = 0;
  }
  #falls(m, dt) {
    const E = m.ends.update(dt);
    if (E.T && E.done) {
      m.lies = E.kind;
      m.falls = E.lies === 'belly' ? 'behind' : 'front';
      m.came = E.look.plays.made; // as they came down: the dead stay like that
    }
    m.x = E.x;
    m.z = E.z;
    if (!E.done && m.body && !m.led) return;
    m.ends = null;
    m.yaw = E.rests(this.battle.head(m) < 0);
    m.lay = m.mode === 'hurt';
    m.t = Math.max(m.t, FALLS);
    m.went = this.battle.t - STILL - 1;
  }
  // How far the life has gone out of somebody who has just died: all of it in a second and a half.
  #limp(m) {
    m.went ??= this.battle.t;
    if (!m.lay) return 1;
    return Math.min(1, (this.battle.t - m.went) / 1.5);
  }
  // What somebody does who lies there: their own way through what there is for it (medley.js), from where they are hurt, how they lie, how much life is left in
  // them, and how far they have dragged themselves.
  #mixes(m, limp) {
    const { battle } = this,
      M = (m.mixes ??= {}),
      dt = battle.t - (m.seen ?? battle.t);
    m.seen = battle.t;
    // halfway in turning over they are on their side
    M.kind = m.rolls ? 'curled' : limp ? (DROPS[m.lies] ?? m.lies) : m.lies;
    if (m.plight) Object.assign(M, m.plight.shows());
    const head = m.rolls ? (!!LIES[m.rolls.to].ahead === m.rolls.half ? -1 : 1) : battle.head(m);
    M.behind = M.kind === 'curled' && head > 0;
    M.sore = m.sore;
    M.weak = Math.max(0, Math.min(1, 1 - (m.health ?? 0) * 2.2 - (m.moves ? 0.2 : 0)));
    M.limp = limp;
    M.round = (M.round ?? m.hand * 7) + ((m.crawl ?? 0) * dt) / ROUND;
    const k = 1 - Math.exp(-dt * 3);
    M.moves = (M.moves ?? 0) + ((m.crawl && !limp ? 1 : 0) - (M.moves ?? 0)) * k;
    M.asks = (M.asks ?? 0) + ((m.asks && !limp ? 1 : 0) - (M.asks ?? 0)) * k;
    return M;
  }
  // One of those who fetch the wounded, with nobody to fetch and no enemy at hand: they stand about, or go where they mean to wait, like anybody.
  // A hedge of pikes: the first rank has the butt at the knee and the point at the height of a chest, those behind hold theirs level over the shoulders before them. None lies quite
  // as the next one does, and none keeps still.
  #points(m) {
    const t = this.battle.t,
      h = m.hand,
      row = m.post.row;
    return [
      0.16 * (h * 2 - 1) + 0.03 * Math.sin(t * 0.9 + h * 40),
      [0.3, 0.17, 0.1, 0.08][row] + 0.09 * (((h * 7.3) % 1) - 0.5) + 0.025 * Math.sin(t * 1.3 + h * 70),
      -1,
    ];
  }
  #idles(m) {
    if (m.mode !== 'fight') return false;
    // back out of the first row, for as long as nobody presses: they get their breath
    if (m.wall?.rests && m.post?.row && m.breath < 0.85 && !m.steps && !m.gives && !m.tug && !(m.flat > 0)) return Math.hypot(m.post.x - m.x, m.post.z - m.z) < 0.4; // prettier-ignore
    if (m.serves) return !!m.stands.v || Math.hypot(m.vx, m.vz) < 0.4;
    if (!m.aid) return false;
    const { battle } = this,
      you = battle.you();
    if (you && Math.hypot(you.x - m.x, you.z - m.z) < 5) return false;
    return !battle.men.some(
      q => q.side !== m.side && q.mode === 'fight' && !q.aid && Math.hypot(q.x - m.x, q.z - m.z) < 4,
    );
  }
  #does(m) {
    const made = m.iron?.pose ?? m.held?.pose ?? m.hangs?.pose;
    if (made)
      return {
        yaw: 0,
        plays: { made },
        fists: 3,
        ...(m.iron && { fit: (UNDER ??= under()), tall: m.iron.S }),
        bare: !m.iron,
        gear: GEAR.none,
      };
    if (m.held || m.hangs) return {};
    if (m.beholds) return m.beholds(); // they only look on (lookon.js)
    const mark = Math.floor(m.hand * 65000);
    if (m.pulls && m.mode === 'fight') return { ...m.pulls.look, bare: true, boarded: true };
    if (m.helps && m.mode === 'fight') return m.helps.looks?.[1] ?? runs(mark, { board: m.wear > 0 });
    if (m.ladder) return { climbs: { at: (m.k * m.ladder.long) / 0.33, tilt: m.tilt }, boarded: m.wear > 0, bare: true }; // prettier-ignore
    if (m.serves && m.mode === 'fight') return { bare: true, ...m.serves.looks?.(m) };
    if (!m.takes && m.mode === 'fight') return waits(mark, this.battle.t, m.aid ? {} : { tired: 1 });
    const { battle } = this,
      T = m.takes,
      bare = true,
      flips = m.flips ?? 0,
      cut = m.sore?.cut ? m.sore.side : 0;
    if (m.ends) return { ...m.ends.look, bare, cut };
    if (m.mode === 'dead') {
      m.went ??= battle.t;
      // whoever had lain there for a while stays as they were, only that it goes out of them
      if (m.came && m.mode === 'dead') return { bare, cut, plays: { made: m.came } };
      if (m.lay || battle.t - m.went > STILL)
        return { bare, cut, flips, mixes: this.#mixes(m, this.#limp(m)) };
      return {
        bare,
        down: true,
        dead: true,
        fall: m.falls,
        cut,
      };
    }
    if (m.mode === 'hurt') {
      if (m.up) return { bare, cut, leans: { side: 1, hurt: true }, lame: true };
      if (m.t < FALLS) return { bare, cut, down: true, fall: m.falls };
      m.lay = true;
      return { bare, cut, flips, mixes: this.#mixes(m, 0) };
    }
    // they have just lost heart with their hands still on somebody's spear: the next step sees to it
    if (!T) return m.pulls?.look ? { ...m.pulls.look, bare } : { bare };
    if (T.shown) return T.looks?.[0] ?? { bare: !(m.wear > 0) };
    // on the way there, or stepping round to where there is something to take hold of
    if (!T.there || (T.what !== 'ends' && !T.holds))
      return m.aid ? runs(mark, { board: m.wear > 0 }) : m.wear & WEAR.tall ? { ward: WALL } : {};
    if (T.what === 'ends') return { blow: (T.blow ??= { name: 'sword-attack', lands: 0.8, up: -0.6 }) };
    return { bare, ...(T.q.up ? { leans: { side: -1, hurt: false } } : { drags: {} }) };
  }
  // Somebody without a body: which clip, and how far into it.
  #afar(m, up, w) {
    const { people, battle } = this,
      { gear, wear } = m.p.kit,
      L =
        m.looks?.kit === m.p.kit && m.looks.wear === wear
          ? m.looks
          : (m.looks = { kit: m.p.kit, wear, o: people.look(m.world, m.p, { x: m.x, z: m.z, armed: true }) }),
      o = L.o,
      v = Math.hypot(m.vx, m.vz),
      t = battle.t + m.hand * 5;
    let clip,
      at = t;
    if (m.mode === 'dead') m.went ??= battle.t;
    if ((m.mode === 'dead' && !m.lay && battle.t - m.went < STILL) || (m.mode === 'hurt' && !(m.t > FALLS))) {
      clip = m.falls === 'behind' ? 'lies-behind' : 'lies-front';
    } else if (m.flat > 0) clip = 'lies-front';
    else if (m.mode === 'hurt' || m.mode === 'dead') {
      m.lay = true;
      // the dead stay in one moment of it
      const way = Math.floor(m.hand * 97) % WAYS;
      clip = m.up ? 'walk' : (m.lies === 'curled' && battle.head(m) > 0 ? 'round' : m.mode === 'dead' ? DROPS[m.lies] ?? m.lies : AFAR[m.lies] ?? m.lies) + way; // prettier-ignore
      at = m.up ? t * 0.6 : t * (0.7 + 0.5 * m.hand) + m.hand * 9;
      if (m.mode === 'dead') at = m.stopped ??= at;
    } else if (m.takes)
      clip = m.takes.there && m.takes.what !== 'ends' ? 'walk' : wear & WEAR.tall ? 'wall-walks' : 'walk';
    else if (up && m.lands > 0) {
      clip = m.post
        ? 'wall-strikes'
        : gear === GEAR.spear || gear === GEAR.pike
          ? 'spear-thrust'
          : gear === GEAR.sword
            ? 'sword-regular-a'
            : gear === GEAR.none
              ? 'punch-cross'
              : 'two-handed-overhead-slam';
      at =
        Math.max(
          0,
          { 'sword-regular-a': 0.27, 'punch-cross': 0.27, 'two-handed-overhead-slam': 0.7 }[clip] ?? 0.54,
        ) - m.lands;
      if (at < 0) at = 0;
    } else if (m.stung > 0) clip = 'hit-chest';
    else if (gear === GEAR.pike && m.post && v < 0.5) ((clip = 'hedge'), (at = t + m.hand * 2));
    else if (m.post && gear !== GEAR.pike) clip = v > 0.35 ? 'wall-walks' : 'wall';
    else if (v > 0.5)
      clip =
        v > 2.2
          ? gear === GEAR.spear || gear === GEAR.pike
            ? 'polearm-run'
            : v > 3.6
              ? 'sprint'
              : 'jog'
          : 'walk';
    else
      clip =
        gear === GEAR.spear || gear === GEAR.pike
          ? 'polearm-idle'
          : gear === GEAR.none
            ? 'fighting-idle'
            : 'idle-sword';
    this.throng.add(
      m.x,
      people.land.up(m.x, m.z) + (m.lift ?? 0),
      m.z,
      m.yaw,
      o.tall,
      clip,
      at,
      o.folk,
      o.tone,
      o.hood,
      (gear === GEAR.pike ? GEAR.spear : gear > 7 ? GEAR.tool : gear) + wear,
      o.fit ?? undefined,
      w,
    );
    this.throng.of(m).seen = this.throng.tick;
  }
}
