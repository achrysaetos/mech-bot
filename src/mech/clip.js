// Key poses. A clip names the joints it moves and where they are at a few moments, and works out
// what lies between. The guide is ANIMATION.md.

const EASES={
  soft:u=>u*u*(3-2*u),
  in:u=>u*u*u,
  out:u=>1-(1-u)**3,
  hit:u=>u*u,                 // falls into the pose and stops dead
  line:u=>u,
  hold:u=>u<1?0:1             // stays, then jumps
}
const GOALS={foot:['foot','knee'],hand:['hand','elbow']},WORDS=['t','ease','base','foot','hand','hang','floor']
const at=[0,0,0],angle=[0,0,0],bend=[0,0,0]
const swap=n=>n.endsWith('.L')?n.slice(0,-2)+'.R':n.endsWith('.R')?n.slice(0,-2)+'.L':n==='L'?'R':n==='R'?'L':n

// One curve of three numbers (or one) through the keys that mention it.
class Track{
  constructor(keys,read,empty){
    this.keys=keys.map(k=>({t:k.t,ease:k.ease||'flow',v:read(k),off:empty(k)})).filter(k=>k.v||k.off)
    const known=this.keys.filter(k=>k.v),first=known[0],size=first.v.length
    // Next to an empty key the pose holds still and only its share grows or fades.
    this.keys.forEach((k,i)=>{
      if(k.off)k.v=(this.keys.slice(i).find(n=>!n.off)||known.at(-1)).v
      k.w=k.off?0:1
    })
    for(const [i,k] of this.keys.entries()){
      const a=this.keys[i-1],b=this.keys[i+1]
      k.slope=Array.from({length:size},(_,n)=>{
        if(!a||!b||k.ease!=='flow'||b.ease!=='flow')return 0
        const left=(k.v[n]-a.v[n])/(k.t-a.t),right=(b.v[n]-k.v[n])/(b.t-k.t)
        // No overshoot: flat at a turning point, and never steeper than three times a neighbour.
        if(left*right<=0)return 0
        const mean=(b.v[n]-a.v[n])/(b.t-a.t),most=3*Math.min(Math.abs(left),Math.abs(right))
        return Math.sign(mean)*Math.min(Math.abs(mean),most)
      })
    }
  }
  // Writes the value at t into out and returns its share, 0 to 1.
  read(t,out){
    const {keys}=this
    let i=0
    while(i<keys.length&&keys[i].t<=t)i++
    if(!i||i===keys.length){
      const k=keys[i?i-1:0]
      for(let n=0;n<k.v.length;n++)out[n]=k.v[n]
      return k.w
    }
    const a=keys[i-1],b=keys[i],h=b.t-a.t,u=(t-a.t)/h
    if(b.ease==='flow'){
      const u2=u*u,u3=u2*u
      for(let n=0;n<b.v.length;n++)out[n]=(2*u3-3*u2+1)*a.v[n]+(u3-2*u2+u)*h*a.slope[n]+(3*u2-2*u3)*b.v[n]+(u3-u2)*h*b.slope[n]
    }else{const k=EASES[b.ease](u);for(let n=0;n<b.v.length;n++)out[n]=a.v[n]+(b.v[n]-a.v[n])*k}
    return a.w+(b.w-a.w)*(a.w===b.w?0:(EASES[b.ease]||EASES.soft)(u))
  }
}

class Clip{
  // name       for the event that its marks report
  // keys       [{t,ease,base:{move,turn},<joint>:[x,y,z] or {turn,move,kick},foot:{L:{at,turn,space,knee}},hand:{...},hang:{L:1},floor:true}]
  // marks      [[t,'name']]
  // mode       'take' (default) replaces what is below for the joints it names, 'add' comes on top
  // aims       true keeps the arms on target. Otherwise an arm that the clip moves stops aiming
  constructor({name='',keys,marks=[],mode='take',aims=false}){
    this.name=name;this.keys=keys;this.marks=marks;this.mode=mode;this.aims=aims;this.length=keys.at(-1).t
    keys.forEach((k,i)=>{
      if(!(k.t>=(i?keys[i-1].t+1e-6:0)))throw Error('Clip '+name+': key '+i+' is not later than the one before')
      if(k.ease&&k.ease!=='flow'&&!EASES[k.ease])throw Error('Clip '+name+': no ease '+k.ease)
    })
    const empty=k=>Object.keys(k).every(n=>n==='t'||n==='ease'),track=read=>keys.some(read)?new Track(keys,read,empty):null
    const joints=new Set(keys.flatMap(k=>Object.keys(k).filter(n=>!WORDS.includes(n))))
    this.base={move:track(k=>k.base?.move),turn:track(k=>k.base?.turn)}
    this.joints=[...joints].map(n=>[n,track(k=>Array.isArray(k[n])?k[n]:k[n]?.turn),track(k=>k[n]?.move),track(k=>k[n]?.kick)])
    this.limbs=Object.entries(GOALS).flatMap(([kind,[,bends]])=>['L','R'].filter(s=>keys.some(k=>k[kind]?.[s])).map(side=>{
      const spaces=new Set(keys.map(k=>k[kind]?.[side]?.space).filter(Boolean))
      if(spaces.size>1)throw Error('Clip '+name+': the '+kind+' goal of '+side+' changes its space')
      return {kind,side,bends,space:[...spaces][0]||'body',at:track(k=>k[kind]?.[side]?.at),turn:track(k=>k[kind]?.[side]?.turn),bend:track(k=>k[kind]?.[side]?.[bends])}
    }))
    this.hangs=['L','R'].filter(s=>keys.some(k=>k.hang&&s in k.hang)).map(side=>({side,w:track(k=>k.hang&&side in k.hang?[k.hang[side]]:null)}))
    this.floors=keys.some(k=>k.floor)
  }
  // Write the pose at t seconds. w is the share, mirror swaps left and right, size scales the metres.
  // add lets it come on top of what is below, whatever its mode. full {L,R} are the hands that hold something: they can't take hold of anything else.
  pose(rig,t,{w=1,mirror=false,size=1,add=this.mode==='add',full}={}){
    const m=mirror?-1:1,name=n=>mirror?swap(n):n,take=!add
    const {move,turn}=this.base
    if(move||turn){
      const a=move?.read(t,at)??0,b=turn?.read(t,angle)??0
      if(take)rig.take(rig.drive.mech.root,w*Math.max(a,b))
      if(a)rig.move(rig.drive.mech.root,m*at[0]*size*a*w,at[1]*size*a*w,at[2]*size*a*w)
      if(b)rig.turn(rig.drive.mech.root,angle[0]*b*w,m*angle[1]*b*w,m*angle[2]*b*w)
    }
    for(const [n,turns,moves,kicks] of this.joints){
      const joint=name(n)
      if(!rig.has(joint))continue
      const a=turns?turns.read(t,angle)*w:0,b=moves?moves.read(t,at)*w:0
      if(take&&(a||b)){
        rig.take(joint,Math.max(a,b))
        if(a&&!this.aims&&/^(shoulder|elbow|wrist)/.test(joint))rig.unaim(joint,a)
      }
      if(a)rig.turn(joint,angle[0]*a,m*angle[1]*a,m*angle[2]*a)
      if(b)rig.move(joint,m*at[0]*size*b,at[1]*size*b,at[2]*size*b)
      const c=kicks?kicks.read(t,angle)*w:0
      if(c)rig.kick(joint,angle[0]*c,m*angle[1]*c,m*angle[2]*c)
    }
    for(const l of this.limbs){
      if(l.kind==='hand'&&full?.[name(l.side)])continue
      const k=l.at.read(t,at)*w
      if(!k)continue
      // A point on the mech's own steel is where it is, however big the mech.
      const far=l.space==='world'||l.space==='body'?size:1,goal={at:[m*at[0]*far,at[1]*far,at[2]*far],space:l.space}
      if(l.turn&&l.turn.read(t,angle))goal.turn=[angle[0],m*angle[1],m*angle[2]]
      if(l.bend&&l.bend.read(t,bend))goal[l.bends]=[m*bend[0],bend[1],bend[2]]
      rig[l.kind](name(l.side),goal,k)
    }
    for(const {side,w:track} of this.hangs){const k=track.read(t,at);rig.hang(name(side),at[0]*k*w)}
    if(this.floors&&w>0)rig.floor()
  }
  // A clip that is running. step() returns the names of the marks it passed, for drive.mark().
  start({tempo=1,mirror=false,size=1,add,at:from=0}={}){return new Run(this,{tempo,mirror,size,add,t:from})}
}
class Run{
  constructor(clip,options){Object.assign(this,options);this.clip=clip}
  get done(){return this.t>=this.clip.length}
  step(dt){
    const before=this.t
    this.t+=dt/this.tempo
    return this.clip.marks.filter(([t])=>t>before&&t<=this.t||before===0&&t===0).map(([,name])=>name)
  }
  pose(rig,w=1){this.clip.pose(rig,this.t,{w,mirror:this.mirror,size:this.size,add:this.add})}
}
export const clip=spec=>new Clip(spec)
