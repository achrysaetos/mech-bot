// The page behind tools/display-lab.mjs: the instruments over a still picture, with real mechs and real rules but without
// the 3D scene, so that a change can be seen in seconds. A mech may name what it wears: 'kestrel shoulders:mortars,back:drones'.
import {mechs} from 'mechs'
import {compact} from '../src/mech/build.js'
import {keep, cutaway} from '../src/arena/cutaway.js'
import {Battle} from '../src/combat/battle.js'
import {Match} from '../src/arena/match.js'
import {cockpit} from '../src/arena/cockpit.js'
import {breakroom} from '../src/arena/breakroom.js'
import {glass} from '../src/arena/glass.js'
import {pad} from '../src/arena/pad.js'
import {Sight, heading} from '../src/arena/sight.js'
import {Overview} from '../src/arena/overview.js'
import {rig} from '../src/arena/shoulder.js'
import {read} from '../src/armory/loadout.js'
import {PerspectiveCamera} from 'three'

const kept=new WeakSet(),load=text=>{const [id,wears]=text.split(' '),mech=mechs.find(m=>m.id===id);return wears?mech.wear(read(wears)):mech}
const model=({mech})=>{if(!kept.has(mech)){kept.add(mech);keep(mech,compact(mech,'fight'))}}
// One figure for each state in `rows`, all of the same mech: {works, plates:{zone:{side:share}}, hp:{zone:share}, run(battle)}.
window.figures=(id,rows,{scale=15,ratio=1,sky='#5a6672',mirror=true}={})=>{
  document.body.replaceChildren();document.body.style.cssText=`margin:0;display:flex;flex-wrap:wrap;gap:${20}px;padding:20px;background:${sky}`
  const times=[]
  for(const {works={},plates={},hp={},lost=[],input,seconds=.1} of rows){
    const battle=new Battle({seed:1,fighters:[{mech:load(id)},{mech:load(id),at:[0,60],yaw:Math.PI}]}),f=battle.fighters[0];model(f)
    battle.step([]);f.wound(works)
    for(const [z,share] of Object.entries(hp))f.zones[z].hp=f.zones[z].max*share
    for(const [z,sides] of Object.entries(plates))for(const [s,share] of Object.entries(sides))f.zones[z].plate[s]=f.zones[z].whole[s]*share
    for(const z of lost)battle.damage(battle.fighters[1],f,z,1e5,'test',f.centre,f.centre.set(0,0,-1))
    const t0=performance.now(),figure=cutaway({mirror});figure.seat(f,scale*ratio);times.push(Math.round(performance.now()-t0))
    for(let i=0;i<seconds*120;i++){for(const e of battle.step([input??{}]))figure.event(e);if(i%2)figure.update(1/60)}
    figure.node.style.cssText=`position:static;width:${figure.node.width/ratio}px;height:${figure.node.height/ratio}px`;document.body.append(figure.node)
  }
  return times
}

// A whole fight behind the instruments. `sky` is a picture for behind them. lab.run(seconds) lets it go on, lab.match is the match.
window.fight=(ids,{seed=4,play=true,sky='',mode}={})=>{
  document.body.replaceChildren();document.body.style.cssText=`--edge:clamp(22px,3.2vw,62px);margin:0;height:100vh;background:#4a545c url(${sky}) 50% 50%/cover`
  document.body.append(Object.assign(document.createElement('div'),{id:'arenaHud'}))
  const hud=document.querySelector('#arenaHud'),hands={mode:mode??'mouse',sight:{yaw:0},target:1},eye={follow(){}},dash=cockpit({follow(){}}),room=breakroom({root:{visible:true},eye})
  hud.className='ar-on ar-playing';hud.style.cssText='position:fixed;inset:0';hud.append(dash.node)
  const match=new Match({seed,entries:ids.map((id,i)=>({mech:load(id),pilot:play&&!i?'player':{skill:.5}}))})
  match.battle.fighters.forEach(model);dash.reset(match);room.reset(match);room.enable(true)
  const thumbs=mode==='touch'?pad({tap(){}}):null,[own]=match.battle.fighters
  if(thumbs){thumbs.build(own,match.battle);thumbs.show(true)}
  let input={},front=null
  const lab={match,dash,hands,input:next=>input=next,
    // The crosshair, seen through the real camera of the player: both stand still, the rival `side` metres to the left and
    // `ahead` metres away. `gun` is the trigger that is in use, `to` moves the crosshair, in shares of half the picture height.
    get battle(){return match.battle},
    aim({view='high',side=0,ahead=36,slot='primary',to=[0,0],seconds=.8,hold=false}={}){
      const {battle}=match,[me,rival]=battle.fighters,ratio=innerWidth/innerHeight,camera=new PerspectiveCamera(40,ratio,.5,400)
      while(match.phase==='ready')match.step({})
      me.station({at:[-20,-34],yaw:0});rival.station({at:[side-20,ahead-34],yaw:Math.PI})
      const sight=new (view==='high'?Overview:Sight)(battle,me,rig(me.mech,ratio,undefined,view));sight.aspect=ratio;sight.begin()
      const gun=()=>Object.values(me.weapons).filter(w=>w.spec.slot===slot&&w.held!==false&&!w.disabled).sort((a,b)=>b.spec.damage*b.spec.burst-a.spec.damage*a.spec.burst)[0]??null
      const tall=Math.tan(sight.rig.fov*Math.PI/360);sight.track(0,gun())
      if(view==='high')sight.move(to[0]*tall,to[1]*tall);else sight.turn(-to[0]*tall,to[1]*tall)
      front??=glass();front.reset(match);front.show(true)
      Object.assign(hands,{sight,target:1,view,get gun(){return gun()}})
      camera.fov=sight.rig.fov;camera.updateProjectionMatrix()
      let glassy=0,n=0
      for(let i=0;i<seconds*120;i++){
        sight.track(1/120,gun())
        for(const e of battle.step([{...sight.steer({}),aim:sight.aim.toArray(),target:sight.lock,...hold&&i>48&&{[slot]:true},...input},{}])){dash.event(e);front.event(e)}
        if(i%2)continue
        camera.position.copy(sight.eye);camera.lookAt(sight.eye.clone().add(heading(sight.yaw,sight.pitch)));camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
        dash.update(1/60,{hands,watch:0});const t=performance.now();front.update(1/60,{hands,camera,hidden:false,floor:150});glassy+=performance.now()-t;n++;thumbs?.draw(own,match.battle,{offer:false,many:false})
      }
      return {gun:gun()?.id,blocked:sight.blocked,range:sight.range,depth:sight.depth,ms:+(glassy/n).toFixed(3)}
    },
    run(seconds,rate=60){
      let spent=0,most=0,n=0
      for(let i=0;i<seconds*rate;i++){
        for(let k=0;k<120/rate;k++)for(const e of match.step(input)){dash.event(e);room.event(e)}
        const t=performance.now();dash.update(1/rate,{hands,watch:play?0:1});room.update();const ms=performance.now()-t;spent+=ms;most=Math.max(most,ms);n++
      }
      return {mean:+(spent/n).toFixed(3),most:+most.toFixed(1)}
    },
    until(phase,round=match.round){for(let i=0;i<20000&&!(match.phase===phase&&match.round===round)&&match.phase!=='over';i++)lab.run(.05);return match.phase},
    hurt(who,{works={},plates={},hp={}}){
      const f=match.battle.fighters[who];f.wound(works)
      for(const [z,share] of Object.entries(hp))f.zones[z].hp=f.zones[z].max*share
      for(const [z,sides] of Object.entries(plates))for(const [s,share] of Object.entries(sides))f.zones[z].plate[s]=f.zones[z].whole[s]*share
    }}
  return window.lab=lab
}
