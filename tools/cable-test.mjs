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
    // One shell that grazes the cable frays it, and one that strikes it squarely cuts it. Which it is depends on how the mech stands.
    const tries=[1,2,3,4,5,6,7,8,9,10,11,12].map(seed=>duel('broadside','kestrel',{seed,until:2.5,them:(t,b,f,e)=>side(b,f,e)})),cuts=tries.filter(d=>d.first('snap')?.by===1)
    say(tries.every(d=>d.first('fray')?.by===1),'shots at the cable reach it',tries.map(d=>d.first('fray')?.left).join(' '))
    say(cuts.length>2,'and those that strike it squarely cut it',cuts.length+' of '+tries.length)
    let d=cuts[0]
    say(d.w.rig>0||d.w.clock>0,'    and the next harpoon takes a while',d.w.rig.toFixed(1)+' s left')
    const cut=[23,26,29,32,35,38].filter(far=>duel('broadside','kestrel',{far,them:()=>({primary:true})}).first('snap'))
    say(cut.length<4,'shots at the mech do so only by chance',cut.length+' of 6')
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
  // What would let one of the two get away with too much.
  fair(){
    const back=()=>({forward:-1}),open=d=>d.log.filter(x=>x.who===1&&['stagger','fall'].includes(x.type)).length
    let d=duel('broadside','kestrel',{far:8,until:8,them:back,me:t=>({secondary:t%2.6>1})})
    say(d.of('hook').length>1&&open(d)<=1,'one that stands right in front of it is not thrown about',d.of('hook').length+' hooks, '+open(d)+' stumbles')
    for(const [its,zone,far] of [['longreach','rail',20],['longreach','rail',27],['kestrel','pike',18]]){
      d=duel('broadside',its,{zone,far,until:8});const [hook,free]=[d.first('hook'),d.first('free')]
      say(hook?.zone!==zone||free?.why==='close','a hook in the '+zone+' ends at the gun from '+far+' m',hook?.zone+' '+free?.why+' '+secs(free,hook?.time))
    }
    let gone=null
    d=duel('broadside','kestrel',{zone:'pike',far:30,each:(b,f,e,w)=>{if(gone===null&&w.line?.phase==='haul'&&w.line.time>.5){gone=b.time;b.disarm(e)}}})
    say(d.first('hook')?.zone!=='pike'||d.first('free')?.why==='torn'&&d.first('free').time-gone<.1,'a gun that is laid down takes the harpoon off',d.first('hook')?.zone+' '+d.first('free')?.why+' '+secs(d.first('free'),gone))
    let shoved=false
    d=duel('broadside','kestrel',{far:36,until:9,each:(b,f,e,w)=>{if(!shoved&&w.line?.phase==='haul'&&w.line.time>.5){shoved=true;e.balance.load+=2.2;e.balance.z+=2.2}}})
    say(d.first('free')?.why==='close'&&trouble(d,1)[0]==='knee','one on its knees is dragged along',trouble(d,1).join(' ')+', '+secs(d.first('free'),d.first('hook')?.time))
    for(const [mine,its,them] of [['broadside','kestrel',t=>({forward:-1,boost:t>.6})],['kestrel','longreach',()=>({side:1})],['broadside','stiletto',t=>({jump:t>.6})]]){
      d=duel(mine,its,{zone:'head',until:8,them})
      say(Math.abs(d.f.drive.pos.y)+Math.abs(d.e.drive.pos.y)<1e-6,'nobody is lifted off the deck, '+mine+' and '+its,d.f.drive.pos.y.toFixed(3)+' '+d.e.drive.pos.y.toFixed(3))
    }
    let vents=0
    d=duel('broadside','thunderhead',{far:40,until:12,me:()=>({forward:-1,vent:true}),them:()=>({brace:true}),each:(b,f,e,w)=>{if(f.venting&&w.line?.phase==='haul')vents++}})
    say(vents<3,'a winch does not haul with open vents',vents+' ticks')
    d=duel('broadside','thunderhead',{far:26,until:7,me:back,them:()=>({brace:true})})
    say(!trouble(d,1).length&&d.e.drive.pos.distanceTo(new Vector3(0,0,26))<3,'Thunderhead on its spades holds out when the other one walks back',d.e.drive.pos.z.toFixed(1)+' '+trouble(d,1).join(' '))
    let on=null
    d=duel('broadside','kestrel',{far:32,until:9,them:(t,b)=>{if(b.cables[0]?.phase==='haul')on??=t;return on!==null&&t>on+.35?{forward:-1,boost:true}:{}}})
    say(d.log.some(x=>x.type==='overheat'&&x.who===1)&&!d.first('snap'),'thrusters alone do not tear anybody loose',d.f.drive.pos.distanceTo(d.e.drive.pos).toFixed(0)+' m apart in the end')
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
if(import.meta.url==="file://"+process.argv[1])for(const [name,run] of Object.entries(tests))if(!only||name===only)run()
process.exitCode=failed?1:0
