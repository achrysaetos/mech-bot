// Turns the light of a place, and the flashes of a fight, into the numbers in `world`.
import {Box3, Color, Vector3} from 'three'
import {world, POOL, FLOODS} from './world.js'

const {min,max,sin,cos,sqrt,exp,PI}=Math
const spare=new Color(),d=new Vector3(),at=new Vector3(),room=new Box3()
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
  constructor(){this.place=DUSK;this.weather=null;this.flashes=[];this.glows=[]}
  flash(p,color,power,life){
    if(this.flashes.length>=48)this.flashes.shift()
    this.flashes.push({at:point(p,new Vector3()),color:tint(color,new Color()),power,life,age:0,reach:sqrt(power)*3})
  }
  glow(p,color,power,radius){this.glows.push({at:point(p,new Vector3()),color:tint(color,new Color()),power,reach:radius})}
  clear(){this.flashes.length=this.glows.length=0}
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
    const n=min(FLOODS,floods.length)
    for(let i=0;i<n;i++){
      const f=floods[i];point(f.at,at);point(f.to,d);d.sub(at).normalize();tint(f.color,spare)
      u.floodAt.value.set([at.x,at.y,at.z,f.shaft===false||(f.shaft===undefined&&i>5)?0:1],i*4)
      u.floodDir.value.set([d.x,d.y,d.z,cos(f.angle)],i*4)
      u.floodColor.value.set([spare.r*f.power,spare.g*f.power,spare.b*f.power],i*3)
    }
    u.floodCount.value=n
    this.pour(camera,dt)
  }
  // The strongest lights near the camera get the places of the pool.
  pour(camera,dt){
    const {flashes,glows}=this,eye=camera.getWorldPosition(at)
    for(let i=flashes.length;i--;){
      const f=flashes[i];f.age+=dt
      if(f.age>=f.life)flashes.splice(i,1)
      else{const t=f.age/f.life;f.now=f.power*(1-t)*(1-t)}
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
