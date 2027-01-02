// What is said of somebody who boxes, for the fights without end (watch/bouts.js) and for whoever is in the ring themselves (pit.js): who they are, how much breath
// they have left, in bars, and what they have been hurt on.
//   const c = new Corner(colour); c.el; c.is(name, style); c.now({ bars, hurt }, 'jab lands')
import { BARS } from 'base/boxing.js';

export const LEVEL = { nobody: 'A nobody', beginner: 'A beginner', medium: 'A middling fighter', expert: 'An expert', champion: 'A champion' }; // prettier-ignore
const SIDES = { L: 'left ', R: 'right ' };
// The worst of it, in a few words: ['left eye shut', 'nose bleeds'].
export function ails(hurt, most = 3) {
  const l = [];
  for (const k in hurt) {
    const v = hurt[k],
      s = SIDES[k.at(-1)] ?? '',
      what = s ? k.slice(0, -1) : k,
      say = {
        eye: v > 0.8 ? 'eye shut' : v > 0.4 && 'eye closing',
        brow: v > 0.3 && 'brow cut',
        cheek: v > 0.45 && 'cheek burst',
        nose: v > 0.7 ? 'nose broken' : v > 0.28 && 'nose bleeds',
        mouth: v > 0.4 && 'lip split',
        rib: v > 0.4 && 'ribs hurt',
        hand: v >= 0.8 && 'hand broken',
        leg: v > 0.4 && 'leg lame',
        cut: v > 0.8 ? 'side stabbed' : v > 0.3 && 'side cut open',
      }[what];
    if (say) l.push([v + (what === 'hand' || what === 'cut' ? 1 : what === 'eye' ? 0.3 : 0), s + say]);
  }
  return l.sort((a, b) => b[0] - a[0]).slice(0, most).map(e => e[1]); // prettier-ignore
}
const LOOK = `.corner{border-left:4px solid var(--c);padding-left:9px;min-width:0;color:#f3e6cf;text-shadow:0 1px 3px #000,0 0 10px #000a}.corner.right{border-left:0;border-right:4px solid var(--c);padding:0 9px 0 0;text-align:right}
.corner b,.corner i,.corner em,.corner u{display:block;font-weight:normal;font-style:normal;text-decoration:none}.corner b{font-size:19px;line-height:1.2}.corner i{font-size:15px;opacity:.85}.corner em{font-size:17px;min-height:1.35em;color:#ffdca8}.corner u{font-size:14px;min-height:1.3em;color:#f0a48c}
.corner .bars{display:flex;gap:3px;height:8px;margin:5px 0 3px;max-width:230px}.corner.right .bars{flex-direction:row-reverse;margin-left:auto}.corner .bars span{flex:1;background:linear-gradient(90deg,#e8c26a var(--f),#0009 var(--f));box-shadow:0 0 0 1px #0008}.corner.right .bars span{background:linear-gradient(270deg,#e8c26a var(--f),#0009 var(--f))}.corner .bars.low span{--on:#d8583a;background:linear-gradient(90deg,#d8583a var(--f),#0009 var(--f))}
#ring{position:fixed;left:0;right:0;top:max(10px,env(safe-area-inset-top));display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:640px;margin:auto;padding:0 74px;pointer-events:none;z-index:3}
@media (max-height:480px){.corner i,.corner u{display:none}}
.thumbs #ring{padding:0 132px}
@media (orientation:portrait){.thumbs #ring{top:calc(max(14px,env(safe-area-inset-top)) + 62px);padding:0 18px}.corner em:empty{display:none}:root:has(#ring) #hint{top:calc(max(14px,env(safe-area-inset-top)) + 168px)!important}.thumbs:has(#ring) #act-take{position:fixed;left:20px;right:auto;bottom:190px}}`,
  el = (tag, className = '') => Object.assign(document.createElement(tag), { className });
export class Corner {
  constructor(colour, right = false) {
    if (!document.getElementById('corner-look')) document.head.append(Object.assign(el('style'), { id: 'corner-look', textContent: LOOK })); // prettier-ignore
    this.el = el('div', 'corner' + (right ? ' right' : ''));
    this.el.style.setProperty('--c', colour);
    [this.name, this.style, this.bars, this.ails, this.does] = ['b', 'i', 'div', 'u', 'em'].map(t => el(t));
    this.bars.className = 'bars';
    this.pips = Array.from({ length: BARS }, () => el('span'));
    this.bars.append(...this.pips);
    this.el.append(this.name, this.style, this.bars, this.ails, this.does);
  }
  is(name, style) {
    this.name.textContent = name;
    this.style.textContent = style;
  }
  now({ bars, hurt }, does = '') {
    const n = Math.round(bars * 8);
    if (n !== this.n) {
      this.n = n;
      this.pips.forEach((e, i) =>
        e.style.setProperty('--f', `${Math.max(0, Math.min(1, n / 8 - i)) * 100}%`),
      );
      this.bars.classList.toggle('low', bars < 2);
    }
    const a = ails(hurt).join(', ').replace(/^./, c => c.toUpperCase()); // prettier-ignore
    if (this.ails.textContent !== a) this.ails.textContent = a;
    if (this.does.textContent !== does) this.does.textContent = does;
  }
}
