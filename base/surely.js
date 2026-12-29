// Whether the ground is really drawn. It has the longest programs of all, and a telephone's graphics chip may refuse one without a word: then there is no ground,
// and one sees the haze below it, as white as snow, with the roots of the trees and the feet of the walls hanging in it (an iPhone, 29 December 2026). No other
// machine shows it. So once, before anything is seen, the ground is drawn straight down into a tiny picture, and beside it the same shape with next to no
// program. Where the shape is there and the ground is not, a shorter program is taken: `steps` of a land (stage.js), each a list of parts drawn one over the other.
import * as THREE from 'base/vendor/three.module.min.js';

const N = 12;
// What the graphics card said of a program, if it did not like it.
export function verdict(renderer, material) {
  const gl = renderer.getContext(),
    program = renderer.properties.get(material).currentProgram?.program;
  if (!program || gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const said = [
    gl.getProgramInfoLog(program),
    ...(gl.getAttachedShaders(program) ?? []).map(s => gl.getShaderInfoLog(s)),
  ];
  return said.filter(Boolean).join(' ').trim().slice(0, 600) || 'refused without a word';
}
export class Surely {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.05, 4000);
    this.cam.rotation.set(-Math.PI / 2, 0, 0);
    this.cam.updateMatrixWorld();
    this.to = new THREE.WebGLRenderTarget(N, N);
    this.dots = new Uint8Array(N * N * 4);
  }
  // How much of the picture, 0 to 1, these materials cover on that shape.
  covers(r, shape, materials) {
    const { scene, cam, to, dots } = this,
      was = r.getRenderTarget(),
      colour = r.getClearColor(new THREE.Color()),
      alpha = r.getClearAlpha();
    scene.clear();
    materials.forEach((m, i) => {
      const o = new THREE.Mesh(shape, m);
      o.frustumCulled = false;
      o.renderOrder = i;
      scene.add(o);
    });
    dots.fill(0);
    r.setRenderTarget(to);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    r.readRenderTargetPixels(to, 0, 0, N, N, dots);
    r.setClearColor(colour, alpha);
    r.setRenderTarget(was);
    let n = 0;
    for (let i = 3; i < dots.length; i += 4) n += dots[i] > 127;
    return n / (N * N);
  }
  done() {
    this.to.dispose();
    this.scene.clear();
  }
}
// What came of it, and whichever other programs this machine has refused, is put down in the page's own database (`runs/ground`, the last one only): nobody can
// see from here what a telephone draws. Without a database nothing happens.
export async function tell(renderer, said) {
  try {
    const db = await window.claude?.use('db');
    if (!db) return;
    const gl = renderer.getContext(),
      no = renderer.info.programs.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).map(p => `${p.name || p.type}: ${gl.getProgramInfoLog(p.program) ?? ''}`.slice(0, 300)); // prettier-ignore
    await db.doc('runs/ground').set(JSON.parse(JSON.stringify({
      when: new Date().toISOString(),
      base: document.querySelector('meta[name=base]')?.content ?? '',
      agent: navigator.userAgent,
      limits: ['MAX_TEXTURE_IMAGE_UNITS', 'MAX_COMBINED_TEXTURE_IMAGE_UNITS', 'MAX_FRAGMENT_UNIFORM_VECTORS'].map(k => gl.getParameter(gl[k])),
      programs: renderer.info.programs.length,
      said,
      no: no.slice(0, 20),
    }))); // prettier-ignore
  } catch {
    // it only wanted to help
  }
}
