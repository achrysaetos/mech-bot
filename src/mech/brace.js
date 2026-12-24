// How a mech takes the kick of its guns: the weight of its body, and the stance it sets itself in.
// A blueprint declares the stance in `brace`. Field reference: src/mechs/README.md
import {MathUtils} from 'three'

const {clamp,damp}=MathUtils,{hypot,sqrt,exp,PI,sin,cos}=Math
export const TONNE=40            // tonnes of a mech of mass 1
export const STEADY=.9           // kN·s that a standing mech can take, per tonne
export const START=['hold','fire','dash'],KINDS=['dig','kneel','lean','slide','trade']
const SLOW=1.4                   // m/s below which a mech can lock its feet
const ease=t=>t*t*(3-2*t),mix=(a,b,u)=>a+(b-a)*u

// phase   up, in (going into the stance), set, out (coming out of it)
// level   0 to 1, how far it is in. bite is a second level for spades, which starts once the feet are down.
// kick    how far the body rocks under its own shots, in its own frame. 1 is a shot at its limit.
export class Brace{
  constructor(drive){
    this.drive=drive;this.spec=drive.mech.brace
    this.tonnes=drive.mech.chassis.mass*TONNE;this.standing=this.tonnes*STEADY
    this.beat=2*PI/(1.05*sqrt(drive.mech.chassis.mass))
    this.sound=1                 // how much of the limit bad knees and a bad gyro leave, see combat/wear.js
  }
  reset(){
    Object.assign(this,{phase:'up',level:0,bite:0,want:false,broken:false,lost:{in:1,out:1,limit:1,off:0},gone:new Set(),kick:{x:0,z:0,vx:0,vz:0},changed:[]})
  }
  // How far into its stance it can still get. Losing the zones that carry it takes that away.
  get most(){return this.spec?clamp(1-this.lost.off,0,1):0}
  get eased(){return ease(this.level)}
  // Rooted mechs neither walk nor turn while any of the stance is left.
  get rooted(){return !!this.spec&&this.spec.speed===0&&(this.level>.02||this.phase==='in')}
  // Spades in the floor, or a stance that keeps the feet where they are.
  get locked(){return this.bite>0||this.rooted&&(!this.spec.feet||this.phase==='set')}
  get set(){return this.phase==='set'}
  // The kick in kN·s that it can take now, and a factor that the stance gives, such as 'cooldown'.
  get limit(){return this.bears(this.eased)}
  // The same once it is as far in its stance as it can get.
  get firm(){return this.bears(ease(this.most))}
  bears(eased){return this.standing*this.sound*(this.spec?mix(1,mix(1,this.spec.limit,this.lost.limit),eased):1)}
  given(name){return this.spec?mix(1,this.spec.gives[name]??1,this.eased):1}
  // Seconds until it is set, or up again.
  get clock(){
    const {spec,level,bite,lost,most}=this
    if(this.phase==='in')return Math.max(0,most-level)*spec.in*lost.in+(spec.bite?(1-bite)*spec.bite[0]:0)
    return this.phase==='out'?level*spec.out*lost.out+(spec.bite?bite*spec.bite[1]:0):0
  }
  // Where a foot belongs in the stance: {at,yaw} in the model frame, or nothing.
  foot(id){return this.phase==='in'||this.phase==='set'||this.bite>0?this.spec?.feet?.[id]:null}
  // Seconds a foot takes to get to its place in the stance.
  get stepping(){return this.phase==='in'?.88*this.spec.in*this.lost.in/Math.max(1,Object.keys(this.spec.feet||{}).length):0}
  // A zone is gone, perhaps one that carries the stance.
  lose(zone){
    this.gone.add(zone)
    const row=this.spec?.carried[zone]
    if(!row)return
    for(const key of ['in','out','limit'])this.lost[key]*=row[key]??1
    this.lost.off+=row.off??0
    if(this.most<=0)this.fall()
  }
  // The crew has put some of them back. `gone` are the zones that are still lost.
  regain(gone){
    this.lost={in:1,out:1,limit:1,off:0};this.gone.clear()
    for(const zone of gone)this.lose(zone)
  }
  // Knocked out of it.
  fall(){if(this.phase==='in'||this.phase==='set'){this.broken=true;this.go('out')}}
  go(phase){this.phase=phase;this.changed.push(phase)}
  // What the pilot's input becomes. Boosting and jumping let go of a stance that is held, but the feet
  // are only free once it is out.
  ask(input,dt){
    const {spec,drive}=this
    this.changed=[]
    this.rock(dt)
    if(!spec)return input
    const dash=spec.start==='dash',rooted=spec.speed===0
    this.want=!drive.limp.fallen&&this.most>0&&!this.broken&&(dash?drive.boost>.3||drive.altitude>.1
      :!!input.brace&&!input.boost&&!input.jump&&drive.altitude<=0&&!drive.prelaunch)
    // Once it is out, it may go in again, also if the button never came up.
    this.broken&&=this.phase!=='up'
    const ready=dash||drive.boost<.25&&drive.altitude<=0&&(!rooted||drive.vel.length()<SLOW)
    if(this.want&&ready&&(this.phase==='up'||this.phase==='out'&&!this.bite&&!dash))this.go('in')
    else if(!this.want&&(this.phase==='in'||this.phase==='set'))this.go('out')
    const {lost,most}=this,sink=dt/(spec.out*lost.out)
    if(this.phase==='in'){
      this.level=this.level>most?Math.max(most,this.level-sink):Math.min(most,this.level+dt/(spec.in*lost.in))
      // Only a stance that locks the feet has to wait for them, and only until the spades start to bite.
      const down=!rooted||this.bite>0||!drive.walker?.busy
      if(this.level>=most&&down&&spec.bite)this.bite=Math.min(1,this.bite+dt/spec.bite[0])
      if(this.level>=most&&down&&(!spec.bite||this.bite===1))this.go('set')
    }else if(this.phase==='out'){
      if(this.bite>0)this.bite=Math.max(0,this.bite-dt/spec.bite[1])
      else this.level=Math.max(0,this.level-sink)
      if(!this.level&&!this.bite)this.go('up')
    }else if(this.phase==='set'&&this.level>most)this.level=Math.max(most,this.level-sink)
    if(this.phase==='up'&&!(this.want&&rooted))return input
    if(dash)return this.phase==='out'?{...input,boost:false}:input
    // It slows down as soon as it wants to lock its feet. Once they step into place it cannot turn either,
    // or the place would move away from them.
    const share=name=>rooted?0:mix(1,spec[name],this.eased),pace=share('speed')
    return {...input,boost:false,jump:false,forward:(input.forward||0)*pace,side:(input.side||0)*pace,steer:(input.steer||0)*(rooted?this.level?spec.turn:1:share('turn'))}
  }
  // A shot of `impulse` kN·s pushes the body along dir, a unit vector in its own frame.
  recoil(impulse,dir){
    const {kick}=this,push=1.9*this.beat*Math.min(impulse/this.limit,1.6)
    kick.vx+=dir.x*push;kick.vz+=dir.z*push
  }
  // The body swings back like a mast on a spring. Under steady fire it stays leaning.
  rock(dt){
    const {kick,beat}=this
    for(const [at,v] of [['x','vx'],['z','vz']]){
      kick[v]+=(-beat*beat*kick[at]-.9*beat*kick[v])*dt
      kick[at]=clamp(kick[at]+kick[v]*dt,-1.6,1.6)
    }
  }
}

// The numbers that follow from how much a mech weighs. Mass 1 is Kestrel.
//   accel, boostAccel    how eagerly it goes for the speed asked for, per second
//   thrust, boostThrust  the most its speed can change on foot and on thrusters, m/s²
//   brake                the most it can shed when it comes off its thrusters, m/s²
//   turn, grip           how fast it turns, rad/s, and how eagerly
//   heave, sway          how quickly it settles after a landing or a step, and leans into a start or a stop
export function heft(mass){
  const m=cube(mass)
  return {accel:4.5/mass,thrust:7.5/mass,boostAccel:4.2/mass,boostThrust:26/mass,brake:19/mass,
    grip:5/mass,turn:1.2/m**1.5,gravity:11,jump:{speed:8.2,windup:.26*m},heave:7/m,sway:6/m}
}
export const cube=mass=>Math.cbrt(mass)
