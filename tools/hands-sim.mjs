// Does careful play beat holding every button? Two model players use the real sight, with a hand
// that sees late and trembles, against the computer pilots and against each other.
//   node tools/hands-sim.mjs [fights] [--mechs=kestrel,thunderhead] [--skill=.8] [--view=shoulder]
import {Worker, isMainThread, parentPort} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {Autopilot} from '../src/arena/autopilot.js'
import {Sight, heading} from '../src/arena/sight.js'
import {Overview} from '../src/arena/overview.js'
import {rig} from '../src/arena/shoulder.js'
import {TIMESTEP} from '../src/mech/drive.js'
import {loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const fights=+(process.argv.slice(2).find(a=>!a.startsWith('--'))??30),skill=+(flags.skill??.8)
const {sin,cos,min,max,abs,hypot,atan2,PI}=Math,wrap=a=>atan2(sin(a),cos(a))
const HIGH=flags.view!=='shoulder'
const REACT=Math.round(+(flags.react??.17)/TIMESTEP)

// A hand on the mouse: it corrects the error that it saw a moment ago.
class Player extends Autopilot{
  constructor(match,id,options){
    super(match,id,options)
    this.sight=new (HIGH?Overview:Sight)(this.battle,this.f,rig(this.f.mech,16/9,undefined,HIGH?'high':'shoulder'));this.saw=[];this.spin=0;this.tremor=[0,0]
    this.log={shots:0,hits:0,chosen:0,spread:0}
  }
  hand(foe,part){
    const {sight}=this,at=sight.where(foe,part)??foe.centre
    if(HIGH){
      // Two fingers turn the view when the enemy gets to the side of it, and the mouse does the rest.
      const on=sight.onto(at),[u,v]=sight.cross,out=on?on[0]:sin(sight.toward(at)-sight.yaw)>0?-9:9,turning=abs(out)>(this.turning?.12:.4)
      this.turning=turning;this.spin+=((turning?-Math.sign(out)*2:0)-this.spin)*(1-Math.exp(-TIMESTEP*25))
      if(abs(this.spin)>.02)sight.turn(this.spin*TIMESTEP)
      this.saw.push(on?[on[0]-u,on[1]-v]:[0,0])
    }else{const want=sight.face(at);this.saw.push([wrap(want.yaw-sight.yaw),want.pitch-sight.pitch])}
    if(this.saw.length<REACT)return
    const [x,y]=this.saw.shift(),dt=TIMESTEP
    for(const i of [0,1])this.tremor[i]+=-this.tremor[i]*dt*5+(+(flags.tremor??.045))*this.normal()*Math.sqrt(dt*10)
    const pace=e=>max(-5,min(5,e*4.2))
    if(HIGH)sight.move((pace(x)+this.tremor[0])*dt,(pace(y)+this.tremor[1]*.7)*dt)
    else sight.turn((pace(x)+this.tremor[0])*dt,(pace(y)+this.tremor[1]*.7)*dt)
  }
  gunFor(slot){return this.kit.find(w=>w.spec.slot===slot)??null}
  finish(input,part,gun){
    const {sight,foe}=this
    if(sight.lock===null&&!sight.swing)sight.next()
    this.hand(foe,part);sight.track(TIMESTEP,gun)
    return Object.assign(input,{aim:sight.aim.toArray(),target:sight.lock,steer:sight.steer({}).steer})
  }
}
// Every trigger down, thrusters on, jumping, weaving.
class Masher extends Player{
  step(){
    super.step()
    const {foe,sight,battle}=this
    if(!foe?.alive)return {}
    const weave=sin(battle.time*2.1+this.id)>0?1:-1,near=this.distance(foe)<14
    const move=sight.steer({forward:near?-.4:1,side:weave})
    return this.finish({...move,boost:true,jump:battle.tick%40<30,primary:true,secondary:true,special:true,vent:!!this.options?.vent},'core',this.gunFor('primary'))
  }
}
// One gun at a time when the circle fits the part, feet on the ground for it, heat kept in hand.
class Careful extends Player{
  step(){
    const plan=super.step(),{foe,sight,f}=this
    if(!foe?.alive)return {}
    if(--this.think2>0){}else{this.think2=60;this.zone=this.choosePart()}
    const d=this.distance(foe),ready=this.kit.filter(w=>w.phase==='ready'&&!w.clock&&plan[w.spec.slot]!==undefined)
    const worth=w=>w.spec.damage*w.spec.burst/(w.spec.heat+4)
    const gun=ready.filter(w=>w.spec.range>d*1.05).sort((a,b)=>worth(b)-worth(a))[0]??this.gunFor('primary')??this.kit[0]
    const danger=this.battle.shots.some(s=>s.who===foe.id&&s.spec.damage>10&&s.at.distanceTo(f.drive.pos)/s.vel.length()<.45)
    const input={forward:plan.forward,side:plan.side,boost:plan.boost&&f.heat<60,jump:false,primary:false,secondary:false,special:false,vent:false}
    const cost=gun?this.kit.filter(w=>w.spec.slot===gun.spec.slot).reduce((s,w)=>s+w.spec.heat,0):0
    const on=sight.part?.who===foe.id&&sight.solved>.95
    const tight=gun?.spec.kind==='missile'||(f.spread+(gun?.spec.spread??0)*.5)*d<2.4
    if(gun&&on&&tight&&f.heat+cost<97)input[gun.spec.slot]=true
    // Vent in cover, or when the enemy has just fired and there is nothing left to shoot with.
    const hidden=!this.sees(this.eye(f.drive.pos),foe.centre)
    input.vent=f.venting?f.heat>6&&!danger:f.heat>78||f.heat>45&&hidden
    return this.finish(input,this.zone??'core',gun)
  }
  choosePart(){
    const {foe}=this,zones=Object.values(foe.zones).filter(z=>!z.lost),armed=zones.filter(z=>!z.vital&&foe.mech.zones[z.name].weapons.length&&foe.volumes.some(v=>v.zone===z.name&&this.sees(this.eye(this.f.drive.pos),v.shape==='box'?v.at:v.a)))
    armed.sort((a,b)=>a.hp-b.hp)
    return armed.length>1&&armed[0].hp<Object.values(foe.zones).find(z=>z.vital).hp*.7?armed[0].name:'core'
  }
}
Careful.prototype.think2=0
const KINDS={pilot:Autopilot,masher:Masher,careful:Careful}

function play(mechs,kinds,seed){
  const match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill}})),seed}),{battle}=match
  kinds.forEach((k,i)=>{if(k!=='pilot')match.pilots[i]=new KINDS[k](match,i,{seed:seed*31+i,skill})})
  const rows=kinds.map(()=>({hot:0,vent:0,boost:0,spread:0,shots:0,hits:0,chosen:0,ticks:0,dealt:0})),chosen=new Map()
  let ticks=0
  while(match.phase!=='over'&&ticks++<120*300){
    for(const e of match.step()){
      const p=match.pilots[e.who]
      if(e.type==='fire'&&e.shot!==null){rows[e.who].shots++;chosen.set(e.shot,p.zone??p.part?.zone??'core')}
      if(e.type==='hit'&&e.by!==e.who){const r=rows[e.by];r.dealt+=e.damage;if(chosen.has(e.shot)){r.hits++;if(e.struck===chosen.get(e.shot))r.chosen++;chosen.delete(e.shot)}}
    }
    if(ticks%12===0)battle.fighters.forEach((f,i)=>{const r=rows[i];r.ticks++;r.hot+=f.overheated;r.vent+=f.venting;r.boost+=f.drive.boost>.5;r.spread+=f.spread})
  }
  return {winner:match.winner,seconds:battle.time,rows}
}
const mechs=await Promise.all((flags.mechs??'kestrel,thunderhead').split(',').map(loadMech))
if(!isMainThread)parentPort.on('message',({pair,i})=>{
  const one=mechs[i%mechs.length],two=mechs[(i+1+(i>>1)%2)%mechs.length]
  parentPort.postMessage({pair,...play([one,two],pair.split(' '),i+1)})
})
else{
  const pairs=(flags.pairs??'masher pilot,careful pilot,careful masher').split(','),jobs=pairs.flatMap(pair=>Array.from({length:fights},(_,i)=>({pair,i}))),results=[]
  await Promise.all(Array.from({length:availableParallelism()},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2)}),next=()=>jobs.length?worker.postMessage(jobs.pop()):worker.terminate().then(done)
    worker.on('message',r=>{results.push(r);next()});worker.on('error',fail);next()
  })))
  const table={}
  for(const pair of pairs){
    const all=results.filter(r=>r.pair===pair)
    pair.split(' ').forEach((who,k)=>{
      const rows=all.map(r=>r.rows[k]),sum=key=>rows.reduce((s,r)=>s+r[key],0),per=key=>+(sum(key)/sum('ticks')).toFixed(3),percent=(a,b)=>Math.round(a/b*100)
      table[pair.replace(' ',' v ')+' #'+(k+1)]={who,'won %':percent(all.filter(r=>r.winner===k).length,all.length),seconds:Math.round(all.reduce((s,r)=>s+r.seconds,0)/all.length),
        tripped:per('hot'),venting:per('vent'),boosting:per('boost'),spread:per('spread'),'shots/min':Math.round(sum('shots')/all.reduce((s,r)=>s+r.seconds,0)*60),'hit %':percent(sum('hits'),sum('shots')),'on the part %':percent(sum('chosen'),sum('hits')),damage:Math.round(sum('dealt')/all.length)}
    })
  }
  console.table(table)
}
