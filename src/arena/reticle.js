// The crosshair that belongs to a gun. What it looks like follows from how the gun's shot flies, so a new gun gets the
// right one by itself:
//   point   a bullet: the circle that it falls in, and four marks that close in while the lead is worked out
//   cone    pellets: two brackets as wide as the load is by then. They grow round as the enemy fills them
//   lob     a shell that falls: a ring on the floor where it comes down, as wide as its blast, and the end of its path
//   blast   a shell that bursts but flies flat: the ring appears where it would strike the floor or a wall
//   burst   a shell that goes off by itself next to a target: a ring as wide as that, for whoever is inside
//   guided  a missile that steers: a diamond, open until there is somebody to follow
//   salvo   rockets in rows: a square, and a pip for each row that is loaded
//   burn    a beam that cuts deeper the longer it stays on one part: a ring that closes as it does
// A gun that charges up closes a ring of its own, and one that does not carry far enough shows its reach on the floor.
import {Vector3, MathUtils} from 'three'
import {loft} from '../mech/drive.js'
import {flown, homes} from './sight.js'

const {PI,atan2,ceil,cos,exp,hypot,max,min,round,sin,sqrt,tan}=Math,{clamp,smoothstep}=MathUtils
const FALLS=20                // m/s² from which a shell is thrown rather than fired
const BURSTS=4                // metres of blast that are worth a ring
const CHARGE=.4               // seconds of winding up that are worth one
const MOST=88                 // pixels: a wider circle would run into the arcs around it
const PIECES=11               // of a curved path

export const kind=s=>s.cut?'burn':s.pellets?'cone':homes(s)?'guided':s.row?'salvo':s.lob||s.drop>=FALLS?'lob':s.fuse?'burst':s.splash>=BURSTS?'blast':'point'
// How far from where it comes down a shell still hurts: its blast, or what it leaves on the floor, and its own scatter.
export const breadth=(s,d)=>max((s.splash||0)*.8,s.leaves?.radius??0,(s.spills?.speed??0)*.8)+d*tan(s.spread||0)*.5

// How far a gun carries over level ground.
const reaches=new Map()
export function farthest(spec){
  if(!spec.drop)return spec.range
  let far=reaches.get(spec)
  if(far===undefined){
    let lo=0,hi=spec.speed**2/spec.drop
    if(flown(spec,hi)>spec.range||flown(spec,hi)===Infinity)for(let i=0;i<18;i++){const d=(lo+hi)/2;if(flown(spec,d)<spec.range)lo=d;else hi=d}
    else lo=hi
    reaches.set(spec,far=lo)
  }
  return far
}
// Follows a shot for `most` seconds in `n` pieces, as the battle would trace it now: its points, the seconds until it
// strikes something or is through, and whom.
const step=new Vector3()
function follow(battle,f,{speed=1e4,drop=0,radius},at,line,most,n){
  const points=[at.clone()],here=t=>at.clone().addScaledVector(line,speed*t).setY(at.y+line.y*speed*t-drop*t*t/2)
  for(let i=1;i<=n;i++){
    const from=points.at(-1),to=here(most*i/n),hit=battle.trace(from,step.copy(to).sub(from),radius,f)
    if(hit.t<=1){points.push(from.clone().addScaledVector(step,hit.t));return {points,end:points.at(-1),time:most*(i-1+hit.t)/n,who:hit.who,struck:true}}
    points.push(to)
  }
  return {points,end:points.at(-1),time:most,who:null,struck:false}
}
// The path of the next shot, and whether something stands in its way before it gets to `aim`. A gun whose shot does more than
// fly and fall brings its own `foresee` with its item, see armory/items/grenades/bounce.js. `touch` is where it bounces first.
export function path(battle,f,gun,aim){
  const {spec}=gun,{at,dir}=f.drive.muzzle(spec.mounts[gun.turn%spec.mounts.length]),line=battle.line(f,spec,at,dir.clone()),{drop=0}=spec,speed=spec.speed||1e4,up=line.y*speed
  const from=p=>hypot(aim.x-at.x,aim.z-at.z)-hypot(p.x-at.x,p.z-at.z),near=max(3,spec.splash||0),{foresee}=f.mech.items.find(i=>i.id===spec.item)?.item??{}
  if(foresee){
    const shot=foresee(battle,f,spec,at,line),{touch,who,end}=shot
    return {...shot,struck:true,stopped:who===null&&touch?.y>.6&&from(touch)>near&&hypot(end.x-aim.x,end.z-aim.z)>near}
  }
  // Down to the floor, or as far as it carries.
  const fall=drop?(up+sqrt(max(0,up*up+2*drop*at.y)))/drop:line.y<0?at.y/-up:Infinity,most=min(fall*1.002+1e-3,drop?Infinity:spec.range/speed)
  const shot=follow(battle,f,spec,at,line,most,drop?PIECES:1),{end,struck,who}=shot
  return {...shot,stopped:struck&&who===null&&end.y>.6&&from(end)>near}
}
// A shell that is thrown at a spot on the floor which the rules of its gun have chosen, `gun.mark`. The ring stays on that
// spot. What stands under the way down stops it, unless its blast still gets there.
export function thrownAt(battle,f,gun){
  const {spec}=gun,{at}=f.drive.muzzle(spec.mounts[gun.turn%spec.mounts.length]),mark=new Vector3(...gun.mark),line=loft(mark.clone().sub(at),spec).normalize()
  const shot=follow(battle,f,spec,at,line,hypot(mark.x-at.x,mark.z-at.z)/max(.1,hypot(line.x,line.z)*spec.speed),PIECES)
  return {...shot,end:mark,who:null,struck:true,stopped:shot.struck&&shot.who===null&&shot.end.y>.6&&shot.end.distanceTo(mark)>(spec.splash||0)}
}

const INK='#ece8dd',YOU='#f0a63c'
// `pen` are the brushes of glass.js. draw() returns the words that belong under the crosshair.
export function reticle(pen){
  const {c,line,arc,text,project}=pen,at=new Vector3(),lead=new Vector3(),floor=[]
  let wide=0,blind=0,near=0,seen=null,came=0
  // A ring on the floor, or a piece of one: a is the angle in the middle and `half` how far it goes to either side.
  function ring(x,z,r,a=0,half=PI,y=.06){
    const n=max(6,ceil(44*half/PI));floor.length=0
    for(let i=0;i<=n;i++){const b=a-half+2*half*i/n,p=project(at.set(x+sin(b)*r,y,z+cos(b)*r));if(p.w<1)return false;floor.push(p.x,p.y)}
    c.beginPath();for(let i=0;i<floor.length;i+=2)i?c.lineTo(floor[i],floor[i+1]):c.moveTo(floor[i],floor[i+1])
    return true
  }
  // Four marks close in while the fire computer works out the lead.
  function lock(x,y,r,sight,alpha){
    const {S}=pen,gap=r+(4+14*(1-smoothstep(sight.solved,0,1)))*S,long=(sight.solved>=1?7:4)*S
    for(let k=0;k<4;k++){
      const u=cos(k*PI/2),v=sin(k*PI/2)
      c.beginPath();c.moveTo(x+u*gap,y+v*gap);c.lineTo(x+u*(gap+long),y+v*(gap+long));line(INK,1.5,(.35+.65*sight.solved)*alpha)
    }
  }
  const circle=(x,y,r,alpha,open=.16)=>{for(let k=0;k<4;k++)arc(x,y,r,k*PI/2+open,(k+1)*PI/2-open,INK,1.5,alpha)}
  // The corners of a square or a diamond, `long` along each side.
  function corners(points,long,alpha,size=2){
    points.forEach(([x,y],i)=>{
      const to=k=>{const [u,v]=points[(i+k+points.length)%points.length],d=hypot(u-x,v-y);return [x+(u-x)*min(.5,long/d),y+(v-y)*min(.5,long/d)]}
      c.beginPath();c.moveTo(...to(-1));c.lineTo(x,y);c.lineTo(...to(1));line(INK,size,alpha)
    })
  }
  // Where a shell comes down.
  function drop(shot,spec,foe,sight,alpha,strong){
    const {points,who}=shot,end=who===foe?.id?foe.drive.pos:shot.end,d=hypot(end.x-points[0].x,end.z-points[0].z),r=breadth(spec,d)
    // The enemy will have moved by then, so the lead counts for him as well.
    if(foe)lead.copy(sight.aim).sub(sight.goal).setY(0).add(foe.drive.pos)
    const under=foe&&hypot(lead.x-end.x,lead.z-end.z)<r+foe.mech.chassis.radius*.6
    came+=((under?1:0)-came)*(1-exp(-pen.dt*18))
    const a=alpha*(strong?.6+.4*came:.45+.55*came)
    let edge=null
    if(ring(end.x,end.z,r)){
      for(let i=0;i<floor.length;i+=2)if(!edge||floor[i+1]>edge[1])edge=[floor[i],floor[i+1]]
      c.closePath();c.fillStyle=spec.leaves||spec.spills?YOU:INK;c.globalAlpha=a*(.06+.07*came);c.fill();c.globalAlpha=1;line(INK,2,a)
      if(points.length>2)text(shot.time.toFixed(1)+' s',edge[0],edge[1]+13*pen.S,{size:14,align:'center',alpha:a})
    }
    if(strong&&ring(end.x,end.z,r*.12)){c.closePath();line(INK,1.5,a)}
    // The last part of its way down, and all of it once it has bounced.
    const {S}=pen,k=points.length-1,first=shot.touch?points.findIndex(p=>p.equals(shot.touch)):k;let on=false
    if(shot.touch&&ring(shot.touch.x,shot.touch.z,.7,0,PI,shot.touch.y+.06)){c.closePath();line(INK,1.5,a)}
    c.beginPath()
    for(let i=ceil(first*.5);i<=k&&k>2;i++){const p=project(points[i]);if(p.w>4){on?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);on=true}else on=false}
    c.setLineDash([2.5*S,6*S]);line(INK,2,a*.8);c.setLineDash([])
    return under
  }
  function draw({battle,f,gun,row,sight,hit,x,y,dt}){
    const {S}=pen,{spec}=gun,{w}=hit,shape=kind(spec),lost=shape==='guided'&&(!sight.foe||gun.blind),foe=sight.foe;pen.dt=dt
    if(seen!==spec){seen=spec;wide=0;came=0;near=0}
    const goal=max(5*S,hit.radius/w*pen.eye)
    wide=wide?wide+(goal-wide)*(1-exp(-dt*30)):goal
    blind=clamp(blind+(hit.bears?-dt/.15:dt/.35),0,1)
    const thrown=shape==='lob',shot=gun.mark?thrownAt(battle,f,gun):thrown||shape==='blast'?path(battle,f,gun,sight.aim):null
    // A shell that falls over the wall is not stopped by what hides the enemy from the gun.
    const blocked=thrown?shot.stopped:sight.blocked&&!(shot?.struck&&shot.end.y<.6),dead=blocked||!hit.reach,ready=row&&row.state!=='ready'&&row.state!=='wind'?.55:1,alpha=(dead?.4:1)*(1-.5*blind)*ready
    let r=wide
    if(shape==='guided'){
      // It finds its own way. The diamond stands open until there is somebody to follow. Rules
      // may say that a launcher does not see him: `blind` on the gun.
      const q=(24+22*(1-sight.solved))*S;r=q
      corners([[x,y-q],[x+q,y],[x,y+q],[x-q,y]],lost?q*.3:q*(.35+.4*sight.solved),lost?alpha*.45:alpha)
    }else if(shape==='salvo'){
      const q=max(wide,13*S);r=q
      corners([[x-q,y-q],[x+q,y-q],[x+q,y+q],[x-q,y+q]],min(q*.55,14*S),alpha)
      lock(x,y,q,sight,foe&&!dead?alpha:0)
      const rows=ceil(spec.burst/spec.row),left=gun.phase==='firing'?gun.left/spec.row:row?.state==='load'?row.ready*rows:rows
      for(let i=0;i<rows;i++){
        const u=x+(i-(rows-1)/2)*11*S
        for(const [n,a] of [[1,.25],[clamp(left-i,0,1),1]])if(n){c.beginPath();c.moveTo(u-4*S,y+q+9*S);c.lineTo(u-4*S+8*S*n,y+q+9*S);line(INK,3,alpha*a)}
      }
    }else if(shape==='cone'){
      // How much of the load an enemy that broad would catch from here.
      const full=foe?clamp(foe.mech.chassis.radius*1.3/max(.1,hit.radius),.1,1):.1,half=.45+.95*full
      near+=((sight.part?1:.6)-near)*(1-exp(-dt*14));r=clamp(wide,12*S,MOST*S)
      arc(x,y,r,-half,half,INK,3*S,alpha*near);arc(x,y,r,PI-half,PI+half,INK,3*S,alpha*near)
    }else if(shape==='burn'){
      r=max(wide,11*S)
      circle(x,y,r,alpha,.5)
      if(gun.phase==='firing'&&gun.depth>0)arc(x,y,r+5*S,-PI/2,-PI/2+2*PI*gun.depth,YOU,3*S,1)
    }else if(thrown){
      // Once such a spot is called, the arena shows it to both mechs.
      if(!gun.called)drop(shot,spec,foe,sight,dead?.4*ready:ready,true)
      lock(x,y,r=6*S,sight,foe&&!dead?alpha*.8:0)
    }else{
      r=min(MOST*S,shape==='burst'?max(wide,spec.fuse/w*pen.eye):wide)
      circle(x,y,r,alpha)
      if(spec.speed&&foe&&!dead)lock(x,y,r,sight,1)
      if(shape==='blast'&&!dead&&shot.struck&&shot.who===null)drop(shot,spec,foe,sight,ready,false);else came=0
    }
    // Something that charges up before it fires.
    if(gun.phase==='windup'&&spec.windup>=CHARGE)arc(x,y,r+8*S,-PI/2,-PI/2+2*PI*(1-gun.clock/spec.windup),YOU,3.5*S,1)
    // Too far away: the floor shows how far it does carry.
    if(!hit.reach&&foe&&!blocked){
      const {pos}=f.drive,a=atan2(sight.aim.x-pos.x,sight.aim.z-pos.z)
      if(ring(pos.x,pos.z,farthest(spec),a,min(.5,9/farthest(spec))))line(YOU,2.5,.85)
    }
    const over=hit.over
    return {r:shape==='salvo'?r+9*S:r,word:blocked?'Blocked':!hit.reach?over>0&&over<500?max(1,round(over))+' m too far':'Out of range':blind>.6?'Gun can’t bear':lost?'No lock':''}
  }
  return {draw,reset(){wide=blind=near=came=0;seen=null}}
}
