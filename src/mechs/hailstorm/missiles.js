import {O, PI} from '../../mech/forge.js'

// What Hailstorm fires, seen nose on. Local +Z is the line of fire and z = 0 is the mouth of the tube.
export const hexagon=(r,turn=0)=>Array.from({length:6},(_,i)=>{const a=(i+.5)*PI/3+turn;return [r*Math.cos(a),r*Math.sin(a)]})

// A red body behind a long seeker of dark glass.
export function nose(f,r,length){
  const n=r>.2?36:20
  f.turn('warhead',O,'z',[[r*.6,-.06],[r,-.05],[r,length*.24],[r*.9,length*.4],[r*.62,length*.66],[r*.4,length*.66]],n)
  f.turn('seeker',O,'z',[[r*.3,length*.6],[r*.59,length*.675],[r*.43,length*.85],[r*.24,length*.97],[r*.1,length]],n)
}
// Seven hexagonal barrels, one of them in the middle.
const COMB=[[0,0],...Array.from({length:6},(_,i)=>[Math.cos((i+.5)*PI/3),Math.sin((i+.5)*PI/3)])]
export function comb(f,pitch,depth){
  const r=pitch/Math.sqrt(3)
  for(const [x,y] of COMB){
    const cell=f.at([x*pitch,y*pitch,0])
    cell.border('mid',hexagon(r*.95,PI/6),-depth,0,r*.13,.014)
    cell.plate('gap','z',hexagon(r*.8,PI/6),-.36,-.28,.004)
    cell.hoop('dark',[0,0,-.19],'z',r*.76,r*.64,.26,.008,28)
    nose(cell.at([0,0,-.27]),r*.56,.3)
  }
}
// Rows of small round tubes, given as the number in each row.
export function tubes(f,rows,pitch,r){
  rows.forEach((n,j)=>{
    for(let i=0;i<n;i++){
      const t=f.at([(i-(n-1)/2)*pitch,((rows.length-1)/2-j)*pitch*.88,0])
      t.hoop('frame',[0,0,-.05],'z',r,r*.8,.24,.014,32)
      nose(t.at([0,0,-.16]),r*.68,.24)
    }
  })
}
// A round carried outside, standing on its tail along +Y.
export function spare(f,r,length){
  f.turn('light',O,'y',[[r*.6,0],[r*.94,.03],[r,.07],[r,length*.72],[r*.97,length*.725]],28)
  for(const [y,h] of [[.13,.07],[.46,.035],[.7,.04]])f.disk('graphite',[0,length*y,0],'y',r*1.05,h,.006,28)
  nose(f.at([0,length*.74,0],[-PI/2,0,0]),r*.96,length*.3)
  f.turn('frame',O,'y',[[r*.4,-.1],[r*.66,-.1],[r*.46,.02],[r*.3,.02]],20)
  for(let i=0;i<4;i++)f.at(O,[0,PI/4+i*PI/2,0]).plate('graphite','z',[[r*.9,.06],[r*1.8,.03],[r*1.8,length*.13],[r*.9,length*.26]],-.013,.013,.004)
}
