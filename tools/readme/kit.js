// What the shots of the README work with, inside the page. `A.t` is the time of the shot in seconds.
export function kit({place}){
  const A=window.A={t:0,input:[],tick:null,camera:null,frame:null}
  if(place!=='arena'){
    window.garage?.suspend(true)
    A.advance=dt=>{A.frame?.(A.t,A);for(let i=0;i<2;i++)garage.advance(dt/2);A.t+=dt}
    A.paint=sharp=>garage.paint(sharp)
    A.listen=async()=>{await sound.bank.fill([])}
    return
  }
  arena.suspend(true)
  const {eye}=arena
  A.advance=dt=>{A.frame?.(A.t,A);for(let i=0;i<2;i++)arena.advance(dt/2);A.t+=dt}
  A.paint=sharp=>arena.paint(sharp)
  A.listen=async()=>{const {match}=arena,g=match.ground;await sound.bank.fill(match.battle.fighters.map(f=>f.mech),{radius:g.wall?.r??g.radius})}
  A.run=(seconds,step=1/60)=>{for(let t=0;t<seconds-1e-6;t+=step)arena.advance(step)}
  // Only the rules, which is quick, and then the picture for the last seconds, so that smoke and wounds are there.
  A.until=(time,seen=6)=>{const {match}=arena;while(match.battle.time<time-seen&&match.phase!=='over')match.step(match.player<0?undefined:arena.hands.input(match));A.run(Math.max(0,time-match.battle.time))}
  const know=()=>{const {match}=arena,{fighters}=match.battle;Object.assign(A,{m:match,b:match.battle,f:fighters,d:fighters.map(f=>f.drive)})}
  // A fight that starts in a later round: its weather, its cover, which takes six seconds to rise, and its name on the screens.
  const stage=round=>{
    const {m,b}=A
    m.round=round;b.restage(m.ground.stages[round-1].solids);for(const p of m.pilots)p?.regroup?.()
    arena.place.show(round);A.run(6.5)
  }
  A.start=async({mechs,seed=5,round,entrance=false,call=[],player=false})=>{
    await arena.start({seed,entrance,entries:mechs.map((id,i)=>({id,call:call[i],pilot:player&&i===0?'player':{skill:.65}}))})
    arena.suspend(true)
    know();A.round=round
    if(round>1&&!entrance)stage(round)
    // The camera of the shot, in place of that of the game.
    if(A.camera){
      const film=()=>{const {eye:at,at:to,fov}=A.camera(A.t,A);return {at,to,fov,focus:[A.d[0].pos.x,0,A.d[0].pos.z],span:30,pace:1}}
      eye.guest(film)
    }
  }
  // Nobody at the controls: the mechs do what `tick` writes into A.input, 120 times a second.
  A.script=({places})=>{
    const {m}=A
    while(m.phase!=='fight')arena.advance(1/30)
    m.supply.step=()=>{}
    m.clock=Infinity
    A.input=A.f.map(()=>({}))
    m.pilots=A.f.map((f,i)=>({kit:Object.keys(f.weapons),regroup(){},step:()=>A.input[i]}))
    places.forEach(([x,z,yaw],i)=>{A.d[i].place({at:[x,z],yaw,altitude:0,vy:0});for(const a of A.d[i].aimed||[])Object.assign(a,{yaw:0,pitch:0,vy:0,vp:0,goal:null,lost:Infinity})})
    const step=m.step.bind(m)
    let clock=null
    m.step=(...a)=>{clock=clock===null||Math.abs(clock-A.t)>.2?A.t:clock+1/120;A.tick?.(clock,A);return step(...a)}
  }
  // The seconds before the picture starts. `tick` sees them as time below 0.
  A.lead=seconds=>{A.t=-seconds;while(A.t<-1e-6)A.advance(1/60);A.t=0}
  // The last hit of a fight.
  A.end=()=>{
    arena.skip()
    know();const {m:match}=A
    if(A.round>1)stage(A.round)
    while(match.phase==='ready')match.step(match.player<0?undefined:{})
    A.run(5)
    match.tally[1].last={by:0,time:match.battle.time}
    match.count=()=>{delete match.count;match.finish(match.battle.fighters[1],'count',Infinity)}
    arena.advance(1/120)
  }
  // The break after the first round, for a mech that has lost parts.
  A.rest=({lose=[]})=>{
    const {m,b,f:[f,g]}=A,gun=x=>Object.keys(x.weapons).find(id=>x.weapons[id].spec.slot==='primary'),core=x=>Object.values(x.zones).find(z=>z.vital)
    const hurt=(by,x,z,n)=>b.damage(by,x,z,n,gun(by),x.centre,x.centre.clone().sub(by.centre).normalize())
    while(m.phase!=='fight')arena.advance(1/60)
    A.run(.5)
    // Inside a tick, so that everyone hears of it.
    const step=b.step
    b.step=function(...a){
      delete b.step;const events=step.apply(this,a)
      for(const z of lose)hurt(g,f,z,f.zones[z].max*1.4)
      hurt(g,f,core(f).name,core(f).max*.3)
      hurt(f,g,core(g).name,core(g).max*.45)
      for(const x of [f,g])for(const s of x.support)s.rounds=Math.floor(s.full/3)
      return events
    }
    A.run(2);m.clock=.05
    while(m.phase!=='break')arena.advance(1/60)
  }
  // The countdown fades by the clock on the wall, and only if the display has seen the fight begin.
  A.settle=()=>new Promise(done=>setTimeout(done,3000))
  // The computer plays the player's mech through the player's own sight, so that the display shows a real game.
  A.play=({skill=.8,seed=3}={})=>{
    const {m}=A,{hands}=arena,read=hands.input,Pilot=m.pilots[1].constructor,pilot=new Pilot(m,0,{seed,skill,id:0})
    let spin=0,turning=false
    hands.input=match=>{
      const keys=read(match),plan=pilot.step()??{},{sight}=hands,{foe}=pilot
      if(!sight||!foe?.alive)return {...keys,...plan}
      if(sight.lock===null)sight.next()
      const at=sight.where(foe,'core')??foe.centre,on=sight.onto(at),[u,v]=sight.cross,out=on?on[0]:Math.sin(sight.toward(at)-sight.yaw)>0?-9:9
      turning=Math.abs(out)>(turning?.12:.4);spin+=((turning?-Math.sign(out)*2:0)-spin)*.18
      if(Math.abs(spin)>.02)sight.turn(spin/120)
      const pace=e=>Math.max(-5,Math.min(5,e*4.2))
      if(on)sight.move(pace(on[0]-u)/120,pace(on[1]-v)/120)
      return {...keys,...plan,...sight.steer({forward:plan.forward??0,side:plan.side??0}),aim:sight.aim.toArray(),target:sight.lock}
    }
  }
}
