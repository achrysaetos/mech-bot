// Rounds that skip off heavy armor: each flies on as a short hot splinter, the way that it left the plate. A layer of the
// arena (src/PARTS.md). It reads the battle and changes nothing.
import {Color, Group, Vector3} from 'three'
import {Streaks, between} from '../particles.js'
import {air} from '../../render/layers.js'

const HOT=new Color(1,.7,.36),{random,min}=Math
const FAST=95,LONG=2.4,MOST=40     // metres a second, metres of glow behind it, and how many fly at once
const BIG=30                       // damage of one round that leaves like a shell and not like a bullet
const out=new Vector3(),n=new Vector3()

export function armor({root,fx,software}){
  const group=new Group();group.name='armor';root.add(group)
  const streaks=new Streaks(1),flying=[]
  group.add(air(streaks.sheet.mesh))
  return {
    reset(){flying.length=0},
    event(e){
      if(e.type!=='glance')return
      // The part of its way that went into the plate turns round, and some of that is lost.
      const dir=new Vector3().fromArray(e.dir),[x,y,z]=e.at,heavy=e.power>=BIG;out.fromArray(e.normal)
      dir.addScaledVector(out,-1.4*dir.dot(out)).addScaledVector(n.randomDirection(),.14).normalize()
      // What bites leaves no splinter.
      if(random()<e.share&&!heavy)return
      if(flying.length>=MOST)flying.shift()
      flying.push({at:new Vector3(x,y,z),dir,age:0,life:between(.12,.26)*(heavy?1.8:1),wide:heavy?.12:.05})
      fx.spray(x,y,z,dir.x,dir.y,dir.z,heavy?16:3,heavy?46:34,heavy?.04:.024,{wide:.2,life:.5})
      if(heavy)fx.light(x+out.x,y+out.y,z+out.z,HOT,160,.06)
    },
    update(dt){
      for(let i=flying.length-1;i>=0;i--){
        const s=flying[i];s.age+=dt;s.at.addScaledVector(s.dir,FAST*dt)
        if(s.age>=s.life||s.at.y<0)flying.splice(i,1)
      }
    },
    face(camera){
      streaks.sheet.uniforms.thin.value=2*Math.tan(camera.fov*Math.PI/360)/(software?520:900)
      streaks.begin()
      for(const {at,dir,age,life,wide} of flying){const l=min(LONG,FAST*age);streaks.now(at.x,at.y,at.z,at.x-dir.x*l,at.y-dir.y*l,at.z-dir.z*l,wide,HOT,9*(1-age/life),1)}
      streaks.end()
    }
  }
}
