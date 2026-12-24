// The body of a mech as a few points that an animator would hold: the hips, the chest, the head,
// the ankles and the wrists. Limbs follow by themselves. Everything is in the world, in metres and
// radians, with Vector3 and Quaternion.
//
//   pose.hips{at,turn}  middle between the hip joints, and the turn of the whole body
//   pose.chest, .head   turn against the hips and against the chest
//   pose.foot.L{at,turn,knee}   ankle, turn of the foot, and the way that the knee points
//   pose.hand.L{at,elbow}       wrist, and the way that the elbow points
import {Vector3, Quaternion, Matrix4} from 'three'
import {anatomy, BODIES} from './ragdoll.js'

// The joints of a body, the joint that each hangs from, and the body that each turns.
const MAIN=[...BODIES.map(([body,name,p])=>({name,body,parent:p&&BODIES.find(b=>b[0]===p)[1]})),...['L','R'].map(s=>({name:'wrist.'+s,body:null,parent:'elbow.'+s}))]
const vector=(...v)=>new Vector3(...v),SIDES=['L','R'],{min,max,sqrt}=Math
const TRUNK=['waist','chest','neck']
const NONE=new Quaternion()
const FOLLOW=26,FASTEST=3.7,LIFT=4 // how closely an arm follows, how fast it turns in radians a second for 40 tonnes, and how fast the floor lifts it
const line=vector(),axis=vector(),across=vector(),joint=vector(),spare=vector(),turn=new Quaternion(),spin=new Quaternion(),frame=new Matrix4()
// The turn that has `along` as its y axis and `hinge` as its x axis.
function facing(along,hinge,out){
  const y=line.copy(along).normalize(),x=axis.copy(hinge).addScaledVector(y,-y.dot(hinge)).normalize()
  return out.setFromRotationMatrix(frame.makeBasis(x,y,across.crossVectors(x,y)))
}
// Two links from `root` to `tip`, as they were drawn.
function limb(mech,names){
  const [a,b,c]=names.map(n=>vector(...mech.joints[n].at)),upper=b.clone().sub(a),lower=c.clone().sub(b),whole=c.clone().sub(a)
  const bend=upper.clone().addScaledVector(whole,-upper.dot(whole)/whole.lengthSq()).normalize(),hinge=whole.clone().normalize().cross(bend)
  return {names,upper,lower,bend,hinge,l1:upper.length(),l2:lower.length(),
    up:facing(upper,hinge,new Quaternion()).invert(),low:facing(lower,hinge,new Quaternion()).invert()}
}
export const blank=()=>({hips:{at:vector(),turn:new Quaternion()},chest:new Quaternion(),head:new Quaternion(),
  foot:Object.fromEntries(SIDES.map(s=>[s,{at:vector(),turn:new Quaternion(),knee:vector(0,0,1)}])),
  hand:Object.fromEntries(SIDES.map(s=>[s,{at:vector(),elbow:vector(0,0,-1)}]))})

export class Figure{
  constructor(mech){
    this.mech=mech
    const at=n=>vector(...mech.joints[n].at)
    this.at=Object.fromEntries(MAIN.map(({name})=>[name,at(name)]))
    this.legs=Object.fromEntries(SIDES.map(s=>[s,limb(mech,['hip.','knee.','ankle.'].map(n=>n+s))]))
    this.arms=Object.fromEntries(SIDES.map(s=>[s,limb(mech,['shoulder.','elbow.','wrist.'].map(n=>n+s))]))
    this.middle=at('hip.L').add(at('hip.R')).multiplyScalar(.5)
    // Where every joint is, and how it is turned, once solve() has run.
    this.world=Object.fromEntries(MAIN.map(({name})=>[name,{p:vector(),q:new Quaternion()}]))
    this.parent=Object.fromEntries(MAIN.map(({name,parent})=>[name,parent]))
    // Joints that turn half way with another one, such as the plate over a knee.
    this.between=Object.values(mech.joints).filter(j=>j.follow&&this.world[j.parent]&&this.world[j.follow.joint]).map(({name,parent,follow})=>({name,parent,to:follow.joint,by:follow.by}))
    for(const {name} of this.between){this.at[name]=at(name);this.world[name]={p:vector(),q:new Quaternion()}}
    this.bones=['knee.L','knee.R','hip.L','hip.R',...this.between.map(b=>b.name)]
    this.shins=Object.fromEntries(SIDES.map(s=>[s,this.bones.filter(n=>n.endsWith(s)&&!n.startsWith('hip'))]))
    this.outline(new Set())
  }
  // The outermost points of what each joint carries, without the zones that broke off.
  outline(gone){
    const {parts}=this.mech,own=new Set(this.between.map(b=>b.name)),of=(n,test)=>anatomy(this.mech).filter(p=>test(p)&&!gone.has(p.zone)).flatMap(p=>p.points).map(p=>vector(...p).sub(this.at[n]))
    this.points=Object.fromEntries(MAIN.filter(m=>m.body).map(({body,name:n})=>[n,of(n,p=>p.body===body&&!own.has(parts[p.name].joint))]))
    for(const n of own)this.points[n]=of(n,p=>parts[p.name].joint===n)
  }
  place(name,parent){
    const o=this.world[name],p=this.world[parent]
    return o.p.copy(this.at[name]).sub(this.at[parent]).applyQuaternion(p.q).add(p.p)
  }
  // Bend a limb from its root to a goal. Returns how far it falls short.
  reach({names:[a,b,c],bend,l1,l2,up,low},goal,way){
    const root=this.world[a],mid=this.world[b],tip=this.world[c]
    const to=spare.copy(goal).sub(root.p),far=to.length(),d=min(l1+l2-.004,max(Math.abs(l1-l2)+.05,far))
    to.multiplyScalar(1/(far||1))
    const pole=joint.copy(way).addScaledVector(to,-to.dot(way))
    if(pole.lengthSq()<1e-6)pole.copy(bend).addScaledVector(to,-to.dot(bend))
    pole.normalize()
    const along=(l1*l1-l2*l2+d*d)/(2*d),rise=sqrt(max(0,l1*l1-along*along))
    tip.p.copy(root.p).addScaledVector(to,d)
    mid.p.copy(root.p).addScaledVector(to,along).addScaledVector(pole,rise)
    const hinge=to.clone().cross(pole)
    facing(mid.p.clone().sub(root.p),hinge,root.q).multiply(up)
    facing(tip.p.clone().sub(mid.p),hinge,mid.q).multiply(low)
    return far-d
  }
  solve(pose){
    const {world:w,at}=this
    w.waist.q.copy(pose.hips.turn)
    w.waist.p.copy(at.waist).sub(this.middle).applyQuaternion(pose.hips.turn).add(pose.hips.at)
    w.chest.q.copy(pose.hips.turn).multiply(pose.chest);this.place('chest','waist')
    w.neck.q.copy(w.chest.q).multiply(pose.head);this.place('neck','chest')
    for(const s of SIDES){
      this.place('hip.'+s,'waist');this.place('shoulder.'+s,'chest')
      pose.foot[s].short=this.reach(this.legs[s],pose.foot[s].at,pose.foot[s].knee)
      w['ankle.'+s].q.copy(pose.foot[s].turn)
      pose.hand[s].short=this.reach(this.arms[s],pose.hand[s].at,pose.hand[s].elbow)
      w['wrist.'+s].q.copy(w['elbow.'+s].q)
    }
    for(const {name,parent,to,by} of this.between){this.place(name,parent);w[name].q.copy(w[parent].q).slerp(w[to].q,by)}
    return this
  }
  // The line of a leg from the hip to the ankle, and the way that its knee points out of it. `way` counts for a straight leg.
  bent(s,way){
    const [hip,knee,ankle]=this.legs[s].names.map(n=>this.world[n].p),along=ankle.clone().sub(hip).normalize(),out=knee.clone().sub(hip)
    if(out.addScaledVector(along,-out.dot(along)).lengthSq()<1e-4)out.copy(way).addScaledVector(along,-way.dot(along))
    return {along,way:out.normalize()}
  }
  // The height of the lowest point that these joints carry.
  lowest(names=Object.keys(this.points),point=null){
    let low=Infinity
    for(const n of names){
      const {p,q}=this.world[n],down=spare.set(0,1,0).applyQuaternion(turn.copy(q).invert())
      for(const v of this.points[n]){const y=v.dot(down)+p.y;if(y<low){low=y;point?.copy(v)}}
    }
    return low
  }
  // The turn about a joint that swings what it carries up until its lowest point, often the muzzle of a
  // long gun, lies on the floor.
  lifted(name,out){
    const {p,q}=this.world[name],tip=vector()
    this.lowest([name],tip);tip.applyQuaternion(q)
    const flat=vector(tip.x,0,tip.z),far=tip.length()
    // A gun that points straight down gives way to the front.
    flat.addScaledVector(vector(0,0,1).applyQuaternion(this.world.waist.q).setY(0),.15*far)
    const now=Math.asin(max(-1,min(1,tip.y/far))),want=Math.asin(max(-1,min(1,(.01-p.y)/far)))
    return out.setFromAxisAngle(vector().crossVectors(flat.normalize(),vector(0,1,0)),want-now)
  }
  // A forearm that reaches into the floor swings up about the elbow.
  clear(s,goal){
    const {p}=this.world['elbow.'+s]
    goal.copy(this.world['wrist.'+s].p).sub(p).applyQuaternion(this.lifted('elbow.'+s,spin)).add(p)
  }
  // How deep the trunk and the legs of a pose are in the floor.
  depth(pose){this.solve(pose);return max(0,-this.lowest([...TRUNK,...this.bones]))}
  // Solve a pose and keep it out of the floor: first the trunk, then each limb by itself, together with
  // what it carries. A hand with `plant` also comes down until it touches.
  // `deep` is how far the trunk and the legs may still be in the floor, for a body that lay in it.
  settle(pose,deep=0){
    this.solve(pose)
    const sunk=this.lowest(TRUNK)+deep
    if(sunk<0){pose.hips.at.y-=sunk;this.solve(pose)}
    const {hand,foot,hips}=pose,{bones}=this
    for(let pass=0;pass<5;pass++){
      let moved=0
      for(const s of SIDES){
        const sole=this.lowest(['ankle.'+s]),arm=this.lowest(['elbow.'+s]),upper=this.lowest(['shoulder.'+s])
        if(sole<-.004){foot[s].at.y-=sole;moved=1}
        // A knee that turns through the floor goes round above it, but not over a hip that lies low itself.
        const knee=this.lowest(this.shins[s])+deep
        if(knee<-.1&&pass<4&&this.world['hip.'+s].p.y<1.6){foot[s].knee.y+=min(1,-knee);moved=1}
        // An elbow in the floor points further up.
        if(upper<-.004){hand[s].elbow.y+=min(1,-upper);hand[s].at.y-=upper*.5;moved=1}
        if(arm<-.004){
          // What does not swing clear is lifted, elbow and all.
          if(pass!==2&&pass<4)this.clear(s,hand[s].at);else{hand[s].at.y-=arm*.8;hand[s].elbow.y-=arm*.6}
          moved=1
        }
        else if(pass<2&&hand[s].plant>0&&arm>.004&&arm<Infinity){hand[s].at.y-=arm*hand[s].plant;moved=1}
      }
      if(moved)this.solve(pose)
      // A knee in the floor lifts the whole body.
      const knee=this.lowest(bones)+deep
      if(knee<-.004){hips.at.y-=knee;this.solve(pose)}
      else if(!moved)break
    }
    return this
  }
  // Arms have weight: they come after their goals, and no faster than a motor could turn them. `held` keeps
  // the turns of the last tick.
  steady(held,dt){
    const {world:w}=this,most=FASTEST*dt/Math.cbrt(this.mech.chassis?.mass||1)
    for(const s of SIDES){
      const upper='shoulder.'+s,fore='elbow.'+s,goals=[upper,fore].map(n=>this.local(n))
      for(const [i,n] of [upper,fore].entries()){
        const old=held[n]??=goals[i].clone(),far=old.angleTo(goals[i]),{p,q}=w[n]
        if(far>1e-5)old.slerp(goals[i],min(1-Math.exp(-dt*FOLLOW),most/far))
        this.place(n,this.parent[n]);q.copy(w[this.parent[n]].q).multiply(old)
        // The floor pushes them up.
        for(let k=0;k<3&&p.y>0&&this.lowest([n])<-.004;k++){
          const up=this.lifted(n,spin),turn=NONE.angleTo(up)
          q.premultiply(turn>LIFT*dt?up.slerp(NONE,1-LIFT*dt/turn):up)
        }
        this.local(n,old)
      }
      this.place('wrist.'+s,fore);w['wrist.'+s].q.copy(w[fore].q)
    }
  }
  // The turn of a joint against its parent, as in a blueprint.
  local(name,out=new Quaternion()){
    const parent=this.parent[name],{q}=this.world[name]
    return parent?out.copy(this.world[parent].q).invert().multiply(q):out.copy(q)
  }
  // Read the pose back from joints: a ragdoll that has come to rest, or a drive. `find(name)` gives
  // {at,turn} of a joint in the world.
  read(find,pose=blank()){
    const j=Object.fromEntries(BODIES.map(([,n])=>{const {at,turn}=find(n);return [n,{at:at.clone(),turn:turn.clone()}]}))
    for(const s of SIDES){const {at,turn}=j['elbow.'+s];j['wrist.'+s]={at:this.at['wrist.'+s].clone().sub(this.at['elbow.'+s]).applyQuaternion(turn).add(at),turn}}
    pose.hips.turn.copy(j.waist.turn)
    pose.hips.at.copy(this.middle).sub(this.at.waist).applyQuaternion(j.waist.turn).add(j.waist.at)
    pose.chest.copy(j.waist.turn).invert().multiply(j.chest.turn)
    pose.head.copy(j.chest.turn).invert().multiply(j.neck.turn)
    // The hinge of the middle joint says which way it points, also when the limb is straight.
    const way=(l,out)=>{
      const [a,,c]=l.names.map(n=>j[n])
      return out.copy(l.hinge).applyQuaternion(a.turn).cross(c.at.clone().sub(a.at)).normalize()
    }
    for(const s of SIDES){
      pose.foot[s].at.copy(j['ankle.'+s].at);pose.foot[s].turn.copy(j['ankle.'+s].turn);way(this.legs[s],pose.foot[s].knee)
      // A knee that is clearly bent says it itself. The one that caves in under a worn leg is off its hinge.
      const [hip,knee,ankle]=this.legs[s].names.map(n=>j[n].at),along=spare.copy(ankle).sub(hip).normalize(),out=joint.copy(knee).sub(hip)
      out.addScaledVector(along,-out.dot(along));const far=out.length()
      if(far>.05)pose.foot[s].knee.lerp(out.divideScalar(far),min(1,(far-.05)/.3)).normalize()
      pose.hand[s].at.copy(j['wrist.'+s].at);way(this.arms[s],pose.hand[s].elbow)
      // How the arm is really turned: it can lie twisted in a way that no reach would give.
      for(const n of ['shoulder.'+s,'elbow.'+s])(pose.arms??={})[n]=j[this.parent[n]].turn.clone().invert().multiply(j[n].turn)
    }
    return pose
  }
}
