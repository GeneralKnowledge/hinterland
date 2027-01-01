// When it snows, how far down, and how long it lies. All of it follows from the day and the number of the world, so nobody has to save it.
// Two kinds: what lies on high mountains, a line that comes down in winter and goes up again; and single falls, a few in a winter, each reaching
// as far down as its cold does. Most of them only whiten the hills and the colder parts of the land; now and then one covers all of it. Then it melts,
// last where it is cold and in the shade.
//   snows(date, seed)     { high, line, deep, falling: 0..1, thaw: 0..1 }: above `high` it lies for good, above `line` from the last falls, if `deep` is 1
//   fallen(date, seed, x, z, y)  metres of it that have come down there and not melted yet, and whether it comes down now: { deep, falling: 0..1 }
//   chill(x, z)           how much colder a place is than its height says, in metres of height: about -90 to 90
//   lying(s, x, z, y)     0..1: how much lies there
//   SNOW, SNOW_V          the same for a shader, with ragged edges: snowOn(rel, y, up). uSnow: high, line, deep, whether there is any anywhere
import { hash, smooth, lerp } from './random.js';
import { YEAR } from './world.js';

const { sin, max, min, floor } = Math,
  NONE = 2000,
  known = new Map();
// The falls of one year: from when (in days of that year), for how long, how far down, and how long it lies.
export function falls(year, seed = 0) {
  const key = year + ' ' + seed;
  let l = known.get(key);
  if (l) return l;
  if (known.size > 40) known.clear();
  const h = (k, q) => hash(year * 31 + k, (seed % 9973) + q, 1750);
  l = Array.from({ length: 3 + floor(3 * h(0, 0)) }, (_, k) => {
    const from = YEAR * (0.72 + 0.27 * h(k, 1)),
      mid = 1 - Math.abs(from / YEAR - 0.87) / 0.15; // the middle of winter keeps it longest
    return {
      from,
      lasts: 0.3 + 0.55 * h(k, 2),
      line: h(k, 3) < 0.28 ? -170 : lerp(-60, 150, h(k, 4)),
      lies: 1 + 3.2 * h(k, 6) * (0.4 + 0.6 * mid),
    };
  });
  known.set(key, l);
  return l;
}
export function snows(date, seed = 0) {
  const year = floor(date / YEAR),
    day = date - year * YEAR,
    u = day / YEAR,
    s = {
      high: 900 - 460 * smooth(0.68, 0.8, u) + 460 * smooth(0.94, 1, u),
      line: NONE,
      deep: 0,
      falling: 0,
      thaw: 0,
      to: NONE,
    };
  for (const [l, now] of [
    [falls(year, seed), day],
    [falls(year - 1, seed), day + YEAR],
  ])
    for (const f of l) {
      const t = now - f.from,
        end = f.lasts + f.lies,
        gone = end + 1.6; // days it takes to melt
      if (t < 0 || t > gone) continue;
      const line = f.line + 650 * (1 - smooth(0, f.lasts * 0.7, t)) + 480 * smooth(end, gone, t);
      if (t < f.lasts) {
        s.falling = max(s.falling, smooth(0, 0.05, t) * (1 - smooth(f.lasts - 0.06, f.lasts, t)));
        s.to = min(s.to, f.line);
      }
      s.thaw = max(s.thaw, smooth(end, end + 0.3, t) * (1 - smooth(gone - 0.3, gone, t)));
      // Whatever reaches furthest down is what is seen: new snow never takes away the old.
      s.line = min(s.line, line);
      s.deep = 1;
    }
  return s;
}
export const chill = (x, z) =>
  45 * sin(x / 1730 + 2 * sin(z / 2900)) + 45 * sin(z / 1490 + 1.7 * sin(x / 2350 + 1));
export function fallen(date, seed, x, z, y) {
  const year = floor(date / YEAR),
    day = date - year * YEAR,
    at = y + chill(x, z),
    o = { deep: 0, falling: 0 };
  for (const [l, now] of [
    [falls(year, seed), day],
    [falls(year - 1, seed), day + YEAR],
  ])
    for (const f of l) {
      const t = now - f.from,
        end = f.lasts + f.lies;
      if (t < 0 || t > end + 1.6) continue;
      const here = smooth(f.line - 12, f.line + 26, at),
        line = f.line + 650 * (1 - smooth(0, f.lasts * 0.7, t)), // it does not lie at once (snows)
        lies = smooth(line - 12, line + 26, at);
      o.deep += lies * 0.95 * min(t, f.lasts) * (1 - smooth(end - 0.5, end + 1.6, t));
      if (t < f.lasts) o.falling = max(o.falling, here * smooth(0, 0.05, t) * (1 - smooth(f.lasts - 0.06, f.lasts, t))); // prettier-ignore
    }
  return o;
}
export const lying = (s, x, z, y) =>
  max(smooth(s.high, s.high + 260, y), s.deep * smooth(s.line - 12, s.line + 26, y + chill(x, z)));

const text = look => /* glsl */ `
uniform vec4 uSnow;const vec3 WHITE=vec3(.74,.79,.87);
float snowOn(vec2 rel,float y,float up){
  if(uSnow.w<=0.||up<.3||(y+100.<uSnow.x&&y+160.<uSnow.y))return 0.; // too low for any, however ragged the edge
  vec2 W=uCam.xz+rel,w=uCamMod+rel;
  float n=${look('w/16.')}.x*.55+${look('w/64.')}.y*.45-.5,c=45.*sin(W.x/1730.+2.*sin(W.y/2900.))+45.*sin(W.y/1490.+1.7*sin(W.x/2350.+1.));
  float a=smoothstep(uSnow.x,uSnow.x+260.,y+n*200.),b=uSnow.z*smoothstep(uSnow.y-12.,uSnow.y+26.,y+c+n*110.);
  a=max(a,b);return a<=0.?0.:a*smoothstep(.34,.66,up+n*.3)*(1.-sat(-clipTex(tA,rel).w*2.));
}
// The snow itself: soft heaps, ridges the wind has drawn across them, and close by its grain. Its colour, bluer in the hollows, and how it slopes there.
vec3 snowSkin(vec2 rel,float d,out vec2 slope){
  vec2 w=uCam.xz+rel,q=mat2(.8,.6,-.6,.8)*w;vec4 a=${look('w/17.')},b=${look('q/5.3')},r=${look('mat2(.95,.31,-.31,.95)*w*vec2(.83,.29)+a.x*.35')},g=${look('mat2(.6,.8,-.8,.6)*w*2.7')}; // each turned its own way, or the same patch would be seen over and over
  float near=1.-smoothstep(2.,11.,d),mid=1.-smoothstep(12.,60.,d),h=a.x*.42+mix(.5,b.y,.35+.65*mid)*.33+mix(.5,r.x,mid)*.25;
  slope=(a.zw-.5)*.9+(b.zw-.5)*mat2(.8,.6,-.6,.8)*.8*mid+(r.zw-.5)*vec2(1.5,.5)*mid*smoothstep(.35,.65,a.y+.2*(b.x-.5))+(g.zw-.5)*.4*near;
  return WHITE*mix(vec3(.50,.52,.56),vec3(.69,.675,.65),smoothstep(.30,.66,h))*(1.+(g.x-.5)*.24*near);
}`;
export const SNOW = text(at => `texture2D(tN,${at})`),
  SNOW_V = text(at => `textureLod(tN,${at},0.)`);
