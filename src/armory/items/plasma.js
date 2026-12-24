import {smoothstep} from 'three/src/math/MathUtils.js'
import {nearest} from '../../combat/shapes.js'
import {clip} from '../../mech/clip.js'
import {model} from './plasma/model.js'

// Plate that a ball has just burned is this hard, against 1 for cold steel. It stays so for some seconds and then
// hardens again. What lies further out in the splash gets less of it.
const SOFT=.4,GLOW=8,COOLS=4,LEAST=.2
const short=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)

const rules=battle=>{
  // One entry for each side of a zone that is soft: who, which, how much from 0 to 1, and seconds left.
  let hot=[]
  const share=(e,zone,side)=>{
    const h=hot.find(h=>h.e===e&&h.zone===zone&&h.side===side)
    // The ball itself still meets cold steel.
    return h&&h.from<battle.time?h.depth*smoothstep(h.left,0,COOLS):0
  }
  const hard=(e,zone,side)=>1-(1-SOFT)*share(e,zone,side)
  const heat=(f,spec,e,zone,side,depth,at,dir)=>{
    const old=hot.find(h=>h.e===e&&h.zone===zone&&h.side===side),now=Math.max(depth,old?share(e,zone,side):0)
    hot=hot.filter(h=>h!==old);hot.push({e,zone,side,depth:now,left:GLOW,from:battle.time})
    battle.emit('soften',{who:e.id,by:f.id,weapon:spec.id,zone,side,share:Math.round(now*100)/100,seconds:GLOW,at:short(at),dir:short(dir)})
  }
  return {
    landed(f,spec,hit,at,dir){
      if(spec.item!=='plasma')return
      for(const e of battle.fighters){
        if(!e.alive||e.team===f.team)continue
        for(const z of Object.values(e.zones)){
          if(z.lost||!z.plate&&!e.mech.zones[z.name].bolted)continue
          const own=hit.who===e.id&&hit.zone===z.name,near=own?{near:0,at}:nearest(at,e.volumes.filter(v=>v.zone===z.name)),depth=1-near.near/spec.splash
          if(!(depth>LEAST))continue
          const way=own||near.near<.05?dir:near.at.clone().sub(at).normalize()
          // The splash softens the side that the gunner sees, so that the next shot from there meets it.
          const side=e.facing(z.name,way.dot(dir)>0?dir:way)
          if(!z.plate||z.plate[side]>0)heat(f,spec,e,z.name,side,depth,near.at,way)
        }
      }
    },
    hard:(n,e,z,side)=>n*hard(e,z.name,side),
    // The crews cool everything between two rounds.
    clear(){hot=[]},
    after(dt){
      for(const h of hot)h.left-=dt
      hot=hot.filter(h=>h.left>0&&h.e.alive&&!h.e.zones[h.zone].lost)
    }
  }
}

// It draws the gun back against its hip while the ball grows, and is thrown off its heels when that leaves. Then it
// heaves the muzzle down again and feels the drum fall into place. A jam: it hits the drum on until one fits.
const handling={
  wind:clip({keys:[
    {t:0},
    {t:.3,ease:'out',base:{move:[.05,-.18,-.1],turn:[-.02,-.06,0]},chest:[-.03,-.1,0],'elbow.R':{kick:[.05,0,0]},neck:[0,.08,0]},
    {t:.8,ease:'soft',base:{move:[.1,-.52,-.34],turn:[-.05,-.13,.02]},chest:[-.06,-.17,.03],'shoulder.R':{kick:[.07,0,0]},'elbow.R':{kick:[-.05,0,0]},neck:[.02,.22,0],'shoulder.L':[.25,0,.16],'elbow.L':[-.4,0,0]},
    {t:1,base:{move:[.1,-.56,-.38],turn:[-.05,-.14,.02]},chest:[-.06,-.18,.03],'shoulder.R':{kick:[.08,0,0]},'elbow.R':{kick:[-.06,0,0]},neck:[.02,.24,0],'shoulder.L':[.28,0,.18],'elbow.L':[-.45,0,0]}
  ]}),
  reload:clip({keys:[
    {t:0},{t:.07,ease:'out','elbow.R':{kick:[-.07,0,-.05]},'shoulder.R':{kick:[-.04,0,-.05]},base:{move:[-.05,.06,-.18],turn:[-.05,.05,0]},chest:[-.12,.12,-.03],neck:[.1,-.1,0],'shoulder.L':[-.18,0,.14]},
    {t:.24,ease:'soft','elbow.R':{kick:[-.05,0,-.06]},base:{move:[-.02,-.12,-.06]},chest:[-.03,.05,0],neck:[.03,-.08,0]},
    {t:.42,ease:'soft','elbow.R':{kick:[.07,0,.02]},base:{move:[0,-.16,.04]},chest:[.05,-.02,0],neck:[.04,-.1,0]},
    {t:.68,ease:'hit','elbow.R':{kick:[.1,0,.09]},chest:[.05,-.04,-.02],neck:[.04,-.11,0]},
    {t:.8,ease:'soft','elbow.R':{kick:[-.03,0,0]},chest:[-.01,0,0]},{t:1}
  ]}),
  jam:clip({keys:[
    {t:0},{t:.1,ease:'out','elbow.R':{kick:[.1,0,.1]},neck:[.15,-.3,0]},
    ...[.3,.55,.8].flatMap(t=>[{t:t-.1,ease:'soft','elbow.R':{kick:[-.16,0,-.22]},'shoulder.R':{kick:[-.06,0,0]},chest:[-.03,-.05,0],neck:[.15,-.4,0]},
      {t,ease:'hit','elbow.R':{kick:[.12,0,.16]},base:{move:[-.03,-.14,0]},chest:[.05,-.04,0],neck:[.15,-.38,0]}]),{t:1}
  ]}),
  cycle:{case:[[.28,1],[.36,2],[.53,2],[.61,3],[.78,3],[.86,4]]}
}

export default model({
  id:'plasma',slot:'hand',name:'Plasma cannon',
  text:'Throws a slow ball of plasma. Where it bursts, armor glows and stays soft for eight seconds: hit it there with your other guns.',
  good:'whole plate, Kestrel\'s shield',cost:'a sidestep',
  family:'explosive',shots:null,mass:5.5,kick:12,hp:150,rules,handling,
  // Nothing to shoot at in the air, so an interceptor can't stop it.
  weapon:{kind:'shell',damage:46,cooldown:1.7,windup:.55,recover:.08,speed:70,range:100,splash:4,heat:18,radius:.45,kick:.45,armoured:true,round:'plasma'},
  // The throat glows and cools, and the drum turns the next capacitor into place.
  after:{load:[[0,0],[.05,.66],[.5,.56],[2.6,0]],case:[[0,0],[.75,0],[1.15,1.04],[1.25,1]]}
})
