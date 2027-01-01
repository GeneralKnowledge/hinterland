// Where two saved worlds are not the same: [[path, a, b], ...]. What is an object that was put away as text is looked into as well.
const open = v => {
  if (typeof v !== 'string' || !/^[{[]/.test(v)) return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
};
export function differs(a, b, at = [], out = []) {
  a = open(a);
  b = open(b);
  if (Object.is(a, b) || out.length > 999) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object')
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differs(a[k], b[k], [...at, k], out);
  else out.push([at, a, b]);
  return out;
}
