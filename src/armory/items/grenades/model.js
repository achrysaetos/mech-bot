// The grenade launcher: a revolver for six shells as big as barrels. The drum is the gun. Everything else is only there to
// hold it: a beam beside the arm, a plate behind it, a yoke in front and a strap across the top. A shot throws the short
// barrel back into its yoke. Then the drum turns one chamber, the empty case flies out through the notch in the back
// plate, and a rammer drives a new shell into the next chamber down.
import {MathUtils} from 'three'
import {PI, O, shape, slab, smith, shoe, handle, umbilical, ringOf, bolts, plaque, stud, stencil, chevrons, rail, pipe, far, fine} from '../../../arsenal/gunsmith.js'

const {smoothstep,clamp}=MathUtils,{cos,sin,min}=Math
// The barrel lies over the top chamber. The drum turns about an axis that lies D below it.
const X=-1.32,Y=.3,D=.56,LOW=Y-D
const R=.214,BORE=.226,WALL=.274                        // radii of a shell, a chamber and its wall
const BACK=-.72,FRONT=.28,PLATE=[-.98,-.77],YOKE=[.5,.74],MUZZLE=1.86
const SLIDE=.24,NOSE=.13,DEEP=.62                       // metres: the barrel recoils, a nose stands out, a shell waits behind
const SIXTH=PI/3
const barrelAt=(f,z=0)=>f.at([X,Y,z]),drumAt=(f,z=0)=>f.at([X,LOW,z])
const n=(f,k=40)=>f.lite?(far(f)?10:20):k
// Where chamber k sits while the drum is at rest: 0 behind the barrel, the others outwards and round from there.
const seat=k=>[X-D*sin(k*SIXTH),LOW+D*cos(k*SIXTH)]
const arc=(r,a,b,k)=>Array.from({length:k+1},(_,i)=>{const w=a+(b-a)*i/k;return [r*cos(w),r*sin(w)]})

// ---- how it loads
// `wait` falls from 1 at the shot to 0 when the next one can go. `since` counts the shots since every chamber was full. After
// each shot the drum is back where it began, one chamber on, because all six are alike. Returns the drum in chambers, whether the
// first three hold no shell, and how far the new shell still has to go.
export const STEPS={turn:[.09,.27],feed:[.36,.52]}
export function stage(wait,since){
  if(!since)return {drum:0,empty:[0,0,0],feed:1}
  if(!wait)return {drum:0,empty:[0,1,0],feed:1}
  const t=1-wait,done=([a,b])=>smoothstep(t,a,b),[a,b]=STEPS.turn,u=clamp((t-a)/(b-a),0,1)
  // It winds up slowly and drops into its notch a little too far.
  const drum=u<1?u*u*(3-2*u):1+.045*Math.exp(-(t-b)*60)*sin((t-b)*150)
  return since===1?{drum,empty:[1,0,0],feed:1}:{drum,empty:[1,+(t<STEPS.feed[0]),0],feed:done(STEPS.feed)}
}
const read=pick=>at=>pick(stage(at('wait'),at('since')))
// What it is heard to do, and when.
const HEARD=[['turn',STEPS.turn[0]],['ram',STEPS.feed[0]]]
export function action(battle){
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item==='grenades').map(w=>({f,w,since:0,heard:HEARD.length})))
  return {
    fired(f,w){const g=guns.find(g=>g.w===w);if(g)Object.assign(g,{since:min(2,g.since+1),heard:0})},
    restage(){for(const g of guns)Object.assign(g,{since:0,heard:HEARD.length})},
    after(){
      for(const g of guns){
        const {f,w}=g,{id,spec}=w,{cues}=f.drive,wait=!g.since||w.phase==='ready'&&w.clock<=0?0:w.phase==='ready'?w.clock/spec.cooldown:1
        while(g.heard<HEARD.length&&(!wait||1-wait>=HEARD[g.heard][1])){
          const [what]=HEARD[g.heard++]
          if(what!=='ram'||g.since>1)battle.emit('gear',{who:f.id,weapon:id,what})
        }
        cues['wait.'+id]=wait;cues['since.'+id]=g.since
      }
    }
  }
}

// The shells of the first three chambers can vanish: they drop into the hollow axle, where nobody sees them.
const gone=k=>{const [x,y]=seat(k);return {at:[x,y,0],parent:'drum',move:{x:{['empty'+k]:X-x},y:{['empty'+k]:LOW-y},z:k===1?{back:-DEEP}:{}}}}
export const launcher=numbers=>smith(numbers,{
  finishes:{sand:[0x7d6846,.16,.6],gold:[0xa3762a,.82,.33],drum:[0x43464c,.8,.36],'copper/bronze':[0x6e4530,.85,.42],case:[0x96702f,.88,.34],band:[0x9a7a2c,.12,.55],
    olive:[0x3a4430,.2,.58],'bright/nickel':[0x85868a,.9,.27],lens:[0x20343c,.6,.12]},
  muzzle:[X,Y,MUZZLE+.12],tail:[X,Y,PLATE[0]],tip:'barrel',
  chambers:[[X,Y,BACK-.02]],casing:{part:'drum',draw:spentCase},
  joints:{
    barrel:{at:[X,Y,1.3],move:{z:{recoil:-SLIDE}}},
    drum:{at:[X,LOW,-.2],turn:{z:{drum:SIXTH}}},
    shell0:gone(0),shell1:gone(1)
  },
  signals:{drum:read(s=>s.drum),empty0:read(s=>s.empty[0]),empty1:read(s=>s.empty[1]),back:read(s=>1-s.feed)},
  parts:{
    body:{draw:body,hit:[{box:[[X+.1,Y+.1,-.1],[1.3,1.3,1.8]]}]},
    drum:{joint:'drum',draw:drum,hit:[{box:[[X,LOW,-.22],[1.66,1.66,1.02]]}]},
    shell0:{joint:'shell0',draw:f=>shellIn(f,0)},
    shell1:{joint:'shell1',draw:f=>shellIn(f,1)},
    barrel:{joint:'barrel',draw:barrel,hit:[{box:[[X,Y,1.3],[.9,.9,1.2]]}]}
  }
})

// ---- what stands still
function body(f,fit){
  shoe(f,-.3)
  beam(f);plate(f);yoke(f);strap(f);feeder(f);sight(f)
  umbilical(f,fit,[-.86,-.66,-1.24],{r:.085})
  if(fit)handle(f,fit,-.42)
}
// One forged beam between the arm and the drum carries everything.
function beam(f){
  f.hull('cast/frame','z',[[-1.34,-.36,.06,.13,.4,.04],[-1.16,-.36,.05,.15,.56,.05],[.66,-.36,.05,.15,.56,.05],[.9,-.37,-.1,.15,.26,.04],[1.62,-.37,-.12,.14,.22,.04],[1.7,-.37,-.12,.11,.16,.03]],.014)
  if(far(f)||f.lite)return
  const p=f.face([-.28,0,0],'x')
  for(const z of [-1.0,-.7,.72])p.pad('gap',[-z,.05,-.004],.2,.26,.03,.05,.004)
}
// The back plate closes four chambers. A notch leaves the fifth open for the case that flies out, and the sixth has the rammer.
function plate(f){
  const g=drumAt(f),[a,b]=PLATE,full=!f.lite,deg=PI/180
  g.plate('cast/frame','z',[[.92,-.02],[.92,.6],[.8,.66],[.46,.84],...arc(.86,68*deg,120*deg,8),...arc(.3,132*deg,168*deg,3),...arc(.86,180*deg,322*deg,14),[.76,-.2]],a,b,.022)
  f.link('steel/mid',[X,LOW,a-.02],[X,LOW,BACK+.02],.17,.012,28)
  if(far(f))return
  // Ground ramp round the notch, and the claw that pulls the case.
  const [x,y]=seat(1),c=f.at([x,y,0])
  if(full){
    const lip=arc(.3,132*deg,168*deg,3)
    for(let i=0;i<3;i++)g.link('bright/nickel',[...lip[i],b+.004],[...lip[i+1],b+.004],.014,.003,8)
  }
  c.at(O,[0,0,-PI*5/6]).pad('bright/nickel',[-.225,0,b+.02],.09,.13,.05,.02,.006)
  // Firing pin housing behind the barrel, with its cable.
  const p=barrelAt(f,a).face(O,'z',-1)
  p.hoop('steel/mid',[0,0,0],'z',.215,.13,.05,.012,n(f,30));p.disk('soot/dark',[0,0,-.004],'z',.14,.02,.004,20);p.disk('copper/bronze',[0,0,.03],'z',.075,.1,.014,20);p.disk('dark',[0,0,.09],'z',.05,.05,.01,6)
  if(!full)return
  bolts(g.face([0,0,a],'z',-1),[[-.8,.5],[-.8,.14],[-.62,-.3],[.3,-.12],[.06,.3]],0,.032)
  f.hose('rubber',[[X,Y,a-.12],[X+.1,Y+.02,a-.22],[X+.46,Y+.06,a-.2],[X+.82,Y-.08,a-.02]],.026)
}
// Feeder: shells come up the chute from the arm and slide across to the rammer, behind the chamber that needs one.
function feeder(f){
  const [x,y]=seat(2),z0=-1.52,z1=PLATE[0]+.01,g=f.at([x,y,0]),full=!f.lite
  // The trough runs behind the plate from the arm to the rammer.
  f.hull('cast/frame','x',[[x+.12,-1.24,y+.03,.44,.5,.08],[-.94,-1.24,y+.1,.44,.46,.08],[-.7,-1.24,y+.18,.36,.32,.07]],.018)
  pipe(g,'steel/mid',[[.02,z0+.02],[.24,z0+.02],[.265,z0+.05],[.265,z1],[.02,z1]],n(f,34),18)
  g.disk('cast/frame',[0,0,z0],'z',.2,.07,.014,n(f,24))
  if(far(f))return
  for(const z of [-1.4,-1.08])pipe(g,'copper/bronze',[[.25,z-.022],[.276,z-.022],[.276,z+.022],[.25,z+.022]],n(f,34))
  const c=f.face([x+.42,y-.2,-1.24],'y',-1)
  // Painted cover on the trough with a window: the crew sees that a shell is there.
  const s=f.face([-1.24,y+.06,-1.465],'z',-1)
  slab(s,'sand',[[-.34,-.19],[-.3,-.23],[.32,-.23],[.36,-.19],[.36,.15],[.3,.21],[-.3,.21],[-.34,.17]],{t:.06,c:.025,b:.008})
  stencil(s,'HE',[.0,.0,0],.2,'stencil')
  if(!full)return
  bolts(s,[[-.27,.14],[-.27,-.16],[.29,.14],[.29,-.16]],0,.022)
  ringOf(g.face([0,0,z0-.03],'z',-1),O,.14,6,.022)
  c.pad('steel/mid',[0,0,.0],.3,.2,.05,.03,.01)
  g.hose('rubber',[[-.02,.0,z0-.02],[-.02,.05,z0-.13],[.12,.3,z0-.1],[.3,.42,z0+.14],[.42,.5,PLATE[0]-.03]],.028)
  g.disk('copper/bronze',[-.02,0,z0-.04],'z',.05,.05,.008,6)
}
// Front: a ring that the barrel slides in, a tongue to the axle, and an arm to the beam. The noses stay in view beside it.
function yoke(f){
  const g=barrelAt(f),[a,b]=YOKE,full=!f.lite,k=n(f,40)
  pipe(g,'cast/frame',[[.29,a],[.42,a],[.45,a+.03],[.45,b-.03],[.42,b],[.29,b]],k,20)
  // A cone gathers the shell from its chamber.
  pipe(g,'steel/mid',[[BORE,a-.07],[.27,a-.1],[.34,a-.1],[.34,a+.02],[BORE,a+.02]],k,20)
  g.plate('cast/frame','z',[[-.24,-.34],[-.13,-D+.02],[-.15,-D-.06],[-.09,-D-.15],[.09,-D-.15],[.15,-D-.06],[.13,-D+.02],[.24,-.34]],a+.02,b-.02,.022)
  g.plate('cast/frame','z',[[.3,-.34],[.44,-.34],[.92,-.42],[.92,-.02],[.6,.26],[.34,.36],[.4,.0]],a+.02,b-.02,.022)
  f.link('steel/mid',[X,LOW,FRONT-.02],[X,LOW,a+.05],.09,.01,20)
  const h=drumAt(f,b-.02);h.disk('steel/mid',[0,0,.02],'z',.125,.07,.014,n(f,28));if(far(f))return
  h.disk('dark',[0,0,.07],'z',.075,.05,.01,6)
  // Bronze liner where the barrel slides.
  pipe(g,'copper/bronze',[[.27,b-.02],[.305,b-.02],[.305,b+.03],[.27,b+.03]],k,20)
  if(!full)return
  bolts(g.face([0,0,b-.02],'z'),[[.8,-.32],[.8,-.1],[.62,-.3]],0,.028);ringOf(g,[0,0,b-.002],.385,10,.02,.2)
}
// The strap ties the yoke to the back plate over the drum. It keeps two buffers for the barrel.
const BUFFER=[[-.3,.42],[.3,.42]]
function strap(f){
  const g=barrelAt(f),y0=.335,full=!f.lite,[a]=PLATE,b=YOKE[1]-.012
  // It is arched, so that it reads as a bridge from the side.
  g.plate('cast/frame','x',[[a,.3],[a,.44],[a+.1,.52],[b-.12,.52],[b,.44],[b,.3],[YOKE[0]-.06,.3],[YOKE[0]-.14,y0+.01],[BACK+.1,y0+.01],[BACK+.0,.3]],-.17,.17,.018)
  const t=g.face([0,.516,-.1],'y').at(O,[0,0,PI])
  slab(t,'sand',[[-.2,-.7],[-.27,-.62],[-.27,.5],[-.2,.62],[.2,.62],[.27,.5],[.27,-.62],[.2,-.7]],{t:.08,c:.032,b:.01})
  for(const [x,y] of BUFFER){
    const q=g.at([x,y,0]);q.link('cast/frame',[0,0,.36],[0,0,1.0],.085,.014,24)
    if(far(f))continue
    q.link('dark',[0,0,.32],[0,0,.4],.095,.012,24);q.link('copper/bronze',[0,0,.99],[0,0,1.03],.066,.006,20)
    if(full)for(const z of [.56,.8])q.link('steel/mid',[0,0,z],[0,0,z+.035],.0925,.006,24)
  }
  if(far(f))return
  chevrons(t,[0,-.52,0],.36,.1,4,'band');t.grille([0,.14,.012],.32,.4,4,'steel/mid',.035)
  // Cheek with the name of the gun, and the plate of its maker.
  const c=g.face([-.162,.43,-.12],'x',-1)
  if(!full){stencil(c,'GL 6',[.0,0,0],.15,'stencil');return}
  slab(c,'sand',shape(.62,.15,.03),{t:.035,c:.014,b:.005});stencil(c,'GL 6',[.08,0,0],.1,'stencil');plaque(c,[-.2,0,0],.13,.08)
  bolts(t,[[-.2,-.36],[.2,-.36],[-.2,.52],[.2,.52]],0,.026);rail(t,[0,-.24,0],.28,.1)
}
// Range quadrant for shots over a wall: an arc with a notch for every fifty metres, and a tube to look through.
function sight(f){
  const g=f.at([X-.36,Y+.6,-.08]),full=!f.lite
  f.link('steel/mid',[X-.12,Y+.5,-.08],[X-.36,Y+.6,-.08],.045,.008,14)
  g.plate('cast/frame','x',[[-.05,-.06],[.05,-.06],...arc(.29,-.25,1.72,full?14:6),...arc(.21,1.72,-.25,full?12:5)],-.022,.022,.008)
  g.link('steel/mid',[0,0,-.0],[0,.26,.05],.02,.004,10)
  const t=g.at([-.07,0,0],[-.16,0,0])
  t.link('cast/frame',[0,0,-.2],[0,0,.2],.062,.012,n(f,22));t.link('steel/mid',[0,0,.17],[0,0,.25],.08,.012,n(f,22));t.link('rubber',[0,0,-.27],[0,0,-.19],.072,.016,n(f,20))
  if(far(f))return
  t.disk('lens',[0,0,.246],'z',.06,.014,.004,n(f,20));g.disk('copper/bronze',[-.0,0,0],'x',.06,.09,.01,18)
  if(!full)return
  for(let i=0;i<9;i++){const w=i*.2;g.link('stencil',[-.026,.225*sin(w),.225*cos(w)],[-.026,(i%2?.25:.268)*sin(w),(i%2?.25:.268)*cos(w)],.006,.001,6)}
}

// ---- what moves
// Six chambers round a hollow axle. Two thick bands hold them together. The notches in the front one are where the bolt drops in.
function drum(f){
  const g=drumAt(f),full=!f.lite,k=n(f,34)
  for(let i=0;i<6;i++){
    const [x,y]=seat(i),c=f.at([x,y,0]),out=g.at(O,[0,0,i*SIXTH])
    if(far(f)){pipe(c,'drum',[[BORE,BACK],[WALL,BACK],[WALL,FRONT],[BORE,FRONT]],k);if(i>1)shellIn(f,i);continue}
    pipe(c,'sand',[[BORE,BACK+.02],[WALL-.012,BACK+.02],[WALL,BACK+.05],[WALL,FRONT-.1],[BORE,FRONT-.1]],k,20)
    pipe(c,'soot/dark',[[BORE-.004,BACK+.01],[BORE+.006,BACK+.01],[BORE+.006,FRONT-.02],[BORE-.004,FRONT-.02]],n(f,24))
    // Mouth: a ground steel collar with a rounded lip.
    pipe(c,'bright/nickel',[[BORE-.006,FRONT-.12],[WALL+.005,FRONT-.12],[WALL+.005,FRONT-.03],[WALL-.02,FRONT],[BORE+.014,FRONT],[BORE-.006,FRONT-.02]],k,20)
    // Flute between two chambers.
    const w=out.at(O,[0,0,SIXTH/2])
    w.pad('drum',[0,.56,(BACK+FRONT)/2-.04],.26,.2,FRONT-BACK-.2,.04,.014);if(full)w.pad('gap',[0,.655,(BACK+FRONT)/2-.02],.1,.03,.24,.04,.006)
    if(i>1)shellIn(f,i)
    if(!full)continue
    const top=out.at([0,D+WALL,0]).face(O,'y');top.pad('steel/mid',[0,.09,.0],.1,.16,.03,.03,.006)
  }
  for(const [z,l,r] of [[-.42,.17,.862],[.06,.12,.862]]){
    // The band follows the chambers: a steel ring that is cut away over the flutes.
    const ring=[];for(let i=0;i<6;i++){const c=PI/2+i*SIXTH;for(const [q,w] of [[r,-.36],[r,-.18],[r,0],[r,.18],[r,.36],[r-.07,.45],[r-.07,SIXTH-.45]])ring.push([q*cos(c+w),q*sin(c+w)])}
    g.plate('steel/mid','z',ring,z-l/2,z+l/2,.014)
  }
  // Front star, and behind it the ratchet that turns the drum.
  const hub=[];for(let i=0;i<12;i++){const w=i*PI/6+PI/2;const q=i%2?.38:.3;hub.push([q*cos(w),q*sin(w)])}
  g.plate('cast/frame','z',hub,FRONT-.08,FRONT-.015,.012)
  g.plate('steel/mid','z',arc(.32,0,2*PI-PI/12,23).map(([x,y],i)=>i%2?[x*.84,y*.84]:[x,y]),BACK-.03,BACK+.03,.006)
  if(!full)return
  for(let i=0;i<6;i++)stud(g.at(O,[0,0,(i+.5)*SIXTH]),0,.27,FRONT-.015,.024)
}
function barrel(f){
  const g=barrelAt(f),full=!f.lite,k=n(f,40)
  // Ground steel that slides in the yoke.
  pipe(g,'bright/nickel',[[BORE+.01,.46],[.272,.46],[.272,1.16],[BORE+.01,1.16]],k,20)
  pipe(g,'soot/dark',[[BORE,.47],[BORE+.014,.47],[BORE+.014,MUZZLE-.05],[BORE,MUZZLE-.05]],n(f,30))
  // Fat jacket with five cooling fins.
  pipe(g,'cast/frame',[[.25,1.04],[.36,1.04],[.39,1.07],[.39,1.16],[.33,1.18],[.33,1.52],[.25,1.52]],k,20)
  if(!far(f))for(let i=0;i<5;i++)pipe(g,'steel/mid',[[.32,1.205+i*.062],[.4,1.205+i*.062],[.4,1.233+i*.062],[.32,1.233+i*.062]],k,20)
  // Muzzle: a thick steel crown, painted round its waist and worn bright at the lip.
  pipe(g,'cast/frame',[[.258,1.5],[.38,1.5],[.45,1.56],[.45,1.62],[.258,1.62]],k,22)
  pipe(g,'sand',[[.3,1.6],[.468,1.6],[.468,1.72],[.3,1.72]],k,22)
  pipe(g,'cast/frame',[[BORE+.01,1.7],[.45,1.7],[.45,1.79],[.41,1.835],[BORE+.03,1.835],[BORE+.01,1.8]],k,24)
  pipe(g,'bright/nickel',[[BORE+.004,1.8],[BORE+.004,1.835],[BORE+.026,MUZZLE],[.305,MUZZLE],[.318,1.848],[.318,1.8]],k,24)
  // Rods into the two buffers on the strap.
  for(const [x,y] of BUFFER){
    const q=g.at([x,y,0]);q.link('chrome',[0,0,.86],[0,0,1.12],.05,.006,20);q.link('steel/mid',[0,0,1.08],[0,0,1.17],.078,.012,6)
    g.hull('cast/frame','z',[[1.05,x*.94,y*.86,.17,.22,.04],[1.15,x*.94,y*.86,.17,.22,.04]],.012)
  }
  if(!full)return
  for(let i=0;i<8;i++){const w=(i+.5)*PI/4;g.at(O,[0,0,w]).pad('dark',[.47,0,1.66],.02,.09,.06,.02,.004)}
  for(let i=0;i<12;i++){const w=i*PI/6;g.disk('bore',[.37*cos(w),.37*sin(w),1.832],'z',.019,.02,.003,12)}
}

// ---- ammunition
// A shell in its chamber: a gold nose with a steel fuze and a dark case.
function shellIn(f,k){nose(f.at([...seat(k),FRONT+NOSE]));if(!far(f))f.at([...seat(k),0]).disk('case',[0,0,BACK+.32],'z',R,.02,.004,n(f,20))}
// The fuze is at the origin and points along +z. `long` is how much of its body is drawn.
export function nose(f,long=.46){
  const k=n(f,32)
  f.turn('gold',O,'z',[[0,-.03],[.06,-.035],[.115,-.06],[.162,-.108],[.193,-.17],[R-.004,-.245],[R-.004,-.28],[0,-.28]],k)
  f.turn('olive',O,'z',[[0,-.31],[R,-.31],[R,-long],[0,-long]],k)
  if(far(f))return
  f.turn('copper/bronze',O,'z',[[0,-.272],[R+.004,-.272],[R+.004,-.316],[0,-.316]],k)
  f.turn('steel/mid',O,'z',[[0,0],[.03,0],[.044,-.012],[.06,-.05],[0,-.05]],f.lite?10:20)
}
// What is left of it after the shot. The base is at the origin and the mouth in front, as src/arena/cases.js wants it.
function spentCase(f){
  const g=fine(f),k=far(f)?10:f.lite?18:30
  g.turn('case',O,'z',[[.02,.014],[.16,.014],[.17,0],[.2,0],[.252,.012],[.252,.045],[.212,.06],[.212,.085],[.222,.11],[.222,.66],[.21,.68],[.2,.68],[.2,.1]],k)
  g.disk('bright/nickel',[0,0,.008],'z',.07,.024,.004,20)
  if(far(f))return
  pipe(g,'soot/dark',[[.2,.54],[.2255,.56],[.2255,.685],[.2,.685]],k)
  pipe(g,'band',[[.21,.36],[.226,.36],[.226,.41],[.21,.41]],k)
}
