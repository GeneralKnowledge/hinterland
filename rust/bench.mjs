// The same sums in the game's JavaScript and in Rust, timed: see README.md. Order alternates; medians.
import fs from 'fs';import path from 'node:path';
import os from 'node:os';
import {tidied} from './tidied.mjs';
const B=path.resolve(import.meta.dirname,'../base')+'/',TMP=fs.mkdtempSync(os.tmpdir()+'/rust-');
const rnd=await import(B+'random.js');
// 'base/random.js' is a bare name there; give it a file of its own for the trial
const tp=fs.readFileSync(B+'townplan.js','utf8');const i=tp.indexOf('export function beside'),j=tp.indexOf('\n}\n',i);
const {beside}=(fs.writeFileSync(TMP+'/bes.mjs','const {min,max}=Math,clamp=(v,a,b)=>max(a,min(b,v)),hypot=Math.hypot,sqrt=Math.sqrt;'+tp.slice(i,j+3)),await import(TMP+'/bes.mjs'));
const {Weave}=await import(B+'weave.js'),{Weave:Tidied}=await import(tidied(B,TMP));
const load=async f=>(await WebAssembly.instantiate(fs.readFileSync(f),{})).instance.exports;
const med=a=>a.sort((x,y)=>x-y)[a.length>>1],time=f=>{const t=performance.now();f();return performance.now()-t;};
const E=await load(process.argv[2]??import.meta.dirname+'/target/wasm32-unknown-unknown/release/k.wasm');
const F=(p,n)=>new Float64Array(E.memory.buffer,p,n);
// 1 the noise field
{const n=400,p=E.alloc(n*n),js=new Float64Array(n*n),N=rnd.noise;
 const fj=noise=>()=>{for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*3,z=j*3;let a=1,h=0,f=1/64;for(let k=0;k<5;k++){h+=a*noise(x*f,z*f,2100+k);a*=.5;f*=2;}js[j*n+i]=h;}};
 const A=fj(N),C=fj(E.noise1),a=[],b=[],c=[];for(let q=0;q<9;q++){a.push(time(A));b.push(time(()=>E.field(p,n,3)));}
 A();const w=F(p,n*n);let bad=0;for(let q=0;q<n*n;q++)if(w[q]!==js[q])bad++;for(let q=0;q<9;q++)c.push(time(C));
 console.log(`noise field 800k samples: js ${med(a).toFixed(1)} ms, rust in one go ${med(b).toFixed(1)}, rust called one by one ${med(c).toFixed(1)}; different values ${bad}`);}
// 2 beside
{const n=200,m=120,pts=[];for(let i=0;i<m;i++)pts.push([i*5,300+80*Math.sin(i/9)]);const q=E.alloc(m*2),p=E.alloc(n*n),js=new Float64Array(n*n);F(q,m*2).set(pts.flat());
 const J=()=>{for(let j=0;j<n;j++)for(let i=0;i<n;i++)js[j*n+i]=beside(pts,i*3,j*3)[0];};const a=[],b=[];for(let k=0;k<9;k++){a.push(time(J));b.push(time(()=>E.beside(q,m,p,n,3)));}
 const w=F(p,n*n);let bad=0,most=0;for(let k=0;k<n*n;k++)if(w[k]!==js[k]){bad++;most=Math.max(most,Math.abs(w[k]-js[k]));}
 console.log(`distance to a road, 40k points x ${m}: js ${med(a).toFixed(1)} ms, rust ${med(b).toFixed(1)}; different ${bad}, most ${most}`);}
// 3 the crowd
for(const n of [150,600,2400])for(const [name,Weave_] of [['as it is',Weave],['tidied',Tidied]]){
 const r=rnd.rng?rnd.rng(5):(()=>{let a=5;return()=>(a=a*16807%2147483647)/2147483647;})(),long=n/2.2; // about one person for each 4 m2 of a street 9 m wide
 const P=Array.from({length:n},(_,i)=>({id:'p'+i,x0:r()*long,z:r()*9,v:(i%2?1:-1)*(1+.6*r()),opt:{r:.27,going:i%9!==0,of:null,heavy:i%40===0,firm:i%50===0,minds:true}}));
 const at=(p,t)=>((p.x0+p.v*t)%long+long)%long;
 const W=new Weave_();const R=E.weave_new(n),I=F(E.weave_in(R),n*8),O=F(E.weave_out(R),n*3);
 const tag=id=>{let h=7;for(const c of id)h=(h*31+c.charCodeAt(0))%9973;return h;};const slot=new Map(P.map((p,i)=>[p.id,i]));
 P.forEach((p,i)=>I[i*8+4]=tag(p.id));
 const a=[],b=[],bi=[];let most=0,s=0,X=new Float64Array(n);
 for(let f=1;f<=400;f++){const t=f/60;for(let i=0;i<n;i++)X[i]=at(P[i],t);
  const J=()=>{W.begin(t);for(let i=0;i<n;i++)W.put(P[i].id,X[i],P[i].z,P[i].opt);W.step();for(let i=0;i<n;i++)s+=W.of(P[i].id)[0];};
  let inner=0;const Q=()=>{for(let i=0;i<n;i++){const p=P[i],o=p.opt,k=slot.get(p.id)*8;I[k]=X[i];I[k+1]=p.z;I[k+2]=o.r;I[k+3]=(o.going?1:0)|(o.heavy?2:0)|(o.minds?4:0)|(o.firm?8:0);}
    inner=time(()=>E.weave_step(R,t,n));for(let i=0;i<n;i++)s+=O[slot.get(P[i].id)*3];};
  const d=f%2?[time(J),time(Q)]:[time(Q),time(J)].reverse();if(f>100){a.push(d[0]);b.push(d[1]);bi.push(inner);}
  if(f<=300)for(let i=0;i<n;i++){const o=W.of(P[i].id);most=Math.max(most,Math.hypot(o[0]-O[i*3],o[1]-O[i*3+1]));}}
 console.log(`crowd of ${n}, js ${name} ${med(a).toFixed(3)} ms a frame, rust ${med(b).toFixed(3)} (of it ${med(bi).toFixed(3)} inside); furthest apart after 5 s ${most.toExponential(1)} m`);}
