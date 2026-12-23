import {O, shape} from '../../mech/forge.js'
import {LIFT, HEAVY, plating, far} from './core.js'
import {handle, cable, shackle, weld} from './trim.js'

const plate=plating([0,4.9,-.1]),HIP=[4.918,-.178]

export function waist(root){
  const w=root.at(LIFT)
  for(const [y,r,l,m] of [[5.269,.595,.562,'dark'],[5.579,.698,.182,'frame'],[5.681,.618,.096,'bronze'],[5.737,.629,.051,'gap'],[5.844,.728,.187,'mid'],[5.978,.817,.119,'frame'],[6.091,.835,.096,'nickel']])w.bone.disk(m,[0,y,-.142],'y',r,l,.018,24)
  w.bone.hull('dark','y',[[4.266,0,-.171,1.168,1.085,.348],[4.602,0,-.247,1.898,1.547,.443],[5.029,0,-.226,2.041,1.493,.436],[5.48,0,-.19,1.4,1.038,.306]],.036)
  belts(w)
  // Pelvis: a bent front plate with the exhaust of the hip drives, and a tail plate to tow by.
  w.hull('dark','y',[[4.4,0,.4,.5,1.1,.12],[4.9,0,.36,.82,1.0,.14],[5.26,0,.24,.62,.74,.12]],.02)
  plate(w,'light',[[-.34,5.3,.66],[.34,5.3,.66],[.44,5.09,.915],[-.44,5.09,.915]],{t:.1})
  const front=plate(w,'armor',[[-.44,5.07,.93],[.44,5.07,.93],[.42,4.73,1.015],[.22,4.37,1.105],[-.22,4.37,1.105],[-.42,4.73,1.015]],HEAVY)
  vent(front.at([0,.07,0]))
  for(const x of [-.33,.33])front.bolt(x,.24,0,.02)
  const tail=plate(w,'armor',[[-.21,5.2,-.94],[.21,5.2,-.94],[.21,4.72,-1.12],[.12,4.45,-1.22],[-.12,4.45,-1.22],[-.21,4.72,-1.12]],HEAVY)
  if(!far(w))shackle(tail.at([0,-.1,0]),O,.24)
  for(let s of [-1,1]){
    const a=w.flip(s)
    a.bone.disk('frame',[.881,4.918,-.178],'x',.638,.789,.036)
    a.bone.disk('gap',[1.113,4.918,-.178],'x',.669,.281,.031)
    a.bone.disk('bronze',[1.101,4.918,-.178],'x',.68,.096,.016)
    a.bone.face([.493,4.5,.774],'z').hub(O,.208,'bronze',5)
    plate(a,'mid',[[.46,5.07,.9],[.44,4.73,.98],[.55,4.73,.56],[.56,5.07,.5]],{t:.08})
    hip(a,s);stern(a)
    a.bone.ram([.444,5.109,-.558],[.864,6.363,-.48],.084)
    a.bone.hose('rubber',[[.246,5.081,-.797],[.381,5.534,-.891],[.626,5.853,-.81],[.793,6.411,-.626]],.063)
  }
}
// Three belts of lames. Each hangs over the one below, so the waist can bend and turn.
function belts(w){
  for(let i=0;i<3;i++){
    const y=5.736+i*.178,at=(x,z,out,up)=>[x*(1+i*.095)*out,y+up,-.058+(.12+z*out)*(1+i*.132)]
    const lame=(f,a,b)=>plate(f,i===2?'armor':'mid',[at(...a,1,-.125),at(...b,1,-.125),at(...b,.94,.11),at(...a,.94,.11)],{t:.055,c:.014,gap:.02,under:null})
    w.hull('gap','y',[-.1,.06].map(up=>[y+up,0,-.058+.12*(1+i*.132),1.34*(1+i*.095),1.34*(1+i*.132),.39+i*.045]),0)
    lame(w,[-.34,.767],[.34,.767])
    for(const s of [-1,1]){
      const f=w.flip(s),side=lame(f,[.78,.32],[.78,-.45])
      lame(f,[.34,.767],[.78,.32])
      for(const u of [-1,1])side.bolt(u*(.32+i*.045),.03,0,.023)
    }
  }
}
function vent(f){
  f.border('mid',shape(.5,.32,.06),-.03,.05,.055,.012)
  f.pad('gap',[0,0,.004],.41,.23,.012,.01,.002)
  for(let i=0;i<3;i++)f.at([0,(i-1)*.078,.014],[-.7,0,0]).pad('frame',O,.4,.085,.028,.008,.005)
}
// Three plates bent round the front of the hip bearing, inside its bronze ring, and the ram that tilts
// the belts.
function hip(f,s){
  const p=(x,a)=>[x,HIP[0]+.78*Math.sin(a),HIP[1]+.78*Math.cos(a)],bends=[1.5,.9,.3,-.3]
  const guard=bends.slice(1).map((b,i)=>plate(f,i?'armor':'light',[p(.47+i*.01,bends[i]),p(.82-i*.01,bends[i]),p(.82-i*.01,b),p(.47+i*.01,b)]))
  if(s>0)for(const g of guard.slice(1))handle(g,[0,-.07,0],.28,{out:.11,r:.02})
  f.ram([.63,5.45,.42],[.99,6.12,.36],.062)
  for(const [x,y,z] of [[.63,5.45,.42],[.99,6.12,.36]]){f.pad('frame',[x-.03,y,z],.14,.14,.17,.03,.01);f.disk('nickel',[x-.03,y,z],'z',.035,.21,.006,12)}
}
// The back of the pelvis carries an outrigger with a flat plate, where a supply box bolts on.
function stern(f){
  f.hull('dark','z',[[-1.06,.58,4.94,.6,.5,.08],[-.7,.58,4.95,.6,.6,.08]],.02)
  f.hull('frame','z',[[-1.17,.62,5.11,.66,.25,.05],[-1.02,.62,5.11,.72,.3,.05]],.016)
  plate(f,'mid',[[.26,4.95,-1.1],[.98,4.95,-1.1],[.88,4.55,-1.2],[.26,4.55,-1.2]],{t:.1})
  plate(f,'light',[[.47,5.25,-1.05],[.9,5.25,-1.05],[.8,5.4,-.66],[.47,5.4,-.66]],{t:.09})
  const arm=[[.7,-1.0],[1.02,-1.0],[1.47,-1.26],[1.47,-1.42],[1.0,-1.42],[.7,-1.24]]
  for(const y of [4.98,5.16])f.plate('frame','y',arm,y,y+.1,.014)
  if(!f.lite)for(const x of [1.06,1.36])f.link('nickel',[x,4.95,-1.32],[x,5.29,-1.32],.035)
  f.pad('mid',[1.25,5.12,-1.45],.6,.42,.08,.05,.012)
  for(const y of [5.09,5.27])weld(f,[[.72,y,-1.18],[.98,y,-1.18]])
  // Power and data for the legs come down the spine.
  if(!far(f))for(let i=0;i<2;i++){
    const x=.17+i*.13
    f.link('nickel',[x,5.34,-.76],[x,5.42,-.84],.055,.008,6);f.link('nickel',[x+.12,6.0,-.94],[x+.12,6.0,-1.05],.055,.008,6)
    cable(f,[[x,5.4,-.82],[x+.05,5.56,-.96],[x+.09,5.8,-1.06],[x+.12,6.0,-1.02]],.034,i?'bronze':'rubber')
  }
}
