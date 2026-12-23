// node tools/cable-test.mjs [name]   The rules of the harpoon: who comes to whom, what frees you, and what comes off.
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {solid} from '../src/combat/shapes.js'
import {loadMech} from './mechs.mjs'

const only=process.argv[2],mechs=Object.fromEntries(await Promise.all(['kestrel','broadside','thunderhead','longreach','stiletto'].map(async id=>[id,await loadMech(id)])))
let failed=0
const say=(ok,text,more='')=>{if(!ok)failed++;console.log((ok?'ok   ':'FAIL ')+text+(more&&' ('+more+')'))}
const HAND={kestrel:'right',broadside:'left',thunderhead:'left',longreach:'left',stiletto:'left'}
// A mech with a harpoon at the origin and one in front of it. `them` and `me` say what each does at time t.
export function duel(mine='broadside',its='kestrel',{far=30,solids=[],seed=3,toughness=4,parts=2.5,zone=null,wear={armor:null},me=()=>({}),them=()=>({}),until=6,prepare=()=>{},each=()=>{}}={}){
  const mech=mechs[mine].wear({[HAND[mine]]:'harpoon'}),b=new Battle({seed,toughness,parts,arena:{solids},fighters:[{mech,team:0,at:[0,0],yaw:0},{mech:mechs[its].wear(wear),team:1,at:[0,far],yaw:Math.PI}]})
  const [f,e]=b.fighters,w=Object.values(f.weapons).find(w=>w.spec.item==='harpoon'),log=[],{slot}=w.spec
  prepare(b,f,e)
  const spot=()=>{const v=zone&&e.volumes.find(v=>v.zone===zone);return (v?v.shape==='box'?v.at:v.a.clone().lerp(v.b,.5):e.centre).toArray()}
  for(let t=0;t<until;t=b.time){
    const x=me(t,b,w)
    log.push(...b.step([{aim:spot(),target:1,[slot]:t>1,...x},{aim:f.centre.toArray(),target:0,...them(t,b,f,e,w)}]));each(b,f,e,w)
  }
  return {b,f,e,w,log,of:type=>log.filter(x=>x.type===type),first:type=>log.find(x=>x.type===type)}
}
const secs=(d,t=0)=>d?(d.time-t).toFixed(2)+' s':'never'
const trouble=(d,who)=>d.log.filter(x=>x.who===who&&['stagger','fall'].includes(x.type)).map(x=>x.type==='fall'?x.kind:'stagger')
const tests={
  hauls(){
    // Who comes to whom, from 30 m, when nobody moves: seconds until they meet, and the share of the way that the hooked one goes.
    const want={'broadside kestrel':[.75,1],'broadside stiletto':[.8,1],'thunderhead kestrel':[.8,1],'kestrel kestrel':[.65,1],'stiletto broadside':[.3,.7],'stiletto thunderhead':[0,.35],'kestrel broadside':[.4,.8]}
    for(const [pair,[lo,hi]] of Object.entries(want)){
      const d=duel(...pair.split(' '),{until:6}),hook=d.first('hook'),free=d.first('free'),mine=d.f.drive.pos.length(),its=d.e.drive.pos.distanceTo(new Vector3(0,0,30)),share=its/(mine+its)
      say(!!hook&&share>=lo&&share<=hi,pair.replace(' ',' hooks ')+': the other one goes '+Math.round(share*100)+'% of the way',[free&&free.why+' after '+secs(free,hook?.time),mine.toFixed(1)+' m and '+its.toFixed(1)+' m',trouble(d,1).join(' ')].filter(Boolean).join(', '))
      if(lo>.6)say(free?.why==='close'&&free.time-hook.time<4.6,'    and it ends in front of the gun',secs(free,hook.time))
    }
  },
  runners(){
    const away=t=>({forward:-1,boost:t>.6})
    let d=duel('broadside','kestrel',{far:22,them:away})
    say(trouble(d,1)[0]==='flat','running away at full thrust ends flat on the floor',trouble(d,1)+' at '+d.first('taut')?.speed+' m/s')
    d=duel('broadside','kestrel',{far:22,them:()=>({forward:-1})})
    say(!trouble(d,1).includes('flat'),'walking away does not',trouble(d,1).join(' '))
    d=duel('stiletto','thunderhead',{far:22,them:away})
    say(trouble(d,0).length>0,'who hooks a heavy mech that runs is pulled over with it',trouble(d,0).join(' '))
    d=duel('broadside','stiletto',{far:22,them:t=>({jump:t>.6})})
    say(trouble(d,1).some(k=>k!=='stagger'),'a leap ends on the floor',trouble(d,1).join(' '))
    d=duel('broadside','kestrel',{zone:'legL',far:26})
    say(d.first('hook')?.zone==='legL'&&trouble(d,1).includes('knee'),'a hook in the leg takes it away',d.first('hook')?.zone+' '+trouble(d,1).join(' '))
    d=duel('broadside','longreach',{them:()=>({brace:true}),wear:{armor:null}})
    say(trouble(d,1).length>0,'a sniper is pulled out of the stance',trouble(d,1).join(' ')+', '+d.log.filter(x=>x.type==='brace'&&x.who===1).map(x=>x.phase))
    d=duel('broadside','thunderhead',{them:()=>({brace:true}),far:26})
    say(d.e.drive.pos.distanceTo(new Vector3(0,0,26))<1.5,'Thunderhead on its spades does not move',d.e.drive.pos.z.toFixed(1))
  },
  cuts(){
    const side=(b,f,e)=>{const l=b.cables[0];return l?.phase==='haul'?{aim:l.at.clone().lerp(l.from,.35).toArray(),primary:true}:{}}
    let d=duel('broadside','kestrel',{them:(t,b,f,e)=>side(b,f,e)})
    say(d.first('snap')?.by===1,'shots at the cable cut it',secs(d.first('snap'),d.first('hook')?.time)+', '+d.of('fray').length+' hits on it, '+trouble(d,0).join(' '))
    say(d.w.rig>0||d.w.clock>0,'    and the next harpoon takes a while',d.w.rig.toFixed(1)+' s left')
    d=duel('broadside','kestrel',{them:()=>({primary:true})})
    say(!d.first('snap'),'shots at the mech do not',d.first('free')?.why)
    d=duel('broadside','kestrel',{far:26,them:()=>({primary:true}),me:t=>({primary:t>1.4})})
    say(!d.of('snap').length,'nor do the shots of the one who hauls')
    d=duel('broadside','kestrel',{far:26,each:(b,f,e,w)=>{if(w.line?.phase==='haul'&&!b.solids.length)b.solids.push(solid({at:[0,14],size:[8,9,1]}))}})
    say(!!d.first('snap')&&d.first('snap').by===null,'an edge in between saws it through',secs(d.first('snap'),d.first('hook')?.time)+' '+d.of('fray').length+' sparks')
  },
  parts(){
    for(const [its,zone] of [['kestrel','armR'],['kestrel','shield'],['longreach','rail'],['broadside','armL'],['stiletto','head']]){
      const d=duel(its==='broadside'?'thunderhead':'broadside',its,{zone,far:26,prepare:(b,f,e)=>{if(e.zones[zone])e.zones[zone].hp=.38*e.zones[zone].max;for(const s in e.zones[zone]?.plate||{})e.zones[zone].plate[s]=0}})
      const hook=d.first('hook'),rip=d.first('rip')
      say(hook?.zone!==zone||!!rip&&d.e.zones[zone].lost,its+' '+zone+' hangs loose and comes off',[hook?.zone,'share '+(d.e.zones[zone].hp/d.e.zones[zone].max).toFixed(2),secs(rip,hook?.time)].join(', '))
    }
    const d=duel('broadside','kestrel',{zone:'armR',far:26})
    say(!d.first('rip'),'a sound arm stays on',(d.e.zones.armR.hp/d.e.zones.armR.max).toFixed(2))
  },
  ends(){
    let d=duel('broadside','kestrel',{me:t=>({secondary:t>1&&t<1.1})}),hook=d.first('hook')
    say(d.first('free')?.why==='let go'&&d.first('free').time-hook.time>.3,'a tap hooks, yanks and lets go',secs(d.first('free'),hook.time)+', home '+secs(d.first('home'),hook.time))
    d=duel('broadside','kestrel',{far:58,until:4,me:()=>({aim:[30,4,10]})})
    say(d.first('free')?.why==='missed'&&!!d.first('home'),'a miss comes back',secs(d.first('home'),d.first('fire')?.time)+' after the shot')
    d=duel('broadside','broadside',{wear:{armor:'bricks'},far:26})
    say(d.first('free')?.why==='slipped'||d.first('hook')?.zone!=='core','reactive armor throws it off',d.first('hook')?.zone+' '+d.first('free')?.why)
    d=duel('broadside','kestrel',{until:9,far:30,them:()=>({forward:-1})})
    say(d.f.heat<100,'heat of a long haul',Math.max(...d.log.filter(x=>x.type==='overheat').map(x=>x.time),0)+' '+d.first('free')?.why)
  }
}
for(const [name,run] of Object.entries(tests))if(!only||name===only)run()
process.exitCode=failed?1:0
