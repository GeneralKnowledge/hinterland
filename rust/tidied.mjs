// The control: weave.js still in JavaScript, tidied for speed only (no hypot, no throwaway lists or options, neighbours kept in order as found).
import fs from 'node:fs';
export function tidied(B, TMP) {
let s=fs.readFileSync(B+'weave.js','utf8').replace("'./random.js'","'"+B+"random.js'");
const must=(a,b)=>{if(!s.includes(a))throw Error('no '+a);s=s.replace(a,()=>b);};
must('const { hypot, max','const hypot=(a,b)=>Math.sqrt(a*a+b*b);const { max');
let i=s.indexOf('  #near(o, x, z) {'),j=s.indexOf('  // What the others do',i);
s=s.slice(0,i)+`  #near(o, x, z) {
    const i=floor(x/CELL),j=floor(z/CELL),D=this.D??=new Float64Array(LOOK+1),Q=this.Q??=[];let n=0;
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const c=this.grid.get((i+a)*100003+j+b);if(c)for(let m=0;m<c.length;m++){const q=c[m];
      if(q===o||(o.of!==null&&q.of===o.of))continue;
      const d=hypot(q.x+q.ox-x,q.z+q.oz-z);
      if(d<FAR+q.r){let k=n;while(k>0&&D[k-1]>d){D[k]=D[k-1];Q[k]=Q[k-1];k--;}D[k]=d;Q[k]=q;if(n<LOOK)n++;}}}
    return n;
  }
`+s.slice(j);
must('for (const [d, q] of this.#near(o, x, z)) {','const N=this.#near(o,x,z);for(let m=0;m<N;m++){const d=this.D[m],q=this.Q[m];');
must('Object.assign(o, { x, z, y, now: this.now, r, going, of, heavy, minds, firm });','o.x=x;o.z=z;o.y=y;o.now=this.now;o.r=r;o.going=going;o.of=of;o.heavy=heavy;o.minds=minds;o.firm=firm;');
const out=TMP+'/weave-tidied.mjs';fs.writeFileSync(out,s);return out;
}
