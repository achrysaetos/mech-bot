// Turns the light of a place, and the flashes of a fight, into the numbers in `world`.
import {Box3, Color, Vector3} from 'three'
import {world, POOL, FLOODS} from './world.js'

const {min,max,sin,cos,sqrt,exp,PI}=Math
const spare=new Color(),d=new Vector3(),at=new Vector3(),room=new Box3()
const CLOSE=2500,AIRY=3                            // searchlights: see floodAt below, and how much stronger they show in the air
// A colour is a hex number as on a screen, a three.js Color, or three linear numbers.
export const tint=(c,to=new Color())=>c?.isColor?to.copy(c):typeof c==='number'?to.set(c):to.setRGB(c[0],c[1],c[2])
const point=(p,to)=>Array.isArray(p)?to.fromArray(p):to.copy(p)

// The last hour of a clear day after a hot week: a low sun through dust, and a cold sky opposite.
export const DUSK={
  key:{dir:[-.07,.29,-.955],color:[1,.68,.42],power:3.4},
  sky:{zenith:[.075,.105,.16],horizon:[.4,.33,.27],ground:[.05,.045,.04],power:1,clouds:.62},
  haze:{color:[.075,.075,.08],density:.0034,floor:24,sun:.2,high:.0005},
  floods:[],lamps:[],exposure:.92,room:150
}
export class Lights{
  constructor(){this.place=DUSK;this.weather=null;this.flashes=[];this.glows=[];this.beams=[]}
  flash(p,color,power,life){
    if(this.flashes.length>=48)this.flashes.shift()
    this.flashes.push({at:point(p,new Vector3()),color:tint(color,new Color()),power,life,age:0,reach:sqrt(power)*3})
  }
  glow(p,color,power,radius){this.glows.push({at:point(p,new Vector3()),color:tint(color,new Color()),power,reach:radius})}
  clear(){this.flashes.length=this.glows.length=this.beams.length=0}
  // Numbers for this picture. `dt` is the time in the fight since the last one.
  update(camera,dt){
    const {place,weather}=this,{key,sky,haze,floods=[]}=place,storm=weather?.flash||0
    const u=world
    if(key.at){
      point(key.at,at);point(key.to||[0,0,0],d);d.subVectors(at,d).normalize()
      u.keyDir.value.copy(d);u.keyAt.value.set(at.x,at.y,at.z,cos(key.angle||.6))
    }else{point(key.dir,u.keyDir.value).normalize();u.keyAt.value.w=0}
    tint(key.color,u.keyColor.value).multiplyScalar(key.power)
    u.keySize.value=key.size??.0095
    // Lightning lights the clouds, and the clouds light everything.
    const bolt=spare.setRGB(.8,.9,1.15).multiplyScalar(storm*1.6)
    tint(sky.horizon,u.skyColor.value).lerp(tint(sky.zenith,new Color()),.5).multiplyScalar(sky.power??1).add(bolt)
    if(place.kick)tint(place.kick.color,u.kick.value).multiplyScalar(place.kick.power);else u.kick.value.setRGB(0,0,0)
    tint(sky.ground,u.groundColor.value).multiplyScalar(sky.power??1)
    tint(haze.color,u.hazeColor.value).add(bolt.multiplyScalar(.35))
    u.hazeSun.value.copy(u.keyColor.value).multiplyScalar(haze.sun??.3)
    u.hazeShape.value.set(haze.density,haze.floor||30,haze.high??haze.density*.12)
    u.wetness.value=weather?.wet||0;u.raining.value=weather?.rain||0
    // Searchlights of the mechs come last: first those that light the ground, then those that only show in the air.
    const search=place.search??0,beams=search>0?this.beams.filter(b=>b.level>0).sort((a,b)=>a.air-b.air):[],n=min(FLOODS,floods.length+beams.length)
    const eye=camera.getWorldPosition(new Vector3())
    let solid=0
    // The fourth number is above zero if the lamp shows in the air. Its size, in square metres, takes the glare off what stands close.
    for(let i=0;i<n;i++){
      const f=floods[i]??beams[i-floods.length],power=f.isBeam?f.level*search*(f.air?AIRY*this.glare(f,eye):1):f.power
      point(f.at,at)
      if(f.isBeam)d.copy(f.way);else point(f.to,d).sub(at).normalize()
      tint(f.color,spare);if(!f.air)solid=i+1
      u.floodAt.value.set([at.x,at.y,at.z,f.isBeam?f.air?1:-CLOSE:(f.shaft??i<6)?1:-1],i*4)
      u.floodDir.value.set([d.x,d.y,d.z,cos(f.angle)],i*4)
      u.floodColor.value.set([spare.r*power,spare.g*power,spare.b*power],i*3)
    }
    u.floodCount.value=solid;u.beamCount.value=n;u.searching.value=search>0?1:0;this.beams.length=0
    this.pour(camera,dt)
  }
  // Air throws light forward, so a beam that points at the camera would hide the mech behind it.
  glare({at,way},eye){
    const into=d.copy(eye).sub(at).normalize().dot(way),k=max(0,min(1,(into-.86)/.12))
    return 1-.9*k*k*(3-2*k)
  }
  // The strongest lights near the camera get the places of the pool.
  pour(camera,dt){
    const {flashes,glows}=this,eye=camera.getWorldPosition(at)
    for(let i=flashes.length;i--;){
      const f=flashes[i];f.age+=dt
      if(f.age>=f.life)flashes.splice(i,1)
      // Right before the lens, in a close-up, a full flash would wash out the picture.
      else{const t=f.age/f.life;f.now=f.power*(1-t)*(1-t)*min(1,f.at.distanceToSquared(eye)/144)}
    }
    for(const g of glows)g.now=g.power
    const all=flashes.concat(glows)
    if(all.length>POOL){
      for(const l of all)l.rank=l.now/(400+l.at.distanceToSquared(eye))
      all.sort((a,b)=>b.rank-a.rank);all.length=POOL
    }
    const {poolAt,poolColor,poolCount,poolMiddle,poolSize}=world;room.makeEmpty()
    all.forEach((l,i)=>{
      const {at,color:c,now,reach}=l
      room.expandByPoint(d.copy(at).addScalar(reach)).expandByPoint(d.copy(at).addScalar(-reach))
      poolAt.value.set([at.x,at.y,at.z,reach],i*4);poolColor.value.set([c.r*now,c.g*now,c.b*now],i*3)
    })
    room.getCenter(poolMiddle.value);room.getSize(poolSize.value).multiplyScalar(.5)
    poolCount.value=all.length;glows.length=0
  }
}
