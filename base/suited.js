// The suit of suit.js on somebody of a crowd, whatever they do: crowd.suits = new Suited(stage, mat), with mat as iron is drawn with (Fight.mesh.material), and
// `plate: true` on whoever has one on. Every part of it goes with the same part of their body, as the graphics card has that. Their head is bare until somebody
// means them harm. So few of them are near at one time that each has the whole of it as shapes of their own; from further off armour is a colour (WEAR.plates).
import * as THREE from './vendor/three.module.min.js';
import { suit, under } from './suit.js';
import { PART, JOINT } from './moves.js';
import { moved } from './solid.js';

const MOST = 3,
  TURN = new THREE.Matrix4(),
  V = [0, 1, 2].map(() => new THREE.Vector3());
export const NEAR = 42; // metres
export class Suited {
  constructor(stage, mat) {
    Object.assign(this, { stage, mat, sets: [], n: 0 });
  }
  get fit() {
    return (this.cloth ??= under());
  }
  begin() {
    this.n = 0;
  }
  end() {
    for (const s of this.sets.slice(this.n)) for (const o of s) o.mesh.visible = false;
  }
  #set() {
    if (!this.sets[this.n])
      this.sets[this.n] = Object.entries(suit()).map(([part, g]) => {
        const mesh = new THREE.Mesh(g, this.mat),
          at = { x: 0, y: 0, z: 0 };
        mesh.frustumCulled = false;
        this.stage.put(mesh, at);
        return { part, mesh, at };
      });
    return this.sets[this.n++];
  }
  // d, o: where their pose begins, as Moves.write() leaves it. Whether there was one left for them.
  puts({ x, y, z, yaw }, tall, d, o, p) {
    if (this.n >= MOST && !this.sets[this.n]) return false;
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      way = v => [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]];
    for (const { part, mesh, at } of this.#set()) {
      const i = PART[part],
        J = JOINT[i],
        u = moved(d, o, i, J),
        axis = k =>
          way(
            moved(
              d,
              o,
              i,
              J.map((v, j) => v + (j === k ? 1 : 0)),
            ).map((v, j) => v - u[j]),
          ),
        w = way(u);
      // what is gone has no iron on it either
      mesh.visible = (part !== 'head' || !!p.fray) && Math.hypot(...axis(0)) > 0.5;
      Object.assign(at, { x: x + tall * w[0], y: y + tall * w[1], z: z + tall * w[2] });
      mesh.scale.setScalar(tall);
      mesh.quaternion.setFromRotationMatrix(TURN.makeBasis(...[0, 1, 2].map(k => V[k].fromArray(axis(k))))); // prettier-ignore
    }
    return true;
  }
}
