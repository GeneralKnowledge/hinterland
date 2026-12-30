// Which part of life leads into which, counted from what really followed from what: node lives/tools/network.mjs [from] [to] [years] [without | slots | all]
import { run } from './dealings.mjs';

export const PARTS = {
  'things taken': ['theft', 'keptit', 'knewagain', 'soldon', 'gavestolen', 'putback', 'outofpocket', 'tookback', 'keptkey', 'foundkey', 'lostkey', 'dropped', 'found'],
  'things that break': ['gaveway', 'damaged', 'reached', 'mendedit', 'turnedaside', 'wentmissing', 'turnedup', 'cametoolate'],
  'wrong reasons': ['thoughtit', 'wasnobody', 'spokeofit', 'keptquiet'],
  'stopgaps and customs': ['madeuse', 'madedo', 'setrule', 'leftsomething', 'becameusual', 'nobodyknows'],
  games: ['played', 'cheated'],
  love: ['affair', 'livedwith', 'leftthem', 'wed', 'born'],
  'lies and secrets': ['tookblame', 'letblame', 'pretended', 'hushed', 'cameout', 'owned', 'confessed', 'spokeup', 'brokeseal', 'confided', 'escaped', 'saidnothing', 'ownedup', 'keptitin'],
  'the law': ['accused', 'punished', 'spared', 'cleared', 'banished', 'pardoned', 'refusedhome', 'unbidden', 'broughtout'],
  'the crowd': ['threw', 'struck', 'laughedat', 'stoodby', 'losteye', 'calledso'],
  'who leads': ['dismissed', 'appointed', 'slighted', 'ousted', 'leader', 'bribed', 'squeezed', 'waived', 'tried', 'claimed', 'grumbled', 'sentmen', 'searched', 'stricter', 'managed'],
  quarrels: ['quarrel', 'forgave', 'madeup', 'turnedaway', 'sentword', 'madegood', 'saidsorry', 'neversaid', 'letstand'],
  'favours and debts': ['dealt', 'kept', 'keptlate', 'forgot', 'lent', 'returned', 'paid', 'defaulted', 'did', 'round', 'together', 'gaveto', 'left', 'declined', 'lentcow', 'tookcow', 'helped', 'fed', 'sat', 'tookon'],
  mishaps: ['broke', 'spoiled', 'fell', 'fox', 'lostcow', 'without'],
  'going away': ['sentaway', 'camehome', 'wentaway', 'moved', 'arrived', 'movedon', 'takenin', 'sneaked', 'ranoff', 'shutup', 'gone', 'cameback', 'wasback', 'suspected', 'gaveaway', 'lookedfor', 'foundher', 'scar'],
  'belief and feasts': ['feast', 'offered', 'present', 'sign', 'foretold', 'dreamt', 'custom', 'founded', 'newway', 'taught', 'cametrue', 'notcome', 'swore', 'brokeword', 'keptword', 'withdrew', 'goeswith', 'saidso', 'gathered', 'stood', 'split', 'forbade', 'wentwild', 'blamed', 'heardof', 'seemed', 'stinted', 'envies', 'shunned', 'ruled'],
  'illness, hunger, death': ['ill', 'sentfor', 'healed', 'lostone', 'died', 'killed', 'hungry', 'drought', 'harvest', 'cameby', 'camebegging', 'emptyhanded', 'hunted', 'missing'],
}; // prettier-ignore
const of = {};
for (const k in PARTS) for (const e of PARTS[k]) of[e] = k;
const [a, z, y] = process.argv.slice(2, 5).map(Number),
  how = process.argv[5] ?? 'all', // 'without', 'slots' (slots.js too) or 'all' (ripples.js as well)
  on = how !== 'without',
  edges = {},
  one = {},
  rest = {};
let cases = 0;
for (let s = a; s <= z; s++) {
  const { L } = run(s, y, [], false, false, on ? 1 : 0, on ? [] : null, how === 'all' ? {} : null),
    { b } = L;
  for (const e of b.w.events) {
    if (e.day <= 0) continue;
    if (!of[e.kind]) rest[e.kind] = (rest[e.kind] ?? 0) + 1;
    for (const w of e.why) {
      const f = b.get(w);
      if (f.day <= 0 || !of[f.kind] || !of[e.kind] || of[f.kind] === of[e.kind]) continue;
      const k = of[f.kind] + ' > ' + of[e.kind];
      edges[k] = (edges[k] ?? 0) + 1;
      one[k] ??= f.kind + ' > ' + e.kind;
    }
  }
  cases++;
}
console.log(JSON.stringify({ edges, one, rest, cases }));
