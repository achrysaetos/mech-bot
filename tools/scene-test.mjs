// The big moments in the real page: they come, they end, they can be skipped, and they never change the fight.
//   node tools/scene-test.mjs [words of the names to run]
import assert from 'node:assert/strict'
import {launch, pageURL} from './browser.mjs'

const browser=await launch(),page=await browser.newPage({viewport:{width:160,height:90}}),errors=[]
page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(pageURL('?verify#arena'))
await page.waitForFunction(()=>window.arena?.match&&document.body.classList.contains('ready'),null,{timeout:180000})
await page.evaluate(()=>{
  arena.suspend(true)
  window.T={
    pilots:(a,b)=>[{id:a,pilot:{skill:.6}},{id:b,pilot:{skill:.6}}],
    async start(a,b,o={}){await arena.start({seed:11,entries:T.pilots(a,b),...o});arena.suspend(true)},
    run(seconds){for(let i=0;i<seconds*60;i++)arena.advance(1/60)},
    // Run until the scene is another one. Its name, how long it took and what it said.
    pass(limit=30){
      const was=arena.scene?.name,stages=[],times=[]
      let t=0
      for(;t<limit&&arena.scene?.name===was;t+=1/60){const s=arena.scene?.stage;if(s!==stages.at(-1)){stages.push(s);times.push(+t.toFixed(1))}arena.advance(1/60)}
      return {name:was,t,stages,times,next:arena.scene?.name??null}
    },
    fight(ticks){const {match}=arena;while(match.phase==='ready')match.step();for(let i=0;i<ticks;i++)match.step();return JSON.stringify(match.battle.snapshot())},
    // What comes after the finish.
    after:()=>arena.match.prize?'trophy':'victory',
    // The last hit of a fight that has gone on for a while.
    beat(loser=1){
      const {match}=arena
      T.fight(400)
      match.tally[loser].last={by:1-loser,time:match.battle.time}
      match.count=()=>{delete match.count;match.finish(match.battle.fighters[loser],'count',Infinity)}
      arena.advance(1/60)
    }
  }
})
const only=process.argv[2]&&new RegExp(process.argv[2])
async function test(name,fn,...args){
  if(only&&!only.test(name))return
  const from=Date.now(),{checks,...facts}=await page.evaluate(fn,...args)
  assert.deepEqual(errors,[],name)
  for(const [what,ok] of Object.entries(checks))assert(ok,name+': '+what+' '+JSON.stringify(facts))
  console.log('ok  ',name,((Date.now()-from)/1000).toFixed(1)+' s'+(facts.end?.times?', '+facts.end.times.join(' ')+' to '+facts.end.t.toFixed(1):''))
}
const LONG=16
try{
  for(const pair of [['kestrel','thunderhead'],['longreach','broadside'],['stiletto','kestrel']]){
    await test('the entrance of '+pair.join(' and ')+' ends by itself, and the fight is the one without it',async([[a,b],long])=>{
      await T.start(a,b);const plain=T.fight(600)
      await T.start(a,b,{entrance:true});const first=T.pass(),after=T.fight(600)
      await T.start(a,b,{entrance:true});const again=T.pass()
      await T.start(a,b,{entrance:true});T.run(1.1);arena.skip();const off=arena.scene,skipped=T.fight(600)
      return {first,again,checks:{'it plays':first.name==='entrance'&&first.next===null,'it says when both have arrived':first.stages.filter(s=>s==='ready').length===2,
        'it is quick':first.t<long,'the second time is shorter':again.t<first.t,'the fight is the same':after===plain,'skipping works':off===null&&skipped===plain}}
    },[pair,LONG])
    await test(pair[0]+' finishes '+pair[1],async([a,b])=>{
      await T.start(a,b,{entrance:true});arena.skip();T.beat()
      const end=T.pass(),{fighters}=arena.match.battle
      return {end,checks:{'the finish comes first':end.name==='finish','then the rival\'s gun, or the victory':end.next===T.after(),'the loser is down':!fighters[1].alive&&fighters[0].alive,
        'the last shot was fired':end.stages.includes('fire')&&end.stages.includes('blow'),'it is quick':end.t<12}}
    },pair)
  }
  for(const pair of [['thunderhead','stiletto'],['broadside','kestrel'],['kestrel','longreach'],['stiletto','thunderhead']])
    await test(pair[0]+' finishes '+pair[1],async([a,b])=>{
      await T.start(a,b,{entrance:true});arena.skip();T.beat()
      const {fighters}=arena.match.battle,rounds=()=>fighters[1].system('interceptor')?.rounds,before=rounds(),end=T.pass()
      return {end,checks:{'the finish comes first':end.name==='finish','then the rival\'s gun, or the victory':end.next===T.after(),'the loser is down':!fighters[1].alive&&fighters[0].alive,'the last shot was fired':end.stages.includes('fire')&&end.stages.includes('blow'),'the loser lets the last volley in':rounds()===before,'it is quick':end.t<12}}
    },pair)
  await test('a winner who still rises on the leap jets comes down and finishes',async()=>{
    const ends=[]
    for(const wait of [12,60]){
      await arena.start({seed:11,entrance:true,entries:[{id:'kestrel',loadout:{back:'leapjets'},pilot:'player'},{id:'broadside',pilot:{skill:.6}}]});arena.suspend(true);arena.skip()
      const {match}=arena,[me,foe]=match.battle.fighters
      while(match.phase!=='fight')match.step({})
      for(let i=0,up=0;i<900&&up<wait;i++){match.step({back:i<20});up+=me.drive.altitude>0}
      const rising=me.drive.vy>0;match.finish(foe,'count',Infinity);arena.advance(1/60)
      const end=T.pass();ends.push(rising&&end.name==='finish'&&end.t<12&&me.alive)
    }
    return {ends,checks:{'the finish ends':ends.every(Boolean)}}
  })
  await test('a winner who burns lives through its own finish',async()=>{
    await arena.start({seed:11,entrance:true,entries:[{id:'broadside',loadout:{left:'flamethrower',armor:null},pilot:'player'},{id:'stiletto',pilot:{skill:.6}}]});arena.suspend(true);arena.skip()
    const {match}=arena,[foe,me]=match.battle.fighters,core=Object.values(me.zones).find(z=>z.vital)
    while(match.phase!=='fight')match.step({})
    for(let i=0;i<2400&&!(me.fire.core>1);i++){
      const {x,z}=foe.drive.pos;me.drive.pos.set(x+Math.sin(foe.drive.yaw)*13,0,z+Math.cos(foe.drive.yaw)*13)
      match.step({aim:me.centre.toArray(),secondary:true});core.hp=core.max
    }
    const burnt=me.fire.core;core.hp=5;match.finish(foe,'count',Infinity);arena.advance(1/60)
    const end=T.pass()
    return {end,burnt,checks:{'it burned':burnt>1,'it lives':me.alive&&core.hp>0,'it fires the last shot':end.stages.includes('fire'),'it is quick':end.t<12}}
  })
  for(const [a,b] of [['kestrel','thunderhead'],['thunderhead','stiletto'],['stiletto','broadside'],['longreach','kestrel'],['broadside','longreach']])
    await test(a+' takes the gun of '+b,async([a,b])=>{
      const gun=()=>arena.scenes.guns,own=f=>f.mech.hand.home,prize=f=>f.mech.hands.R.home
      await T.start(a,b,{entrance:true});arena.skip();T.beat();T.pass()
      const {match}=arena,[f,g]=match.battle.fighters,end=T.pass(),{gap}=gun()
      T.run(1)
      const held=gun().holder===f&&!f.hand.gun&&f.stowed.has(own(f)),bare=g.stowed.has(prize(g)),shown=gun().shown
      await T.start(a,b,{entrance:true});arena.skip();T.beat();T.pass();T.run(.5);arena.skip()
      const skipped=arena.scene?.name==='victory'&&gun().holder===arena.match.battle.fighters[0]
      await T.start(a,b);const [n]=arena.match.battle.fighters
      return {end,gap,checks:{'it plays':end.name==='trophy'&&end.next==='victory','in order':end.stages.join().endsWith('drop,grip,lock,raise'),'it is quick':end.t<5,'the claws are at the gun':gap<.4,
        'the winner holds it':held&&shown===match.prize.weapon,'the rival has lost it':bare,'it can be skipped':skipped,'the next fight starts with the own gun':n.hand.gun.id===own(n)&&!n.stowed.has(own(n))&&!gun().holder&&!gun().shown}}
    },[a,b])
  for(const [a,b] of [['thunderhead','kestrel'],['kestrel','broadside']])
    await test(a+' with a dead arm leaves the gun of '+b+' in the floor',async([a,b])=>{
      const gun=()=>arena.scenes.guns,lose=()=>{const {match}=arena,[f]=match.battle.fighters;T.fight(300);match.battle.damage(match.battle.fighters[1],f,f.mech.hand.zone,9999,'count',f.centre,f.centre.clone().normalize());T.fight(30);return f}
      await T.start(a,b,{entrance:true});arena.skip();const f=lose();T.beat();T.pass()
      const {match}=arena,end=T.pass();T.run(1)
      const left=!gun().holder&&gun().shown===match.prize.weapon
      await T.start(a,b,{entrance:true});arena.skip();lose();T.beat();T.pass();T.run(.6);arena.skip();T.run(.1)
      const skipped=arena.scene?.name==='victory'&&!gun().holder&&!!gun().shown
      return {end,checks:{'its arm is dead':f.zones[f.mech.hand.zone].lost&&f.alive,'it plays':end.name==='trophy'&&end.next==='victory','it only stands over it':end.stages.join().endsWith('drop,stand')||end.stages.join().endsWith('drop,stand,end'),'it is quick':end.t<6,'the gun stays in the floor':left,'also after a skip':skipped}}
    },[a,b])
  await test('a gun that was shot off is not taken',async()=>{
    await T.start('kestrel','thunderhead',{entrance:true});arena.skip()
    const {match}=arena,[,g]=match.battle.fighters
    T.fight(300);g.zones[g.mech.hands.R.zone].lost=true;T.beat()
    const end=T.pass()
    return {end,checks:{'the victory comes':end.next==='victory','no prize':!match.prize}}
  })
  await test('a gun that the wall does not keep is not lifted',async()=>{
    const seen=[]
    for(const loadout of [{right:'breach'},{}]){
      await arena.start({seed:11,entrance:true,entries:[{id:'kestrel',pilot:'player'},{id:'thunderhead',loadout,pilot:{skill:.6}}]});arena.suspend(true);arena.skip()
      T.fight(300)
      T.beat();T.pass();if(arena.scene?.name==='trophy')T.run(3)
      seen.push(!!arena.scenes.guns.shown)
    }
    return {seen,checks:{'only its own gun is lifted':seen.join()==='false,true'}}
  })
  await test('a finish can be skipped, but not at once',async()=>{
    await T.start('kestrel','thunderhead',{entrance:true});arena.skip();T.beat()
    T.run(.4);arena.skip();const early=arena.scene?.name
    T.run(.8)
    // Enter skips the finish, and then it belongs to the result.
    let heard=0;const hear=()=>heard++,enter=()=>{heard=0;dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',cancelable:true}));return heard}
    addEventListener('keydown',hear)
    const taken=enter(),late=arena.scene?.name,left=enter(),{fighters}=arena.match.battle
    removeEventListener('keydown',hear)
    return {early,late,taken,left,checks:{'not at once':early==='finish','later':late==='victory','the loser is down':!fighters[1].alive,'the key skips and goes no further':taken===0,'the next one reaches the result':left===1}}
  })
  for(const way of ['key','mouse','finger'])await test('the finishing blow hears the trigger: '+way,async way=>{
    await T.start('kestrel','thunderhead',{entrance:true,entries:[{id:'kestrel',pilot:'player'},{id:'thunderhead',pilot:{skill:.6}}]});arena.skip();T.beat()
    // These pointers exist only here, and nobody can capture them.
    const canvas=document.querySelector('canvas');canvas.setPointerCapture=()=>{}
    const asked=()=>document.querySelector('.sc-act').classList.contains('on')
    const send=down=>way==='key'?dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyF',key:'f',bubbles:true}))
      :canvas.dispatchEvent(new PointerEvent(down?'pointerdown':'pointerup',{pointerId:7,pointerType:way==='mouse'?'mouse':'touch',button:0,buttons:+down,bubbles:true,cancelable:true}))
    // It is still held from the fight, and that is not the shot.
    if(way!=='finger')send(true)
    let t=0
    const wait=(until,limit)=>{for(t=0;t<limit&&!until();t+=1/60)arena.advance(1/60);return t}
    wait(asked,10);const came=asked();wait(()=>!asked(),.5);const held=asked()
    send(false);T.run(.1);const free=asked();send(true);T.run(.1)
    const fired=!asked()&&arena.scene?.name==='finish';send(false)
    // A click that is over before the next picture.
    await T.start('kestrel','thunderhead',{entrance:true,entries:[{id:'kestrel',pilot:'player'},{id:'thunderhead',pilot:{skill:.6}}]});arena.skip();T.beat()
    wait(asked,10);T.run(.1);send(true);send(false);arena.advance(1/60);const quick=!asked()
    return {way,came,held,free,fired,quick,checks:{'a quick press fires too':quick,'it asks':came,'a trigger that is still held does not count':held,'it waits':free,'the trigger fires':fired}}
  },way)
  await test('nobody wins a draw, and the result still comes',async()=>{
    await T.start('kestrel','thunderhead',{entrance:true});arena.skip();T.fight(200)
    const {match}=arena
    for(const f of match.battle.fighters)f.alive=false
    match.phase='over';match.winner=null
    T.run(3)
    return {scene:arena.scene,checks:{'the result comes':arena.scene?.name==='victory'&&arena.scene.stage==='start'}}
  })
  await test('a mech without its main gun still ends the fight',async()=>{
    await T.start('kestrel','thunderhead',{entrance:true});arena.skip()
    for(const w of Object.values(arena.match.battle.fighters[0].weapons))w.disabled=true
    T.beat();const end=T.pass(),{fighters}=arena.match.battle
    return {end,checks:{'it ends':end.next===T.after(),'the loser is down':!fighters[1].alive,'it does not wait for a shot':end.t<10}}
  })
  // The crews. Each case: who, what is shot off before the break, and the job.
  for(const [who,lose,kind] of [['kestrel','armL','patch'],['broadside','armR','patch'],['stiletto','legR','patch'],['longreach',null,'rearm'],['thunderhead','armL','patch']])
    await test('the crew of '+who+' does a '+kind+', and the fight is the one without it',async([who,lose,kind])=>{
      const begin=async()=>{
        await T.start(who,'kestrel');const {match}=arena,{battle}=match,step=battle.step
        while(match.phase!=='fight')match.step()
        battle.step=function(...a){
          delete battle.step;const e=step.apply(this,a),[f]=battle.fighters
          if(lose)battle.damage(f,f,lose,9999,'count',f.centre,f.centre.clone().normalize())
          for(const s of f.support)s.rounds=Math.min(s.rounds,1)
          return e
        }
        match.clock=.5;return match
      }
      const pick=match=>{const c=match.crew?.corners[0];if(c?.phase==='picks'){match.pilots[0].job=jobs=>jobs.find(j=>j.kind===kind)??jobs[0]}}
      const ticks=120*24
      let match=await begin();for(let i=0;i<ticks;i++){pick(match);match.step()}
      const plain=JSON.stringify(match.battle.snapshot())
      match=await begin();arena.eye.follow(0)
      const {crews}=arena.scenes,said=crews.said,told=[],plans=new Set()
      crews.said=()=>{const l=said();told.push(...l.filter(e=>e.who===0).map(e=>e.stage));return l}
      let bad=0,far=0,job=null,tall=null,low=Infinity,bow=0,floor=0
      for(let i=0;i<ticks;i++){
        pick(match);arena.advance(1/120)
        if(crews.on){
          plans.add(crews.plan);const c=crews.corners[0],{camera}=arena.eye;job??=c.work?.job.kind
          if(!Number.isFinite(camera.position.x+camera.quaternion.w))bad++
          // The mech goes down on its legs and hangs its head, and nothing of it goes through the floor.
          if(i%12===0){
            const {view,body,fighter:{mech}}=c,own=view.names.filter(n=>body.parts[n]&&!view.hidden.has(n)&&!view.loose.has(n)&&!c.work?.come.includes(n)),on=j=>view.node(own.find(n=>mech.parts[n]?.joint===j))
            const hips=on('waist').position.y,{x,y,z,w}=on('neck').quaternion,face=2*(y*z-w*x)
            tall??=hips;low=Math.min(low,hips);bow=Math.min(bow,face);floor=Math.min(floor,c.bounds(own).min.y)
          }
          if(c.work&&c.work.t>4.4&&c.work.t<4.8)far=Math.max(far,c.work.truck.tip.distanceTo(c.work.home.at))
        }
      }
      delete crews.said;crews.said=said
      const c=crews.corners[0],{view,body,fighter}=c,small=view.names.filter(n=>!view.hidden.has(n)&&!view.loose.has(n)&&view.node(n).scale.x!==1)
      arena.eye.follow(null)
      return {told,plans:[...plans],small,far,job,sinks:tall-low,bow,floor,checks:{'the mech rests on its legs':tall-low>.3,'it hangs its head':bow<-.4,'it stays out of the floor':floor>-.05,'the fight is the same':JSON.stringify(match.battle.snapshot())===plain,'the job is done':job===kind,
        'it says what happens':['down','in','clear','up'].every(s=>told.includes(s))&&(kind==='rearm'||told.includes('dock')),
        'every picture comes':['in','near','far','up'].every(p=>plans.has(p)),'the lift gets there':far<1.2,'the camera is somewhere':!bad,
        'it is over':!crews.on&&arena.eye.kind!=='guest','nothing is left away':!small.length,'the part is back on':!lose||!body.zones[lose].gone&&!fighter.zones[lose].lost}}
    },[who,lose,kind])
}finally{await browser.close()}
