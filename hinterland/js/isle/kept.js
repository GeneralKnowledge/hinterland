// The island as it was kept (hinterland/isle/, written by grown/tools/keep.mjs), unpacked once before anything else is loaded. `isle.of` is null as long
// as nobody has opened it, and then the game stands on the old land. It asks nobody and knows nothing of the game.
export const isle = { of: null, ground: null, famous: null };
// meta: isle.json; bytes: land.bin, unpacked
export function take(meta, bytes) {
  const N = meta.n * meta.n,
    o = { ...meta };
  let at = 0;
  for (const { name, bytes: b, per } of meta.layers) {
    const d =
        b === 2
          ? new Int16Array(bytes.buffer.slice(bytes.byteOffset + at, bytes.byteOffset + at + 2 * N))
          : bytes.subarray(at, at + N),
      a = (o[name] = per === 1 ? new Uint8Array(N) : new Float32Array(N));
    // every value was written as the step from the one before it
    for (let i = 0, v = 0; i < N; i++) {
      v += d[i];
      v = b === 2 ? (v << 16) >> 16 : v & 255;
      a[i] = v / per;
    }
    at += b * N;
  }
  delete o.layers;
  return (isle.of = o);
}
export async function open(where = 'isle/') {
  const get = async f => {
      const r = await fetch(where + f);
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r;
    },
    [meta, land] = await Promise.all([
      get('isle.json').then(r => r.json()),
      get('land.bin').then(r => r.arrayBuffer()),
    ]),
    packed = new Uint8Array(land, 0, 2);
  // some servers unpack it themselves
  const plain =
    packed[0] === 31 && packed[1] === 139
      ? await new Response(
          new Blob([land]).stream().pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer()
      : land;
  return take(meta, new Uint8Array(plain));
}
// After take(): what follows from it. These files read the island while they are loaded.
export async function settle() {
  isle.ground = await import('./ground.js');
  isle.famous = await import('./places.js');
  const { where } = await import('base/where.js'),
    { out } = await import('base/dunes.js'),
    { raw, full, stream, lines, lakes, dress } = isle.ground;
  where.ground = {
    raw,
    stream,
    lines,
    lakes,
    shade: (x, z) => dress(x, z).trees,
    dry(x, z) {
      const g = full(x, z);
      out.rock = g.rock;
      out.hue = 0.35;
      return (out.h = g.h);
    },
  };
}
