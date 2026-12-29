// The picture as it stands on the screen, words and all, as a jpeg: much quicker than the browser's own screenshot. Only for tools/record.mjs.
const page = document.createElement('canvas'),
  g = page.getContext('2d');
function write(el) {
  const s = getComputedStyle(el),
    size = parseFloat(s.fontSize);
  if (!el.textContent || +s.opacity === 0) return;
  g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = s.color;
  // the lines are broken where the browser breaks them
  const text = el.firstChild,
    lines = [],
    r = document.createRange();
  for (const m of el.textContent.matchAll(/\S+/g)) {
    r.setStart(text, m.index);
    r.setEnd(text, m.index + m[0].length);
    const b = r.getBoundingClientRect(),
      l = lines.at(-1);
    if (l && Math.abs(l.y - b.top) < size / 2) l.words += ' ' + m[0];
    else lines.push({ x: b.left, y: b.top, h: b.height, words: m[0] });
  }
  for (const [blur, color] of [[size * 0.8, '#000a'], [size * 0.8, '#0008'], [3, '#000c'], [0, '#0000']]) // prettier-ignore
    for (const l of lines) {
      const q = g.measureText(l.words);
      Object.assign(g, { shadowBlur: blur, shadowColor: color, shadowOffsetY: blur === 3 ? 1 : 0, globalAlpha: +s.opacity * (blur ? 0.6 : 1) }); // prettier-ignore
      g.fillText(l.words, l.x, l.y + (l.h + q.fontBoundingBoxAscent - q.fontBoundingBoxDescent) / 2);
    }
  Object.assign(g, { shadowBlur: 0, shadowColor: '#0000', globalAlpha: 1 });
}
export function photo(view, last, dark, ...said) {
  const w = (page.width = innerWidth),
    h = (page.height = innerHeight);
  g.drawImage(view, 0, 0, w, h);
  if (!last.hidden && +last.style.opacity > 0) {
    g.globalAlpha = +last.style.opacity;
    g.drawImage(last, 0, 0, w, h);
  }
  g.globalAlpha = +dark.style.opacity || 0;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  for (const el of said) write(el);
  return page.toDataURL('image/jpeg', 0.94).slice(23);
}
