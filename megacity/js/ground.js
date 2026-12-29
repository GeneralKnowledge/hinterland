// The ground of both towns for every year at once: which of it is paved, which trodden bare, and since when, and the fields round about until houses
// stand on them. It is painted once; after that a year is one number (uYearNow), so one can run through the centuries without painting anything again.
import * as THREE from 'base/vendor/three.module.min.js';
import { sandV } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { hash, noise } from 'base/random.js';
import { beside } from 'base/townplan.js';
import { EAST, SOUTH } from './land.js';
import { within } from './edge.js';

const { max, min, floor, round, hypot, abs, PI } = Math;
export const HIGH = matchMedia?.('(pointer:coarse)').matches ? 1024 : 2048,
  LOW = round((HIGH * SOUTH) / EAST);
const K = (2 * EAST) / HIGH, // metres to a dot
  WIDE = 8, // metres from nothing to all
  NEVER = 255,
  stamp = y => min(250, max(0, round(y / 2)));

// Yields now and then, for whoever does this while somebody waits.
export function* paint(past) {
  const N = HIGH * LOW,
    edge = new Uint8Array(N * 2),
    year = new Uint8Array(N * 2).fill(NEVER),
    grand = new Uint8Array(N * 2), // what whoever rules had laid in cut stone: how far inside its edge, and since when
    dress = (x, z, e, y) => {
      const u = floor((x + EAST) / K),
        v = floor((z + SOUTH) / K),
        k = (v * HIGH + u) * 2,
        c = round(min(1, max(0, 0.5 + e / WIDE)) * 255);
      if (u < 0 || v < 0 || u >= HIGH || v >= LOW) return;
      const t = stamp(y + 2);
      if (c > 134 && grand[k] > 134) ((grand[k] = max(c, grand[k])), (grand[k + 1] = min(t, grand[k + 1])));
      else if (c > grand[k]) ((grand[k] = c), (grand[k + 1] = t));
    },
    px = (x, z, ch, e, y) => {
      if (ch === 2) return dress(x, z, e, y);
      const u = floor((x + EAST) / K),
        v = floor((z + SOUTH) / K);
      if (u < 0 || v < 0 || u >= HIGH || v >= LOW) return;
      const k = (v * HIGH + u) * 2 + ch,
        n = min(255, max(0, round((0.5 + e / WIDE) * 255))),
        t = stamp(y);
      if (year[k] === NEVER) ((edge[k] = n), (year[k] = t));
      else if (t < year[k] ? n > 120 || n > edge[k] : n > edge[k] && edge[k] < 134)
        ((edge[k] = n), (year[k] = t));
    },
    line = (pts, half, ch, y) => {
      const R = half + 1.6;
      for (let j = 1; j < pts.length; j++) {
        const [ax, az] = pts[j - 1],
          [bx, bz] = pts[j],
          dx = bx - ax,
          dz = bz - az,
          ll = dx * dx + dz * dz || 1e-9,
          when = y.call ? y((ax + bx) / 2, (az + bz) / 2) : y;
        if (when === null) continue;
        for (let x = (floor((min(ax, bx) - R) / K) + 0.5) * K; x <= max(ax, bx) + R; x += K)
          for (let z = (floor((min(az, bz) - R) / K) + 0.5) * K; z <= max(az, bz) + R; z += K) {
            const t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / ll)),
              e = half - hypot(x - ax - dx * t, z - az - dz * t);
            if (e > -1.6) px(x, z, ch, e, when);
          }
      }
    },
    piece = (out, ch, more, y) => {
      const xs = out.map(p => p[0]),
        zs = out.map(p => p[1]);
      line([...out, out[0]], more, ch, y);
      for (let x = (floor(min(...xs) / K) + 0.5) * K; x < max(...xs); x += K)
        for (let z = (floor(min(...zs) / K) + 0.5) * K; z < max(...zs); z += K)
          if (within(out, x, z)) px(x, z, ch, 1.4 + more, y);
    };
  // a way is paved some time after there are enough houses beside it for somebody to pay for stones, and where they have the means. The road through the
  // town is everybody's; the back ways, where nobody of worth ever sets foot, stay earth for good
  const paved = w => (x, z) => {
    const l = [...past.lots.at(x, z, 15)].map(p => p.born).sort((a, b) => a - b);
    if (l.length < 6) return null;
    const rich = [...past.lots.at(x, z, 15)].filter(p => p.means > { road: 0.2, street: 0.36, lane: 0.46 }[w.kind]).map(p => p.born).sort((a, b) => a - b); // prettier-ignore
    const need = max(3, l.length * { road: 0.12, street: 0.3, lane: 0.42 }[w.kind]);
    return rich.length < need ? null : max(w.born, l[5], rich[floor(need) - 1]) + { road: 25, street: 30, lane: 40 }[w.kind]; // prettier-ignore
  };
  let n = 0;
  for (const w of past.ways) if (w.why === 'grand') line(w.pts, w.half + 0.4, 2, w.born);
  for (const p of past.places) {
    if (p.kind === 'forecourt') {
      piece(p.out, 2, 0.4, p.born);
      for (const s of past.places)
        if (s.kind === 'seat' && s.town === p.town) piece(s.ground, 2, 1.5, p.born);
    }
    if (p.kind === 'cathedral' || p.kind === 'exchange') piece(p.ground, 2, 4, p.born + 12);
    // a market gets the same stones when the wide street arrives there
    if (p.kind !== 'market') continue;
    const y = min(...past.ways.filter(w => w.why === 'grand' && beside(w.pts, p.x, p.z)[0] < p.R + 8).map(w => w.born)); // prettier-ignore
    if (y < 1e9) piece(p.out, 2, 0.3, max(y, p.born));
  }
  for (const w of past.ways) {
    if (w.kind !== 'alley')
      line(w.pts, w.half + { road: 0.25, street: 0.15, lane: -0.3 }[w.kind], 0, paved(w));
    line(w.pts, w.half + 0.6, 1, w.born);
    if (++n % 120 === 0) yield;
  }
  for (const p of past.places) {
    if (p.kind === 'market') piece(p.out, 0, 0.3, p.born + 40);
    piece(p.ground, 1, 0.6, p.born);
    if (['seat', 'cathedral', 'exchange', 'guildhall'].includes(p.kind) || p.rank === 3) piece(p.ground, 0, 0.8, p.born + 3); // prettier-ignore
  }
  yield;
  for (const p of past.plots) {
    piece(p.out, 1, 0.7, p.born);
    if (++n % 700 === 0) yield;
  }
  yield;
  // behind a wall there is no meadow left: whatever lies between two houses is walked on, but for a green corner here and there
  const seen = new Map();
  for (const h of past.houses) {
    const key = `${round(h.mid[0] / 2)},${round(h.mid[1] / 2)}`,
      ring = past.rings.reduce((y, r) => (r.done !== null && r.done < y && within(r.L.line, ...h.mid) ? r.done : y), 1e9); // prettier-ignore
    if (ring > 1e8 || hash(round(h.mid[0]), round(h.mid[1]), 4207) < 0.1) continue;
    const y = max(h.born, ring) + 4;
    if (seen.get(key) <= y) continue;
    seen.set(key, y);
    piece(h.out, 1, 3, y);
    if (++n % 500 === 0) yield;
  }
  yield;
  // the fields: how their furrows run, what is on them, and from when on somebody ploughs so far out
  const S = 2.5,
    FW = round((2 * EAST) / S),
    FH = round((2 * SOUTH) / S),
    field = new Uint8Array(FW * FH * 4),
    hedge = new Uint8Array(FW * FH), // the same distance to its edge again, to be read smoothly
    size = past.count.map(c => c[0] + c[1]),
    roads = past.ways.filter(w => w.kind === 'road' && w.born < 3),
    since = new Map(),
    // A piece is cleared all at once, the easiest first: near a town or a road there, not steep, not wet, and some are never worth it
    first = ({ id, c: [x, z] }) => {
      const home = min(...past.towns.map(t => hypot(t.first[0] - x, t.first[1] - z))),
        road = min(...roads.map(w => beside(w.pts, x, z)[0])),
        e = 25,
        dy = hypot(past.y(x + e, z) - past.y(x - e, z), past.y(x, z + e) - past.y(x, z - e)) / (2 * e),
        d = 0.62 * home + 0.75 * road + 700 * max(0, dy - 0.03) + 210 * (hash(id, 3, 4201) - 0.4) + 70 * noise(x / 190, z / 190, 4202); // prettier-ignore
      if (d > 520) return NEVER;
      const y = d < 130 ? 0 : size.findIndex(n => n * 1.4 > ((d - 80) / 13) ** 2);
      return y < 0 ? NEVER : stamp(y);
    };
  for (let j = 0; j < FH; j++) {
    for (let i = 0; i < FW; i++) {
      const x = (i + 0.5) * S - EAST,
        z = (j + 0.5) * S - SOUTH,
        k = (j * FW + i) * 4,
        f = past.land.field(x, z),
        wet = past.land.wet(x, z),
        dy = hypot(past.y(x + 5, z) - past.y(x - 5, z), past.y(x, z + 5) - past.y(x, z - 5)) / 10,
        h = hash(f.id, 1, 4201);
      let from = NEVER;
      if (wet > 14 && dy < 0.2 && h > 0.1 && abs(x) < EAST - 20 && abs(z) < SOUTH - 20) {
        if (!since.has(f.id)) since.set(f.id, first(f));
        from = since.get(f.id);
      }
      field[k] = round(((((f.turn % PI) + PI) % PI) / PI) * 255);
      field[k + 1] = round(hash(f.id, 2, 4201) * 255);
      field[k + 2] = min(255, max(0, round(f.edge * 25)));
      hedge[k / 4] = field[k + 2];
      field[k + 3] = from;
    }
    if (j % 90 === 0) yield;
  }
  // the year from which a town has the ground: nobody ploughs between houses
  const town = new Uint8Array(FW * FH).fill(NEVER),
    take = (x, z, R, y) => {
      const t = stamp(y);
      for (let j = max(0, floor((z + SOUTH - R) / S)); j <= min(FH - 1, (z + SOUTH + R) / S); j++)
        for (let i = max(0, floor((x + EAST - R) / S)); i <= min(FW - 1, (x + EAST + R) / S); i++)
          if (town[j * FW + i] > t && hypot((i + 0.5) * S - EAST - x, (j + 0.5) * S - SOUTH - z) < R)
            town[j * FW + i] = t;
    };
  for (const h of past.houses) take(h.mid[0], h.mid[1], h.hut ? 13 : 19, h.born);
  for (const p of past.places) take(p.x, p.z, hypot(p.wide ?? 10, p.deep ?? 10) / 2 + 9, p.born);
  yield;
  const tex = (d, w, h, format, filter) => {
    const t = new THREE.DataTexture(d, w, h, format, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = filter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };
  return {
    tPave: { value: tex(edge, HIGH, LOW, THREE.RGFormat, THREE.LinearFilter) },
    tSince: { value: tex(year, HIGH, LOW, THREE.RGFormat, THREE.NearestFilter) },
    tGrand: { value: tex(grand, HIGH, LOW, THREE.RGFormat, THREE.LinearFilter) },
    tField: { value: tex(field, FW, FH, THREE.RGBAFormat, THREE.NearestFilter) },
    tHedge: { value: tex(hedge, FW, FH, THREE.RedFormat, THREE.LinearFilter) },
    tTown: { value: tex(town, FW, FH, THREE.RedFormat, THREE.NearestFilter) },
    uYearNow: { value: 0 },
    tTread: { value: tex(new Uint8Array(4), 2, 2, THREE.RedFormat, THREE.LinearFilter) },
    uTread: { value: new THREE.Vector4(0, 0, 0, 0) }, // where that lies, and one over how wide
    uWorn: { value: 0 },
  };
}
const change = (s, ...p) => {
  for (const [a, b] of p) {
    if (!s.includes(a)) throw Error(`the ground shader has changed: ${a}`);
    s = s.replace(a, () => b);
  }
  return s;
};
// Stones as in Hinterland's streets (hinterland/js/shade.js); fields before there were streets.
const PAVED = /* glsl */ `
uniform sampler2D tPave,tSince,tField,tHedge,tTown,tTread,tGrand;uniform float uYearNow;uniform vec4 uTread;uniform float uWorn;
float pave(vec2 rel,float d,inout vec3 alb,inout vec2 bump,inout float cover,inout float pool){
  vec2 q=rel+uCam.xz,at=q/vec2(${(2 * EAST).toFixed(1)},${(2 * SOUTH).toFixed(1)})+.5;if(any(lessThan(at,vec2(.001)))||any(greaterThan(at,vec2(.999))))return 0.;
  vec2 w=uCamMod+rel;vec4 b=texture2D(tN,w/4.),f=texture2D(tN,w*.75),g=texture2D(tN,w/32.);float near=1.-smoothstep(22.,80.,d);
  vec2 since=texture2D(tSince,at+(b.zw-.5)*.0012+(f.zw-.5)*.0004).xy*255.*2.,m=texture2D(tPave,at).xy;if(since.x>uYearNow||since.x>505.)m.x=0.;m.x-=.14*(1.-clamp((uYearNow-since.x)/40.,0.,1.));if(since.y>uYearNow||since.y>505.)m.y=0.;
  float bare=smoothstep(.40,.60,m.y+(b.y-.5)*.16+(g.x-.5)*.1),trod=0.;
  if(uWorn>0.){vec2 u=(q-uTread.xy)*uTread.zw;if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))trod=texture2D(tTread,u+(b.zw-.5)*.9*uTread.zw).x*uWorn;}
  bare=max(bare,smoothstep(.10,.30,trod+(b.x-.5)*.16+(f.x-.5)*.08));
  vec4 F=texture2D(tField,at+(b.zw-.5)*.0012);
  if(F.a*510.<=uYearNow&&F.a<.99&&texture2D(tTown,at+(b.zw-.5)*.004).x*510.>uYearNow){float a=F.r*3.14159265,s=texture2D(tHedge,at+(b.zw-.5)*.0008).x*255./25.,in1=smoothstep(1.2,2.4,s+(b.x-.5)*1.2)*(1.-bare);
    float across=dot(q,vec2(-sin(a),cos(a))),h=F.g,row=1.-smoothstep(40.,170.,d),ridge=.5+.5*sin(across*(h<.3?5.2:3.1)+b.x*1.4),strip=floor(across/9.+h*7.);h=fract(h+.37*hash12(vec2(strip,floor(F.g*255.))));
    vec3 e=vec3(.098,.070,.044)*(.75+.5*f.x),crop=h<.34?vec3(.300,.225,.080):h<.60?vec3(.085,.130,.034):h<.80?vec3(.180,.170,.058):e*1.15;crop*=.78+.44*b.x;
    vec3 c=mix(crop,mix(e,crop,smoothstep(.2,.65,ridge+(f.x-.5)*.5)),row*.8);alb=mix(alb,c,in1*mix(.9,.6,smoothstep(150.,900.,d)));cover*=1.-in1*.85;bump=mix(bump,bump+vec2(-sin(a),cos(a))*cos(across*3.1+b.x*1.4)*.35*row,in1);}
  // cut stone, laid in rows by whoever rules: no earth comes through, and it is swept
  vec2 G=texture2D(tGrand,at).xy;float reg=G.y*510.<=uYearNow&&G.x>0.?smoothstep(.0,.06,G.x-.5+(f.x-.5)*.02):0.;
  if(reg>0.){vec2 r=mat2(.6,.8,-.8,.6)*w;float R=floor(r.y/.8),A=r.x/1.2+.5*mod(R,2.),H=hash12(vec2(R,floor(A)));vec2 uv=vec2(fract(A),fract(r.y/.8)),e=min(uv,1.-uv)*vec2(1.2,.8);
    float J=smoothstep(.006,.022+d*.0012,min(e.x,e.y)),kerb=1.-smoothstep(.0,.05,abs(G.x-.555));
    vec3 c=mix(vec3(.30,.285,.255),vec3(.40,.375,.330),H)*(.80+.30*f.x)*(.86+.28*b.x)*.62;c=mix(c,c*1.18,kerb);c*=mix(.62,1.,mix(1.,J,near));
    alb=mix(alb,c,reg);cover*=1.-reg;bump=mix(bump,((f.zw-.5)*.35+(vec2(H,fract(H*57.))-.5)*.05)*near,reg);if(reg>.98)return 1.;}
  if(m.x+m.y<.02&&trod<.02)return reg;
  // trodden earth: paler and dusty at the sides, dark and beaten where most go, and there the rain stands in it
  float mud=smoothstep(.25,.75,trod+(b.x-.5)*.3),edge0=(m.x-.5)*8.+(b.z-.5)*.7+(f.w-.5)*.3;
  vec3 earth=mix(vec3(.150,.112,.074),vec3(.086,.060,.040),mud)*(.55+.9*f.x)*(.75+.5*b.x);alb=mix(alb,earth,bare*.96);cover*=1.-bare*.92;bump=mix(bump,(f.zw-.5)*1.1*near+(b.zw-.5)*.9,bare);
  if(edge0<.3&&near>0.){float low=g.y*.38+texture2D(tN,w/5.3).x*.62+(b.y-.5)*.12,p=smoothstep(.655,.68,low+.03*mud)*bare*smoothstep(.22,.42,trod)*near;
    alb*=1.-.45*smoothstep(.57,.66,low+.03*mud)*bare*near;alb=mix(alb,vec3(.030,.026,.020),p);bump*=1.-p*.985;pool=p*smoothstep(.3,-.1,edge0);}
  if(reg>0.)return max(reg,bare);
  if(edge0<-.2)return bare;
  q=w+(g.zw-.5)*3.+(b.zw-.5)*.30;q=mat2(.82,.57,-.57,.82)*q;
  float row=floor(q.y/.62),a=q.x/(1.05+.5*hash12(vec2(row,3.)))+hash12(vec2(row,7.)),h=hash12(vec2(row,floor(a))),h2=fract(h*57.3);
  vec2 uv=vec2(fract(a),fract(q.y/.62)),e=min(uv,1.-uv)*vec2(1.3,.62),k=1.-smoothstep(vec2(0.),vec2(.085+.05*h2),e);
  float gap=.012+.014*h2+d*.0012,edge=.05-length(max(.05-e,0.)),stands=smoothstep(gap*.4,gap+.03,edge),lies=smoothstep(.47,.70,texture2D(tN,w/16.).x*.6+b.y*.4)*1.5+.10+.25*(f.x-.5)-.18*(h-.5)+.9*(1.-smoothstep(.0,1.1,edge0));
  float on=mix(smoothstep(.75,.30,lies),smoothstep(-.10,.10,stands-lies),near)*smoothstep(-.05,.25,edge0);
  vec3 stone=mix(vec3(.225,.205,.180),vec3(.345,.310,.260),h)*mix(vec3(1.),vec3(.88,.96,1.08),h2*.6)*(.66+.68*f.x)*(.72+.56*b.x)*.50;
  vec2 lean=k*k*sign(uv-.5)*.95+(vec2(h2,fract(h*91.7))-.5)*.16;lean=(lean*mat2(.82,.57,-.57,.82)+(f.zw-.5)*.75+(b.zw-.5)*.35)*near;
  alb=mix(alb*mix(1.,.62,near*(1.-stands)*(1.-smoothstep(.5,1.2,lies))),stone,on);bump=mix(bump,lean,on);cover*=1.-on;
  return max(on,bare);
}`,
  LEANS = '  n=normalize(mix(normalize(n+vec3(bump.x,0.,bump.y)),nr,',
  LIT = '  vec3 L=uLight;float nl=dot(n,L)',
  BOUNCE = 'vec3(.045,.060,.020)', // what grass throws back; earth and stone do not
  SEEN = '  gl_FragColor=vec4(film(air(c,vP)),1.);';
export const ground = {
  v: sandV,
  f: change(
    turfF,
    ['void main(){', `${PAVED}\nvoid main(){`],
    [LEANS, `  float pool=0.,laid=pave(rel,d,alb,bump,cover,pool);\n${LEANS}`],
    [LIT, `  cover=max(cover,laid);\n${LIT}`],
    [BOUNCE, `mix(${BOUNCE},vec3(.056,.049,.040),laid)`],
    [
      SEEN,
      `  if(pool>0.)c=mix(c,skyAt(reflect(-V,n))*vec3(.42,.40,.37),pool*(.12+.70*pow(1.-sat(dot(n,V)),3.)));\n${SEEN}`,
    ],
  ),
};
// Whether that ground is trodden, ploughed or built on that year: grass and trees ask.
export function asker(past, U) {
  const { tPave: E, tSince: S, tField: F } = U,
    e = E.value.image.data,
    s = S.value.image.data,
    f = F.value.image;
  const at = (x, z) => {
    const u = floor((x + EAST) / K),
      v = floor((z + SOUTH) / K);
    if (u < 0 || v < 0 || u >= HIGH || v >= LOW) return [1e9, 1e9, 0];
    const k = (v * HIGH + u) * 2,
      bare = s[k + 1] !== NEVER && e[k + 1] > 120 ? s[k + 1] * 2 : 1e9;
    const i = floor(((x + EAST) / (2 * EAST)) * f.width),
      j = floor(((z + SOUTH) / (2 * SOUTH)) * f.height),
      q = (j * f.width + i) * 4;
    return [bare, f.data[q + 3] !== NEVER ? f.data[q + 3] * 2 : 1e9, f.data[q + 2] / 25];
  };
  const ask = (x, z, y) => {
    const [bare, dug, edge] = at(x, z);
    return bare <= y ? 'bare' : dug <= y ? (edge > 2.2 ? 'field' : 'edge') : 'wild';
  };
  // Since when it is of no use to a tree. itself: the very place it stands, where a plough would go
  ask.since = (x, z, itself) => {
    const [bare, dug, edge] = at(x, z);
    return itself && edge > 2.2 && (round(x * 7) + round(z * 7)) % 23 ? min(bare, dug) : bare;
  };
  return ask;
}
// Where people walk that year (treads.js), for the shader above.
export function trodden(U, t) {
  U.tTread.value.dispose();
  const T = (U.tTread.value = new THREE.DataTexture(
    t.wear,
    t.W,
    t.H,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  ));
  T.minFilter = T.magFilter = THREE.LinearFilter;
  T.unpackAlignment = 1;
  T.needsUpdate = true;
  U.uTread.value.set(t.x0, t.z0, 1 / t.W, 1 / t.H);
}
