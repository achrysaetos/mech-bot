import {O, PI} from '../../mech/forge.js'

// What Hailstorm fires, seen nose on. Local +Z is the line of fire and z = 0 is the mouth of the tube.
export const hexagon=(r,turn=0)=>Array.from({length:6},(_,i)=>{const a=(i+.5)*PI/3+turn;return [r*Math.cos(a),r*Math.sin(a)]})

export function nose(f,r,length){
  const n=r>.2?36:20
  f.turn('warhead',O,'z',[[r*.6,-.06],[r,-.05],[r,length*.26],[r*.86,length*.5],[r*.62,length*.74],[r*.38,length*.93],[r*.28,length*.94]],n)
  f.disk('ivory',[0,0,length*.1],'z',r*1.045,length*.13,.005,n)
  f.turn('dark',O,'z',[[r*.2,length*.9],[r*.33,length*.92],[r*.24,length*1.03],[r*.1,length*1.09]],12)
}
// Seven hexagonal cells, one of them in the middle.
const COMB=[[0,0],...Array.from({length:6},(_,i)=>[Math.cos((i+.5)*PI/3),Math.sin((i+.5)*PI/3)])]
export function comb(f,pitch){
  const r=pitch/Math.sqrt(3)
  for(const [x,y] of COMB){
    const cell=f.at([x*pitch,y*pitch,0])
    cell.border('mid',hexagon(r*.95,PI/6),-.36,0,r*.12,.012)
    cell.hoop('dark',[0,0,-.2],'z',r*.76,r*.64,.34,.008,28)
    nose(cell.at([0,0,-.17]),r*.58,.3)
  }
}
// Rows of small round tubes, given as the number in each row.
export function tubes(f,rows,pitch,r){
  rows.forEach((n,j)=>{
    for(let i=0;i<n;i++){
      const t=f.at([(i-(n-1)/2)*pitch,((rows.length-1)/2-j)*pitch*.88,0])
      t.hoop('frame',[0,0,-.05],'z',r,r*.8,.2,.012,28)
      nose(t.at([0,0,-.1]),r*.66,.22)
    }
  })
}
// A round carried outside, standing on its tail along +Y.
export function spare(f,r,length){
  f.turn('light',O,'y',[[r*.6,0],[r*.94,.03],[r,.07],[r,length*.74],[r*.97,length*.745]],28)
  for(const [y,h] of [[.13,.07],[.46,.035],[.72,.04]])f.disk('graphite',[0,length*y,0],'y',r*1.05,h,.006,28)
  f.turn('warhead',O,'y',[[r*.6,length*.73],[r*.98,length*.74],[r*.86,length*.86],[r*.55,length*.95],[r*.16,length]],28)
  f.turn('frame',O,'y',[[r*.4,-.1],[r*.66,-.1],[r*.46,.02],[r*.3,.02]],20)
  for(let i=0;i<4;i++)f.at(O,[0,PI/4+i*PI/2,0]).plate('graphite','z',[[r*.9,.06],[r*1.8,.03],[r*1.8,length*.13],[r*.9,length*.26]],-.013,.013,.004)
}
