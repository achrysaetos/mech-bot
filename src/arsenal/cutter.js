// The laser. The arena's crane brings one with five long burns in it, and a mech can wear one of its own.
// From the back: a pump with its fan, the bay with the crystal that makes the light, a stack of fins that keeps the
// crystal alive, and the lens in its hood. To fire it opens up: the two doors over the crystal swing out, a ring
// pulls the eight petals of the hood apart, and the lens comes forward out of its lamp ring. The fins heat up from
// the front to the back, so they show how much of a burn is left before the gun has to cool.
import {smoothstep} from 'three/src/math/MathUtils.js'
import {haze} from '../combat/support.js'
import {cutter as numbers} from './numbers.js'
import {PI, O, shape, slab, smith, shoe, handle, umbilical, eye, ringOf, bolts, stud, stencil, chevrons, counter, shutter, rails, rail, plaque, pipe, far, LAMP} from './gunsmith.js'

const W='white/light',B='blue/light',S='steel/mid',C='cast/frame',K='soot/dark',CU='copper/bronze'
// The axis of the beam, the lens at rest and how far it comes forward.
const X=-1,LENS=3.12,REACH=.2
// Petals: where they turn, how long they are from the top one round, and how far they lean in and swing out.
const HINGE={z:2.86,r:.7},LONG=[1.24,.92,.66,.56,.52,.56,.66,.92],SHUT=.2,WIDE=.56,PULL=.1
const PETALS=LONG.map((_,i)=>PI/2-i*PI/4)
// Doors over the crystal, and the fins in three blocks from the front to the back.
const DOOR={x:.37,y:.5,z:[-.8,1.12],turn:1.32},FINS=[2.16,1.82,1.48],BANK=.08
const out=a=>[-Math.sin(a),Math.cos(a),0]
const upright=(f,a)=>f.at([X,0,0],[0,0,a-PI/2])
const each=(list,name,make)=>Object.fromEntries(list.map((a,i)=>[name+'.'+i,make(a,i)]))
const strip=f=>f.face([X-.475,.445,BANK],'x',-1).at(O,[-PI/4,0,0])

const FOG=3               // metres of thick smoke that leave a third of the light
const HEAT=2.4,COOL=5     // seconds of burning until the last fin glows, and until all of them are dark again
// Smoke eats the light, and the fins of the gun remember how long it has been burning: `warm`, from 0 to 1.
const rules=battle=>{
  const lasers=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item==='cutter').map(w=>({f,w})))
  return {
    blow:(amount,{by,spec,at})=>spec?.item==='cutter'&&battle.clouds?.length?amount*Math.exp(-haze(battle.clouds,by.drive.muzzle(spec.mounts[0]).at,at)/FOG):amount,
    after(dt){
      for(const {f,w} of lasers){
        w.warm=Math.min(1,Math.max(0,(w.warm??0)+dt*(w.phase==='firing'?1/HEAT:-1/COOL)))
        f.drive.cues['warm.'+w.id]=w.warm
      }
    }
  }
}

// A gun with a number of `shots` shows them on a counter. A jam opens and shuts the hood, and `after` lets go of it again.
export const laser=row=>{const {shots}=row;return smith({...row,rules,after:{open:[[0,0]]}},{
  finishes:{
    [W]:[0x737a7d,.3,.5],[B]:[0x27466a,.28,.48],'fin/ember':[0x4a4e54,.72,.38],[CU]:[0x6a4735,.85,.4],
    'lens/glass':[0x0c2136,.82,.09],'coat/glass':[0x35607f,.8,.16],'aim/glass':[0x35110e,.75,.1],
    'crystal/glow':[0xb9d3ea,.05,.12,0x86b6ff,2.6],'lamp/glow':[0xcfe0f2,.05,.2,0x9cc4ff,5]
  },
  muzzle:[X,0,LENS+.32],tip:'lens',
  joints:{
    doorIn:{at:[X+DOOR.x,DOOR.y,.16],spin:{axis:[0,0,1],by:{doors:-DOOR.turn}}},
    doorOut:{at:[X-DOOR.x,DOOR.y,.16],spin:{axis:[0,0,1],by:{doors:DOOR.turn}}},
    ...each(PETALS,'petal',a=>({at:[X+HINGE.r*Math.cos(a),HINGE.r*Math.sin(a),HINGE.z],spin:{axis:out(a),by:{petals:WIDE}}})),
    ring:{at:[X,0,HINGE.z],move:{z:{petals:-PULL}}},
    lens:{at:[X,0,LENS],move:{z:{petals:REACH}}},
    fan:{at:[X,0,-1.7],spin:{axis:[0,0,1],by:{spun:26,burn:9}}},
    ...shots&&{counter:{at:[X-.475,.445,BANK],move:{z:{used:LAMP}}}}
  },
  // `raise` sinks while the clock of the burst takes over, so neither may count twice.
  signals:{
    petals:at=>Math.min(1,Math.max(at('raise')*1.35,at('burn'),at('open'))),
    doors:at=>Math.min(1,Math.max(at('raise')*1.35,at('burn'),smoothstep(at('warm'),.06,.3))),
    ...Object.fromEntries(FINS.map((_,i)=>['fin'+i,at=>.68*Math.min(1,Math.max(0,at('warm')*2.2-i*.6))]))
  },
  // The fins glow one block after the other, from the lens to the back.
  heats:Object.fromEntries(FINS.map((_,i)=>['fins.'+i,'fin'+i])),
  parts:{
    body:{draw:(f,fit)=>body(f,fit,shots),hit:[{box:[[X,0,-.4],[1.05,1.15,2.9]]},{box:[[X,0,1.6],[1.05,1.1,1.1]]},{box:[[X,0,2.95],[1.5,1.5,1.6]]}]},
    doorIn:{joint:'doorIn',draw:f=>door(f.at([X,0,0]).flip(-1),0)},doorOut:{joint:'doorOut',draw:f=>door(f.at([X,0,0]),shots)},
    ...each(PETALS,'petal',(a,i)=>({joint:'petal.'+i,draw:f=>petal(upright(f,a),i)})),
    ...each(FINS,'fins',(z,i)=>({draw:f=>fins(f.at([X,0,z]),i)})),
    ring:{joint:'ring',draw:f=>ring(f.at([X,0,0]))},
    lens:{joint:'lens',draw:f=>lens(f.at([X,0,LENS]))},
    fan:{joint:'fan',draw:f=>fan(f.at([X,0,-1.7]))},
    ...shots&&{counter:{joint:'counter',draw:f=>shutter(strip(f).flip(-1),shots)}}
  }
})}
export default laser({...numbers,name:'Laser',good:'Cuts off a part that has lost its plate.'})

function body(f,fit,shots){
  shoe(f,-.46)
  const g=f.at([X,0,0])
  pump(g,fit,shots);bay(g);housing(g,shots);stack(g);head(g);aim(g);bottle(g)
  if(shots){const c=strip(f);counter(c,shots);rails(c.flip(-1),shots)}
  umbilical(f,fit,[-.6,-.42,-.72])
  if(fit)handle(f,fit,-.5)
}

// The pump that feeds the crystal. Its air comes in through the fan behind.
function pump(f,fit,shots){
  f.hull(C,'z',[[-1.56,0,0,.86,.92,.24],[-1.48,0,0,.9,.98,.26],[-.98,0,0,.9,.98,.26],[-.86,0,0,.72,.78,.2]],.018)
  // Shroud, spokes and the dark behind the fan.
  pipe(f,S,[[.345,-1.86],[.39,-1.86],[.44,-1.78],[.44,-1.55],[.345,-1.55]],40,18)
  if(!far(f)){
    f.disk('bore',[0,0,-1.575],'z',.345,.03,.004,30)
    f.disk(C,[0,0,-1.83],'z',.1,.06,.014,20);f.disk('hazard',[0,0,-1.862],'z',.05,.012,.004,6)
    for(let i=0;i<3;i++){const a=PI/2+i*2*PI/3;f.link(S,[.08*Math.cos(a),.08*Math.sin(a),-1.83],[.4*Math.cos(a),.4*Math.sin(a),-1.8],.022,.005,8)}
    ringOf(f.face([0,0,-1.56],'z',-1),[0,0,.02],.43,12,.024,.13)
  }
  // The blue plate with its number, and a plain one on the side of the arm.
  for(const s of [-1,1]){
    const o=f.flip(s).face([.545,0,0],'x')
    slab(o,B,[[.94,-.2],[.94,.2],[1.05,.31],[1.4,.31],[1.52,.19],[1.52,-.23],[1.42,-.33],[1.04,-.33]],{t:.13,c:.05,b:.01})
    bolts(o,[[1.02,.19],[1.4,.23],[1.44,-.2],[1.05,-.24]],0,.026)
    if(s<0&&!far(f))stencil(o,shots?'0'+shots:'10',[1.23,-.01,0],.3,'stencil')
  }
  const r=f.face([0,.57,0],'y')
  slab(r,W,[[-.3,.92],[.3,.92],[.3,1.38],[.2,1.5],[-.2,1.5],[-.3,1.38]],{t:.12,c:.045,b:.01})
  if(!far(f))for(let i=0;i<3;i++)r.pad('gap',[0,1.24+i*.085,.001],.34,.04,.02,.018,.004)
  bolts(r,[[-.23,.98],[.23,.98]],0,.022);if(!far(f))eye(f,[0,.57,-1.06],.62)
}

// The bay: an open trough, the crystal in three saddles, a flash lamp on each side of it.
function bay(f){
  const lite=f.lite
  f.hull(C,'z',[[-.95,0,-.13,.84,.56,.16],[1.3,0,-.13,.84,.56,.16]],.016)
  for(const s of [-1,1])f.pad(C,[s*.36,.29,.16],.09,.36,2.08,.02,.012)
  for(const z of [-.89,1.23])f.pad(C,[0,.29,z],.8,.42,.1,.04,.012)
  f.pad(K,[0,.155,.16],.64,.02,2.04,.004,.003)
  f.disk('crystal/glow',[0,.335,.16],'z',.105,1.94,.03,6)
  if(far(f))return
  for(const x of [-.21,.21])f.link('chrome',[x,.25,-.8],[x,.25,1.14],.034,.006,lite?6:14)
  for(const z of [-.62,.16,.94]){
    f.pad(S,[0,.24,z],.56,.17,.12,.03,.008);pipe(f.at([0,.335,z]),CU,[[.105,-.05],[.15,-.05],[.15,.05],[.105,.05]],24)
  }
}

function housing(f,shots){
  for(const s of [-1,1]){
    const o=f.flip(s).face([.51,0,0],'x')
    // Two armoured slabs with a slanted joint between them. x runs to the back.
    slab(o,W,[[.84,-.02],[.84,.12],[.74,.23],[.04,.23],[-.14,-.37],[.52,-.37]],{t:.12,c:.045,b:.01})
    slab(o,W,[[-.03,.23],[-1.26,.23],[-1.26,-.27],[-1.16,-.37],[-.21,-.37]],{t:.12,c:.045,b:.01})
    bolts(o,[[.72,.12],[.12,.13],[.02,-.27],[.46,-.28],[-.16,.13],[-1.16,.13],[-1.14,-.26],[-.32,-.27]],0,.026)
    if(s<0&&!far(f)){
      o.at([.42,-.07,0]).panel(C,shape(.42,.24,.06),-.05,.018,.02,.02,.007)
      chevrons(o,[-.82,.12,0],.5,.05,5,B);plaque(o,[-.42,.12,0],.17,.1)
      if(!f.lite)stencil(o,'LASER',[-.68,-.24,0],.08,'stencil')
      for(let i=0;i<6;i++)o.pad('gap',[-.44-i*.1,-.07,.001],.05,.2,.02,.02,.004)
    }
    // Shoulder between the side and the door: cooling lines in clips, or the counter.
    if(!far(f)&&(s>0||!shots)){
      f.link(CU,[s*.44,.37,-.86],[s*.44,.37,1.2],.042,.006,12);f.link('rubber',[s*.485,.295,-.86],[s*.485,.295,1.2],.036,.006,12)
      for(const z of [-.66,.16,.98])f.at([s*.455,.335,z],[0,0,-s*PI/4]).pad(S,O,.28,.12,.1,.025,.008)
    }
    f.flip(s).pad(S,[.3,-.44,.1],.13,.1,2.3,.03,.01)
  }
}

// What carries the fins: two end plates on four tie rods, round the neck.
function stack(f){
  f.turn(C,O,'z',[[.3,1.2],[.3,2.5]],24)
  for(const [z,w] of [[1.3,1.1],[2.34,.86]]){f.pad(W,[0,0,z],w,w+.03,.1,.3*w,.02);if(!far(f))for(const x of [-1,1])for(const y of [-1,1])stud(f,x*.29,y*.29,z+.05,.034)}
  if(!far(f))for(const x of [-1,1])for(const y of [-1,1])f.link(CU,[x*.29,y*.29,1.3],[x*.29,y*.29,2.38],.045,.006,12)
}
// One block of fins. They get smaller towards the lens.
function fins(f,i){
  const n=far(f)?2:f.lite?3:4
  for(let k=0;k<n;k++){const z=(k-(n-1)/2)*.34/n,w=.94+i*.07-z*.2;f.pad('fin/ember',[0,0,z],w,w+.03,f.lite?.045:.034,.29*w,.006)}
}

// Neck, bell, the lamp ring behind the lens and the crown that carries the petals.
function head(f){
  f.turn(C,O,'z',[[.2,2.38],[.36,2.4],[.36,2.48],[.42,2.52],[.58,2.72],[.62,2.76],[.62,2.84],[.2,2.84]],40)
  if(!far(f))f.disk(CU,[0,0,2.44],'z',.395,.045,.008,40)
  if(!far(f))for(let i=0;i<8;i++)f.at(O,[0,0,i*PI/4]).hull(S,'z',[[2.42,0,.4,.07,.12,.02],[2.78,0,.6,.09,.12,.02]],.008)
  pipe(f,S,far(f)?[[.5,2.8],[.67,2.8],[.67,2.96],[.5,2.96]]:[[.5,2.8],[.655,2.8],[.675,2.82],[.675,2.94],[.655,2.96],[.5,2.96]],40,16)
  pipe(f,K,far(f)?[[.56,2.94],[.63,2.94],[.62,3.22],[.56,3]]:[[.56,2.94],[.63,2.94],[.63,3.2],[.61,3.22],[.585,3.2],[.56,3.0]],44,18)
  // Hidden behind the rim of the lens until that moves.
  pipe(f,'lamp/glow',[[.4,2.9],[.545,2.9],[.545,2.985],[.4,2.985]],40)
  if(!far(f))for(const a of PETALS){
    const u=f.at(O,[0,0,a-PI/2])
    for(const x of [-.15,.15])u.plate(S,'x',[[2.788,.6],[2.788,.7],[2.83,.76],[2.89,.76],[2.92,.7],[2.92,.6]],x-.03,x+.03,.007)
    u.disk('dark',[0,HINGE.r,HINGE.z],'x',.03,.4,.006,10)
  }
}
// The ring slides back on the bell and pulls every petal by its lever.
function ring(f){
  pipe(f,S,far(f)?[[.66,2.6],[.8,2.6],[.8,2.69],[.66,2.69]]:[[.66,2.6],[.79,2.6],[.8,2.61],[.8,2.68],[.79,2.69],[.66,2.69]],44,20)
  if(far(f))return
  for(const a of PETALS){const u=f.at(O,[0,0,a-PI/2]);u.pad('nickel',[0,.8,2.7],.12,.07,.16,.02,.006)}
}
// Drawn on top of the beam and shut: the front end leans towards the lens.
function petal(f,i){
  const l=LONG[i],top=i===0,w=.275,e=.27-.105*l
  const g=f.at([0,HINGE.r,HINGE.z],[SHUT,0,0]).face([0,.1,0],'y')
  // y runs to the back, so the front of the slab is at -l.
  slab(g,W,[[-w,.1],[w,.1],[w,-.12],[e+.05,-l+.09],[e-.03,-l],[-e+.03,-l],[-e-.05,-l+.09],[-w,-.12]],{t:.1,c:.04,b:.009,back:.03})
  if(far(f))return
  // Dark lining, and the lever to the ring.
  g.plate(K,'z',[[-w+.05,.02],[w-.05,.02],[e-.02,-l+.08],[-e+.02,-l+.08]],-.15,-.1,.008)
  g.plate(S,'x',[[.13,-.142],[.2,-.05],[.2,.02],[.14,.035],[.02,.0],[.02,-.142]].map(([a,b])=>[b,a]),-.05,.05,.007)
  bolts(g,[[-.18,.0],[.18,.0]],0,.026)
  if(l>.6)g.pad('gap',[0,-l*.5,.001],.1,l*.3,.02,.03,.004)
  if(top){g.at([0,-l+.2,0]).slash(0,0,0,.06,.16,B,3);bolts(g,[[-.13,-l+.42],[.13,-l+.42]],0,.022)}
}
// The lens in its mount: a deep dome that stands forward, so that it shows from the side.
function lens(f){
  f.turn(C,O,'z',[[0,-.24],[.46,-.24],[.46,-.12],[0,-.12]],36)
  pipe(f,'nickel',far(f)?[[.45,-.14],[.55,-.14],[.55,.01],[.45,-.02]]:[[.45,-.14],[.55,-.14],[.555,-.02],[.54,.01],[.5,.02],[.45,-.02]],48,20)
  if(!f.lite)ringOf(f,[0,0,.008],.522,16,.014)
  f.turn('lens/glass',O,'z',far(f)?[[.48,-.03],[.42,.095],[.26,.2],[0,.24]]:[[0,-.13],[.48,-.13],[.48,-.03],[.465,.03],[.42,.095],[.35,.155],[.26,.2],[.14,.23],[0,.24]],56)
  if(!far(f)){pipe(f,'coat/glass',[[.335,.135],[.365,.135],[.352,.165],[.332,.178]],48);pipe(f,'coat/glass',[[.17,.2],[.19,.2],[.186,.228],[.172,.234]],36)}
}

// A door over the crystal. Its inside is a radiator.
function door(f,shots){
  const {x,y,z:[a,b]}=DOOR,o=f.face([-x/2,y+.07,0],'y'),h=x/2
  slab(o,W,[[-h,-a],[-h,-b],[h-.06,-b],[h,-b+.06],[h,-a-.06],[h-.06,-a]].map(([u,v])=>[u,v]),{t:.06,c:.03,b:.008,back:.02})
  f.pad(CU,[-x/2+.01,y-.02,.16],x-.07,.02,b-a-.12,.004,.003)
  if(!far(f))for(const z of [-.6,.16,.92])f.disk(S,[-x,y,z],'z',.045,.16,.008,12)
  if(f.lite)return
  for(let i=0;i<9;i++)f.pad(S,[-x/2+.01,y-.04,-.64+i*.2],x-.1,.05,.025,.004,.003)
  bolts(o,[[-h+.07,.68],[-h+.07,-1.0],[-h+.07,-.16]],0,.022)
}

// Range finder over the fins, a tube with a small lens of its own.
function aim(f){
  const g=f.at([0,.78,0])
  g.turn(C,O,'z',far(f)?[[0,1.18],[.12,1.24],[.145,2.34],[0,2.34]]:[[0,1.18],[.09,1.19],[.12,1.24],[.12,1.86],[.145,1.92],[.145,2.34],[.12,2.34],[.12,2.24],[0,2.24]],28)
  pipe(g,W,[[.13,1.96],[.17,1.96],[.17,2.38],[.145,2.38],[.13,2.26]],28)
  g.turn('aim/glass',O,'z',[[0,2.22],[.13,2.22],[.13,2.32],[.11,2.36],[.07,2.385],[0,2.395]],24)
  for(const z of far(f)?[2.32]:[1.3,2.32])f.hull(S,'y',[[.4,0,z,.3,.124,.03],[.66,0,z,.2,.124,.03]],.01)
  if(far(f))return
  g.disk(CU,[0,0,1.86],'z',.137,.05,.008,24);for(const z of [1.3])g.disk(S,[0,0,z],'z',.142,.09,.012,24)
  g.hose('rubber',[[0,0,1.2],[0,-.02,1.1],[.03,-.12,1.06],[.04,-.26,1.1]],.028)
}
// Coolant under the bay, with a pipe to the fins and one to the pump.
function bottle(f){
  const y=-.64,x=-.1
  f.hull(C,'z',[[-.7,0,-.45,.4,.14,.03],[1.2,0,-.45,.4,.14,.03]],.012)
  f.turn('nickel',[x,y,0],'z',[[0,-.42],[.08,-.41],[.15,-.35],[.175,-.27],[.175,.94],[.15,1.02],[.08,1.08],[0,1.09]],28)
  if(!far(f))for(const z of [-.1,.72]){pipe(f.at([x,y,z]),C,[[.17,-.05],[.2,-.05],[.2,.05],[.17,.05]],28);f.pad(C,[x*.5,-.5,z],.26,.16,.12,.03,.008)}
  if(far(f))return
  f.hose(CU,[[x,y,1.07],[x,y,1.2],[x*.8,y+.05,1.32],[x*.4,-.52,1.42],[0,-.4,1.46]],.036);f.hose(CU,[[x,y,-.4],[x,y,-.54],[x*.8,-.58,-.7],[x*.4,-.5,-.84],[0,-.4,-.9]],.036)
  chevrons(f.face([x-.176,y,.3],'x',-1),[0,0,0],.4,.06,5,B)
}
function fan(f){
  const n=far(f)?3:f.lite?6:9
  f.disk(S,O,'z',.1,.1,.016,18)
  for(let i=0;i<n;i++)f.at(O,[0,0,i*2*PI/n]).at([0,.2,0],[0,.62,0]).plate('nickel','z',[[-.045,-.125],[.045,-.125],[.085,.09],[.05,.12],[-.075,.115]],-.008,.008,.004)
}
