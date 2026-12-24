import {O, mix, V} from './forge.js'

// A closed fist, in the frame of the hand region: the wrist is the origin, the knuckles point
// down and the fingers fold towards -x. Kestrel's own hand is open, to hold a weapon. It is no armour: no part of it
// comes off by itself.
export function fist(root){
  const f=root.bone
  f.disk('frame',[0,-.041,.01],'x',.221,.468,.018)
  f.hull('dark','y',[[-.545,-.03,.012,.46,.64,.09],[-.26,.005,.018,.57,.7,.12],[-.08,0,.012,.43,.52,.1]],.018)
  f.panel('mid',[[-.36,-.43],[-.27,-.13],[.22,-.13],[.37,-.31],[.31,-.49],[-.27,-.51]],.24,.372,.026,.04,.012,'x')
  const back=f.face([.372,-.31,0],'x')
  back.hub([-.02,0,-.01],.1,'frame',4)
  back.bolt(-.2,-.1,0,.024);back.bolt(.21,-.1,0,.024)
  for(let i=0;i<4;i++){
    const a=f.at([0,i===3?.02:0,.242-i*.156])
    a.disk('mid',[.205,-.535,0],'z',.105,.141,.012,14)
    a.pad('frame',[-.012,-.578,0],.41,.172,.146,.036,.012)
    a.pad('mid',[.018,-.663,0],.285,.052,.119,.02,.01)
    a.disk('dark',[-.243,-.561,0],'z',.088,.136,.012,14)
    a.at([-.281,-.402,0],[0,0,.07]).pad('mid',O,.158,.268,.143,.036,.012)
    a.disk('dark',[-.27,-.252,0],'z',.077,.135,.01,14)
    a.pad('frame',[-.17,-.236,0],.23,.12,.141,.03,.01)
  }
  // The thumb closes over the front two fingers.
  const thumb=[[-.12,-.17,.385],[-.375,-.285,.352],[-.418,-.418,.085]]
  f.disk('frame',thumb[0],'z',.115,.2,.016,16)
  for(const [j,w] of [[0,.205],[1,.18]]){
    const p=V(thumb[j]),q=V(thumb[j+1]),way=q.clone().sub(p)
    const g=f.at(mix(thumb[j],thumb[j+1],.55),[0,-Math.atan2(way.z,Math.hypot(way.x,way.y)),Math.atan2(way.y,way.x),'ZYX'])
    g.pad(j?'frame':'mid',O,way.length()*1.02,w,w*.9,.04,.012)
  }
  f.disk('dark',thumb[1],'y',.098,.2,.012,14)
}
