import {nozzle} from '../../mech/fittings.js'

// The right side is a mirror image. In this frame, writing still reads forwards there.
export const text=f=>f.world.determinant()<0?f.flip(-1):f
// A plain round cover, for the places where a full hub would be lost.
export function boss(f,p,r,mat='mid'){
  const q=f.round(p).at(p,[0,0,0],[r,r,r])
  q.disk('dark',[0,0,-.1],'z',1,.34,.04,24);q.hoop(mat,[0,0,.06],'z',.94,.66,.17,.03,24)
  q.disk('frame',[0,0,.06],'z',.5,.22,.04,16);q.disk('nickel',[0,0,.18],'z',.24,.06,.012,6)
}
// The bracket that holds one end of a ram. x is its pin.
export function clevis(f,p,r=.14){
  const q=f.at(p)
  for(const k of [-1,1])q.pad('mid',[k*r*1.35,0,0],r*.5,r*2.5,r*2.4,r*.5,.012)
  q.disk('bronze',[0,0,0],'x',r*.6,r*3.8,.01,16)
}
// A thruster bell on its neck, with a lit ring round the inside of the mouth.
export function thruster(f){
  f.disk('frame',[0,0,-.3],'z',.4,.5,.03,36);nozzle(f,.98)
  f.hoop('signal',[0,0,.4],'z',.372,.338,.045,.006,40)
}
