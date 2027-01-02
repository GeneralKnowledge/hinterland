// What sworn brothers wear (sworn.js): a shirt, hose and hood of mail, over it a long coat and a cloak of one cloth, the big bent shield, a helmet and a sword longer than anybody else's.
// The sign of their faith is on the chest, on the back and on the shield. Those who have taken the vow have it on white; who has only just come has it on brown.
// It is drawn with the crowd's own pieces: nothing is added to the shape, and who is not one of them costs nothing more. glsl-folk.js (CREST, sworn) paints it, and reads it out of
// the last two numbers of `fit`: which sign, and a number above all those of looks.js.
//   livery({ to, white }) => { kit: { gear, wear }, fit, dye, slung }   as people.js takes them. to: whom they pray to (rites.js)
import { KIT, dyed, told } from './clothes.js';
import { GEAR, WEAR } from './crowd.js';
import { TO } from './rites.js';

const SIGNS = Object.keys(TO),
  ON = 5 * 2 ** 21, // 1 to 4 there are the cloths of the gangs (banded in clothes.js)
  WHITE = 2 ** 21,
  kept = new Map();
export function livery({ to, white, bare = false }) {
  const key = `${to} ${!!white} ${bare}`;
  if (!kept.has(key)) {
    const cloth = dyed(white ? 0xd6d1c4 : 0x52463c);
    kept.set(key, {
      kit: {
        gear: bare ? GEAR.none : GEAR.sword,
        wear: (white && !bare ? WEAR.helmet : 0) + (bare ? 0 : WEAR.tall),
      },
      fit: [KIT.cloak | KIT.coif, cloth, cloth, told({ worn: 1, cut: 7, shut: 0 }), 0, 0, SIGNS.indexOf(to) * 65536, ON + (white ? WHITE : 0)], // prettier-ignore
      dye: TO[to].dye,
      slung: (white ? 'sworn' : 'squire') + SIGNS.indexOf(to), // the shield as it hangs on their back (sheathed.js)
    });
  }
  return kept.get(key);
}
