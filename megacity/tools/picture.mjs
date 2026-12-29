// A plan of one year, as an SVG, for whoever works on the sums.
export function picture(g, y, { box = [-900, -620, 1800, 1240] } = {}) {
  const live = o => o.born <= y && (o.died === null || o.died > y),
    p = l => l.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'),
    o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#c9cfa5"/>`]; // prettier-ignore
  o.push(`<path d="M${p(g.land.river.pts)}" fill="none" stroke="#7fa3bd" stroke-width="17"/>`);
  for (const w of g.ways.filter(live)) o.push(`<path d="M${p(w.pts)}" fill="none" stroke="${w.why === 'cut' ? '#fff' : '#efe6cf'}" stroke-width="${w.half * 2}"/>`); // prettier-ignore
  for (const q of g.places.filter(live)) {
    if (q.out) o.push(`<path d="M${p(q.out)}Z" fill="#f4e7b8"/>`);
    else o.push(`<path d="M${p(q.ground)}Z" fill="${{ seat: '#8a1f2b', castle: '#a85560', church: '#5a3f7d', cathedral: '#3f2370', exchange: '#d07a00', well: '#2f7fb0' }[q.kind] ?? (q.trade ? ['#79b35a', '#3f9142', '#1d6b34', '#c79a12'][q.rank] : '#b0602f')}"/>`); // prettier-ignore
  }
  for (const h of g.houses) if (live(h)) o.push(`<path d="M${p(h.out)}Z" fill="${h.state === 'burnt' || h.state === 'ruin' ? '#333' : h.state === 'empty' ? '#aaa' : h.hut ? '#a58b62' : { wood: '#8f6f4c', daub: '#c08a5a', stone: '#8c8f96' }[h.mat]}" stroke="#0003" stroke-width=".3"/>`); // prettier-ignore
  for (const r of g.rings.filter(r => r.born <= y)) {
    const old = r.left !== null && r.left <= y;
    for (const q of r.L.parts) if (!old || q.fate !== 'gone') o.push(`<path d="M${p([r.L.at(q.side, q.u0), r.L.at(q.side, q.u1)])}" stroke="${old ? '#0007' : '#111'}" stroke-width="${old ? 3 : 4.6}"/>`); // prettier-ignore
    for (const t of r.L.gates)
      o.push(`<circle cx="${t.x}" cy="${t.z}" r="8" fill="${old ? '#777' : '#c22'}"/>`);
  }
  return o.join('') + '</svg>';
}
