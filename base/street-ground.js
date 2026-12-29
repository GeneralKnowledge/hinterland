// What people have made of the ground between their houses, for a ground shader: earth worn by feet, mud with the rain standing in it, rows of worn stones, and
// where whoever rules pays for it large dressed ones, close together and swept. Whoever uses it says for a spot how much there is of each and keeps that in
// whatever way suits: a picture of the whole town in hinterland/js/paving.js.
//   street(w, d, inside, bare, trod, grand, dry, stone, alb, bump, cover, pool) → how much of the ground is stone or earth, 0..1
//     w: the spot, in metres, without a seam; d: how far it is from the eye      inside: how far inside the edge of the paving, in metres; below 0 is beside it
//     bare: whether anything still grows there, 1 is nothing      trod: how many feet, and so how much mud      grand: how dressed the stones are
//     dry: 1 in a land without rain, where earth is dust      stone: how bright the stones are      pool: how much of it is standing water

// Nowhere does it end in a line. EARTH has what is needed for that in the shader of what is built (homeF in glsl-folk.js): earth, mud and dust thrown and washed up
// against the foot of every wall, step and trough, a hand high in one place and a knee in the next, with grass where nobody treads, and splashes above it. A
// game turns that on by telling its Stage `foot`: GLSL with vec4 underfoot(vec2 rel) → bare, trod, grand, dry as above, bare below 0 where there is none of it.

// the colour of trodden earth. b, f: the noise at w/4 and at w*.75
const SOIL = /* glsl */ `vec3 soilOf(vec4 b,vec4 f,float mud,float dry){return mix(mix(vec3(.150,.112,.074),vec3(.062,.043,.029),mud),vec3(.330,.255,.170),dry)*(.55+.9*f.x)*(.75+.5*b.x);}`;
export const EARTH = /* glsl */ `
${SOIL}
// h: how high above the ground, g: which way the wall looks, wide, tall: of the piece it is on → how much of it is earth
float heaped(vec2 rel,float h,float d,vec3 g,float wide,float tall,inout vec3 alb,inout vec2 bump,inout vec3 n,inout float foot){
  if(h>1.1)return 0.;vec4 u=underfoot(rel+g.xz*.9);if(u.x<0.)return 0.;u.x=min(u.x,underfoot(rel+g.xz*.2).x);
  vec2 w=uCamMod+rel,q=w+h*vec2(.71,.53);vec4 a=texture2D(tN,w/13.),b=texture2D(tN,w/4.),c=texture2D(tN,w*.9),f=texture2D(tN,q*.75);
  float mud=smoothstep(.2,.7,u.y+(b.x-.5)*.3)*(1.-u.w),near=1.-smoothstep(12.,50.,d);
  // where it has gathered it lies high, and a step further on somebody has swept or the rain has taken it
  float hi=mix(.13+.36*smoothstep(.36,.62,a.x*.4+b.y*.6),.018+.085*smoothstep(.40,.70,b.y),smoothstep(.2,.75,u.z))+(.24*(c.x-.5)+.08*(f.x-.5))*(1.-.7*u.z);
  // in a dry land the wind lays sand against it, most where it blows past, a knee deep here and gone a few steps on
  hi+=u.w*(1.-.8*u.z)*(1.-.5*u.y)*(.10+.62*smoothstep(.40,.66,texture2D(tN,w/19.).x*.65+b.x*.35))*(.45+.55*smoothstep(-.5,.7,dot(g.xz,vec2(.81,.58))));
  hi=min(hi,tall*.75)*smoothstep(.08,.8,wide);
  // what wheels and feet have thrown up the wall and the rain draws down again
  float up=(hi+.30+.80*b.z*b.z)*(1.-.75*u.z),wet=sat(1.-h/max(up,.02));wet*=(1.-smoothstep(60.,90.,d))*smoothstep(.25,.75,texture2D(tN,vec2((w.x*g.z-w.y*g.x)*.55,h*.22)+b.x*.2).x+.45*wet)*mix(1.,.45,u.w);
  alb=mix(alb,alb*vec3(.46,.41,.35)+soilOf(b,f,mud,u.w)*.22,wet*.85);alb*=1.-.42*exp(-max(h-hi,0.)*14.)*smoothstep(.02,.10,hi); // and the shade in the corner
  hi*=1.-smoothstep(60.,90.,d);float k=smoothstep(.03,-.03-.0012*d,h-hi)*smoothstep(.0,.03,hi);if(k<=0.)return 0.;
  vec4 l=texture2D(tN,q*2.3);vec3 e=mix(soilOf(b,f,mud,u.w),vec3(.47,.335,.195)*(.80+.4*f.x),u.w*smoothstep(.12,.40,hi))*mix(.52,.80,sat(h/max(hi,.02)))*(.70+.6*l.x)*vec3(.95,1.,.91);
  // moss and grass begin at the ground (as in soil.js) and climb no further than a hand
  float grass=smoothstep(-.02,.03,.20*smoothstep(.46,.68,b.w*.6+c.y*.4)-.015+.10*(f.y-.5)+.25*(1.-u.x)-h)*(1.-.8*u.z)*(1.-u.w);e=mix(e,vec3(.056,.088,.018)*(.4+1.2*texture2D(tN,vec2((q.x+q.y)*2.6,h*.9)).x),grass);
  alb=mix(alb,e,k);bump=mix(bump,((f.zw-.5)*1.2+(l.zw-.5)*.9)*near+(b.zw-.5)*.5,k);n=normalize(mix(n,vec3(g.x*.9,1.,g.z*.9),k*.9));foot*=1.-k;return k;
}`;
export const STREET = /* glsl */ `
${SOIL}
float street(vec2 w,float d,float inside,float bare,float trod,float grand,float dry,float stone0,inout vec3 alb,inout vec2 bump,inout float cover,inout float pool){
  vec4 g=texture2D(tN,w/32.),b=texture2D(tN,astray(w/4.,g,.35)),f=texture2D(tN,astray(w*.75,g,.9));float near=1.-smoothstep(22.,80.,d);
  // trodden earth: paler and dusty at the sides, dark and beaten where most go, and there the rain stands in it
  float mud=smoothstep(.25,.75,trod+(b.x-.5)*.3)*(1.-dry),edge0=inside+((b.z-.5)*.7+(f.w-.5)*.3)*(1.-.85*grand);
  vec3 earth=soilOf(b,f,mud,dry);
  alb=mix(alb,earth,bare*mix(.96,.62,dry));cover*=1.-bare*.92;bump=mix(bump,((f.zw-.5)*1.1*near+(b.zw-.5)*.9)*(1.-.5*dry),bare);
  if(edge0<.3&&near>0.&&dry<1.){float low=g.y*.38+texture2D(tN,w/5.3).x*.62+(b.y-.5)*.12+.05*mud,p=smoothstep(.64,.665,low)*bare*smoothstep(.22,.42,trod)*near*(1.-dry);
    alb*=1.-.45*smoothstep(.57,.66,low)*bare*near*(1.-dry);alb=mix(alb,vec3(.030,.026,.020),p);bump*=1.-p*.985;pool=p*smoothstep(.3,-.1,edge0);}
  if(edge0<-.2)return bare;
  // rows of stones, no two laid quite alike and no row quite straight. Dressed ones are larger, and lie as the mason's string told them
  vec2 q=w+((g.zw-.5)*3.+(b.zw-.5)*.30)*(1.-step(.5,grand));q=mat2(.82,.57,-.57,.82)*q;float cut=step(.5,grand),deep=mix(.62,.94,cut);
  float row=floor(q.y/deep),a=q.x/((1.05+.5*hash12(vec2(row,3.)))*mix(1.,1.45,cut))+hash12(vec2(row,7.)),h=hash12(vec2(row,floor(a))),h2=fract(h*57.3);
  vec2 uv=vec2(fract(a),fract(q.y/deep)),e=min(uv,1.-uv)*vec2(mix(1.3,1.9,cut),deep),k=1.-smoothstep(vec2(0.),vec2(.085+.05*h2)*mix(1.,.45,cut),e);
  // over: here and there earth has been carried on to the edge even of a good street
  // dot1: a joint finer than a dot of the screen fades, or it would be a row of black dots
  // how high the stone stands, with its corners worn off, and how high the dirt lies: nowhere where somebody sweeps every morning
  float worn=.05,gap=(.012+.014*h2)*mix(1.,.55,cut)+min(d*.0012,.02),edge=worn-length(max(worn-e,0.)),dot1=length(fwidth(q))*.5,stands=smoothstep(gap*.4-dot1,min(gap+mix(.03,.012,cut)+dot1,.05),edge);
  float swept=smoothstep(.15,.75,grand),over=smoothstep(.40,.72,texture2D(tN,w/11.).y*.6+b.z*.4),lies=(smoothstep(.47,.70,texture2D(tN,w/16.).x*.6+b.y*.4)*1.5+.25*(f.x-.5)-.18*(h-.5))*(1.-swept)+.10+.9*(1.-smoothstep(.0,mix(1.1,.05+.75*over*over,swept),edge0+.12*(f.x-.5)));
  float on=mix(smoothstep(.75,.30,lies),smoothstep(-.10,.10,stands-lies),near)*smoothstep(-.05,.25,edge0);
  vec3 stone=mix(mix(vec3(.225,.205,.180),vec3(.345,.310,.260),h)*mix(vec3(1.),vec3(.88,.96,1.08),h2*.6)*(.66+.68*f.x)*(.72+.56*b.x),mix(vec3(.292,.274,.244),vec3(.402,.374,.326),h)*(.82+.36*f.x)*(.90+.20*b.x),cut);
  // a kerb along the edge of a good street, and a gutter behind it
  float kerb=smoothstep(.30,.60,grand)*near,rim=smoothstep(.02,.06,edge0)*(1.-smoothstep(.30,.34,edge0)),run=smoothstep(.34,.38,edge0)*(1.-smoothstep(.62,.72,edge0));
  stone=mix(stone,vec3(.42,.40,.36)*(.85+.3*f.x),rim*kerb);stone*=1.-.42*run*kerb;
  vec2 lean=k*k*sign(uv-.5)*mix(.95,.55,cut)+(vec2(h2,fract(h*91.7))-.5)*mix(.16,.04,cut);lean=(lean*mat2(.82,.57,-.57,.82)+((f.zw-.5)*.75+(b.zw-.5)*.35)*mix(1.,.35,cut))*near;
  alb=mix(alb*mix(1.,.62,near*(1.-stands)*(1.-smoothstep(.5,1.2,lies))),stone*stone0,on);bump=mix(bump,lean,on);cover*=1.-on;pool*=1.-on;
  return max(on,bare);
}`;
// What a ground shader has to change so that it asks: call is what sets \`laid\` and \`pool\`. The last two only fit grass land (glsl-green.js).
export const LEANS = '  n=normalize(mix(normalize(n+vec3(bump.x,0.,bump.y)),nr,',
  LIT = '  vec3 L=uLight;float nl=dot(n,L)',
  BOUNCE = 'vec3(.045,.060,.020)', // what grass throws back; earth and stone do not
  SEEN = '  gl_FragColor=vec4(film(air(c,vP)),1.);';
export const streets = (call, green = false) => [
  [LEANS, `  float pool=0.,laid=${call};\n${LEANS}`],
  [LIT, `  cover=max(cover,laid);\n${LIT}`],
  ...(green
    ? [
        [BOUNCE, `mix(${BOUNCE},vec3(.056,.049,.040),laid)`],
        // the sky in the puddles
        [SEEN, `  if(pool>0.)c=mix(c,skyAt(reflect(-V,n))*vec3(.42,.40,.37),pool*(.12+.70*pow(1.-sat(dot(n,V)),3.)));\n${SEEN}`], // prettier-ignore
      ]
    : []),
];
