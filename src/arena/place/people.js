// Twenty people in four poses, modelled as solid bodies and photographed once from the front, a little from below.
// One picture says what each point is, the other which way it faces, so every seat takes the light where it stands.
// tone: R how light the stuff is, G how much of it is coat, B how much is skin, A cover
// side: the way it faces, right, up and to the front, each from 0 to 1. Both are multiplied by the cover
import {LinearFilter, LinearMipmapLinearFilter, UnsignedByteType, WebGLRenderTarget} from 'three'
import {Pass} from '../../render/screen.js'

export const WHO=20,POSES=4,WIDE=.56,TALL=2.3
const BODIES=`
layout(location=0) out vec4 tone;layout(location=1) out vec4 side;
float who,pose,tall,broad,cut,hat,hair,build;
float die(float k){return fract(sin(who*127.1+k*311.7)*43758.5453);}
float toss(float k){return fract(sin(who*127.1+k*311.7+pose*74.7)*43758.5453);}
float grain(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 a=vec4(0.,57.,21.,78.)+dot(i,vec3(1.,57.,21.));
  vec4 l=fract(sin(a)*43758.5453),h=fract(sin(a+1.)*43758.5453),x=mix(l,h,f.x);
  vec2 y=mix(x.xz,x.yw,f.y);return mix(y.x,y.y,f.z);
}
float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float limb(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float t=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*t)-mix(r,s,t);}
float egg(vec3 p,vec3 c,vec3 r){p-=c;float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
vec3 elbow[2],hand[2],shoulder[2];vec3 hip,neck,head;
void stand(){
  tall=.94+.12*die(1.);broad=.9+.2*die(2.);build=die(3.);hat=die(4.);hair=die(5.);cut=die(6.);
  bool sits=pose<.5;
  float lean=(toss(7.)-.5)*.06,bow=(toss(8.)-.5)*.08;
  hip=vec3(0.,sits?.5:.93*tall,sits?-.08:0.);
  neck=hip+vec3(lean,.5*tall,sits?.02:.03+bow*.5);
  head=neck+vec3(lean*.5+(toss(9.)-.5)*.03,.155,.025);
  for(int i=0;i<2;i++){
    float s=i==0?-1.:1.,a=toss(10.+float(i)),b=toss(12.+float(i)),kind=toss(14.);
    shoulder[i]=neck+vec3(s*.158*broad,-.055,-.01);
    if(sits){elbow[i]=neck+vec3(s*.2*broad,-.3,.05);hand[i]=vec3(s*(.05+.06*a),.6+.05*b,.3);}
    else if(pose<1.5){
      if(kind<.35){elbow[i]=neck+vec3(s*.195*broad,-.27,.07);hand[i]=neck+vec3(-s*.09,-.24-.03*s,.19);}          // arms folded
      else if(kind<.6){elbow[i]=neck+vec3(s*.212*broad,-.29,-.05);hand[i]=hip+vec3(s*.145,.0,.11);}                 // hands in the pockets
      else if(i==0){elbow[i]=neck+vec3(s*.2*broad,-.3,.0);hand[i]=neck+vec3(s*.19,-.56,.06);}
      else{elbow[i]=neck+vec3(s*.2*broad,-.26,.1);hand[i]=neck+vec3(s*.09,-.14+.1*a,.27);}                        // something in one hand
    }
    else if(pose<2.5){elbow[i]=neck+vec3(s*.195*broad,-.25+.05*a,.1);hand[i]=neck+vec3(s*.032,-.19+.08*toss(16.)+.02*s,.3);}
    else{
      float up=kind<.45&&i==(cut<.5?0:1)?.45:1.;                                                                   // some raise only one fist
      elbow[i]=shoulder[i]+vec3(s*(.015+.035*a),mix(-.2,.2,step(.9,up))+.06*b*up,.08);
      hand[i]=up>.9?elbow[i]+vec3(s*(.03-.09*b),.25,.03+.05*a):elbow[i]+vec3(-s*.03,.2,.16);
    }
  }
}
// Distance, and what is there: 0 trousers, 1 coat, 2 skin, 3 hair, 4 hat, 5 shoes.
vec2 body(vec3 p){
  bool sits=pose<.5;vec2 d=vec2(9.,0.);
  float legs=9.,feet=9.;
  for(int i=0;i<2;i++){
    float s=i==0?-1.:1.;vec3 a=hip+vec3(s*.085,-.02,0.),k,f;
    if(sits){k=vec3(s*(.1+.05*toss(20.)),.5,.36);f=vec3(s*.11,.07,.3);}
    else{f=vec3(s*(.1+.05*toss(21.+float(i))),.07,(toss(23.)-.5)*.14*s);k=mix(a,f,.5)+vec3(s*.01,0.,.04);}
    legs=min(legs,join(limb(p,a,k,.088,.064),limb(p,k,f,.064,.05),.03));
    feet=min(feet,egg(p,f+vec3(s*.015,-.03,.06),vec3(.05,.045,.13)));
  }
  d=vec2(legs,0.);if(feet<d.x)d=vec2(feet,5.);
  // The coat: chest, belly and hem, and the sleeves grown into the shoulders.
  vec3 mid=mix(hip,neck,.5);
  float girth=mix(.9,1.2,build*build);
  float coat=join(egg(p,mix(hip,neck,.68),vec3(.172*broad,.21,.115)),egg(p,mix(hip,neck,.3)+vec3(0.,0.,.012*girth),vec3(.152*broad*girth,.22,.118*girth)),.09);
  // It falls straight over the hips and ends in a hem.
  vec2 skirt=(p.xz-hip.xz)/vec2(max(.186,.172*girth),max(.118,.118*girth));float hem=hip.y-(sits?.02:.05+.09*die(9.));
  coat=join(coat,max((length(skirt)-1.)*.105,max(hem-p.y,p.y-hip.y-.14)),.07);coat=max(coat,hem-p.y);
  coat=join(coat,limb(p,neck+vec3(-.135*broad,-.05,-.01),neck+vec3(.135*broad,-.05,-.01),.055,.055),.08);
  float arms=9.;
  for(int i=0;i<2;i++)arms=min(arms,join(limb(p,shoulder[i],elbow[i],.062,.052),limb(p,elbow[i],mix(elbow[i],hand[i],.88),.052,.04),.025));
  coat=join(coat,arms,.035);
  // Cloth hangs in folds, most of all at the bends.
  if(coat<.05){
    coat-=.011*(grain(p*vec3(21.,8.,15.)+who*7.)-.5)+.007*(grain(p.yxz*vec3(34.,17.,20.)+who*3.)-.5);
    float zip=abs(p.x-mix(hip.x,neck.x,clamp((p.y-hip.y)/.5,0.,1.))-.004);
    if(p.z>hip.z+.05&&p.y<neck.y-.03&&cut<.75)coat+=.012*smoothstep(.014,.002,zip);
  }
  // Collar, or a hood that lies on the back.
  float collar=max(limb(p,neck+vec3(0.,-.03,-.015),neck+vec3(0.,.035,-.02),.085,.078),-limb(p,neck,head,.055,.05));
  coat=min(coat,collar);
  if(coat<d.x)d=vec2(coat,1.);
  float skin=9.;
  for(int i=0;i<2;i++){
    vec3 to=normalize(hand[i]-elbow[i]);
    skin=min(skin,join(limb(p,hand[i]-to*.02,hand[i]+to*.045,.036,.028),limb(p,hand[i],hand[i]+vec3(i==0?.035:-.035,.015,.02),.014,.011),.015));
  }
  if(skin<d.x)d=vec2(skin,2.);
  // The head is worth its many shapes only from close by.
  float away=length(p-head-vec3(0.,-.03,0.))-.2;
  if(away>.08){if(away<d.x)d=vec2(away,2.);}
  else{
    skin=limb(p,neck,head,.05,.048);float skull=join(egg(p,head+vec3(0.,.022,-.012),vec3(.076,.095,.094)),egg(p,head+vec3(0.,-.05,.026),vec3(.054,.062,.058)),.05);
    vec3 q=p-head;q.x=abs(q.x);
    skull=join(skull,egg(q,vec3(0.,-.018,.093),vec3(.013,.026,.018)),.02);                                          // nose
    skull+=.009*exp(-dot((q-vec3(.031,.012,.08))*vec3(38.,60.,30.),(q-vec3(.031,.012,.08))*vec3(38.,60.,30.)));       // eyes
    skull=min(skull,egg(q,vec3(.077,-.005,-.008),vec3(.011,.028,.018)));
    skin=min(skin,skull);if(skin<d.x)d=vec2(skin,2.);
    // Hair, long or short, or a cap, a knitted hat or a hood.
    bool capped=hat<.24,knit=hat>.8;
    float mane=max(egg(p,head+vec3(0.,.035,-.022),vec3(.087,.098,.1)+.006*grain(p*60.)),dot(q-vec3(0.,.055,.05),vec3(0.,-.72,.7)));
    if(hair<.42)mane=min(mane,max(egg(p,head+vec3(0.,-.06,-.045),vec3(.093,.15,.07)+.008*grain(p*vec3(80.,9.,80.))),q.z-.03));
    if(hair>.88)mane=9.;
    if(mane<d.x)d=vec2(mane,3.);
    if(capped||knit){
      float top=max(egg(p,head+vec3(0.,.045,-.012),vec3(.09,knit?.1:.082,.104)),head.y+(knit?.028:.05)-p.y);
      if(capped)top=min(top,max(egg(p,head+vec3(0.,.052,.1),vec3(.07,.012,.085)),-q.z+.04));
      if(top<d.x)d=vec2(top,4.);
    }
  }
  if(pose>.5&&pose<1.5&&toss(14.)>=.6){float cup=limb(p,hand[1]+vec3(0.,-.02,.03),hand[1]+vec3(0.,.08,.035),.03,.036);if(cup<d.x)d=vec2(cup,4.);}
  return d;
}
void main(){
  vec2 grid=st*vec2(${WHO}.,${POSES}.);who=floor(grid.x);pose=${POSES-1}.-floor(grid.y);
  vec2 at=fract(grid)*vec2(${WIDE},${TALL.toFixed(1)})-vec2(${WIDE/2},0.);
  stand();
  vec3 way=normalize(vec3(0.,.16,-1.)),eye=vec3(at.x,at.y-.16*.6,.6);
  float t=0.;vec2 d=vec2(1.,0.);
  for(int i=0;i<56;i++){d=body(eye+way*t);t+=d.x*.86;if(d.x<.0012||t>1.1)break;}
  tone=side=vec4(0.);
  float cover=t>1.1?0.:1.;
  if(cover>0.){
    vec3 p=eye+way*t;vec2 e=vec2(1.,-1.)*.003;
    vec3 n=normalize(e.xyy*body(p+e.xyy).x+e.yyx*body(p+e.yyx).x+e.yxy*body(p+e.yxy).x+e.xxx*body(p+e.xxx).x);
    float shut=0.;for(int i=1;i<5;i++){float h=.028*float(i);shut+=(h-body(p+n*h).x)/float(i);}
    float open=clamp(1.-3.2*shut,.18,1.);
    int id=int(d.y+.5);
    float light=1.,coat=0.,skin=0.;
    if(id==0){light=.35+.75*die(30.);}
    else if(id==1){coat=1.;light=.92+.16*grain(p*90.);if(cut>.75&&abs(p.x-mix(hip.x,neck.x,.5))<.035+.03*(p.y-hip.y)&&p.z>hip.z+.06){coat=0.;light=1.6*die(31.)+.2;}}
    else if(id==2){
      skin=1.;vec3 q=p-head;
      // Beards, brows and mouths.
      float beard=step(.55,die(32.))*step(.42,hair)*smoothstep(-.02,-.045,q.y)*step(length(q),.16);
      light*=1.-.62*beard;light*=1.-.4*smoothstep(.006,.002,abs(q.y-.03))*step(length(q),.14)*step(.012,abs(q.x));
      light*=1.-.35*smoothstep(.006,.001,abs(q.y+.052))*step(abs(q.x),.024)*step(length(q),.14);
      light*=1.-.7*smoothstep(.011,.006,length((q.xy-vec2(sign(q.x)*.031,.012))*vec2(1.,1.5)))*step(0.,q.z)*step(length(q),.14);
    }
    else if(id==3){light=mix(.12,.75,pow(die(33.),2.5))*(.7+.6*grain(p*vec3(110.,14.,110.)));}
    else if(id==4){coat=step(.5,die(34.));light=coat>.5?.8:.25+2.*die(35.)*die(35.);}
    else light=.2;
    tone=vec4(clamp(light*.6*open,0.,1.),coat,skin,1.);side=vec4(n*.5+.5,1.);
  }
}`
export function photograph(){
  const cell=96,target=new WebGLRenderTarget(WHO*cell,POSES*cell*4,{count:2,type:UnsignedByteType,depthBuffer:false,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,anisotropy:4})
  const pass=new Pass('people',{},BODIES)
  return {tone:target.textures[0],side:target.textures[1],develop(r){pass.run(r,target);r.setRenderTarget(null)},dispose(){target.dispose();pass.mesh.material.dispose()}}
}
