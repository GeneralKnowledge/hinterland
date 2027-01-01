// The morning after the first day of a life that was begun for somebody who has never played (life/first.js and others like it): what came of that day,
// out of the record, and then, for whoever is trying the game out, a few questions. The answers are sent nowhere: they can be copied or shared by whoever
// gave them, together with what the day looked like from outside.
//   after(g, { title, lines: [rows as base/leaf.js has them], asks: [{ id, ask, of: [answers] }], log: [[seconds played, what happened]], on() })
//   asks: the life's own questions, which come before those that are asked of everybody; on(): when it is shut, and it is played on
import { Leaf } from 'base/leaf.js';

const EVERYBODY = [
  { id: 'go on', ask: 'Would you like to go on playing?', of: ['Yes, now', 'Yes, some day', 'Rather not'] },
  { id: 'knew', ask: 'Did you know what you could do?', of: ['Nearly always', 'Sometimes not', 'Often not'] }, // prettier-ignore
  { id: 'long', ask: 'How did the time go by?', of: ['Too fast', 'Just right', 'It dragged'] },
  { id: 'hands', ask: 'How did it play in your hands?', of: ['Well', 'It took a while', 'Badly'] },
];
const WRITE = [
  ['best', 'What will you remember?'],
  ['worst', 'What was dull, annoying or broken?'],
];
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function told({ title, asks, answers, log, st }) {
  const l = [`Hinterland, first day: ${title}`, `Played ${clock(st.played)}, world ${st.seed}, ${answers.with ?? ''}`.replace(/, $/, ''), '']; // prettier-ignore
  for (const q of asks) if (answers[q.id]) l.push(`${q.ask} ${answers[q.id]}`);
  for (const [id, ask] of WRITE) if (answers[id]?.trim()) l.push(`${ask} ${answers[id].trim()}`);
  if (log.length) l.push('', 'What happened when:', ...log.map(([s, text]) => `${clock(s)} ${text}`));
  return l.join('\n');
}

export function after(g, { title, lines, asks = [], log = [], on = () => {} }) {
  const all = [...asks, ...EVERYBODY],
    answers = {
      with: g.shell.holds ?? (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'),
    };
  let page = 'day',
    sent = '';
  const shut = () => (g.shell.play(), leaf.el.remove(), on()),
    go = to => () => ((page = to), leaf.start()),
    text = () => told({ title, asks: all, answers, log, st: g.st }),
    write = ([id, ask]) => {
      const box = document.createElement('label'),
        i = Object.assign(document.createElement('textarea'), { rows: 3, value: answers[id] ?? '' });
      i.style.cssText =
        'display:block;width:100%;box-sizing:border-box;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;padding:8px;margin:6px 0 14px';
      i.oninput = () => (answers[id] = i.value);
      // what is typed here is no walking about
      for (const n of ['keydown', 'keyup', 'keypress']) i.addEventListener(n, e => e.code !== 'Escape' && e.stopPropagation()); // prettier-ignore
      box.append(ask, i);
      return { el: box };
    },
    hand = async () => {
      const t = text();
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text: t });
        else await navigator.clipboard.writeText(t);
        sent = 'Thank you. It is copied: send it to whoever gave you the game.';
      } catch {
        sent = 'This page may not copy it. It stands below, to be marked and copied by hand.';
      }
      leaf.start(true);
    };
  const leaf = new Leaf({
    title: () => (page === 'day' ? title : 'How was it?'),
    onShut: shut,
    lines: () =>
      page === 'day'
        ? [
            ...lines,
            { act: ['Say how it was', go('ask')] },
            { text: '', small: 'A few taps, and room for more. For whoever is trying the game out.' },
            { act: ['Go on living', shut], quiet: true },
          ]
        : [
            ...all.map(q => ({ pick: [q.ask, q.of.map(x => [x, x]), () => answers[q.id], v => (answers[q.id] = v)] })), // prettier-ignore
            ...WRITE.map(write),
            { act: [navigator.share && matchMedia('(pointer: coarse)').matches ? 'Share the answers' : 'Copy the answers', hand] }, // prettier-ignore
            { text: '', small: 'Nothing is sent by itself. With them goes a list of what happened when.' },
            ...(sent ? [{ text: sent }, ...(sent.startsWith('This') ? text().split('\n').map(text => ({ text })) : [])] : []), // prettier-ignore
            { act: ['Go on living', shut], quiet: true },
          ],
  });
  g.shell.aside(leaf);
  return leaf;
}
