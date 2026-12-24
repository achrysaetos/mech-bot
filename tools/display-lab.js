// The page behind tools/display-lab.mjs: the instruments over a still picture, with real mechs and real rules but without
// the 3D scene, so that a change can be seen in seconds.
import {mechs} from 'mechs'
import {compact} from '../src/mech/build.js'
import {keep, cutaway} from '../src/arena/cutaway.js'
import {Battle} from '../src/combat/battle.js'
import {Match} from '../src/arena/match.js'
import {cockpit} from '../src/arena/cockpit.js'
import {breakroom} from '../src/arena/breakroom.js'

const kept=new WeakSet(),load=id=>mechs.find(m=>m.id===id)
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
  let input={}
  const lab={match,dash,hands,input:next=>input=next,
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
