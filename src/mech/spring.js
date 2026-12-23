// A weight on a spring. `hz` is how often it swings in a second, `damp` how soon it rests: 1 comes
// home without passing it, .3 swings a few times. The step is exact, so stiff springs stay calm.
const TAU=2*Math.PI,known=new Map()
// Position and speed after dt, as weights on the position and speed before.
function carry(hz,damp,dt){
  const key=hz+','+damp+','+dt
  let m=known.get(key)
  if(m)return m
  const w=TAU*hz,z=Math.min(damp,.9999),r=w*Math.sqrt(1-z*z),e=Math.exp(-z*w*dt),c=Math.cos(r*dt),s=Math.sin(r*dt)
  m=[e*(c+z*w/r*s),e*s/r,-e*s*w*w/r,e*(c-z*w/r*s)]
  if(known.size>4000)known.clear()
  known.set(key,m)
  return m
}
export class Spring{
  constructor({hz=1.5,damp=.5,at=0}={}){this.hz=hz;this.damp=damp;this.home=at;this.at=at;this.v=0}
  reset(at=this.home){this.at=at;this.v=0;return this}
  // Pull towards `goal` for dt seconds. Returns where it is.
  step(goal,dt){
    const [a,b,c,d]=carry(this.hz,this.damp,dt),x=this.at-goal,{v}=this
    this.at=goal+a*x+b*v;this.v=c*x+d*v
    return this.at
  }
  // A sudden change of speed, in units a second.
  kick(v){this.v+=v}
}
