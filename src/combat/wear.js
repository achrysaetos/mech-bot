// What damage does to a mech long before a part comes off. Every zone has armour plate on each side and
// machinery behind it (mech/works.js). A shot wears the plate it meets. What gets through grinds the
// machinery that sits near its line, and everything that this machinery does gets worse with it.
// Interface: README.md, "Armour and machinery".
import {Vector3, MathUtils} from 'three'
import {SOUND} from '../mech/works.js'

const {min,max,exp,hypot}=Math,{clamp}=MathUtils,vector=(...v)=>new Vector3(...v)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const STAGES=['sound','worn','failing','dead'],STAGE=[.16,.5,.95]
export const stageOf=wear=>STAGE.filter(s=>wear>=s).length
const LEAK=[.12,.4]       // share of a shot that reaches the machinery through whole plate, and through plate that is about to go
const STOP=.35            // share of a shot that whole plate keeps from the structure of the zone
const BARE=1.18           // and how much more a side without plate takes
const REACH=.55           // metres beside the line of a shot in which it finds machinery, for a mech of 13.5 m
export const DEEP=2.2     // and along it. The radiator and the thrusters are out of reach from the front
const STRAY=.07           // the least that any machinery of the zone gets, for what flies about inside
const STOUT=1.15,HARD=[.23,.7] // health of all machinery of a zone together, and the least and the most of a single piece, as shares of the zone
const EARLY=.06           // wear that costs nothing
const HALT=2.6,COUGH=1.6,OUT=.5 // a failing reactor cuts the thrusters after a burn of so many seconds, so many fewer when it is dead, and for so long
const JAM=[0,0,1.6,2.4]   // seconds that a gun is stuck when a hit takes its loader to each stage
const SLOW=1.1            // how much longer a dead loader takes, as a share
const DUD=.75             // share of the rockets that it leaves in their tubes
const LENS=.4             // share of a beam that a dead lens loses
export const BEND=.045    // radians that a dead barrel points away from where it is aimed
export const GIVE=.4      // how far a knee is gone when it starts to give way under a landing
const UP=vector(0,1,0)

// Damage that kills one piece of machinery, once it gets there.
export const health=(f,w)=>f.zones[w.zone].max*clamp(STOUT/f.crowd[w.zone],...HARD)
// Seconds that the thrusters burn before a failing reactor cuts them out.
export const breath=f=>{const k=1-1/f.strain.heat;return k>.17?HALT-COUGH*clamp((k-.17)/.18,0,1):Infinity}
// Turn a line of fire by radians to its left and up.
export function bent(dir,[across,high]){
  const left=vector().crossVectors(UP,dir).normalize()
  return dir.addScaledVector(vector().crossVectors(dir,left),high).addScaledVector(left,across).normalize()
}

// What one piece of machinery costs, from 0 to 1, by its wear.
export const loss=wear=>clamp((wear-EARLY)/(STAGE[2]-EARLY),0,1)
// Whether the mech has it with it: not one that fell off, or on a gun that somebody else holds.
const carried=(f,w)=>!!f.zones[w.zone]&&!f.stowed.has(w.zone)
export const goneness=(f,w)=>f.zones[w.zone].lost?1:loss(w.wear)

// Everything that follows from the wear, worked out again after every change.
export function strain(f){
  const s={...SOUND,lame:{L:0,R:0},servo:{},bend:{},k:{}},sum={},push={L:0,R:0,C:0}
  // What its sum says is how well a job is done that several pieces share: 1 for the usual set without a scratch.
  const share=(name,load,cost)=>{sum[name]=(sum[name]??0)+load*(1-cost)}
  const turn=(joint,k)=>{if(f.mech.joints[joint]?.aim)s.servo[joint]={slow:min(s.servo[joint]?.slow??1,1-.72*k),stick:max(s.servo[joint]?.stick??0,.05*k)}}
  for(const w of Object.values(f.works)){
    if(!carried(f,w)||w.stowed)continue
    const {kind,load,side}=w.spec,k=s.k[w.id]=goneness(f,w),lost=f.zones[w.zone].lost
    // What a lost leg costs is in the blueprint, see assess().
    if(kind==='hip'&&!lost){s.speed*=load*(1-.24*k);s.turn*=1-.28*k}
    if(kind==='knee'&&!lost){s.speed*=load*(1-.26*k);s.kick*=load*(1-.24*k);s.leap*=1-.35*k}
    if(kind==='ankle'&&!lost){s.speed*=load*(1-.1*k);s.grip*=load*(1-.4*k);s.leap*=1-.2*k}
    if(kind==='shoulder')turn('shoulder.'+side,k)
    if(kind==='barrel'&&w.bent&&k)for(const m of w.spec.mounts)s.bend[m]=w.bent.map(n=>n*BEND*k)
    if(kind==='motor')turn(w.spec.turns,k)
    if(kind==='cooling')share('cooling',load,.62*k)
    if(kind==='reactor')share('reactor',load,.35*k)
    if(kind==='gyro')share('gyro',load,.42*k)
    if(kind==='optics')share('optics',load,.7*k)
    if(kind==='thruster'){share('boost',load,.5*k);push[side]+=load*k}
  }
  if('cooling' in sum)s.cooling=sum.cooling
  if('optics' in sum)s.sight=sum.optics
  if('boost' in sum)s.boost=sum.boost
  // The side with more thrust left turns the mech towards the other one.
  s.veer=clamp((push.L-push.R)*2,-1,1)
  if('reactor' in sum){s.heat=1/sum.reactor;s.boost*=.5+.5*sum.reactor;turn('chest',clamp((1-sum.reactor)*2,0,1))}
  if('gyro' in sum){s.kick*=sum.gyro;s.sway=1/sum.gyro}
  for(const side of ['L','R']){
    const at=kind=>s.k[kind+'.'+side]??0
    s.lame[side]=f.zones['leg'+side]?.lost?1:min(.92,.7*at('knee')+.28*at('hip')+.2*at('ankle'))
  }
  return s
}
// What is wrong with a gun that fires from this mount: extra scatter in radians, which way and how far its
// barrel is bent, how much longer it takes to load, how far barrel and loader are gone, and the share of its punch that is left.
export function flaw(f,spec,mount=spec.mounts?.[0]){
  const out={spread:0,bend:f.strain.bend[mount]??null,slow:1,feed:0,barrel:0,punch:1},{k}=f.strain,feeds=f.feeds[spec.id]??[]
  for(const w of f.guns[mount]??[]){
    const gone=k[w.id]??0
    if(w.spec.kind==='barrel'){out.barrel=gone;out.spread+=.01*gone}
    else out.feed=gone
  }
  // A gun with tubes on both sides of the body has two loaders, and waits for both.
  const load=feeds.reduce((sum,w)=>sum+(k[w.id]??0),0)/(feeds.length||1)
  out.slow+=SLOW*load
  if(spec.kind==='missile')out.punch=1-DUD*load
  // A beam from a lens that is cracked has lost its edge.
  if(spec.kind==='beam')out.punch=1-LENS*out.barrel
  const side=f.armOf[mount]
  if(side)out.spread+=.02*(k['elbow.'+side]??0)
  if(spec.kind!=='missile')out.spread+=.012*(1-min(1,f.strain.sight))
  return out
}

export const wear=battle=>{
  for(const f of battle.fighters){f.duds={};f.burn=0;f.cough=0;f.owed=null;f.slid=false;settle(f)}
  function settle(f){
    f.strain=strain(f);f.drive.strain=f.strain;f.drive.stand.sound=f.strain.kick;f.dirty=false
  }
  const say=(f,w,by,at)=>{
    const stage=stageOf(w.wear)
    if(stage===w.stage)return
    w.stage=stage;battle.emit('fail',{who:f.id,by:by?.id??null,work:w.id,kind:w.spec.kind,zone:w.zone,stage,at:round(at)})
    if(w.spec.kind==='feed'&&JAM[stage])for(const id of w.spec.weapons)jam(f,f.weapons[id],JAM[stage])
  }
  // The hit that breaks a loader stops the gun there and then, until its mech has worked it free.
  function jam(f,w,time){
    if(w.disabled||w.spec.kind==='missile')return
    w.jam={left:time,time};w.phase='ready';w.left=0
    battle.emit('jam',{who:f.id,weapon:w.id,seconds:time})
  }
  // What came through goes to the machinery close to its line, most to the closest.
  function grind(f,z,at,dir,amount,by){
    const rows=Object.values(f.works).filter(w=>w.zone===z.name&&w.wear<1)
    if(!rows.length)return
    const size=f.mech.height/13.5,reach=REACH*size
    const near=rows.map(w=>{
      const to=f.drive.locate(w.spec.joint,w.spec.at).sub(at),t=clamp(to.dot(dir),-.5*size,DEEP*size)
      return exp(-((to.addScaledVector(dir,-t).length()/reach)**2))+STRAY
    }),total=near.reduce((a,b)=>a+b)
    rows.forEach((w,i)=>{
      const part=amount*near[i]/total/health(f,w)
      if(w.spec.kind==='barrel'&&!w.bent)w.bent=dent(f,w,dir)
      w.wear=min(1,w.wear+part);say(f,w,by,f.drive.locate(w.spec.joint,w.spec.at))
    })
    f.dirty=true
  }
  // The way a shot pushes a barrel, seen from behind the gun: to its left, and up.
  function dent(f,w,dir){
    const line=f.drive.muzzle(w.spec.mounts[0]).dir,left=vector().crossVectors(UP,line).normalize(),up=vector().crossVectors(line,left)
    const x=dir.dot(left),y=dir.dot(up),n=hypot(x,y)
    return n>.05?[x/n,y/n]:[battle.random()<.5?-1:1,0]
  }
  return {
    // A failing reactor cannot keep the thrusters lit for long.
    input(input,f){
      if(f.cough||input.boost&&f.burn>breath(f)){
        if(!f.cough){f.cough=OUT;f.burn=0;battle.emit('stutter',{who:f.id,at:round(f.middle)})}
        return {...input,boost:false}
      }
      return input
    },
    before(dt){
      for(const f of battle.fighters){
        if(f.dirty)settle(f)
        f.cough=max(0,f.cough-dt);f.burn=f.input.boost?f.burn+dt:max(0,f.burn-2*dt)
        for(const w of Object.values(f.weapons)){
          if(w.jam){
            w.jam.left=max(0,w.jam.left-dt);f.drive.cues['jam.'+w.id]=1-w.jam.left/w.jam.time
            if(!w.jam.left||w.disabled||!f.alive){w.jam=null;f.drive.cues['jam.'+w.id]=0;battle.emit('cleared',{who:f.id,weapon:w.id})}
          }
          if(w.phase==='ready'&&w.clock&&w.spec.mounts.length){const {slow}=flaw(f,w.spec);if(slow>1){const late=dt*(1-1/slow);w.clock+=late;if(w.at!==undefined)w.at+=late}}
        }
      }
    },
    cooling:(rate,f)=>rate*f.strain.cooling,
    warmth:(amount,f)=>amount*f.strain.heat,
    ready:(yes,f,w)=>yes&&!w.jam,
    // Tubes that a worn loader no longer fills leave holes in the salvo, always as many as the wear says.
    fires(yes,f,w,mount){
      if(w.spec.kind!=='missile')return yes
      const {id}=f.guns[mount]?.find(g=>g.spec.kind==='feed')??{},duds=(f.duds[id]??0)+DUD*(f.strain.k[id]??0)
      f.duds[id]=duds%1
      return duds<1
    },
    line(dir,f,spec,mount){
      const {bend}=flaw(f,spec,mount)
      return bend?bent(dir,bend):dir
    },
    spread:(radians,f,spec,mount)=>radians+flaw(f,spec,mount).spread,
    blow(amount,{by,who:e,zone:z,spec,side,at,dir}){
      if(!amount)return amount
      if(spec?.kind==='beam'&&by!==e)amount*=flaw(by,spec).punch
      if(z.lost)return amount
      const {plate}=z,full=e.mech.zones[z.name].plate
      let through=1
      if(plate?.[side]>0){
        // Hot steel stops as much as cold steel worn that far. The hook says how hard it is, 1 for cold.
        const hard=battle.ask('hard',1,e,z,side),stops=plate[side]*hard,leak=MathUtils.lerp(...LEAK,1-stops/z.whole[side])
        through=leak
        if(amount<stops)plate[side]=max(0,plate[side]-amount/hard)
        else{
          const over=(amount-stops)/amount
          through=over+(1-over)*leak;plate[side]=0
          battle.emit('breach',{who:e.id,by:by.id,zone:z.name,side,at:round(at),dir:round(dir)})
        }
        amount*=1-STOP*(1-through)
      }else if(full)amount*=BARE
      grind(e,z,at,dir,amount*through,by)
      return amount
    },
    after(dt){
      for(const e of battle.events){
        const f=battle.fighters[e.who]
        if(e.type==='zone')f.dirty=true
        if(e.type==='land'&&f.alive){
          const [leg,k]=['L','R'].map(s=>[s,f.strain.k['knee.'+s]??0]).sort((a,b)=>b[1]-a[1])[0]
          if(k>GIVE){f.owed={leg,power:1+1.5*(k-GIVE)}}
        }
      }
      for(const f of battle.fighters){
        // It comes down on a knee that cannot hold it.
        if(f.owed&&f.alive&&!f.drive.fallen&&f.drive.stagger){
          const {leg,power}=f.owed,side=f.drive.heading('base',[leg==='L'?1:-1,0,.6])
          f.drive.stagger({x:side.x,z:side.z,power,down:power>=1.75?leg:undefined})
          battle.emit('buckle',{who:f.id,leg,power:Math.round(power*100)/100,at:round(f.middle)})
        }
        f.owed=null
        if(f.dirty)settle(f)
      }
    }
  }
}
