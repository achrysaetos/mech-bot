// STAND-IN for pipeline.light(), which draws the same data with real shafts and reflections. It turns
// `light` of the hangar into three.js lights: the key with a shadow, and the floods.
import {Color, Group, HemisphereLight, SpotLight} from 'three'

export function lamps(light){
  const root=new Group(),spots=[]
  const sky=new HemisphereLight(light.sky.color,light.sky.ground,light.sky.power);root.add(sky)
  const lamp=(f,shadow)=>{
    const l=new SpotLight(f.color,0,0,f.angle,.7,1.6)
    l.position.fromArray(f.at);l.target.position.fromArray(f.to);root.add(l,l.target)
    if(shadow){
      l.castShadow=true;l.shadow.mapSize.setScalar(2048);l.shadow.bias=-.0004;l.shadow.normalBias=.03;l.shadow.radius=3
      l.shadow.camera.near=2;l.shadow.camera.far=90
    }
    spots.push([l,f])
  }
  lamp(light.key,true);for(const f of light.floods)lamp(f,false)
  return {root,update(){
    for(const [l,f] of spots){
      l.intensity=f.power;l.color.copy(f.color instanceof Color?f.color:l.color.set(f.color))
      l.position.fromArray(f.at);l.target.position.fromArray(f.to)
    }
    sky.intensity=light.sky.power
  },dispose(){for(const [l] of spots)l.dispose()}}
}
