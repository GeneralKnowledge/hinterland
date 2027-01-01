// A long text made short, and back again, at once and without waiting, because a page that is being closed waits for nobody. What a game writes down says
// the same words over and over: whatever has been said within the last LOOK bytes is only pointed back to. Fifteen bits go into each letter of what comes
// out, for a browser counts a letter as two bytes whatever is in it, and never half of a pair, which some would spoil.
const MARK = '\u2726', // no JSON begins with this
  BITS = 15,
  HASH = 16,
  LOOK = 1 << 21,
  LEAST = 5;

// Bytes: how many plain ones (a number), those, how many to copy less LEAST, from how far back; and so on. Numbers in sevens of bits.
function pack(a) {
  const n = a.length,
    out = new Uint8Array(n + (n >> 6) + 32),
    last = new Int32Array(1 << HASH).fill(-1);
  let o = 0,
    from = 0,
    i = 0;
  const num = v => {
    while (v > 127) {
      out[o++] = (v & 127) | 128;
      v >>>= 7;
    }
    out[o++] = v;
  };
  while (i + 4 < n) {
    const h =
        Math.imul(a[i] | (a[i + 1] << 8) | (a[i + 2] << 16) | (a[i + 3] << 24), 0x9e3779b1) >>> (32 - HASH),
      k = last[h];
    last[h] = i;
    if (k < 0 || i - k > LOOK || a[k] !== a[i] || a[k + 1] !== a[i + 1] || a[k + 2] !== a[i + 2] || a[k + 3] !== a[i + 3] || a[k + 4] !== a[i + 4]) {
      i++;
      continue;
    } // prettier-ignore
    let l = LEAST;
    while (i + l < n && a[k + l] === a[i + l]) l++;
    num(i - from);
    for (let q = from; q < i; q++) out[o++] = a[q];
    num(l - LEAST);
    num(i - k);
    i += l;
    from = i;
  }
  num(n - from);
  for (let q = from; q < n; q++) out[o++] = a[q];
  return out.subarray(0, o);
}
function unpack(b, n) {
  const a = new Uint8Array(n);
  let i = 0,
    o = 0;
  const num = () => {
    let v = 0,
      s = 0,
      c;
    do {
      c = b[i++];
      if (c === undefined) throw Error('cut short');
      v += (c & 127) * 2 ** s;
      s += 7;
    } while (c > 127);
    return v;
  };
  for (;;) {
    for (let l = num(); l > 0; l--) a[o++] = b[i++];
    if (o >= n) break;
    const l = num() + LEAST,
      k = o - num();
    if (k < 0) throw Error('spoilt');
    for (let q = 0; q < l; q++) a[o++] = a[k + q];
  }
  return a;
}
export const squeezed = text => text?.[0] === MARK;
export function squeeze(text) {
  const a = new TextEncoder().encode(text),
    b = pack(a),
    l = new Uint16Array(Math.ceil((b.length * 8) / BITS)),
    parts = [`${MARK}${a.length},${b.length},`];
  let v = 0,
    n = 0,
    o = 0;
  for (let i = 0; i < b.length; i++) {
    v = (v << 8) | b[i];
    n += 8;
    if (n >= BITS) {
      n -= BITS;
      l[o++] = 32 + ((v >>> n) & 0x7fff);
      v &= (1 << n) - 1;
    }
  }
  if (n) l[o++] = 32 + ((v << (BITS - n)) & 0x7fff);
  for (let i = 0; i < o; i += 8192)
    parts.push(String.fromCharCode.apply(null, l.subarray(i, Math.min(o, i + 8192))));
  return parts.join('');
}
// Whatever was not squeezed comes back as it is.
export function loosen(text) {
  if (!squeezed(text)) return text;
  const p = text.indexOf(','),
    q = text.indexOf(',', p + 1),
    a = +text.slice(1, p),
    b = new Uint8Array(+text.slice(p + 1, q));
  let v = 0,
    n = 0,
    o = 0;
  for (let i = q + 1; i < text.length; i++) {
    v = (v << BITS) | (text.charCodeAt(i) - 32);
    n += BITS;
    while (n >= 8 && o < b.length) {
      n -= 8;
      b[o++] = (v >>> n) & 255;
    }
    v &= (1 << n) - 1;
  }
  if (o < b.length) throw Error('cut short');
  return new TextDecoder('utf-8', { fatal: true }).decode(unpack(b, a));
}
