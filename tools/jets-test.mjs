// The three machines that move or drive a mech from its back, on every mech: how far and how high a leap goes, what it
// lands on, how far a kick throws, and how overdrive ends. An argument picks tests by a part of their name.
import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {escape} from '../src/combat/contact.js'
import {Match} from '../src/arena/match.js'
import {COVER} from '../src/arena/grounds.js'
import {LEAP} from '../src/armory/items/leapjets/rules.js'
import {KICK} from '../src/armory/items/sidejets/rules.js'
import {WILD} from '../src/armory/items/overdrive/rules.js'
import {mechIds, loadMech} from './mechs.mjs'

const all=await Promise.all(mechIds().map(loadMech)),kestrel=all.find(m=>m.id==='kestrel'),FAR=[0,90]
// The first mech wears the item. `input` is what its pilot does, or a function of the seconds since the start.
function stage(mech,back,{foe=FAR,solids=[],foeMech=kestrel,seed=3,toughness=20}={}){
  const battle=new Battle({seed,toughness,arena:{radius:120,solids},fighters:[{mech:mech.wear({back}),at:[0,0]},{mech:foeMech,at:foe,yaw:Math.PI}]}),[f,e]=battle.fighters
  const log=[],path=[]
  const run=(seconds,input={},each)=>{
    const from=log.length
    for(let i=0;i<seconds*120;i++){
      log.push(...battle.step([typeof input==='function'?input(i/120):input]));path.push([f.drive.pos.x,f.drive.altitude,f.drive.pos.z]);each?.(i/120)
    }
    return log.slice(from)
  }
  // Press the button for a moment, then hold the rest of the input.
  const press=(seconds,input={},each)=>run(seconds,t=>({...typeof input==='function'?input(t):input,back:t<.05}),each)
  return {battle,f,e,s:f.system(back),log,path,run,press}
}
const kinds=events=>events.map(e=>e.type),of=(events,type)=>events.filter(e=>e.type===type)
const top=path=>Math.max(...path.map(p=>p[1]))

const tests={
  'a leap clears a wall that a jump does not'(){
    const wall={at:[0,16],size:[26,9,3]}
    for(const mech of all){
      const {f,run,press,path}=stage(mech,'leapjets',{solids:[wall]})
      run(.2);const events=press(5,{forward:1})
      assert.deepEqual([of(events,'leap').length,of(events,'touchdown').length],[1,1],mech.id)
      assert.ok(f.drive.pos.z>20,`${mech.id} stops at ${f.drive.pos.z.toFixed(1)} m`)
      assert.ok(top(path)>LEAP.height-1.5&&top(path)<LEAP.height+1.5,`${mech.id} rises ${top(path).toFixed(1)} m`)
      const hop=stage(mech,null,{solids:[wall]});hop.run(5,{forward:1,jump:true});assert.ok(hop.f.drive.pos.z<16,mech.id+' jumps over it')
    }
  },
  'a leap goes as far as the pilots are told'(){
    for(const mech of all){
      const {f,run,press}=stage(mech,'leapjets',{foe:[60,0]});run(.2)
      let from=null,to=null
      press(6,{forward:1},()=>{if(f.drive.altitude>.2)from??=f.drive.pos.z;else if(from!==null)to??=f.drive.pos.z})
      assert.ok(Math.abs(to-from-LEAP.length)<7,`${mech.id} flies ${(to-from).toFixed(1)} m`)
    }
  },
  'a landing strikes whoever stands near, and less further out'(){
    for(const mech of all){
      const hurt=far=>{
        const {e,run,press,log}=stage(mech,'leapjets',{foe:[0,far]});run(.2);press(5)
        const hits=log.filter(x=>x.type==='hit'&&x.weapon==='leapjets');assert.ok(hits.every(h=>h.who===e.id),mech.id+' hurts itself')
        return hits.reduce((n,h)=>n+h.damage,0)
      }
      const [near,mid,away]=[6,9.5,26].map(hurt)
      assert.ok(near>mid&&mid>=0&&near>8,`${mech.id}: ${near.toFixed(1)} beside it, ${mid.toFixed(1)} further out`);assert.equal(away,0,mech.id)
    }
  },
  'a second press drops it'(){
    for(const mech of all){
      const leap=again=>{const {f,run}=stage(mech,'leapjets',{foe:[60,0]});run(.2);const events=run(5,t=>({forward:1,back:t<.05||again&&t>1.4&&t<1.45}));return {z:f.drive.pos.z,cuts:of(events,'cut').length,power:of(events,'touchdown')[0].power}}
      const whole=leap(false),cut=leap(true)
      assert.ok(cut.cuts===1&&cut.z<whole.z-8,`${mech.id} lands at ${cut.z.toFixed(0)} instead of ${whole.z.toFixed(0)} m`)
      assert.ok(cut.power>whole.power*1.15,mech.id+' does not land harder')
    }
  },
  'it never comes down inside cover'(){
    const solids=[];for(let x=-30;x<=30;x+=12)for(let z=10;z<=70;z+=12)solids.push({at:[x,z],size:[4,9,4]})
    for(const mech of all)for(const side of [0,.6]){
      const {f,battle,run,press}=stage(mech,'leapjets',{solids});run(.2);press(5,{forward:1,side})
      assert.ok(battle.solids.every(s=>(escape(s,f.drive.pos,mech.chassis.radius)?.length()??0)<.6),`${mech.id} stands in a block at ${f.drive.pos.toArray().map(n=>n.toFixed(1))}`)
      const at=f.drive.pos.clone(),free=[{forward:-1},{side:1},{forward:1},{side:-1}].some(way=>{run(1,way);return f.drive.pos.distanceTo(at)>1})
      assert.ok(free,mech.id+' can not walk off')
    }
  },
  'it does not sink through a roof, not even when it drops early'(){
    for(const mech of all)for(const [kind,z] of [['dome',22],['rampart',24],['bulwark',20]])for(const cut of [0,1.1,1.6,2.1]){
      const solid={at:[1,z],...COVER[kind]},{battle,f,run,press}=stage(mech,'leapjets',{solids:[solid]}),[s]=battle.solids;run(.2)
      let deep=0
      press(5,t=>({forward:t<2,back:t<.05||cut&&t>cut&&t<cut+.05}),t=>{
        if(f.drive.altitude>0&&f.drive.altitude<s.height)deep=Math.max(deep,escape(s,f.drive.pos,mech.chassis.radius)?.length()??0)
      })
      assert.ok(deep<.5,`${mech.id} is ${deep.toFixed(1)} m inside the ${kind}, dropped at ${cut} s`)
    }
  },
  'the legs are out of the stance before it leaps or kicks'(){
    for(const mech of all)for(const back of ['leapjets','sidejets']){
      const {f,run,press}=stage(mech,back);run(2,{brace:true})
      const events=press(4,{side:1});assert.ok(kinds(events).includes(back==='leapjets'?'leap':'kick'),`${mech.id} stays in its stance with ${back}`)
    }
  },
  'a kick throws it aside, and not twice at once'(){
    for(const mech of all)for(const side of [1,-1]){
      const {f,run,press}=stage(mech,'sidejets');run(.2)
      const events=press(.45,t=>t<.05?{side}:{}),x=f.drive.pos.x*side
      assert.ok(x>5&&x<10,`${mech.id} goes ${x.toFixed(1)} m`)
      assert.equal(of(events,'kick').filter(e=>!e.brake).length,1)
      assert.ok(f.heat>KICK.heat*.6,mech.id+' stays cool')
      assert.equal(of(press(.2,{side}),'kick').length,0,mech.id+' kicks again at once');run(1)
      assert.equal(of(press(.4,{side}),'kick').filter(e=>!e.brake).length,1,mech.id+' never kicks again')
    }
  },
  'a wall stops a kick'(){
    for(const mech of all){
      const {f,run,press}=stage(mech,'sidejets',{solids:[{at:[7,0],size:[4,9,30]}]});run(.2);press(1,t=>t<.05?{side:1}:{})
      assert.ok(f.drive.pos.x+mech.chassis.radius<5.4,`${mech.id} is ${f.drive.pos.x.toFixed(1)} m into it`)
    }
  },
  'overdrive runs legs and guns until the mech cooks'(){
    for(const mech of all){
      const walk=on=>{const {f,run,press}=stage(mech,'overdrive',{foe:[80,0]});on?press(1,{forward:1}):run(1,{forward:1});const z=f.drive.pos.z;run(3,{forward:1});return f.drive.pos.z-z}
      const quick=walk(true)/walk(false);assert.ok(quick>1.2&&quick<1.5,`${mech.id} walks ${quick.toFixed(2)} times as fast`)
      const {f,s,run,press}=stage(mech,'overdrive'),events=press(14)
      assert.deepEqual(of(events,'overdrive').map(e=>e.on),[true,false],mech.id);assert.ok(kinds(events).includes('overheat'),mech.id+' does not cook')
      const long=of(events,'overdrive')[1].time-of(events,'overdrive')[0].time;assert.ok(long>8&&long<13,`${mech.id} runs ${long.toFixed(1)} s on its own heat`)
      assert.equal(s.left,0);assert.equal(of(press(1),'overdrive').length,0,mech.id+' has a second core')
    }
  },
  'overdrive speeds up a gun'(){
    // The time between two shots, once all of it is there. A count would hang on how slow the gun is.
    const gap=on=>{
      const {f,run,e}=stage(kestrel,'overdrive',{foe:[0,40],toughness:1e4}),pull=t=>({back:on&&t<.05,primary:true,aim:e.centre.toArray(),target:1})
      const shots=of(run(12,pull,()=>{f.heat=0}),'fire').filter(x=>x.who===0&&f.weapons[x.weapon].spec.slot==='primary').map(x=>x.time).slice(2)
      return (shots.at(-1)-shots[0])/(shots.length-1)
    }
    const faster=gap(false)/gap(true);assert.ok(Math.abs(faster-WILD.guns)<.06,`${faster.toFixed(2)} times as fast`)
  },
  'a machine that is shot off does nothing, and a flight ends'(){
    for(const mech of all)for(const back of ['leapjets','sidejets','overdrive']){
      const {f,battle,run,press}=stage(mech,back);run(.2)
      const lose=()=>{battle.strike(battle.fighters[1],{damage:1e6,push:0,splash:0,shove:0},{t:0,who:0,zone:back},f.middle,f.middle.clone().set(0,0,-1))}
      assert.ok(f.zones[back],mech.id+' '+back);if(back==='leapjets'){press(1.2,{forward:1});assert.ok(f.drive.altitude>3)}
      lose();const events=run(4);assert.ok(f.zones[back].lost,mech.id+' '+back+' stays on')
      if(back==='leapjets')assert.ok(!kinds(events).includes('touchdown')&&f.drive.altitude===0,mech.id+' flies on without engines')
      const kept=press(3,{side:1});assert.ok(!kept.some(e=>['leap','kick','overdrive'].includes(e.type)),mech.id+' uses a lost '+back)
    }
  },
  'overdrive does not run on into the next round'(){
    const match=new Match({entries:[{mech:kestrel.wear({back:'overdrive'}),pilot:'player'},{mech:kestrel,pilot:{skill:.1}}],seed:2}),[f]=match.battle.fighters
    match.pilots[1].step=()=>({})
    while(match.phase!=='fight')match.step({})
    for(let i=0;i<120;i++)match.step({back:i<5})
    assert.ok(f.system('overdrive').on);match.clock=.1
    for(let i=0;i<120*40&&!(match.phase==='fight'&&match.round===2);i++)match.step({})
    assert.equal(match.round,2);assert.ok(!f.system('overdrive').on&&!f.overheated&&f.heat<20&&!f.system('overdrive').wild,'it burns on in the corner')
    f.rearm()
    let on=false;for(let i=0;i<30;i++)on||=match.step({back:i<5}).some(e=>e.type==='overdrive'&&e.on);assert.ok(on,'a new core does not start')
  },
  'the same seed gives the same fight'(){
    const fight=()=>{
      const match=new Match({entries:['leapjets','sidejets'].map((back,i)=>({mech:all[i+1].wear({back}),pilot:{skill:.7}})),seed:11}),out=[];let n=0
      for(const p of match.pilots){const step=p.step.bind(p);p.step=()=>({...step(),back:n%400<6})}
      while(match.battle.time<25&&match.phase!=='over'){n++;for(const e of match.step())out.push(e)}
      return out
    }
    const [a,b]=[fight(),fight()];assert.ok(kinds(a).includes('touchdown')&&kinds(a).includes('kick'));assert.deepEqual(a,b)
  }
}
let failed=0
for(const [name,test] of Object.entries(tests)){
  if(process.argv[2]&&!name.includes(process.argv[2]))continue
  try{test();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n     '+(e.code==='ERR_ASSERTION'?e.message:e.stack))}
}
process.exitCode=failed?1:0
