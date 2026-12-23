import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {crane} from '../src/arsenal/index.js'
import {loadMech, mechIds} from './mechs.mjs'

// What a pilot would see go wrong when a mech handles its guns: a body that jumps, a gun in the floor, a beam
// beside its target.   node tools/handling-test.mjs [words of a test]
const ids=mechIds(),mechs=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await loadMech(id)]))),{longreach,thunderhead,kestrel}=mechs
const RATE=120
function film(mech,{input,seconds=6,at=[0,45],foe=thunderhead,before,see}){
  const battle=new Battle({seed:1,toughness:50,arena:{radius:200,solids:[]},fighters:[{mech,team:0,at:[0,0],yaw:0},{mech:foe,team:1,at,yaw:Math.PI}]}),[f,e]=battle.fighters,marks=[]
  before?.(battle)
  for(let i=0;i<seconds*RATE;i++){
    const t=i/RATE
    for(const m of battle.step([{aim:e.centre.toArray(),...input(t)},{}]))if(m.mark==='knee')marks.push({...m,t})
    see?.({t,i,f,e,battle,drive:f.drive})
  }
  return marks
}
// The longest way that a joint goes in one tick, in metres, from half a second on.
const stride=(name,most={far:0})=>{let last=null;return {most,see:({t,drive})=>{const {p}=drive.joints[name];if(last&&t>.5){const far=p.distanceTo(last);if(far>most.far)Object.assign(most,{far,t})}last=p.clone()}}}
const lose=zone=>battle=>{const [f]=battle.fighters,z=f.zones[zone];Object.assign(z,{hp:0,lost:true});f.touch();f.assess();f.drive.stand.lose(zone)}

const tests={
  'a knee comes down once, hard, and stays on the floor'(){
    let high=0
    const [knee,...more]=film(longreach,{input:t=>({brace:t>.5}),see:({drive})=>{if(drive.stand.set)high=Math.max(high,drive.rig.above('lock'))}})
    assert.equal(more.length,0);assert.ok(knee.speed>4,'it lands at '+knee.speed);assert.ok(high<.01,high+' m over the floor')
  },
  'it finds the floor wherever the target is'(){
    for(const at of [[45,0],[-45,10],[0,-45]]){
      let high=0
      const marks=film(longreach,{at,input:t=>({brace:t>.5}),see:({t,drive})=>{if(t>3)high=Math.max(high,drive.rig.above('lock'))}})
      assert.equal(marks.length,1,'target at '+at);assert.ok(high<.01,high+' m over the floor with a target at '+at)
    }
  },
  'kneeling again before it stands does not drop the body'(){
    for(const gap of [.3,.5,.65,.85]){
      const {most,see}=stride('base')
      film(longreach,{input:t=>({brace:t>.5&&t<3||t>3+gap}),see});assert.ok(most.far<.2,most.far+' m in one tick, after '+gap+' s')
    }
  },
  'it kneels on its bare knee once the lock is gone'(){
    let high=0
    film(longreach,{before:lose('lock'),input:t=>({brace:t>.5}),see:({t,drive})=>{if(t>3)high=Math.max(high,drive.rig.above('knee.R'))}});assert.ok(high<.01,high+' m over the floor')
  },
  'the gun in the hand stays out of the floor'(){
    const low={y:9},see=({t,f})=>{const id=Object.keys(f.weapons).find(id=>f.weapons[id].held),{y}=f.drive.muzzle([f.mech.weapons[id].mount].flat()[0]).at;if(y<low.y)Object.assign(low,{y,t,id:f.mech.id+' '+id})}
    for(const zone of ['lock','legR'])film(longreach,{seconds:8,before:lose(zone),input:t=>({brace:t>.5,special:t>3}),see})
    for(const id of ids)film(mechs[id].refit([],{instead:crane.breach}),{input:t=>({primary:t>1,secondary:t>1}),see})
    assert.ok(low.y>.05,low.id+' is at '+low.y+' m after '+low.t+' s')
  },
  'a beam stays on its target from the first pulse to the last'(){
    for(const id of ids){
      const mech=mechs[id].refit([],{instead:crane.cutter}),{slot,mount}=mech.weapons.cutter;let most=0
      film(mech,{at:[0,30],seconds:4,input:t=>({[slot]:t>1&&t<1.5}),see:({f,e})=>{
        if(f.weapons.cutter.phase!=='firing')return
        const {at,dir}=f.drive.bore([mount].flat()[0]);most=Math.max(most,dir.angleTo(e.centre.sub(at))*180/Math.PI)
      }})
      assert.ok(most>0&&most<3,id+' is '+most+' degrees off')
    }
  },
  "Kestrel carries its shield upright while it aims, whatever its legs do"(){
    for(const go of [{},{forward:1},{forward:-1},{side:1},{side:-1},{forward:1,boost:true}]){
      let low=1
      film(kestrel,{seconds:4,at:[0,90],input:()=>go,see:({t,drive})=>{if(t>1.2)low=Math.min(low,new Vector3(0,1,0).applyQuaternion(drive.joints.slab.q).y)}})
      assert.ok(low>.45,JSON.stringify(go)+' tips it to '+low)
    }
  },
  'no shot and no reload tears a joint round in one tick'(){
    const names=['base','waist','chest','neck','shoulder.L','elbow.L','shoulder.R','elbow.R']
    for(const id of ids){
      const own=mechs[id],{slot:hand}=own.weapons[own.hand.home]
      const shots=[...Object.entries(own.weapons).map(([gun,{slot}])=>[own,gun,slot]),...Object.values(crane).map(gun=>[own.refit([],{instead:gun}),gun.id,hand])]
      for(const [mech,gun,slot] of shots)for(const brace of [false,true]){
        let last=null;const top={by:0}
        film(mech,{seconds:5,input:t=>({brace,[slot]:t>2&&t<2.1}),see:({t,drive})=>{
          const now=names.map(n=>drive.joints[n].q.clone())
          if(t>1.8)now.forEach((q,i)=>{const by=q.angleTo(last[i])*180/Math.PI;if(by>top.by)Object.assign(top,{by,t,name:names[i]})})
          last=now
        }})
        assert.ok(top.by<12,`${id}${brace?' in its stance':''}, ${gun}: ${top.name} turns ${top.by} degrees in one tick, at ${top.t} s`)
      }
    }
  },
  'no hand and no hip jumps while it changes guns'(){
    for(const id of ids){
      const most={'wrist.L':.45,'wrist.R':.35,base:.15},all=Object.keys(most).map(name=>[name,stride(name)]);let swapped=false
      film(mechs[id].refit([crane.breach]),{seconds:5,before:b=>b.racks.push(b.rack({at:[-6,2],gun:'breach'})),input:t=>({swap:t>1.5}),see:s=>{swapped||=!!s.f.swap;for(const [,{see}] of all)see(s)}})
      assert.ok(swapped,id+' takes no gun')
      for(const [name,{most:{far,t}}] of all)assert.ok(far<most[name],`${id}: ${name} goes ${far} m in one tick, at ${t} s`)
    }
  }
}
const only=process.argv.slice(2).join(' ');let bad=0
for(const [name,test] of Object.entries(tests)){
  if(!name.includes(only))continue
  try{test();console.log('ok   '+name)}catch(e){bad++;console.log('FAIL '+name+'\n     '+(e.message||e).split('\n').slice(0,6).join('\n     ')+(e.code?'':'\n'+e.stack))}
}
process.exit(bad?1:0)
