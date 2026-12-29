// The stories of the hundred that are within reach of a village, each boiled down to what has to have happened, whoever it happens to and whatever it is
// about. Looked for in the events afterwards; the simulation never sees this. n: the story's number. kept: every fifth, not looked at while the rules were made.
export const SHAPES = [
  [2, 'The good saw', 'A borrowed tool comes back late with something nice, and is lent again', x => x.of('keptlate').filter(e => e.more?.cake && x.of('lent').some(l => l.day > e.day && l.by === e.to && l.to === e.by))],
  [4, 'My night for your morning', 'Two people swap a duty and the captain isn’t told', x => x.of('dealt', 'did').filter(e => e.what === 'watch')],
  [6, 'The hole in the roof', 'Work paid for with something that belonged to a dead friend', x => x.of('dealt').filter(e => x.side(e, 'thing'))],
  [9, 'Firewood on credit', 'Something done for a promise that can’t be kept in time', x => x.of('dealt').filter(e => e.more.gives.kind === 'word' && x.led(e, 'forgot', 'keptlate').length)],
  [11, 'Honey for nettles', 'A job for the taste they like best', x => x.of('dealt').filter(e => e.more.taste)],
  [16, 'Two bad cooks', 'Two people swap the same sort of work or food, back and forth', x => x.of('dealt').filter(e => x.of('dealt').some(o => o !== e && o.day > e.day && o.by === e.to && o.to === e.by))],
  [19, 'I’ll say it was me', 'Somebody at home takes the blame, for something in return', x => x.of('tookblame')],
  [21, 'The barter that went all the way round', 'Three wants that only fit together', x => x.of('round')],
  [22, 'Milk now, calf later', 'A promise that both remember and neither mentions', x => x.debts('promise').filter(d => d.end === null && x.b.day - d.day > 60)],
  [36, 'Ladder', 'Somebody hurt or stuck is too proud to ask', x => x.of('managed')],
  [37, 'The duel at dawn', 'Two who quarrelled both lean on the same third person', x => x.of('sentword')],
  [41, 'The button', 'A lost thing says where its owner has been', x => x.of('found', 'keptit')],
  [42, 'Hold this', 'A hand lent for nothing', x => x.of('did').filter(e => !e.more?.unasked)],
  [43, 'The gate that is always open', 'Somebody owns up to what others were blamed for', x => x.of('owned').filter(e => x.b.w.knows.some(k => k.of === e.why[0]))],
  [51, 'Bread on the step', 'Somebody wronged feeds the one who did it, in secret', x => x.of('left').filter(e => e.more.how === 'all the same')],
  [54, 'The slow walk home', 'Help that has to be given an excuse', x => x.of('did').filter(e => e.more?.says)],
  [57, 'Teaching the clumsy one', 'Somebody bad at it is shown how', x => x.of('taught')],
  [59, 'The snow path', 'A kindness, and somebody else is thanked for it', x => x.of('notme', 'pretended')],
  [62, 'Sit with me', 'Somebody sits with one who has lost somebody', x => x.of('sat')],
  [63, 'The dog that waits', 'Several look after the same one, and none knows of the others', x => x.of('left').filter(e => x.of('left').some(o => o.id > e.id && o.to === e.to && o.by !== e.by && o.day - e.day < 60))],
  [64, 'Give it back quietly', 'Something wrong is made good in secret', x => x.of('left').filter(e => e.more.how === 'made good')],
  [67, 'The thief who was guarding it', 'The wrong one is blamed, and whoever did it lets that stand', x => x.of('letblame')],
  [72, 'The debt nobody wants back', 'Something is left unpaid because then they come by', x => x.of('letstand')],
  [74, 'The peace dinner', 'Two who don’t speak end up at one job', x => x.of('together').filter(e => e.more?.foes)],
  [83, 'The man who sleeps with his boots on', 'Something that hurt them keeps them from an ordinary job', x => x.D.shy ?? []],
  [92, 'The witness', 'Somebody saw it, and keeps quiet for the sake of one they love or need', x => x.b.w.knows.filter(k => { const e = x.b.get(k.of); return e.day > 0 && ['theft', 'broke', 'spoiled', 'squeezed'].includes(e.kind) && k.how === 'saw' && k.who !== e.by && !k.as && x.b.is(k.who) && x.L.home(k.who) && x.L.feel(k.who, e.by) > 0.45; })],
  [96, 'The berserker’s daughter', 'Thanked and praised for what was somebody else’s', x => x.of('pretended')],
  // kept aside until the rules stood
  [5, 'Half a pig', 'A bargain where both thought of something else', () => null, true],
  [10, 'The quiet price', 'Silence as one half of a bargain', x => x.of('dealt').filter(e => x.side(e, 'silence')).concat(x.of('hushed').filter(e => e.n > 0)), true],
  [15, 'Salt for a goodbye', 'Somebody sends another, because they can’t go themselves', x => x.of('sentword'), true],
  [45, 'A seat for the evening', 'A stranger in somebody’s usual place', () => null, true],
  [50, 'Hush, she’s asleep', 'Several do something small together so that a tired one can rest', x => x.of('together').filter(e => x.b.get(e.by) && x.b.w.people.some(p => p.born > e.day - 96 && p.born <= e.day && (p.mother === e.by || p.father === e.by))), true],
  [70, 'Everybody saw it', 'Several people think it was several different ones, and all are wrong', x => x.b.w.events.filter(e => e.day > 0 && e.by && new Set(x.b.w.knows.filter(k => k.of === e.id && k.as?.by && k.as.by !== e.by).map(k => k.as.by)).size > 1), true],
  [90, 'She can’t eat it', 'A kind gift of the one food they can’t bear', x => x.of('couldnot'), true],
  [95, 'The house with one light', 'Two in one house go without for each other and hide it', x => x.of('without').filter(e => x.of('without').some(o => o.id > e.id && o.by === e.to && o.to === e.by && o.day - e.day < 40)), true],
]; // prettier-ignore
export function look(L, D) {
  const { b } = L, ev = b.w.events.filter(e => e.day > 0), x = {
    L, b, D: D?.r ?? {}, ev, of: (...k) => ev.filter(e => k.includes(e.kind)), debts: k => b.w.debts.filter(d => d.kind === k && d.day > 0),
    side: (e, k) => e.more?.gives?.kind === k || e.more?.gets?.kind === k, led: (e, ...k) => ev.filter(o => k.includes(o.kind) && o.why.includes(e.id)),
  }; // prettier-ignore
  return SHAPES.map(([n, , , f]) => [n, f(x)]);
}
