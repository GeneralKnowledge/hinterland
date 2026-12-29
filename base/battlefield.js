// A battle (battle.js) as it is seen. The nearest have bodies: whoever stands is handed to People's fighting, whoever lies there, or carries somebody, gets
// the pose for it. The others are drawn by a Throng (crowd.js), and fight by the same rules without bodies.
import { GEAR, WEAR, Throng } from './crowd.js';
import { DRAGS, hurt, ward, crawls, curls, sits } from './moves.js';

const FALLS = 1.9, // seconds until somebody who was knocked down is only hurt
  BOARDS = WEAR.shield | WEAR.tall,
  WALL = { shield: true, through: true, tall: true, side: 0, high: 0 },
  // What is seen of those further off: behind a tall shield, and lying there.
  behind = (name, clip, long) => ({
    name,
    long,
    pose: (M, t) => {
      const a = M.sample(clip, t);
      ward(M, a, 1, WALL, 0, 0);
      return a;
    },
  }),
  lying = (name, clip) => ({ name, long: 1, pose: M => M.sample(clip, M.long(clip)) }),
  // turns: whether it goes round, or only stays as it is
  held = (name, f, how, long, turns) => ({
    name,
    long,
    pose: (M, t, out, o) => f(M, M.sample('idle-a', 0), 1, how, turns ? t / long : 0.2, out, o) ?? M.a,
  }),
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
    behind('wall', 'idle-sword', 2.042),
    behind('wall-walks', 'walk', 1.625),
    behind('wall-strikes', 'spear-thrust', 1.333),
    lying('lies-front', 'death-b'),
    lying('lies-behind', 'death-a'),
    {
      name: 'hurt',
      long: 2.4,
      pose: (M, t, out, o) => hurt(M, M.sample('idle-a', 0), 1, { face: 0 }, t / 2.4, out, o) ?? M.a,
    },
    held('crawls', crawls, { legs: 0 }, 2.4, 1),
    held('curled', curls, { head: 1 }, 2.4, 0),
    held('curled-front', curls, { head: -1 }, 2.4, 0),
    held('sits', sits, {}, 2.4, 0),
  ];
export class Battlefield {
  // near: how many may have bodies.
  constructor(people, battle, { near = 64 } = {}) {
    this.people = people;
    this.battle = battle;
    this.most = near;
    this.look = 0;
    for (const m of battle.men) {
      m.p.kit = m; // what they carry can change: people throw down their shields
      m.body = true;
    }
    if (battle.men.length > near) this.throng = Battlefield.throng(people);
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
  update(dt) {
    this.battle.update(dt);
  }
  stop() {
    this.throng?.begin();
    this.throng?.end();
  }
  // Those nearest to whoever looks, a few times a second; somebody who stands counts for more than somebody who lies there.
  #choose(eye) {
    const l = this.battle.men.filter(m => m.mode !== 'gone');
    for (const m of l)
      m.off =
        Math.hypot(m.x - eye.x, m.z - eye.z) *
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
    throng?.begin();
    for (const m of battle.men) {
      const up = (m.mode === 'fight' || m.mode === 'flee') && !m.takes;
      const near = up && m.body;
      if (near && !m.near) {
        // a blow begun without a body has no movement to go on with
        m.blow = null;
        m.lands = 0;
      }
      m.near = near;
      if (m.near) fray.set(m.id, m);
      else fray.delete(m.id);
      if (m.mode === 'gone') continue;
      const how = up ? null : this.#does(m);
      // nobody lies there with a shield up, or carries somebody with a sword in the hand
      m.p.kit = how?.bare ? (m.bare ??= { gear: GEAR.none, wear: m.wear & ~BOARDS }) : m;
      // while they change from a body to a picture of one, or back, they are both for a moment
      const over = !m.body,
        body = !over || throng?.lingers(m),
        w = body ? (throng?.bodied(m, over) ?? 0) : 1;
      if (body)
        add(m.world, m.p, {
          x: m.x,
          z: m.z,
          yaw: m.yaw,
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
  // How far the life has gone out of somebody who has just died: all of it in a second and a half.
  #limp(m) {
    m.went ??= this.battle.t;
    return Math.min(1, (m.rest ?? 0) + (this.battle.t - m.went) / 1.5);
  }
  #does(m) {
    const { battle } = this,
      T = m.takes,
      bare = true;
    if (m.mode === 'dead') {
      // whoever had lain there for a while stays as they were, only that it goes out of them
      if (m.lay && m.lies === 'belly')
        return { bare, crawls: { legs: 0, limp: this.#limp(m), at: m.last ?? 0 } };
      if (m.lay && m.lies === 'curled')
        return { bare, curls: { head: battle.head(m), limp: this.#limp(m), at: 0 } };
      return {
        bare,
        down: true,
        dead: true,
        fall: m.lay ? (battle.head(m) < 0 ? 'behind' : 'front') : m.falls,
        old: m.lay,
      };
    }
    if (m.mode === 'hurt') {
      if (m.up) return { bare, leans: { side: 1, hurt: true }, lame: true };
      if (m.t < FALLS) return { bare, down: true, fall: m.falls };
      m.lay = true;
      if (m.rolls) {
        const head = (m.rolls.to === 'belly') === m.rolls.half ? -1 : 1;
        return { bare, curls: { head, front: -head, rolls: true, limp: 0.3 } };
      }
      if (m.lies === 'belly') {
        // still, with the head down, or pulling themselves along
        m.pulls = (m.pulls ?? 0) + ((m.crawl ?? 0) * (battle.t - (m.seen ?? battle.t))) / DRAGS;
        m.seen = battle.t;
        m.rest = (m.rest ?? 0) + ((m.crawl ? 0 : 0.7) - (m.rest ?? 0)) * 0.05;
        m.last = m.pulls;
        return { bare, crawls: { legs: m.legs, limp: m.rest, at: m.pulls } };
      }
      if (m.lies === 'curled') return { bare, curls: { head: battle.head(m) } };
      if (m.lies === 'sits') return { bare, sits: {} };
      m.asking = (m.asking ?? 0) + ((m.asks ? 1 : 0) - (m.asking ?? 0)) * 0.08;
      return { bare, hurt: { face: m.wound === 'head' || m.wound === 'neck' ? 1 : 0, asks: m.asking } };
    }
    if (!T.there) return m.wear & WEAR.tall ? { ward: WALL } : {};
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
    if (m.mode === 'dead' || (m.mode === 'hurt' && !(m.t > FALLS))) {
      clip = (m.lies ? battle.head(m) < 0 : m.falls === 'behind') ? 'lies-behind' : 'lies-front';
      m.lay = true;
    } else if (m.mode === 'hurt') {
      m.lay = true;
      clip = m.up
        ? 'walk'
        : ({ belly: 'crawls', sits: 'sits', curled: battle.head(m) < 0 ? 'curled-front' : 'curled' }[
            m.lies
          ] ?? 'hurt');
      at = m.up ? t * 0.6 : m.crawl ? t : m.hand * 9 + 0.12 * Math.sin(t);
    } else if (m.takes)
      clip = m.takes.there && m.takes.what !== 'ends' ? 'walk' : wear & WEAR.tall ? 'wall-walks' : 'walk';
    else if (up && m.lands > 0) {
      clip = m.post
        ? 'wall-strikes'
        : gear === GEAR.spear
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
    else if (m.post) clip = v > 0.35 ? 'wall-walks' : 'wall';
    else if (v > 0.5)
      clip = v > 2.2 ? (gear === GEAR.spear ? 'polearm-run' : v > 3.6 ? 'sprint' : 'jog') : 'walk';
    else clip = gear === GEAR.spear ? 'polearm-idle' : gear === GEAR.none ? 'fighting-idle' : 'idle-sword';
    this.throng.add(
      m.x,
      people.land.up(m.x, m.z),
      m.z,
      m.yaw,
      o.tall,
      clip,
      at,
      o.folk,
      o.tone,
      o.hood,
      gear + wear,
      o.fit ?? undefined,
      w,
    );
    this.throng.of(m).seen = this.throng.tick;
  }
}
