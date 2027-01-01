// What is taught on the sand behind the fighting pit (js/lesson.js): it comes to an end whatever whoever plays does, nobody is hurt by it, and it says how to do it with what
// they hold in their hands.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { Lesson } = await import('../js/lesson.js');
const YOU = { skill: 0.3, strong: 0.5, tough: 0.5, quick: 0.55, heart: 0.75, bold: 0.6, tall: 1 },
  FRIEND = { ...YOU, skill: 0.55 };
// Somebody at the buttons. how: what they do, by what is asked of them
function taught(how, o = {}) {
  const does = { on: 0, by: 0, next: null, guard: false },
    L = new Lesson({ seed: 5, you: YOU, other: FRIEND, kind: 'shows', does, ...o }),
    said = [],
    steps = {};
  for (let t = 0; t < 900 && !L.over; t += 0.05) {
    const [me, they] = L.bout.men;
    how?.(L.step_?.id, does, me, they, t, L);
    const s = L.step_?.id;
    L.step(0.05);
    if (s) steps[s] = { good: L.step_?.id === s ? L.good : steps[s]?.good, t: (steps[s]?.t ?? 0) + 0.05 };
    said.push(...L.news.splice(0).map(n => n.text));
    L.bout.news.length = 0;
  }
  return { L, said, steps };
}
const JABS = ['jab', 'cross'];
function willing(s, does, me, they, t, L) {
  does.on = me.D > 1.02 ? 0.7 : me.D < 0.8 ? -0.4 : 0;
  does.by = 0;
  does.guard = false;
  const p = they.punch,
    beat = Math.floor(t / 0.05) % 14 === 0;
  if (!L.told) return;
  if (s === 'hit' || s === 'free' || (s === 'answer' && L.open > 0))
    beat && (does.next = JABS[Math.floor(t) % 2]);
  else if (s === 'cover' || s === 'answer') does.guard = true;
  else if (s === 'aside') {
    does.by = p ? 0.9 : 0;
    if (p && p.t > 0.15 && p.t < 0.21) does.dodge = true;
  }
}

test('whoever does as they are told is through it in two to four minutes', () => {
  const { L, said, steps } = taught(willing);
  assert.equal(L.over?.how, 'shown');
  assert.deepEqual(Object.keys(steps), ['hit', 'cover', 'aside', 'answer', 'breath', 'free']);
  assert.ok(L.t > 100 && L.t < 240, `${L.t} s, ${JSON.stringify(steps)}`);
  for (const s of ['hit', 'cover']) assert.ok(steps[s].t < 30, `${s}: ${steps[s].t} s`);
  assert.ok(said.length >= 10);
});
test('whoever does nothing at all is not held there, nor hurt', () => {
  const { L } = taught();
  assert.equal(L.over?.how, 'shown');
  assert.ok(L.t < 330, `${L.t} s`);
  assert.ok(L.bout.men.every(m => m.worn <= 0.28 && m.mode !== 'down'));
});
test('it says what to press, by what they hold', () => {
  const words = holds => taught(willing, { holds }).said.join(' ');
  assert.match(words('touch'), /Tap the big button/);
  assert.match(words('pad'), /left shoulder/);
  assert.match(words('keys'), /right mouse button/);
});
test('with somebody who means it, it is over when one of them lies there', () => {
  const does = { on: 0, by: 0, next: null, guard: false },
    L = new Lesson({ seed: 9, you: YOU, other: FRIEND, kind: 'meant', does });
  for (let t = 0; t < 600 && !L.over; t += 0.05) L.step(0.05);
  assert.equal(L.over?.how, 'down');
  assert.equal(L.over.won, false);
});
