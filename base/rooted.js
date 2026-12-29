// Which places of a tile really have a plant (plants.js, Cover). Only the shader knows how thick each kind stands somewhere, so the graphics
// card is asked with that same shader: every place of some tiles becomes one dot of a small picture, lit where something grows, and the
// picture is read back without anybody waiting for it. Until the answer is there, all places are drawn, and those without a plant hide themselves.
//   new Rooted(cover)   of(i, j, d, per): its places [k...] or null   sift(...): those worth drawing from here
//   asker(stage)        asks for all kinds of one stage, once a frame
import * as THREE from 'base/vendor/three.module.min.js';
const WIDE = 256,
  HIGH = 64,
  ROOM = WIDE * HIGH, // so many places in one question
  TILES = 512,
  AGAIN = 90, // frames until a tile is asked about again: snow, roads and fields change the ground
  KEEP = 1500; // so many tiles are remembered for one kind
const keyOf = (i, j) => (i & 65535) * 65536 + (j & 65535);
export class Rooted {
  constructor(cover, uniforms) {
    this.cover = cover;
    this.own = Object.entries(uniforms);
    this.tiles = new Map();
    this.wish = []; // the tiles seen this frame that want asking: [i, j, d]
    this.said = null;
    this.version = 0; // goes up whenever an answer comes in
  }
  // d: how far off the tile is. What the ground is like is known less finely there, so a tile that has come nearer is asked about once more.
  of(i, j, d, per, frame) {
    const t = this.tiles.get(keyOf(i, j));
    if (t) t.seen = frame;
    const known = t && t.per >= per;
    if (!known) this.wish.unshift([i, j, d]);
    else if (frame > t.until || Math.abs(d - t.d) > 3 + t.d * 0.25) this.wish.push([i, j, d]);
    return known ? t : null;
  }
  // Whether anything the kind depends on is no longer as it was: the flowers of the month, the corn, which field is the nearest.
  changed({ eye, U }) {
    const now = [];
    for (const [name, u] of [...this.own, ['uFloor', U.uFloor]]) {
      const v = u?.value;
      if (v === undefined || v?.isTexture) continue;
      const at = name === 'uFieldA' ? [eye.x, eye.z] : [0, 0]; // told from the eye: where on the map does it lie
      for (const x of Array.isArray(v) ? v : [v])
        if (typeof x === 'number') now.push(x);
        else if (x?.isVector4 || x?.isVector3 || x?.isVector2)
          now.push(x.x + at[0], x.y + at[1], x.z ?? 0, x.w ?? 0);
    }
    const { said } = this;
    if (said?.length === now.length && now.every((x, k) => Math.abs(x - said[k]) < 0.01)) return false;
    this.said = now;
    return !!said;
  }
  forget() {
    this.tiles.clear();
    this.version++;
  }
  // An answer: four numbers for each place, where in the tile it is, how early it thins out, and whether anything grows there.
  learn(i, j, d, per, px, from, frame) {
    const k = [];
    for (let n = 0; n < per; n++) if (px[(from + n) * 4 + 3]) k.push(n);
    const at = new Uint8Array(k.length * 3);
    k.forEach((n, o) => at.set(px.subarray((from + n) * 4, (from + n) * 4 + 3), o * 3));
    const key = keyOf(i, j),
      was = this.tiles.get(key);
    const same = was && was.per === per && was.k.length === k.length && k.every((n, o) => was.k[o] === n);
    this.tiles.set(key, {
      k: Uint16Array.from(k),
      at,
      per,
      d,
      seen: frame,
      until: frame + AGAIN + ((i * 31 + j * 17) & 31),
    });
    if (!same) this.version++;
    if (this.tiles.size > KEEP)
      for (const [q, t] of this.tiles) if (frame - t.seen > 300) this.tiles.delete(q);
  }
}
const ASKERS = new WeakMap();
export function asker(stage) {
  let a = ASKERS.get(stage);
  if (!a) {
    ASKERS.set(stage, (a = new Asker(stage)));
    stage.ready.push(() => a.ask());
  }
  return a;
}
class Asker {
  constructor(stage) {
    this.stage = stage;
    this.all = [];
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.px = new Uint8Array(ROOM * 4);
    this.turn = 0;
    this.busy = false;
    this.off = false;
  }
  add(cover) {
    const g = new THREE.InstancedBufferGeometry(),
      data = new Float32Array(TILES * 4),
      tex = new THREE.DataTexture(data, TILES, 1, THREE.RGBAFormat, THREE.FloatType);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    const dots = new THREE.Points(g, cover.mesh.material);
    dots.frustumCulled = false;
    dots.visible = false;
    this.scene.add(dots);
    this.all.push({ cover, g, data, tex, dots });
  }
  ask() {
    const { stage, all, px } = this;
    for (const { cover } of all) if (cover.mesh.visible && cover.rooted.changed(stage)) cover.rooted.forget();
    if (this.busy || this.off) {
      for (const { cover } of all) cover.rooted.wish.length = 0;
      return;
    }
    const { eye, frame } = stage,
      list = [];
    let from = 0;
    for (let n = 0; n < all.length; n++) {
      const a = all[(this.turn + n) % all.length],
        { rooted, per, amount, cell, u } = a.cover,
        many = Math.max(1, Math.round(per * amount));
      let k = 0;
      for (const [i, j, d] of rooted.wish) {
        if (k >= TILES || from + (k + 1) * many > ROOM) break;
        a.data.set([i * cell - eye.x, j * cell - eye.z, i, j], k * 4);
        list.push([rooted, i, j, d, many, from + k * many]);
        k++;
      }
      rooted.wish.length = 0;
      a.dots.visible = k > 0;
      if (!k) continue;
      a.g.instanceCount = k * many;
      a.tex.needsUpdate = true;
      a.was = [u.tTile.value, u.uPer.value];
      u.tTile.value = a.tex;
      u.uPer.value = many;
      u.uAsk.value = from + 1;
      from += k * many;
    }
    this.turn = (this.turn + 1) % (all.length || 1);
    if (!list.length) return;
    const { renderer: r, cam } = stage,
      to = r.getRenderTarget(),
      clear = r.getClearColor(new THREE.Color()),
      alpha = r.getClearAlpha();
    this.rt ??= new THREE.WebGLRenderTarget(WIDE, HIGH, {
      depthBuffer: false,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    // three.js makes a program anew for each kind of colours that is drawn to, unless the picture says like this what its colours are. Ours take
    // no notice of it, so it says whatever the plants are just being drawn for.
    this.rt.isXRRenderTarget = true;
    this.rt.texture.colorSpace = stage.target ? THREE.LinearSRGBColorSpace : r.outputColorSpace;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, cam);
    r.setClearColor(clear, alpha);
    r.setRenderTarget(to);
    for (const a of all)
      if (a.dots.visible) {
        [a.cover.u.tTile.value, a.cover.u.uPer.value] = a.was;
        a.cover.u.uAsk.value = 0;
      }
    this.busy = true;
    const versions = new Map(list.map(([w]) => [w, w.said]));
    const answer = r.readRenderTargetPixelsAsync(this.rt, 0, 0, WIDE, Math.ceil(from / WIDE), px);
    r.getContext().bindBuffer(r.getContext().PIXEL_PACK_BUFFER, null); // three.js leaves it there while it waits, and nobody else could read a dot then
    answer.then(
      () => {
        this.busy = false;
        // Something grows by mistake in one place out of a hundred, on bare rock too: a large picture without a single dot has not been drawn.
        if (from > 2000 && !px.subarray(0, from * 4).some(v => v)) return;
        for (const [w, i, j, d, many, at] of list)
          if (versions.get(w) === w.said) w.learn(i, j, d, many, px, at, frame);
      },
      () => (this.off = true), // then everything is drawn, as it was before there was this
    );
  }
}
