// What the mortar and the flak gun show in the arena: the spot that six bombs are on their way to, drawn on the floor
// for both pilots, and shells that burst in the air. A layer of the arena (src/PARTS.md). It reads the battle and
// changes nothing.
import * as T from 'three'
import {Sheet, Streaks, Flares, between} from '../particles.js'
import {BLAST, PUFF} from '../gas.js'
import {STEEL} from '../effects.js'
import {air} from '../../render/layers.js'

const {random,min,max,PI}=Math,colour=(r,g,b)=>new T.Color(r,g,b)
const LAMP=colour(1,.66,.3),FLASH=colour(1,.84,.6),HOT=colour(1,.55,.22)
const SOOT=[.05,.046,.043],DARK=[.085,.08,.077]
const OPEN=.22,SHUT=.25,LOST=.09             // seconds in which the mark opens and fades, and how long a piece of it glows after its bomb

export function shoulders({root,fx,software}){
  const group=new T.Group();group.name='shoulders';root.add(group)
  const {gas}=fx,streaks=new Streaks(90),flares=new Flares(24)
  // One mark is a square on the floor. `timer` is seconds since the call, until the first bomb, between two bombs, and until all have landed.
  const floor=new Sheet(8,['spot','timer','light'],{order:6,
    vertex:`
varying vec2 st;varying vec4 time;varying vec3 hue;varying float wide,many;
void main(){
  st=position.xy*1.12;time=timer;hue=light.rgb;wide=spot.z;many=light.a;
  where=vec3(spot.x+st.x*wide,.03,spot.y+st.y*wide);
  vec4 v=viewMatrix*vec4(where,1.);
  gl_Position=projectionMatrix*v;
  float z=v.z+.08-v.z*.0016;
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
    fragment:`
varying vec2 st;varying vec4 time;varying vec3 hue;varying float wide,many;
// A line as wide as \`w\` metres, never thinner than a pixel.
float line(float d,float w){float a=fwidth(d);return (1.-smoothstep(w*.5-a*.5,w*.5+a,abs(d)))*min(1.,w/max(a,1e-4)*1.6);}
void main(){
  float r=length(st)*wide,on=smoothstep(0.,${OPEN.toFixed(2)},time.x)*(1.-smoothstep(time.w,time.w+${SHUT.toFixed(2)},time.x));
  float a=atan(st.x,st.y)/6.2831853+.5,piece=floor(a*many),along=(fract(a*many)-.5)*2.;
  // Its bomb has landed: the piece flares up and goes out.
  float since=time.x-time.y-piece*time.z,lit=since<0.?1.:exp(-since/${LOST.toFixed(2)})*1.8;
  float gap=1.-smoothstep(.86,.9,abs(along)),edge=wide*(1.+.12*(1.-smoothstep(0.,${OPEN.toFixed(2)},time.x)));
  float ring=line(r-edge,.2)*gap*lit;
  // A thin ring runs from the edge to the middle and gets there with the first bomb.
  float left=clamp(1.-time.x/time.y,0.,1.),run=line(r-wide*left,.1)*step(.001,left)*.85;
  // Four short ticks point at the middle.
  vec2 q=abs(st)*wide;float cross_=line(min(q.x,q.y),.12)*step(wide*.1,max(q.x,q.y))*step(max(q.x,q.y),wide*.24)*step(time.x,time.y);
  float fill=(1.-smoothstep(wide-.1,wide,r))*.035*step(time.x,time.w);
  float k=(max(ring,max(run,cross_))+fill)*on;
  if(k<.002)discard;
  gl_FragColor=vec4(hue*k*clearness(where),0.);
}`})
  group.add(air(floor.mesh),air(streaks.sheet.mesh),air(flares.sheet.mesh))
  const n=new T.Vector3(),w=new T.Vector3()
  let marks=[],battle=null
  const show={
    // The case of a shell flies on the way it went, so more of it goes forwards.
    flak({at:[x,y,z],dir:[a,b,c],met,shots}){
      const far=met==='end',k=far?.7:1
      flares.add(x,y,z,2.6*k,.075,FLASH,far?4:8);fx.light(x,y,z,FLASH,far?26:120,.06)
      gas.add(BLAST,x,y,z,a*7,b*7,c*7,{size:1.45*k,life:.7,color:SOOT,burn:1.25,glare:7,drag:3.4,rise:.3,turn:random()*2*PI})
      // The small black cloud that flak is known by. It is gone before it can hide anybody.
      gas.add(PUFF,x,y,z,a*4,b*4,c*4,{size:1.25*k,life:between(1.1,1.5),color:DARK,opacity:.5,drag:2.6,rise:.35,swell:.6,delay:.05,turn:random()*2*PI,spin:between(-.2,.2)})
      const many=(far?5:12)*(software?.6:1)
      for(let i=0;i<many;i++){
        n.randomDirection().multiplyScalar(.9);n.x+=a*.55;n.y+=b*.55;n.z+=c*.55
        const v=between(30,58)
        streaks.spark(x+n.x*.4,y+n.y*.4,z+n.z*.4,n.x*v,n.y*v,n.z*v,between(.09,.2),between(.022,.04),between(.8,1),6,1.5)
      }
      // What it caught goes up as well.
      for(const {at:[u,v,s]} of shots){
        flares.add(u,v,s,2.2,.1,HOT,7);fx.light(u,v,s,HOT,190,.09)
        gas.add(BLAST,u,v,s,a*2,b*2,c*2,{size:1.7,life:.85,color:SOOT,burn:1.5,glare:9,drag:2.6,rise:.4,turn:random()*2*PI})
        fx.spray(u,v,s,0,0,0,software?8:16,22,.026,{wide:1,life:.7});fx.shards(STEEL,u,v,s,0,.2,0,3,10,.16,1)
      }
    },
    // The thrusters of a mech that is caught in the air choke and spit.
    swat({who}){
      const {drive,mech}=battle.fighters[who]
      for(const j of mech.jets.slice(0,4)){
        const {x,y,z}=drive.locate(j.joint,j.at,n),d=drive.heading(j.joint,j.dir??[0,-1,0],w)
        fx.spray(x,y,z,d.x,d.y,d.z,7,15,.028,{wide:.6,life:.6})
        gas.add(PUFF,x,y,z,d.x*5,d.y*5,d.z*5,{size:.8,life:.7,color:DARK,opacity:.5,drag:2.5,rise:.6,swell:.7,turn:random()*2*PI})
      }
    }
  }
  return {
    reset(match){battle=match.battle;marks=[];floor.begin();floor.end();streaks.rows.count=flares.rows.count=0},
    event(e){show[e.type]?.(e)},
    update(dt){
      if(!battle||!(dt>0))return
      streaks.step(dt);flares.step(dt)
      // The rules say which marks lie there (src/armory/items/mortars/rules.js). One that has gone fades out.
      const rows=battle.marks??[]
      for(const row of rows)if(!marks.some(m=>m.row===row))marks.push({row,shut:Infinity})
      for(const m of marks)if(!rows.includes(m.row))m.shut=min(m.shut,battle.time-m.row.since)
      marks=marks.filter(m=>battle.time-m.row.since<m.shut+SHUT)
    },
    face(camera){
      streaks.sheet.uniforms.thin.value=2*Math.tan(camera.fov*PI/360)/(software?520:900)
      streaks.begin();streaks.end();flares.begin();flares.end()
      floor.begin()
      const {r,g,b}=LAMP
      for(const {row:{at:[x,,z],radius,since,lands,gap,shells},shut} of marks)
        floor.put(x,z,radius,0,max(0,battle.time-since),lands-since,gap,min(shut,1e3),r*2.6,g*2.6,b*2.6,shells)
      floor.end()
    }
  }
}
