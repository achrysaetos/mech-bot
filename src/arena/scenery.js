// The Crucible: a proving arena on the quay of a shipyard, open to the harbour in the south. This file puts it
// together and keeps it moving. The drawings lie in place/, the materials in materials.js, and the numbers that
// other parts build against in README.md.
import * as T from 'three'
import {cast} from './cover.js'
import {floorMaterial, gritMap, steelMaterial} from './materials.js'
import * as stadium from './place/stadium.js'
import * as gates from './place/gates.js'
import * as cranes from './place/cranes.js'
import * as harbour from './place/harbour.js'
import * as ground_ from './place/floor.js'
import {signs} from './place/signs.js'
import {crowd} from './place/crowd.js'
import {flags} from './place/flags.js'
import {fleet} from './place/moving.js'
import {gulls} from './place/gulls.js'
import {MOODS, sky} from './place/weather.js'
import {fire} from './place/fire.js'
import {heart} from './place/heart.js'
import {heli} from './place/heli.js'
import {VENTS, vents} from './place/vents.js'

const {SLOT,BAYS,WALLS,GATES}=stadium,{max,min,sin,cos,PI}=Math
// The gates in the order of `ground.gates`: east, west, and then the one in the north.
const DOORS=[12,36,0]
// How much of what happens in the fight frightens the gulls.
const BANG={down:1,zone:.4,rack:.5,impact:.12,land:.08}
export function scenery(ground,{software=false}={}){
  const root=new T.Group(),far=new T.Group(),{radius}=ground,maps=ground_.floorMaps(ground)
  root.name='crucible';far.name='harbour';root.add(far)
  const gale={value:new T.Vector2()}
  const u={ring:{value:radius},heat:{value:0},alarm:{value:0},time:{value:0},grit:{value:gritMap()},stencil:{value:ground_.stencilMap()},
    past:{value:maps.past},lay:{value:maps.lay},span:{value:ground_.SPAN},
    home:{value:1}}                                                // which end is teal: 1 east, -1 west
  const steel=steelMaterial(u),o=new T.Object3D()
  // What never moves casts its shadow into the map that is drawn once.
  const solid=(mesh,{still=true,shadow=true,into=root}={})=>{mesh.userData.still=still;mesh.castShadow=shadow;mesh.receiveShadow=true;into.add(mesh);return mesh}
  const one=(geometry,at=[0,0,0],yaw=0,more)=>{const m=new T.Mesh(geometry,steel);m.position.set(...at);m.rotation.y=yaw;return solid(m,more)}
  // One mesh for each run of neighbours around the ring, so that what lies behind the camera is skipped.
  const around=(geometry,slots,run=4,more)=>{
    const runs=[];for(const i of slots.toSorted((a,b)=>a-b))runs.at(-1)?.length<run&&runs.at(-1).at(-1)===i-1?runs.at(-1).push(i):runs.push([i])
    for(const list of runs){
      const mesh=new T.InstancedMesh(geometry,steel,list.length)
      list.forEach((i,k)=>{o.rotation.set(0,i*SLOT,0);o.updateMatrix();mesh.setMatrixAt(k,o.matrix)})
      mesh.computeBoundingSphere();solid(mesh,more)
    }
  }
  // ---- what stands around the floor ----
  around(stadium.piece('wall'),WALLS,8);around(stadium.piece('frames'),BAYS,8);around(stadium.piece('stand'),BAYS);around(stadium.piece('roof'),BAYS)
  around(stadium.piece('rib'),[11,17,35,47],1);around(stadium.piece('cheek'),[1.5,10.5,13.5,16.5,31.5,34.5,37.5,46.5],1)
  around(gates.piece('tower'),GATES,1)
  const mast=cranes.piece('mast');for(const a of cranes.MASTS)one(mast,[0,0,0],a)
  one(cranes.piece('portal'),[0,0,-146]);cranes.CRANES.forEach(({at:[x,z]},i)=>one(cranes.piece(i?'shaftS':'shaftN'),[x,0,z]))
  one(harbour.piece('quay'),[0,0,0],0,{shadow:false})
  for(const name of ['docks','hills'])one(harbour.piece(name),[0,0,0],0,{shadow:false,into:far})
  far.add(sea(u.time))

  // ---- the floor, its doors and its lifts ----
  const floor=solid(new T.Mesh(ground_.floorShape(ground),floorMaterial(u,ground_.floorLook)),{shadow:false});floor.renderOrder=1
  const leaves=[gates.piece('leafE'),gates.piece('leafW')],doors=DOORS.map(slot=>{
    const group=new T.Group();group.rotation.y=slot*SLOT;root.add(group)
    return leaves.map(g=>one(g,[0,0,gates.DOOR.at],0,{still:false,into:group}))
  })
  const pit=ground_.piece('pit'),plate=ground_.piece('lift'),plates=ground.corners.map(({at:[x,z]})=>{one(pit,[x,0,z],0,{shadow:false});return one(plate,[x,0,z],0,{still:false,shadow:false})})
  const gate=(i,open)=>doors[i].forEach((leaf,k)=>{leaf.position.x=(k?-1:1)*min(1,max(0,open))*gates.DOOR.run})
  const lift=(i,depth)=>{plates[i].position.y=-min(14,max(0,depth))}

  // ---- cover. Until the breakable kinds stand here, some borrow another drawing, stretched ----
  const LIKE={silo:['pylon',[1.35,25/15,2.1]],rampart:['bulwark',[20/11,9.4/6.4,5/4]],dome:['dome',[9/7,8.4/7,9/7]]}
  const casts={},drawing=id=>casts[id]??=cast(id)
  const cover=ground.stages.map((stage,n)=>{
    const group=new T.Group();group.visible=n===0;root.add(group)
    for(const kind of new Set(stage.solids.map(s=>s.kind))){
      const list=stage.solids.filter(s=>s.kind===kind),mesh=new T.InstancedMesh(drawing(LIKE[kind]?.[0]??kind),steel,list.length)
      list.forEach((s,i)=>{o.position.set(s.at[0],0,s.at[1]);o.rotation.set(0,s.yaw||0,0);o.scale.set(...LIKE[kind]?.[1]??[1,1,1]);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)})
      o.position.set(0,0,0);o.scale.setScalar(1);mesh.computeBoundingSphere();solid(mesh,{still:false,into:group})
    }
    return group
  })

  // ---- what lives ----
  const put=mesh=>{root.add(mesh);return mesh}
  const people=crowd({bays:BAYS,put,home:u.home}),words=signs({bays:BAYS,put}),cloth=flags({bays:BAYS,put,home:u.home}),cars=fleet({steel,root}),birds=gulls({put}),above=sky({root,far,software})
  const flames=put(fire({grit:u.grit,ring:u.ring,heat:u.heat,time:u.time,gale}))
  const ember=heart({grit:u.grit,time:u.time});root.add(ember.root)
  const ship=heli({steel,root}),watch=new T.Vector3()
  const glow=new T.PointLight(0xffa055,900,42,2);root.add(glow)
  const {light,weather}=above

  let seen=null,forced=0,drawn=0,stage=0,mood=.3,thrill=0,warmth=0
  const noises=[
    ...cranes.CRANES.map(({at:[x,z],deck},i)=>({id:'crane'+i,kind:'crane',at:[x,deck,z],level:0})),
    {id:'core',kind:'core',at:[0,4,0],level:.4},{id:'rain',kind:'rain',at:[0,20,0],level:0},{id:'flag',kind:'flag',at:[0,70,150],level:.2},
    ...GATES.map((i,k)=>({id:'screen'+k,kind:'screen',at:[sin(i*SLOT)*130,34,cos(i*SLOT)*130],level:.3})),{id:'heli',kind:'heli',at:[0,50,-120],level:.8},{id:'pump',kind:'pump',at:[60,5,-150],level:.3},...VENTS
  ]
  const by=Object.fromEntries(noises.map(n=>[n.id,n]))
  const place={
    root,far,light,weather,moods:MOODS,cranes:cars.list,noises,birds,crowd:{at:[[0,18,141],[0,44,172]],mood},gate,lift,
    get sunk(){return stage===2},                                 // the reactor is gone from the middle
    // Show the cover and the weather of a round, 1 to 3, at once.
    show(n){forced=n;above.go(n);pick(n-1)},
    // The breakable cover draws every piece itself once it stands here.
    get cover(){return cover},
    // Something happened in the fight. The stands answer, louder the bigger it was.
    event(e,match){
      const f=match.battle.fighters[e.who],at=f?.drive?.pos,where=e.at??at,shout=(loud,p=at)=>{if(p)people.cheer(p.x,p.z,loud);thrill=min(1.2,thrill+loud*.5)}
      const bang=BANG[e.type];if(bang&&where)birds.scare(where.x??where[0],where.z??where[2]??where[1],bang)
      if(e.type==='down'){shout(1.3);words.shout((f?.name??'')+' IS DOWN','#fff1dc','#5a1006',6);for(const c of cars.list)c.kick(.012)}
      else if(e.type==='zone'||e.type==='lost'||e.type==='shed')shout(.7)
      else if(e.type==='hit'&&e.damage>0)thrill=min(1.2,thrill+min(.12,e.damage*.0016))
      else if(e.type==='rack'&&e.stage==='siren'){shout(.55,{x:e.at[0],z:e.at[1]});words.shout('GUN DROP','#1b1204','#e2901e',5)}
      else if(e.type==='phase'){
        if(e.phase==='fight'){shout(.9,{x:0,z:0});words.shout(match.rounds>1?'ROUND '+match.round:'FIGHT','#10181c','#cfe3ea',3)}
        if(e.phase==='overtime')words.shout('THE RING IS CLOSING','#fff1dc','#8a1c06',8)
        if(e.phase==='break')words.shout('CREWS TO THE CORNERS','#d8f2ff','#06222e',8)
        if(e.phase==='over')shout(1.4,{x:0,z:0})
      }
    },
    update,dispose
  }
  gate(0,0);above.go(1)

  function pick(n){if(n===stage||!cover[n])return;stage=n;cover.forEach((g,i)=>g.visible=i===n)}
  // `dt` is time on the clock on the wall, `world` the time that has passed in the fight.
  function update(dt,match,world=dt){
    const {phase,clock,battle,round}=match,many=match.rounds>1,closing=phase==='overtime',last=phase==='fight'&&clock<10
    if(match!==seen){
      seen=match;u.heat.value=u.alarm.value=people.uniforms.rainy.value=thrill=0;if(!forced){above.go(round);pick(round-1)}
      warmth=stage===2?1:0;u.home.value=(match.corners[0]?.at[0]??1)<0?-1:1
    }
    // A match with rounds brings its weather with the round. Any other goes through all three on its way to the end.
    if(!forced){
      const n=many?round:closing?3:phase==='fight'&&clock<match.rules.limit[match.mode]*.45?2:0
      if(n)above.go(n,many?17:n===3?6:22)
      pick(round-1)
    }
    u.time.value=(u.time.value+world)%3600;u.ring.value=match.ring
    // The wall of heat rises in two seconds and dies down when the fight is decided.
    u.heat.value=min(1,max(0,u.heat.value+(closing?world/2:-world/2.4)))
    // What only comes later is drawn in the first pictures too, unseen, so that nothing has to be made in a fight.
    const warm=drawn++<4
    flames.visible=warm||u.heat.value>0
    const beat=closing?.86+.14*sin(u.time.value*4):last?.85+.15*cos(clock*2*PI):0
    u.alarm.value+=(beat-u.alarm.value)*min(1,dt*(last?14:4))
    above.update(world,world,warm);gale.value.set(weather.wind[0],weather.wind[1])
    // The reactor glows through the seams of its dome. In the last round it has sunk, and the iris over it lights the middle.
    warmth+=((stage===2?1:0)-warmth)*min(1,world*.6);if(forced)warmth=stage===2?1:0
    ember.set(warmth,warm);glow.position.y=4-7*warmth;glow.distance=42+26*warmth
    glow.intensity=(700+1500*warmth)*(1+.12*sin(u.time.value*5.1)+.08*sin(u.time.value*11.7))
    // The noise of the stands swells quickly and dies away slowly.
    thrill=max(0,thrill-dt*.16*(1+thrill));mood=min(1.15,(phase==='ready'?.34:phase==='over'?.95:closing?.62:.3)+thrill*.75);place.crowd.mood=mood
    people.update(world,mood);people.uniforms.phones.value=above.mood.phones;people.uniforms.rainy.value=weather.wet>.3&&weather.rain>.1?1:people.uniforms.rainy.value*(weather.rain>.05?1:.999)
    people.uniforms.spill.value.fromArray(above.mood.spill)
    cloth.update(world,weather.wind,mood);words.update(dt,match,u.time.value)
    cars.update(world,battle.racks,weather.wind);birds.update(world,weather.wind,weather.rain)
    // The camera ship looks between the fighters, at the winner once it is over.
    let n=0;watch.set(0,0,0)
    for(const f of battle.fighters)if(f.alive){watch.add(f.drive.pos);n++}
    if(n)watch.divideScalar(n);watch.y+=6
    ship.update(world,{target:watch,wind:weather.wind,power:above.mood.floods*3.4})
    if(ship.light.power>0)light.floods.push(ship.light)
    by.heli.at[0]=ship.ship.position.x;by.heli.at[1]=ship.ship.position.y;by.heli.at[2]=ship.ship.position.z
    by.crane0.level=cars.list[0].level;by.crane1.level=cars.list[1].level;by.rain.level=weather.rain;by.flag.level=min(1,Math.hypot(...weather.wind)/16)
  }
  function dispose(){
    root.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()})
    for(const {value} of [...Object.values(u),people.uniforms.people])value?.dispose?.()
    root.removeFromParent()
  }
  return place
}
// Water out to the horizon. Long swells and short waves, as slopes.
function sea(time){
  const g=new T.PlaneGeometry(9000,4300).rotateX(-PI/2),m=new T.MeshStandardMaterial({color:0x0a1417,roughness:.16,metalness:0})
  m.onBeforeCompile=s=>{
    s.uniforms.time=time
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 spot;uniform float time;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      float away=length(vViewPosition);vec2 p=spot.xz,s=vec2(0.);
      for(int i=0;i<6;i++){float k=float(i),a=1.9+sin(k*2.4)*1.1,l=.05*pow(2.05,k);vec2 d=vec2(cos(a),sin(a));s+=d*cos(dot(p,d)*l+time*sqrt(9.8*l)+k*3.)*.055*(1.-smoothstep(.3,1.5,l*fwidth(p.y)*.5));}
      normal=normalize(normal+mat3(viewMatrix)*vec3(s.x,0.,s.y));`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.1,.34,smoothstep(100.,1600.,length(vViewPosition)));')
  }
  const mesh=new T.Mesh(g,m);mesh.position.set(0,harbour.SEA,-196-2140)
  return mesh
}
// The stands feel the fight through this layer, and the vents blow off their steam.
export const audience=({place,fx})=>{const steam=vents({place,fx});return {event(e,match){place.event(e,match)},update(world){steam.update(world)}}}
