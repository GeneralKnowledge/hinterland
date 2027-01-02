// Cloth that creases as whoever wears it moves: lines at the elbow, under the arm, in the groin and behind the knee, over the belt, and folds down a skirt or a cloak.
// No cloth is reckoned with and no point moves. How far each limb is bent says how deep it creases there, and only the light falls differently on it. It costs something
// only where somebody is near enough for a crease to be wider than a dot. For everybody in a crowd: glsl-folk.js (RUFFLED); for the one who plays: figF in glsl.js.
//   at     the place on a body that stands upright with its arms hanging, in metres, feet at 0, facing -z
//   b      which part: 1 to 4 legs, 5 to 8 arms (odd: left), 52 a cloak, 53 a cape, else the trunk and what hangs from it
//   steps  how many steps they have taken: with each the cloth falls anew
//   pull   of a limb: how far it is bent, how far it is lifted; of the trunk: the left and the right thigh, forward above 0, and both arms. Each is the sine of half the angle
//   own    a number of their own, 0 to 1, so that no two fall alike
export const RUFFLE = /* glsl */ `
// How high the cloth lies here, in metres, and how deep in a crease that is. Cloth that is pushed together lies in round rolls with sharp valleys between them.
// It creases where a limb bends and as much as it does; with each step it falls anew, never quite as it did before, while it is pulled straightest.
vec2 rolls(float x){x=sin(x);x=sqrt(x*x+.05);return vec2(x,1.-x);}
vec2 creased(vec3 at,float b,float j,vec4 pull,float own){
  float x=at.x,y=at.y,z=at.z,s=x<0.?-1.:1.;vec2 h;vec4 r=fract(sin(j*vec4(12.99,78.23,37.72,93.99)+own*vec4(41.,17.,67.,29.))*437.58);
  if(b>.5&&b<8.5){
    bool arm=b>4.5;float a=arm?atan(x*s-.225,-z):atan(x*s-.09,z),fold=arm?1.135:.50,in1=.5+.5*cos(a); // a: 0 on the side the limb closes to
    vec4 n=texture2D(tN,vec2(sin(a)*.06,y*.9+cos(a)*.05)+r.xy);float w=(n.x-.5)*5.;
    float k=(y-fold)/(.05+.035*r.z);h=rolls(y*(95.+45.*r.w)+(r.x-.5)*3.*sin(a)+w)*exp(-k*k)*(.15+.85*in1)*(.10+1.4*pull.x)*.0045; // at the elbow, behind the knee
    k=(y-(arm?1.36:.84))/(arm?.07:.06);h+=rolls(y*70.+(r.y-.5)*2.+1.8*sin(a)+w)*exp(-k*k)*(.3+.7*(arm?.5-.5*sin(a):.5-.5*cos(a)))*(.12+1.1*pull.y)*.005; // in the armpit, in the groin
    if(arm)h+=rolls(a*1.5+(y-1.)*(r.z>.5?24.:-24.)+w*.8)*smoothstep(.40,.62,n.y)*.0035; // and a sleeve turns a little round its arm
    return h;}
  float a=atan(x,-z);vec4 n=texture2D(tN,vec2(sin(a)*.2,y*.35+cos(a)*.17)+r.xy);float w=(n.x-.5)*6.;
  if(b>52.5&&b<53.5)return rolls(a*floor(4.+3.*r.z)+w*.8)*smoothstep(1.52,1.30,y)*(.6+.8*max(pull.z,pull.w))*.008; // a cape, from the neck outwards
  float edge=b==52.?1.:smoothstep(.0,.03,abs(y-.95));
  if(y>.95&&b!=52.){ // from under the arms across to the breast, and gathered over the belt
    vec2 q=vec2(x*s-.25,y-1.40);float l=length(q);h=rolls(atan(q.y,-q.x)*(8.+4.*r.z)+w)*smoothstep(.0,.06,abs(x))*exp(-l*l*24.)*(.25+1.6*(s<0.?pull.z:pull.w))*.007;
    h+=rolls(a*floor(8.+4.*r.w)+w+(y-1.)*14.*(r.x-.5))*exp(-(y-.95)*13.)*.006;
    return (h+rolls(y*34.+x*s*(20.*r.y-4.)+w)*smoothstep(.45,.66,n.y)*(.3+abs(pull.x-pull.y))*.0045)*edge;}
  float drag=clamp(x*12.,-1.,1.)*mix(pull.x,pull.y,smoothstep(-.05,.05,x)),down=smoothstep(.97,.60,y); // what hangs: in folds that open downwards, dragged along by the knee that goes forward
  h=rolls(a*floor(5.+3.*r.z)+w*.75+(.97-y)*drag*9.)*(.35+.65*down)*(.55+.9*abs(pull.x-pull.y))*.011;
  return (h+rolls(a*floor(9.+4.*r.w)+w)*exp(-abs(.95-y)*16.)*(b==52.?0.:.005))*edge;
}
vec2 ruffleAt(vec3 at,float b,float steps,vec4 pull,float own){
  float i=floor(steps),f=smoothstep(.25,.75,steps-i);if(f<=0.)return creased(at,b,mod(i,64.),pull,own);vec2 h=creased(at,b,mod(i+1.,64.),pull,own); // half of the time there is only one of them to work out
  return f>=1.?h:mix(creased(at,b,mod(i,64.),pull,own),h,f);}
// How much of it can be seen. px, py: from one dot to the next, across and up
float ruffleSeen(vec3 px,vec3 py){return 1.-smoothstep(.006,.016,max(length(px),length(py)));}
// n: which way it faces, comes back turned as the folds turn it; and how much light gets in there
float ruffleTurns(inout vec3 n,vec2 h,vec3 px,vec3 py,float much){
  vec3 u=cross(py,n),v=cross(n,px);float k=dot(px,u);vec3 g=(k<0.?-1.:1.)*(dFdx(h.x)*u+dFdy(h.x)*v)*much;
  if(length(g)>2.*abs(k))g*=0.;n=normalize(abs(k)*n-g); // steeper than that is only where two pieces meet
  return 1.-min(.45,h.y*55.)*much;}
`;
