import {clip} from '../../mech/clip.js'
import {CELLS, DRUM, HINGE, SWING, aimed, mouth, foot, block, missile, wing} from './swarm/model.js'
import {painted, post, METAL} from './launchers.js'
import {rules, ORDER} from './swarm/rules.js'

const each=draw=>Object.fromEntries(CELLS.map((cell,i)=>draw(cell,i+1)))
const paint=painted('swarm',{broadside:['post'],stiletto:['post']})
// It ducks under its own fire: both launchers look over its head by the time the cases stand open. Then they clap shut.
const duck={base:{move:[0,-.6,-.12]},chest:[.2,0,0],neck:[-.2,0,0]},half={base:{move:[0,-.3,-.06]},chest:[.1,0,0],neck:[-.1,0,0]}
const handling={
  wind:clip({keys:[{t:0},{t:.3,ease:'out',base:{move:[0,.06,.06]},chest:[-.04,0,0]},{t:1,ease:'hit',...duck}]}),
  salvo:clip({keys:[{t:0},{t:.5,ease:'soft',...duck},{t:1,...duck}]}),
  reload:clip({keys:[{t:0,...duck},{t:.09,...half},{t:.122,ease:'hit',base:{move:[0,-.4,0]},chest:[.14,0,0],neck:[-.1,0,0]},{t:.17,ease:'soft'},{t:1}]})
}
export default {id:'swarm',rules,handling,name:'Missile swarm',slot:'shoulders',pair:true,mass:3.5,hp:100,text:'Sixteen small missiles in one breath. They look for parts that have lost their armor.',good:'light mechs, bare parts',cost:'a wall, flak, thick armor',
  weapon:{kind:'missile',back:1.5,damage:6.8,burst:16,gap:.05,windup:.35,cooldown:11,speed:42,range:60,homing:3,splash:1.2,spread:.3,heat:32},
  finishes:{...METAL,nose:[0x77767a,.35,.4],band:[0xb0801f,.12,.45],embers:[0x2a1008,.3,.7,0xff5a1c,1.1]},
  muzzle:CELLS.map(c=>mouth(c)),tip:'block',
  signals:{open:level=>level('open'),...each((_,n)=>['gone'+n,level=>level('gone'+n)])},
  joints:{
    drum:{at:DRUM,turn:{x:{open:-.4}}},outer:{at:HINGE,spin:{axis:SWING,by:{open:1.55}}},inner:{at:[-HINGE[0],...HINGE.slice(1)],spin:{axis:[SWING[0],-SWING[1],0],by:{open:1.55}}},
    ...each((cell,n)=>['cell'+n,{parent:'drum',at:DRUM,move:Object.fromEntries('xyz'.split('').map((k,i)=>[k,{['gone'+n]:-.45*aimed(cell)[i]}]))}])
  },
  parts:{
    post:{draw:post},body:{draw:foot,hit:[{box:[[0,.5,-.3],[1,1,.9]]}]},
    block:{joint:'drum',draw:block,hit:[{box:[[0,.95,.3],[1.2,.8,.9]]}]},
    outer:{joint:'outer',draw:f=>wing(f,1)},inner:{joint:'inner',draw:f=>wing(f,-1)},
    ...each((cell,n)=>['missile'+n,{joint:'cell'+n,draw:f=>missile(f,cell)}])
  },
  // Turned in a little, so that the outer missiles pass between the blades and the head.
  seats:{stiletto:{turn:[-.5,-.18,.08]}},
  outfit:(spec,{mech})=>{
    const out=paint(spec,mech)
    // Every cell has its own line, and both sides empty from the outside in.
    out.mounts={...out.mounts}
    for(const s of ['L','R'])CELLS.forEach((cell,i)=>{const id='swarm.'+s+(i+1);out.mounts[id]={...out.mounts[id],dir:aimed(cell)}})
    out.weapons={...out.weapons,swarm:{...out.weapons.swarm,mount:ORDER.flatMap(n=>['swarm.L'+n,'swarm.R'+n])}}
    return out
  }
}
