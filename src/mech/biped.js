// Every mech in the line-up is a biped with Kestrel's skeleton, walk and inner mechanics. biped()
// supplies those, fitted to the proportions a mech asks for, along with health zones and hit
// volumes. The mech brings its armour, weapons and colours. Guide: src/mechs/README.md
import {Matrix4, Quaternion, Euler, Color} from 'three'
import {defineMech, both, blend, offset, frameOf, place, direct} from './blueprint.js'
import {heft, cube} from './brace.js'
import {body} from '../mechs/kestrel/armour.js'
import {outfit} from '../armory/outfit.js'
import {tidy} from '../armory/loadout.js'
import {trades} from '../armory/slots.js'
import {equip as fitOut} from './support.js'
import {string} from './chain.js'

const PI=Math.PI,O=[0,0,0]
// The pose the art is drawn in: left side, metres.
export const STANDARD={
  hip:[1.358,5.498,-.178],knee:[1.917,3.392,.837],ankle:[2.346,.788,-.15],
  waist:[0,5.5,-.178],chest:[0,6.425,0],neck:[0,8.592,.214],
  shoulder:[2.608,8.261,-.143],elbow:[3.235,6.808,-.156],wrist:[3.425,5.312,.693]
}
export const PAIRED=['pauldron','upperarm','forearm','hand','thigh','knee','shin','foot'],SINGLE=['head','chest','back','waist']
export const REGIONS=[...SINGLE,...PAIRED]
const GROUP={head:'head',chest:'torso',back:'torso',waist:'torso',...Object.fromEntries(PAIRED.map((r,i)=>[r,i<4?'arms':'legs']))}
const JOINT={head:'neck',chest:'chest',back:'chest',waist:'waist',pauldron:'pauldron',upperarm:'shoulder',forearm:'elbow',hand:'wrist',thigh:'hip',knee:'kneecap',shin:'knee',foot:'ankle'}

const each=(table,change)=>Object.fromEntries(Object.entries(table).map(([k,v])=>[k,change(v)]))
const less=(a,b)=>a.map((n,i)=>n-b[i]),size=v=>Math.hypot(...v),span=(a,b)=>size(less(b,a))
// Anything given as {L,R} differs between the sides.
export const pick=(v,side)=>v&&!Array.isArray(v)&&typeof v==='object'&&('L' in v||'R' in v)?v[side]:v
const sided=name=>PAIRED.includes(name)?['L','R']:['']

// The turn that lays a downward limb along v.
function swing(v){
  const [x,y,z]=v
  return [-Math.atan2(z,-y),0,Math.asin(x/size(v))]
}
const turning=t=>new Quaternion().setFromEuler(new Euler(...t))
const move=p=>new Matrix4().makeTranslation(...p)
const spin=q=>new Matrix4().makeRotationFromQuaternion(q)
const grown=g=>new Matrix4().makeScale(g,g,g)
const plain=m=>m.elements.every((n,i)=>Math.abs(n-(i%5?0:1))<1e-9)
// Puts a in place of b, thickens by g and, along the limb, stretches to the new length.
function limbFit([a,b],[c,d],g){
  const from=less(b,a),to=less(d,c),q=turning(swing(to)).multiply(turning(swing(from)).invert())
  const [x,y,z]=from.map(n=>n/size(from)),k=size(to)/size(from)-g
  const stretch=new Matrix4().set(g+k*x*x,k*x*y,k*x*z,0,k*x*y,g+k*y*y,k*y*z,0,k*x*z,k*y*z,g+k*z*z,0,0,0,0,1)
  return {matrix:move(c).multiply(spin(q)).multiply(stretch).multiply(move(a.map(n=>-n))),turn:spin(q).multiply(grown(g))}
}
const jointFit=(a,c,g)=>({matrix:move(c).multiply(grown(g)).multiply(move(a.map(n=>-n))),turn:null})
const mirrored=fit=>{
  const flip=new Matrix4().makeScale(-1,1,1),across=m=>m&&flip.clone().multiply(m).multiply(flip)
  return {matrix:across(fit.matrix),turn:across(fit.turn)}
}

// Joints that a mech leaves out keep their place next to the ones it moved.
function skeleton(given={},side){
  const f=each(given,v=>pick(v,side)),S=STANDARD
  const put=(name,from,scale=1)=>{f[name]??=offset(f[from],less(S[name],S[from]).map(n=>n*scale))}
  f.hip??=S.hip
  f.ankle??=[f.hip[0]+S.ankle[0]-S.hip[0],...S.ankle.slice(1)]
  put('knee','hip',(f.hip[1]-f.ankle[1])/(S.hip[1]-S.ankle[1]))
  f.waist??=[0,f.hip[1]+S.waist[1]-S.hip[1],f.hip[2]]
  put('chest','waist')
  f.shoulder??=offset(S.shoulder,less(f.chest,S.chest))
  put('elbow','shoulder');put('wrist','elbow')
  f.neck??=offset(S.neck,[0,f.shoulder[1]-S.shoulder[1],f.chest[2]-S.chest[2]])
  return f
}

const sum=(a={},b={})=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(axis=>[axis,blend([a[axis]||{},1],[b[axis]||{},1])]))
function extend(joint,more){
  for(const key of ['turn','move'])if(more[key])joint[key]=sum(joint[key],more[key])
  for(const key of ['at','aim','parent','follow','look','spin'])if(more[key]!==undefined)joint[key]=more[key]
}

// The joints of the body and what the guns do to them. How a mech moves on its feet is in carriage.js.
const bearing=(k,point)=>({
  base:{at:[0,0,0],move:{y:{lift:1,down:-2.6*k}}},
  waist:{at:point.waist,parent:'base'},
  chest:{at:point.chest,parent:'base',turn:{x:{down:.55}},aim:{mount:'heading',yaw:[-.7,.7],rate:2.2}},
  neck:{at:point.neck,parent:'chest'}
})
const limbs=(side,s,at)=>({
  ['hip.'+side]:{at:at.hip,parent:'waist'},
  ['knee.'+side]:{at:at.knee,parent:'hip.'+side},
  ['ankle.'+side]:{at:at.ankle,parent:'knee.'+side},
  ['kneecap.'+side]:{at:at.knee,parent:'hip.'+side,follow:{joint:'knee.'+side,by:.47}},
  ['pauldron.'+side]:{at:at.shoulder,parent:'chest'},
  ['shoulder.'+side]:{at:at.shoulder,parent:'chest',turn:{x:{down:-.55}}},
  ['elbow.'+side]:{at:at.elbow,parent:'shoulder.'+side,turn:{x:{down:-.5}}},
  ['wrist.'+side]:{at:at.wrist,parent:'elbow.'+side}
})

// What an arm does with its weapon. Use one, or a list of them, in `arms:{L,R}`.
// The pose at the end of the wind-up and the pose at the end of the strike, for each joint and axis.
function stroke(weapon,weapons,poses){
  if(weapons[weapon]&&!weapons[weapon].windup)throw Error('An arm swings during the wind-up of its weapon, and '+weapon+' has no windup')
  return each(poses,axes=>({turn:each(axes,([pull,reach])=>({['raise.'+weapon]:(pull+reach)/2,['strike.'+weapon]:(reach-pull)/2}))}))
}
// Points a mount of this arm at the target, with a kick when its weapon fires.
export const aim=(mount,{kick=.12,...limits}={})=>(s,weapons)=>({shoulder:{aim:{mount,pitch:[-1.7,.5],yaw:s<0?[-.25,.4]:[-.4,.25],rate:3.4,...limits},
  turn:{x:Object.fromEntries(Object.entries(weapons).filter(([,w])=>[].concat(w.mount).includes(mount)).map(([id])=>['recoil.'+id,-kick]))}}})
// Straight from the hip, with the shoulder behind it.
export const punch=weapon=>(s,weapons)=>stroke(weapon,weapons,{shoulder:{x:[.5,-1.75]},elbow:{x:[-1.5,.3]},chest:{y:[s*.35,-s*.45],x:[-.03,.12]}})
// Over the head and down.
export const chop=weapon=>(s,weapons)=>stroke(weapon,weapons,{shoulder:{x:[-2.5,-1]},elbow:{x:[-.7,.3]},chest:{y:[s*.2,-s*.2],x:[-.12,.2]}})
// Round from the outside, level with the chest.
export const sweep=weapon=>(s,weapons)=>stroke(weapon,weapons,{shoulder:{x:[-1.1,-1.15],z:[s*1,-s*.35]},elbow:{x:[-.35,.3]},chest:{y:[s*.5,-s*.6]}})

// Shots strike these, in part coordinates. Radii grow with the girth.
const VOLUMES={
  chest:[{box:[[0,7.73,.2],[3.6,2.1,3.3]]}],
  waist:[{box:[[0,5.78,-.05],[2.2,1.9,2]]}],
  back:[{box:[[0,8.38,-1.8],[3.8,3.4,1.6]]}],
  head:[{capsule:[[0,.45,-.3],[0,.5,.4]],r:.62}],
  pauldron:[{box:[[0,.1,.1],[1.9,2.1,3.7]]}],
  upperarm:[{capsule:[[0,0,0],[.627,-1.453,-.013]],r:.55}],
  forearm:[{capsule:[[0,.6,-.15],[0,-1.6,.05]],r:.55}],
  hand:[{capsule:[[0,-.25,0],[0,-.6,0]],r:.4}],
  thigh:[{capsule:[[0,.6,0],[0,2.2,0]],r:.75}],
  knee:[{capsule:[[0,0,0],[0,.1,.6]],r:.75}],
  shin:[{capsule:[[0,.4,0],[0,1.8,0]],r:.7}],
  foot:[{box:[[0,.65,.4],[1.35,1.3,3.3]]}]
}
const LIMB={
  thigh:{along:['hip','knee'],pose:{at:STANDARD.knee,turn:[-.462,-.005,.252]}},
  shin:{along:['knee','ankle'],pose:{at:STANDARD.ankle,turn:[.362,.023,.16],scale:[1,1.237,1]}},
  upperarm:{along:['shoulder','elbow'],pose:{at:STANDARD.shoulder}},
  forearm:{along:['elbow','wrist'],pose:{at:STANDARD.elbow,turn:swing(less(STANDARD.wrist,STANDARD.elbow)),scale:[1,span(STANDARD.elbow,STANDARD.wrist)/1.8,1]}}
}

// One colour for the eyes, lenses and lights.
function glowing(hex){
  const c=new Color(hex),mix=(to,k)=>c.clone().lerp(new Color(to),k).getHex()
  return {signal:[mix(0,.2),.11,.235,hex,2.25],hot:[mix(0xffffff,.55),.07,.21,mix(0xffffff,.12),4.8],glass:[mix(0,.93),.51,.141]}
}
// Bellows that fill a waist longer than Kestrel's.
function spine(f,length){
  for(let i=0,n=Math.max(1,Math.round(length/.21)),h=length/n;i<n;i++){
    const y=6.6+(i+.5)*h
    f.disk('dark',[0,y,-.142],'y',.69,h*1.04,.02,28)
    f.disk(i%3===1?'bronze':'mid',[0,y,-.142],'y',.79,h*.46,.03,28)
  }
}

// Every field there is. A misspelt one would otherwise do nothing, without a word.
const words=text=>text.split(' ')
const SPEC=words('id name mark blurb height glow finishes frame girth stance armour bones without parts joints arms mounts weapons zones hit chassis manner brace jets vents works lamp shots pilot cooling signals support heats coupling armory swap handling weather marks chains')
const FIELDS={armour:REGIONS,bones:REGIONS,hit:REGIONS,girth:[...REGIONS,'arms','legs','torso'],frame:Object.keys(STANDARD),stance:['toe','hand','head'],arms:['L','R'],
  chassis:words('radius mass walk boost strafe boostStrafe full turn grip accel thrust boostAccel boostThrust brake heave sway gravity hover jump steady gait trail')}
const ROWS={parts:words('joint off at turn scale mirror draw hit zone'),joints:words('parent part off at turn move aim follow look spin chain'),zones:words('hp vital sheds over on bolted armor plate lost weapons parts')}

// How many outfits of one mech stay built. The one it starts with always does.
const KEPT=24
export function biped(given){
  if(!given.armory)return build(given,given)
  // The same mech with other things on it. wear({left:'breach'}) keeps the rest as the class has it, see src/armory/README.md.
  // `guns` are more guns that it may pick up in a fight. With `instead` the hand that does so holds this very gun, to look
  // at or to test. The same outfit is the same object each time.
  const made=new Map(),names=new WeakMap(),name=gun=>names.get(gun)??(names.set(gun,name.next=(name.next??0)+1),name.next)
  const wear=(loadout={},guns=[],instead=null)=>{
    const own=tidy(given,loadout),mine=instead?.id??own[trades(given.armory.slots)==='L'?'left':'right']
    const more=[...new Map(guns.filter(g=>g.id!==mine).map(g=>[g.id,g])).values()].sort((a,b)=>a.id<b.id?-1:1),key=JSON.stringify([own,[instead,...more].map(g=>g&&name(g))])
    if(!made.has(key)){
      if(made.size>KEPT)made.delete([...made.keys()][1])
      made.set(key,build(outfit(given,own,more,instead),given,{wear,refit:(guns,{instead:gun}={})=>gun?wear(own,[],gun):wear(own,[...guns],instead)}))
    }
    return made.get(key)
  }
  return wear()
}
function build(put,given,more){
  const spec=string(fitOut(put)),held=id=>Object.values(spec.hands??{}).some(h=>h?.guns[id])
  const fail=message=>{throw Error('Mech '+(spec.id||'?')+': '+message)}
  const only=(table,known,what)=>{for(const key of Object.keys(table||{}))if(!known.includes(key))fail(what+' has no '+key+'. It takes '+known.join(', '))}
  only(given,SPEC,'the blueprint')
  for(const [key,known] of Object.entries(FIELDS))only(spec[key],known,key)
  only(spec.chassis?.trail,['L','R'],'chassis.trail')
  for(const [key,known] of Object.entries(ROWS))for(const [name,row] of Object.entries(spec[key]||{}))only(row,known,key.slice(0,-1)+' '+name)
  for(const [name,at] of Object.entries(spec.frame||{}))if(at.R?.[0]<0)fail('frame.'+name+'.R is written as on the left, with x outwards')
  for(const [name,g] of Object.entries(spec.girth||{}))if(!Object.values(Object(g)===g?g:[g]).every(n=>n>0))fail('girth.'+name+' must be more than 0')
  const S=STANDARD,{without=[],stance={}}=spec
  for(const id of without)if(!PAIRED.includes(id.split('.')[0])||!/\.[LR]$/.test(id))fail('without takes paired regions with a side, such as hand.R, not '+id)
  const frames={L:skeleton(spec.frame,'L'),R:skeleton(spec.frame,'R')},mean=(name,i)=>(frames.L[name][i]+frames.R[name][i])/2
  const girth=(region,side)=>pick(spec.girth?.[region],side)??pick(spec.girth?.[GROUP[region]],side)??1
  const legs=Math.min(...Object.values(frames).map(f=>span(f.hip,f.knee)+span(f.knee,f.ankle)))/(span(S.hip,S.knee)+span(S.knee,S.ankle))

  // Torso art is drawn in model coordinates. The chest follows the shoulders, the waist the hips.
  function torso(region){
    const g=girth(region),f=frames.L
    if(region==='waist')return {matrix:move(f.waist).multiply(new Matrix4().makeScale(mean('hip',0)/S.hip[0],g,g)).multiply(move(less(O,S.waist))),turn:grown(g)}
    const x=mean('shoulder',0)/S.shoulder[0],rise=S.shoulder[1]-S.chest[1],y=(mean('shoulder',1)-f.chest[1])/rise
    const z=f.chest[2]-g*S.chest[2],shear=(mean('shoulder',2)-g*S.shoulder[2]-z)/rise
    return {matrix:new Matrix4().set(x,0,0,0,0,y,0,f.chest[1]-y*S.chest[1],0,shear,g,z-shear*S.chest[1],0,0,0,1),turn:grown(g)}
  }
  // Where the art of each region was drawn, and the fit that takes it to this mech.
  const settle={
    head:(f,g)=>[{at:[0,8.577,.251],turn:stance.head||[.075,0,0]},jointFit(S.neck,f.neck,g)],
    pauldron:(f,g)=>[{at:offset(S.shoulder,[.006,.246,.036]),turn:[.081,-.086,.069],scale:[.943,1.038,1.089]},jointFit(S.shoulder,f.shoulder,g)],
    knee:(f,g)=>[{at:S.knee,turn:[0,.129,0]},jointFit(S.knee,f.knee,g)],
    hand(f,g,side){
      const [x,,z]=swing(less(f.wrist,f.elbow))
      return [{at:S.wrist,turn:pick(stance.hand,side)||[x+.181,0,z+.025]},jointFit(S.wrist,f.wrist,g)]
    },
    // The sole stays on the floor, whatever the height of the ankle.
    foot(f,g,side){
      const k=f.ankle[1]/S.ankle[1],[x,,z]=S.ankle
      return [{at:[x,0,z],turn:[0,pick(stance.toe,side)??.2,0],scale:[1.06,1.02,1.096]},
        {matrix:move([f.ankle[0],0,f.ankle[2]]).multiply(new Matrix4().makeScale(g,k,g)).multiply(move([-x,0,-z])),turn:grown(Math.min(g,k))}]
    }
  }
  function region(name,side){
    const s=side==='R'?-1:1,g=girth(name,side),f=frames[side||'L'],limb=LIMB[name]
    let [pose,fit]=limb?[limb.pose,limbFit(limb.along.map(n=>S[n]),limb.along.map(n=>f[n]),g)]:settle[name]?.(f,g,side)||[{at:O},torso(name)]
    if(s<0)fit=mirrored(fit)
    const [x,y,z]=pose.at
    return {...pose,joint:JOINT[name]+(side&&'.'+side),at:[s*x,y,z],mirror:s<0,girth:g,fit:plain(fit.matrix)?null:fit}
  }

  const joints=bearing(legs,frames.L)
  Object.assign(joints,both((side,s)=>limbs(side,s,each(frames[side],([x,y,z])=>[s*x,y,z]))))
  for(const [side,s] of [['L',1],['R',-1]])for(const act of [].concat(spec.arms?.[side]||[])){
    for(const [name,more] of Object.entries(act(s,spec.weapons||{})))extend(joints[joints[name]?name:name+'.'+side]||fail('arms.'+side+' moves '+name+', which is not a joint'),more)
  }
  for(const [name,j] of Object.entries(spec.joints||{})){
    const {off,part,...rest}=j
    if(part){
      // In the coordinates of a piece of gear, as a mount is.
      const {off=O,...gear}=spec.parts?.[part]||fail('joint '+name+' sits on '+part+', which is not in parts')
      const frame=frameOf({...gear,at:gear.at||offset((joints[gear.joint]||fail('part '+part+' hangs from '+gear.joint+', which is not a joint')).at,off)})
      rest.at=place(frame,rest.at||O);rest.parent||=gear.joint
      if(rest.spin)rest.spin={...rest.spin,axis:direct(frame,rest.spin.axis)}
    }
    if(joints[name]&&(off||rest.at))fail('joint '+name+' is placed by frame, not by off or at')
    if(joints[name])extend(joints[name],rest)
    else joints[name]={...rest,at:rest.at||offset((joints[rest.parent]||fail('joint '+name+' needs a parent')).at,off||O)}
  }

  // A side left out of a table gets the usual thing. null leaves it bare.
  const chosen=(table,name,side,usual)=>{const v=pick(table?.[name],side);return v===undefined?usual:v}
  const parts={},art={},longer=frames.L.chest[1]-frames.L.waist[1]-S.chest[1]+S.waist[1]
  for(const name of REGIONS)for(const side of sided(name)){
    const id=name+(side&&'.'+side)
    if(without.includes(id))continue
    const inner=chosen(spec.bones,name,side,name==='pauldron'?null:(f,s)=>{body[name](f.only('bone'),s);if(name==='waist'&&longer>.05)spine(f,longer/girth('waist'))}),outer=chosen(spec.armour,name,side,null)
    if(!inner&&!outer)continue
    parts[id]=region(name,side)
    const s=side==='R'?-1:1
    art[id]=f=>{inner?.(f,s);outer?.(f.only('armour'),s)}
  }
  const gear=Object.entries(spec.parts||{})
  for(const [id,{off,draw,zone,hit,...rest}] of gear){
    if(parts[id])fail('part '+id+' is the name of a region')
    const joint=joints[rest.joint]||fail('part '+id+' hangs from '+rest.joint+', which is not a joint')
    parts[id]={...rest,at:rest.at||offset(joint.at,off||O)};art[id]=draw||fail('part '+id+' needs draw(forge)')
  }

  // Gear belongs to the zone of the limb it hangs from, unless it names its own.
  const HOME={neck:'head',shoulder:'arm',pauldron:'arm',elbow:'arm',wrist:'arm',hip:'leg',knee:'leg',kneecap:'leg',ankle:'leg'}
  function home(joint){
    // The count stops a loop of parents, which defineMech then reports.
    for(let n=joint,left=Object.keys(joints).length;n&&left--;n=joints[n]?.parent){
      const [name,side]=n.split('.')
      if(HOME[name]&&(side||name==='neck'))return HOME[name]+(side||'')
    }
    return 'core'
  }
  // A gun on a coupling does not count: it falls off when the arm goes.
  // Nor do plates and bricks that lie on it: they go with it.
  const lies=zone=>!!spec.zones?.[zone]?.over
  const fixed=side=>gear.some(([,p])=>p.zone&&!held(p.zone)&&!lies(p.zone)&&p.zone!=='arm'+side&&home(p.joint)==='arm'+side)
  const zones={
    core:{hp:420,vital:true,armor:{front:.8,rear:1.3}},
    head:{hp:110,sheds:true,lost:{turn:.75}},
    ...both(side=>({['arm'+side]:{hp:190,sheds:!fixed(side)},['leg'+side]:{hp:210,lost:{speed:.45,turn:.7,jump:false}}}))
  }
  const standard=Object.keys(zones)
  for(const [name,z] of Object.entries(spec.zones||{})){
    const usual=zones[name]
    zones[name]={...usual,...z,armor:{...usual?.armor,...z.armor},lost:{...usual?.lost,...z.lost}}
  }
  for(const [,{zone,joint}] of gear)if(zone&&lies(zone))zones[zone].on=home(joint)
  const own=Object.fromEntries(Object.keys(zones).map(name=>[name,[]])),hit=[]
  for(const id of Object.keys(parts)){
    const p=spec.parts?.[id],[name,side]=id.split('.'),zone=p?.zone||home(parts[id].joint)
    if(!own[zone])fail('part '+id+' is in zone '+zone+', which is not defined')
    own[zone].push(id)
    for(const v of (p?p.hit:pick(spec.hit?.[name],side)||VOLUMES[name])||[])hit.push({zone,part:id,...v,r:v.r&&v.r*(p?Math.max(...p.scale||[1]):parts[id].girth)})
  }
  const mounts={heading:{part:'chest',at:[0,8,0]},...spec.mounts}
  for(const [name,z] of Object.entries(zones)){
    z.parts??=own[name]
    z.weapons??=Object.entries(spec.weapons||{}).filter(([id,w])=>{const at=[w.mount??[]].flat();return at.length?at.every(m=>z.parts.includes(mounts[m]?.part)):id===name}).map(([id])=>id)
    if(!z.parts.length&&!standard.includes(name))fail('zone '+name+' has no parts. Name it in the zone of a part')
    if(!z.parts.length)delete zones[name]
  }

  const root=Math.sqrt(legs),reach=Math.max(mean('shoulder',0)/S.shoulder[0],mean('ankle',0)/S.ankle[0])
  const {gait,trail,jump,walk=4.72,hover=.47,mass=1,...chassis}=spec.chassis||{},glide=Math.min(1,hover/.47),{jump:leap,...weight}=heft(mass),slow=root*cube(mass)
  return defineMech({
    ...spec,...more,joints,parts,mounts,zones,hit,finishes:{...spec.glow&&glowing(spec.glow),...spec.finishes},
    lamp:spec.lamp||{at:offset(frames.L.neck,[0,.284,1.1]),color:spec.glow||0xff0923,power:.065},
    // Every part, or only the ones named.
    build(f,only=Object.keys(art)){for(const id of only)art[id](f.part(id))},
    chassis:{
      radius:2.9*reach,mass,walk,boost:17.6,strafe:.72,boostStrafe:.97,full:3.2/4.72*walk,hover,
      ...weight,jump:jump===null?null:{...leap,...jump},...chassis,
      legs:['R','L'].map(side=>{
        const s=side==='L'?1:-1,{tilt,...slide}=trail?.[side]||{}
        return {id:side,joints:['hip','knee','ankle'].map(j=>j+'.'+side),sole:[0,-frames[side].ankle[1],.32*girth('foot',side)],
          // On thrusters the left knee comes up and the right leg streams behind with its toes down, both further back the harder
          // it pushes. Before a jump both feet stand on the floor. In the air the legs trail on the way up, fold at the top and
          // reach for the floor on the way down. A mech that runs keeps them under it.
          trail:{...sum(each(s>0
              ?{x:{boost:-.18*glide,fly:-.1,veer:-.6*glide},y:{apex:1.1,thrust:.35*glide,load:-1.2},z:{boost:.5*glide,thrust:.1*glide,haul:-.8*glide,fly:.3,rise:-.75,apex:.25}}
              :{x:{boost:.18*glide,fly:.1,veer:-.6*glide},y:{apex:.6,thrust:.4*glide,load:-1.2},z:{boost:-.45*glide,thrust:-1.05*glide,haul:-.6*glide,fly:-.35,rise:-.9,apex:-.3}},row=>each(row,n=>n*legs)),slide),
            tilt:blend([s>0?{air:.05,rise:.38,thrust:.1*glide}:{air:.3,rise:.3,thrust:.25*glide},1/girth('foot',side)],[tilt||{},1])}}
      }),
      // Step timing in seconds, and lift and slack in metres, tuned on Kestrel. time is the swing and rest the beat with
      // both feet down. toe is the pitch of the swinging foot, and stamp how hard it comes down.
      gait:{lead:.48,toe:.2,time:.64*slow,rest:.16*slow,settle:.4*slow,stamp:2.4,lift:.115*legs,arch:.62*legs,reach:.59/legs,slack:.075*legs,stance:2.35*mean('ankle',0)/S.ankle[0],glide:1.6,narrow:.28,...gait}
    }
  })
}
