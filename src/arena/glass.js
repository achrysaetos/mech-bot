// What is drawn on the glass in front of the player: the crosshair, the circle that the next shot
// falls in, the part under it, heat and guns around it, and where danger comes from.
import {Matrix4, Vector3, MathUtils} from 'three'
import {triggers, impact, outline, hull, zoneName, landing, HOT, COOLED} from './readout.js'

const {PI,min,max,abs,tan,atan2,hypot,cos,sin,round,ceil,exp}=Math,{clamp,smoothstep}=MathUtils
export const INK='#ece8dd',DIM='#ece8dd66',FAINT='#ece8dd33',YOU='#f0a63c',FOE='#ff5b3a',EDGE='#07090a'
const FONT='"Barlow Condensed",Arial Narrow,sans-serif'
// Arcs run from the foot upwards: heat on the left, guns on the right.
const LOW=.42,HIGH=-.42
const mixed=(a,b,u)=>'#'+[1,3,5].map(i=>round(MathUtils.lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),u)).toString(16).padStart(2,'0')).join('')

export function glass(){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d'),view=new Matrix4(),at=new Vector3(),spot={x:0,y:0,w:0}
  canvas.id='arenaGlass';canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:3;pointer-events:none'
  document.body.append(canvas)
  let width=0,height=0,S=1,words=0,match=null,shown=false,dirty=false,scale=1,eyeScale=1
  let part=null,partFor=0,wide=0,struck=0,kill=0,blind=0
  const blows=new Map()

  function project(p){
    const e=view.elements,w=e[3]*p.x+e[7]*p.y+e[11]*p.z+e[15]
    spot.w=w;spot.x=((e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12])/w*.5+.5)*width;spot.y=(.5-(e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13])/w*.5)*height
    return spot
  }
  // Every line gets a dark edge, so that it holds up against a bright sky.
  function line(color,size,alpha=1,cap='butt'){
    c.lineCap=cap;c.lineJoin='round'
    c.globalAlpha=alpha*.5;c.strokeStyle=EDGE;c.lineWidth=size+2;c.stroke()
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=size;c.stroke();c.globalAlpha=1
  }
  function arc(x,y,r,from,to,color,size,alpha){
    if(from===to)return
    c.beginPath();c.arc(x,y,r,min(from,to),max(from,to));line(color,size,alpha)
  }
  function text(words,x,y,{size=15,color=INK,align='left',weight=600,alpha=1}={}){
    c.font=`${weight} ${round(size*S)}px ${FONT}`;c.textAlign=align;c.textBaseline='middle'
    c.globalAlpha=alpha*.7;c.strokeStyle=EDGE;c.lineWidth=3;c.lineJoin='round';c.strokeText(words,x,y)
    c.globalAlpha=alpha;c.fillStyle=color;c.fillText(words,x,y);c.globalAlpha=1
  }

  // ---- The part under the crosshair ----
  // Its name stays below the words at the top.
  const nameAt=sight=>max(sight.y,words+6+87*S)
  function aimed(sight,dt){
    const now=sight.part&&sight.part.who+sight.part.zone
    if(now!==part){part=now;partFor=0}
    partFor+=dt
    if(!sight.part)return
    const e=match.battle.fighters[sight.part.who],zone=e.zones[sight.part.zone],points=[]
    for(const v of e.volumes)if(v.zone===sight.part.zone)outline(v,p=>{const {x,y,w}=project(p);if(w>1)points.push([x,y])})
    if(points.length<3)return
    const edge=hull(points),show=min(1,partFor/.12)
    c.beginPath();edge.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()
    c.globalAlpha=.07*show;c.fillStyle=FOE;c.fill();line(FOE,1.5,.85*show)
    // A leader to the name, on the side that has room.
    const cx=sight.x,cy=nameAt(sight),left=cx>width-270*S,x=left?cx-262*S:cx+152*S,y=cy-78*S
    c.beginPath();c.moveTo(cx+(left?-30:30)*S,sight.y-22*S);c.lineTo(left?x+116*S:x-6*S,y);c.lineTo(left?x+106*S:x+4*S,y);line(INK,1,.55*show)
    const plan=e.mech.zones[zone.name],guns=plan.weapons.filter(id=>!e.weapons[id].disabled&&e.weapons[id].held!==false).map(id=>e.weapons[id].spec.name||id)
    const life=zone.hp/zone.max
    text(zoneName(zone.name).toUpperCase(),x+10*S,y,{size:17,alpha:show})
    const long=92*S
    c.globalAlpha=show;c.fillStyle=EDGE+'99';c.fillRect(x+9*S,y+12*S,long+2,5*S+2);c.fillStyle=FAINT;c.fillRect(x+10*S,y+13*S,long,5*S)
    c.fillStyle=zone.lost?DIM:FOE;c.fillRect(x+10*S,y+13*S,long*life,5*S);c.globalAlpha=1
    if(guns.length&&!zone.lost)text(guns.join(', '),x+10*S,y+30*S,{size:14,weight:500,alpha:.8*show})
  }

  // ---- The circle ----
  function circle(hands,f,sight,dt){
    const gun=hands.gun
    if(!gun)return
    const {spec}=gun,hit=impact(match.battle,f,sight,gun),{x,y,w}=project(hit.point),on=!!sight.part
    const goal=max(5*S,hit.radius/w*eyeScale)
    wide=wide?wide+(goal-wide)*(1-exp(-dt*30)):goal
    blind=clamp(blind+(hit.bears?-dt/.15:dt/.35),0,1)
    const color=on?FOE:INK,dead=sight.blocked||!hit.reach,alpha=(dead?.4:1)*(1-.5*blind)
    if(spec.kind==='missile'){
      // Missiles find their own way. A diamond closes round the enemy when they will turn to it.
      const r=(26+22*(1-sight.solved))*S
      c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();line(sight.lock===null?DIM:color,1.5,alpha)
    }
    for(let k=0;k<4;k++)arc(x,y,wide,k*PI/2+.16,(k+1)*PI/2-.16,color,1.5,alpha)
    // Four marks close in while the fire computer works out the lead.
    if(sight.lock!==null&&!dead&&spec.speed){
      const gap=wide+(4+14*(1-smoothstep(sight.solved,0,1)))*S,long=(sight.solved>=1?7:4)*S
      for(let k=0;k<4;k++){
        const a=k*PI/2,u=cos(a),v=sin(a)
        c.beginPath();c.moveTo(x+u*gap,y+v*gap);c.lineTo(x+u*(gap+long),y+v*(gap+long));line(color,1.5,.35+.65*sight.solved)
      }
    }
    // The point that the guns converge on.
    c.beginPath();c.arc(sight.x,sight.y,1.6*S,0,PI*2);c.fillStyle=EDGE;c.globalAlpha=.6;c.lineWidth=2;c.strokeStyle=EDGE;c.stroke();c.globalAlpha=1;c.fillStyle=color;c.fill()
    const word=sight.blocked?'Blocked':!hit.reach?'Out of range':blind>.6?'Gun can’t bear':''
    if(word)text(word,sight.x,sight.y+max(wide,18*S)+18*S,{size:14,align:'center',color:INK,alpha:.9})
    if(struck>0){
      const s=(kill>0?13:8)*S,g=(kill>0?6:5)*S
      for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]){c.beginPath();c.moveTo(sight.x+u*g,sight.y+v*g);c.lineTo(sight.x+u*(g+s),sight.y+v*(g+s));line(kill>0?FOE:INK,kill>0?3:2,min(1,struck/.12))}
    }
  }

  // ---- Heat on the left, guns on the right ----
  const up=k=>PI-(LOW+(HIGH-LOW)*k),side=k=>LOW+(HIGH-LOW)*k
  function heat(f,x,y,list,slot,keys){
    const r=104*S,k=min(1,f.heat/HOT),busy=f.overheated,open=f.venting,color=busy?FOE:open?INK:mixed(INK,FOE,smoothstep(k,.45,.95))
    arc(x,y,r,up(0),up(1),INK,5*S,.18)
    arc(x,y,r,up(0),up(k),color,5*S,1)
    const next=list.find(t=>t.slot===slot&&t.cost)
    if(next&&!busy&&!open){const to=min(1,k+next.cost/HOT);arc(x,y,r,up(k)-.008,up(to),k+next.cost/HOT>=1?FOE:INK,5*S,.42)}
    const tick=(v,long,a)=>{const n=up(v),u=cos(n),w=sin(n);c.beginPath();c.moveTo(x+u*(r-long*S),y+w*(r-long*S));c.lineTo(x+u*(r+5*S),y+w*(r+5*S));line(INK,1.5,a)}
    tick(1,9,1);if(busy)tick(COOLED/HOT,7,.8)
    const n=up(0),tx=x+cos(n)*r-6*S,ty=y+sin(n)*r+13*S
    text(busy?'OVERHEATED':open?'VENTING':'HEAT',tx+14*S,ty,{size:14,align:'right',color:busy?FOE:open?YOU:INK,alpha:busy||open||k>.02?1:.55})
    const more=busy?((f.heat-COOLED)/f.mech.cooling).toFixed(1)+' s':!open&&k>.7?(keys?'R  ':'')+'Vent':''
    if(more)text(more,tx+14*S,ty+16*S,{size:14,align:'right',color:busy?INK:YOU})
  }
  function guns(f,x,y,list,keys){
    list.forEach((t,i)=>{
      const r=(104+i*13)*S,low=side(0),lit=t.state==='wind'?YOU:t.state==='hot'?FOE:INK
      if(t.state==='lost'||t.state==='empty'){
        c.setLineDash([3*S,5*S]);arc(x,y,r,side(0),side(1),INK,2*S,.3);c.setLineDash([])
      }else{
        arc(x,y,r,side(0),side(1),INK,5*S,.18)
        const poor=!f.overheated&&f.heat+t.cost>=HOT&&t.cost>0
        arc(x,y,r,low,side(t.ready),t.state==='ready'&&poor?FOE:lit,(t.state==='ready'?5:3)*S,t.state==='hot'?.35:t.state==='load'?.6:1)
        if(t.throws){const a=side(1)-.05,u=x+cos(a)*r,v=y+sin(a)*r;c.beginPath();c.moveTo(u-4*S,v+3*S);c.lineTo(u,v-3*S);c.lineTo(u+4*S,v+3*S);line(YOU,1.5)}
      }
      if(!keys)return
      const ax=x+cos(low)*r,ay=y+sin(low)*r
      text(t.key,ax+2*S,ay+(11+i*13)*S,{size:12,align:'center',alpha:t.state==='lost'?.35:.8})
    })
  }

  // ---- Danger ----
  // Which way something is, as an angle on the screen: up is ahead.
  const bearing=(sight,p)=>{const {x,z}=sight.rig.view==='high'?sight.f.drive.pos:sight.eye,dx=p.x-x,dz=p.z-z;return -(atan2(dx,dz)-sight.yaw)-PI/2}
  function danger(f,sight,dt){
    // From above it lies around the own mech, at the shoulder around the middle, and always below the words.
    const r=min(width,height)*.28,from=sight.rig.view==='high'?project(at.copy(f.centre)):{x:width/2,y:height/2},x=from.x,y=max(from.y,words+34*S+r)
    for(const [by,b] of blows){
      if((b.left-=dt)<=0){blows.delete(by);continue}
      b.damage*=exp(-dt*2.5)
      const a=bearing(sight,match.battle.fighters[by].drive.pos),half=.08+min(.24,b.damage/260)
      arc(x,y,r,a-half,a+half,FOE,(4+min(8,b.damage/12))*S,min(1,b.left/.5))
    }
    // Guns that wind up, by whoever aims at us.
    for(const e of match.battle.fighters){
      if(!e.alive||e.team===f.team)continue
      const w=Object.values(e.weapons).filter(w=>w.phase==='windup').sort((a,b)=>a.clock-b.clock)[0]
      if(!w||!match.battle.sees(f.drive.pos,e))continue
      const a=bearing(sight,e.drive.pos),k=1-w.clock/w.spec.windup
      arc(x,y,r+10*S,a-.12*(1-k)-.02,a+.12*(1-k)+.02,YOU,3*S,.5+.5*k)
      const seen=project(at.copy(e.centre))
      if(seen.w>1){const s=(16+34*(1-k))*S;for(const u of [-1,1])for(const v of [-1,1]){c.beginPath();c.moveTo(seen.x+u*s,seen.y+v*(s-6*S));c.lineTo(seen.x+u*s,seen.y+v*s);c.lineTo(seen.x+u*(s-6*S),seen.y+v*s);line(YOU,2,.4+.6*k)}}
    }
    for(const s of match.battle.shots){
      if(s.kind!=='missile'||s.who===f.id||match.battle.fighters[s.who].team===f.team||s.target!==f.id)continue
      const a=bearing(sight,s.at),d=s.at.distanceTo(f.drive.pos),k=clamp(1-d/90,0,1),q=r+(22-14*k)*S,u=x+cos(a)*q,v=y+sin(a)*q,n=(4+3*k)*S
      c.beginPath();c.moveTo(u-cos(a)*n*1.6,v-sin(a)*n*1.6);c.lineTo(u+cos(a)*n-sin(a)*n,v+sin(a)*n+cos(a)*n);c.lineTo(u+cos(a)*n+sin(a)*n,v+sin(a)*n-cos(a)*n);c.closePath()
      c.fillStyle=FOE;c.globalAlpha=.45+.55*k;c.fill();c.globalAlpha=1
    }
    // An enemy that is out of the picture.
    for(const e of match.battle.fighters){
      if(!e.alive||e.team===f.team)continue
      const p=project(at.copy(e.centre))
      if(p.w>1&&p.x>12&&p.x<width-12&&p.y>12&&p.y<height-12||!match.battle.sees(f.drive.pos,e))continue
      const a=bearing(sight,e.drive.pos),u=x+cos(a)*r,v=y+sin(a)*r,n=9*S
      c.beginPath();c.moveTo(u-sin(a)*n-cos(a)*n*.4,v+cos(a)*n-sin(a)*n*.4);c.lineTo(u+cos(a)*n,v+sin(a)*n);c.lineTo(u+sin(a)*n-cos(a)*n*.4,v-cos(a)*n-sin(a)*n*.4);line(FOE,3,1)
      text(round(hypot(e.drive.pos.x-f.drive.pos.x,e.drive.pos.z-f.drive.pos.z))+' m',x+cos(a)*(r-22*S),y+sin(a)*(r-16*S),{size:14,align:'center'})
    }
  }

  // ---- Guns that the crane brings ----
  function drops(f,sight,keys){
    // Nothing is written over the player's own mech, nor one name over the other: a marker steps aside.
    const own=project(at.copy(f.centre)),tall=f.mech.height*eyeScale/own.w*.6,midX=own.x,midY=own.y,side=46*S,edge=width-(keys?244:46)*S,high=max(height*.17,words+30*S),low=height*.7
    const taken=sight.part?[[sight.x+(sight.x>width-270*S?-206:208)*S,nameAt(sight)-63*S]]:[]
    const free=(x,y)=>!(abs(x-midX)<tall*.75&&abs(y-midY)<tall)&&taken.every(([u,v])=>abs(x-u)>92*S||abs(y-v)>50*S)
    for(const r of match.battle.racks??[]){
      if(!r.gun||r.phase==='leaving'||r.taker!==null&&r.taker!==f.id)continue
      const mine=!!f.weapons[r.gun.id],far=hypot(r.at[0]-f.drive.pos.x,r.at[1]-f.drive.pos.z)
      if(!mine||far<9)continue
      const p=project(at.set(r.at[0],8.5,r.at[1])),seen=p.w>1
      let x=clamp(seen?p.x:p.x>width/2?0:width,side,edge),y=clamp(seen?p.y:height*.3,high,low)
      if(!free(x,y)){
        const spots=[]
        for(const u of [x,midX-tall*.75-1,midX+tall*.75+1,side,edge])for(const v of [y,midY-tall-1,...taken.flatMap(([,v])=>[v-51*S,v+51*S])])if(u>=side&&u<=edge&&v>=high&&v<=low&&free(u,v))spots.push([u,v])
        if(spots.length)[x,y]=spots.reduce((a,b)=>hypot(b[0]-x,b[1]-y)<hypot(a[0]-x,a[1]-y)?b:a)
      }
      taken.push([x,y])
      // Out of the way of the aim.
      const fade=clamp((hypot(x-sight.x,y-sight.y)/S-40)/90,.25,1),n=5*S,wait=landing(r)
      c.beginPath();c.moveTo(x,y-n);c.lineTo(x+n,y);c.lineTo(x,y+n);c.lineTo(x-n,y);c.closePath()
      if(!wait){c.globalAlpha=fade;c.fillStyle=YOU;c.fill();c.globalAlpha=1}
      line(wait?INK:YOU,1.5,fade)
      text(r.gun.name,x,y-18*S,{size:15,align:'center',color:wait?INK:YOU,alpha:fade})
      text(wait?'in '+ceil(wait)+' s':round(far)+' m',x,y+15*S,{size:14,align:'center',alpha:fade*.8,weight:500})
    }
  }

  function clear(){if(dirty)c.clearRect(0,0,width,height);dirty=false}
  function update(dt,{hands,camera,hidden,floor}){
    const {sight}=hands,f=match?.battle.fighters[match.player]
    if(!shown||hidden||!sight||!f?.alive||match.phase==='over'||match.phase==='break'){clear();return}
    const ratio=min(2,devicePixelRatio||1)
    if(width!==innerWidth||height!==innerHeight||scale!==ratio){
      width=innerWidth;height=innerHeight;scale=ratio;canvas.width=round(width*ratio);canvas.height=round(height*ratio)
      S=clamp(min(width*.85,height)/760,.72,1.6)
    }
    words=floor;c.setTransform(scale,0,0,scale,0,0);dirty=true;c.clearRect(0,0,width,height)
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    eyeScale=camera.projectionMatrix.elements[5]*height/2
    struck=max(0,struck-dt);kill=max(0,kill-dt)
    // Drawn where the sight says, because a camera that shakes does not move the aim.
    const cross=project(sight.goal);sight.x=cross.x;sight.y=cross.y
    const list=triggers(f),keys=hands.mode!=='touch'
    drops(f,sight,keys);danger(f,sight,dt)
    aimed(sight,dt);circle(hands,f,sight,dt)
    heat(f,sight.x,sight.y,list,hands.gun?.spec.slot,keys);guns(f,sight.x,sight.y,list,keys)
  }
  return {canvas,update,
    reset(next){match=next;blows.clear();part=null;wide=struck=kill=blind=0;clear()},
    show(on){shown=on;if(!on)clear()},
    event(e){
      const me=match?.player
      if(e.type==='hit'&&e.who===me&&e.by!==me)blows.set(e.by,{damage:e.damage+(blows.get(e.by)?.damage??0),left:.9})
      if(e.type==='hit'&&e.by===me&&e.who!==me)struck=.16
      if((e.type==='zone'||e.type==='down')&&e.by===me){struck=.5;kill=.5}
    }
  }
}
