// What damage does to a mech long before a part comes off. Every zone has armour plate on each side and
// machinery behind it (mech/works.js). A shot wears the plate it meets. What gets through grinds the
// machinery that sits near its line, and everything that this machinery does gets worse with it.
// Interface: README.md, "Armour and machinery".
import {Vector3, MathUtils} from 'three'
import {SOUND} from '../mech/works.js'
import {meet} from './rounds.js'
import {areaOf} from '../armory/stock.js'

const {min,max,exp,hypot}=Math,{clamp}=MathUtils,vector=(...v)=>new Vector3(...v)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const STAGES=['sound','worn','failing','dead'],STAGE=[.16,.5,.95]
export const stageOf=wear=>STAGE.filter(s=>wear>=s).length
const STOP=.35            // share of a shot that whole plate keeps from the structure of the zone
const BARE=1.18           // and how much more a side without plate takes
const REACH=.55,DEEP=3.2  // metres beside and along the line of a shot in which it finds machinery, for a mech of 13.5 m
const STRAY=.07           // the least that any machinery of the zone gets, for what flies about inside
const STOUT=1.15,HARD=[.23,.7] // health of all machinery of a zone together, and the least and the most of a single piece, as shares of the zone
const EARLY=.06           // wear that costs nothing
const HALT=2.6,COUGH=1.6,OUT=.5 // a failing reactor cuts the thrusters after a burn of so many seconds, so many fewer when it is dead, and for so long
const CLEAR=[1.2,1]       // seconds to clear a jam, and more on top in a dead loader
const JAM=.4              // jams per pull of the trigger with a dead loader
const DUD=.7              // share of the rockets that a dead loader leaves in their tubes
export const BEND=.034    // radians that a dead barrel points away from where it is aimed
const GIVE=.4             // how far a knee is gone when it starts to give way under a landing
const UP=vector(0,1,0)

// What one piece of machinery costs, from 0 to 1, by its wear.
export const loss=wear=>clamp((wear-EARLY)/(STAGE[2]-EARLY),0,1)
// Whether the mech has it with it: not one that fell off, or on a gun that somebody else holds.
const carried=(f,w)=>!!f.zones[w.zone]&&!f.stowed.has(w.zone)
export const goneness=(f,w)=>f.zones[w.zone].lost?1:loss(w.wear)

// Everything that follows from the wear, worked out again after every change.
export function strain(f){
  const s={...SOUND,lame:{L:0,R:0},servo:{},k:{}},sum={},push={L:0,R:0,C:0}
  // What its sum says is how well a job is done that several pieces share: 1 for the usual set without a scratch.
  // What a blueprint adds on top gives its load, and nothing once it is dead.
  const share=(name,{load,extra},k,cost)=>{sum[name]=(sum[name]??0)+load*(1-(extra?1:cost)*k)}
  const turn=(joint,k)=>{if(f.mech.joints[joint]?.aim)s.servo[joint]={slow:min(s.servo[joint]?.slow??1,1-.72*k),stick:max(s.servo[joint]?.stick??0,.05*k)}}
  for(const w of Object.values(f.works)){
    if(!carried(f,w)||w.stowed)continue
    const {kind,load,side}=w.spec,k=s.k[w.id]=goneness(f,w),lost=f.zones[w.zone].lost
    // What a lost leg costs is in the blueprint, see assess().
    if(kind==='hip'&&!lost){s.speed*=load*(1-.24*k);s.turn*=1-.28*k}
    if(kind==='knee'&&!lost){s.speed*=load*(1-.26*k);s.kick*=load*(1-.24*k);s.leap*=1-.35*k}
    if(kind==='ankle'&&!lost){s.speed*=load*(1-.1*k);s.grip*=load*(1-.4*k);s.leap*=1-.2*k}
    if(kind==='shoulder')turn('shoulder.'+side,k)
    if(kind==='motor')turn(w.spec.turns,k)
    if(kind==='cooling')share('cooling',w.spec,k,.62)
    if(kind==='reactor')share('reactor',w.spec,k,.35)
    if(kind==='gyro')share('gyro',w.spec,k,.42)
    if(kind==='optics')share('optics',w.spec,k,.7)
    if(kind==='feed'&&!w.spec.mounts)share('load',w.spec,k)
    if(kind==='thruster'){share('boost',w.spec,k,.5);if(side)push[side]+=load*k}
  }
  if('cooling' in sum)s.cooling=sum.cooling
  if('optics' in sum)s.sight=sum.optics
  if('boost' in sum)s.boost=sum.boost
  // The side with more thrust left turns the mech towards the other one.
  s.veer=clamp((push.L-push.R)*2,-1,1)
  if('reactor' in sum){s.heat=1/sum.reactor;s.boost*=.5+.5*sum.reactor;turn('chest',clamp((1-sum.reactor)*2,0,1))}
  if('load' in sum)s.load=1+sum.load
  // A second gyro steadies the body more than it lets it take the kick of bigger guns.
  if('gyro' in sum){s.kick*=sum.gyro>1?1+(sum.gyro-1)*.5:sum.gyro;s.sway=1/sum.gyro}
  for(const side of ['L','R']){
    const at=kind=>s.k[kind+'.'+side]??0
    s.lame[side]=f.zones['leg'+side]?.lost?1:min(.92,.7*at('knee')+.28*at('hip')+.2*at('ankle'))
  }
  return s
}
// What is wrong with a gun that fires from this mount: extra scatter in radians, which way and how far its
// barrel is bent, how much longer it takes to load, and how far its loader is gone.
export function flaw(f,spec,mount=spec.mounts?.[0]){
  const out={spread:0,bend:null,slow:1,feed:0,barrel:0},{k}=f.strain
  for(const w of f.guns[mount]??[]){
    const gone=k[w.id]??0
    if(w.spec.kind==='barrel'){out.barrel=gone;out.spread+=.012*gone;out.bend=w.bent&&gone?w.bent.map(n=>n*BEND*gone):null}
    else{out.feed=gone;out.slow+=.6*gone}
  }
  const side=f.armOf[mount]
  if(side)out.spread+=.011*(k['elbow.'+side]??0)
  if(spec.kind!=='missile')out.spread+=.004*(1-min(1,f.strain.sight))
  return out
}

export const wear=battle=>{
  for(const f of battle.fighters){f.clog={};f.burn=0;f.cough=0;f.owed=null;f.slid=false;settle(f)}
  function settle(f){
    f.strain=strain(f);f.drive.strain=f.strain;f.drive.stand.sound=f.strain.kick;f.dirty=false
  }
  const say=(f,w,by,at)=>{
    const stage=stageOf(w.wear)
    if(stage===w.stage)return
    w.stage=stage;battle.emit('fail',{who:f.id,by:by?.id??null,work:w.id,kind:w.spec.kind,zone:w.zone,stage,at:round(at)})
  }
  // What came through goes to the machinery close to its line, most to the closest.
  function grind(f,z,at,dir,amount,by){
    const rows=Object.values(f.works).filter(w=>w.zone===z.name&&w.wear<1)
    if(!rows.length)return
    const size=f.mech.height/13.5,reach=REACH*size,all=f.crowd[z.name]
    const near=rows.map(w=>{
      const to=f.drive.locate(w.spec.joint,w.spec.at).sub(at),t=clamp(to.dot(dir),-.5*size,DEEP*size)
      return exp(-((to.addScaledVector(dir,-t).length()/reach)**2))+STRAY
    }),total=near.reduce((a,b)=>a+b)
    rows.forEach((w,i)=>{
      const part=amount*near[i]/total/(z.max*clamp(STOUT/all,...HARD))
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
      const k=1-1/f.strain.heat
      if(f.cough||k>.17&&input.boost&&f.burn>HALT-COUGH*clamp((k-.17)/.18,0,1)){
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
          if(w.phase==='ready'&&w.clock&&w.spec.mounts.length){const rate=f.strain.load/flaw(f,w.spec).slow;if(rate!==1)w.clock=max(1e-5,w.clock+dt*(1-rate))}
        }
      }
    },
    cooling:(rate,f)=>rate*f.strain.cooling,
    warmth:(amount,f)=>amount*f.strain.heat,
    ready:(yes,f,w)=>yes&&!w.jam,
    // A tube with a dead loader behind it stays shut.
    fires:(yes,f,w,mount)=>yes&&!(w.spec.kind==='missile'&&f.strain&&battle.random()<DUD*max(0,flaw(f,w.spec,mount).feed-.15)),
    line(dir,f,spec,mount){
      const {bend}=flaw(f,spec,mount)
      if(!bend)return dir
      const left=vector().crossVectors(UP,dir).normalize()
      return dir.addScaledVector(vector().crossVectors(dir,left),bend[1]).addScaledVector(left,bend[0]).normalize()
    },
    spread:(radians,f,spec,mount)=>radians+flaw(f,spec,mount).spread,
    fired(f,w){
      const {feed}=flaw(f,w.spec),{kind,burst}=w.spec
      if(kind==='missile'||feed<.25)return
      f.clog[w.id]=(f.clog[w.id]??0)+JAM*feed*(.6+.8*battle.random())/burst
      if(f.clog[w.id]>=1){f.clog[w.id]=0;const time=CLEAR[0]+CLEAR[1]*feed;w.jam={left:time,time,fresh:true};battle.emit('jam',{who:f.id,weapon:w.id,seconds:Math.round(time*100)/100})}
    },
    blow(amount,{by,who:e,zone:z,spec,weapon,side,at,dir}){
      if(!amount)return amount
      // A beam from a lens that is cracked has lost its edge.
      if(spec?.kind==='beam'&&by!==e)amount*=1-.4*flaw(by,spec).barrel
      if(z.lost)return amount
      const {plate}=z,full=e.mech.zones[z.name].plate,whole=amount
      let through=1
      if(plate?.[side]>0){
        const {wear,through:share}=meet(spec,{kind:full.kind[side]},side),worn=1-plate[side]/z.whole[side],leak=clamp(share*(.5+worn),0,1),cost=amount*wear
        through=leak
        if(cost<plate[side])plate[side]-=cost
        else{
          const over=(cost-plate[side])/cost
          through=over+(1-over)*leak;plate[side]=0
          battle.emit('breach',{who:e.id,by:by.id,weapon,zone:z.name,side,at:round(at),dir:round(dir)})
        }
        amount*=1-STOP*(1-through)
        const area='plates.'+areaOf(z.name,side)
        battle.deed(e.id,area,'stopped',whole-amount);battle.deed(e.id,area,'passed',amount*through)
        if(spec?.rounds==='piercing')battle.deed(by.id,'rounds','passed',amount*through)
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
        for(const w of Object.values(f.weapons))if(w.jam?.fresh){w.jam.fresh=false;if(w.phase!=='away')w.phase='ready';w.left=0;w.clock=max(w.clock,w.jam.left)}
        if(f.dirty)settle(f)
      }
    }
  }
}
