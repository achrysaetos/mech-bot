import {Color, PerspectiveCamera, Vector3} from 'three'
import {mechs} from 'mechs'
import {MechView} from './mech/view.js'
import {Wake} from './mech/wake.js'
import {Drive, TIMESTEP} from './mech/drive.js'
import {sequence} from './mech/demo.js'
import {deck} from './deck.js'

// Hooks for tools/test.mjs and tools/crowd.mjs. The page adds them only for ?test.
export function inspector({r,scene,pipeline,view,shots,setLook,render,camera}){
  const {settings}=pipeline
  let light=null
  function inspectModel({yaw,pitch,span,target,mode='final',light:pale=false,ao=1,bloom=.32,cutout=false,shadow=true,shot='main',fight=false,pose=null,support}){
    const [a,p,height,t,width]=shots[shot],h=Math.max(height,width/camera.aspect)
    if(fight&&!light){light=new MechView(view.mech);pipeline.adopt(light);scene.add(light.root)}
    if(light)light.root.visible=fight
    view.root.visible=!fight
    const shown=fight?light:view
    shown.restore()
    if(support)shown.equip(support)
    if(pose){
      // {input,seconds} drives the mech first. {cues} sets attack signals, such as strike.blade.
      const drive=new Drive(view.mech)
      for(let i=0;i<(pose.seconds||0)/TIMESTEP;i++){drive.step(pose.input||{});drive.pose()}
      Object.assign(drive.cues,pose.cues);/*STANDIN*/if(pose.feet)for(const l of drive.legs){const g=pose.feet[l.id];l.sole.set(...g.at);l.footYaw=g.yaw};drive.pose();shown.apply(drive,{world:false})
    }
    r.shadowMap.needsUpdate=true
    setLook(yaw??a,pitch??p,span??h,target??t)
    Object.assign(settings,{mode,light:pale,occlusion:ao,bloom,shadow,cutout})
    return {...render(),pos:camera.position.toArray(),width:r.domElement.width,height:r.domElement.height}
  }
  // A ring of `count` mechs in the hall, all moving, drawn `frames` times to measure the cost.
  function crowd({count=6,frames=10,ids=mechs.map(m=>m.id),ring=Math.max(16,count*2.6),distance=30+2*ring,yaw=30,pitch=20,ao=1,time=1.4}){
    const room=deck(scene),cast=Array.from({length:count},(_,i)=>{
      const mech=mechs.find(m=>m.id===ids[i%ids.length]),a=i/count*2*Math.PI,at=[Math.sin(a)*ring,Math.cos(a)*ring]
      const it={drive:new Drive(mech),view:new MechView(mech,{detail:'crowd'}),wake:new Wake(mech),phase:i*.7}
      it.drive.reset({at,yaw:a+Math.PI});pipeline.adopt(it.view);scene.add(it.view.root,it.wake.root)
      return it
    })
    view.root.visible=false
    pipeline.pilot(true);pipeline.shadow(new Vector3(),26,90)
    scene.background=new Color(0x566576);scene.fog=room.fog
    Object.assign(settings,{mode:'final',light:false,occlusion:ao,bloom:.37,shadow:true,cutout:false})
    const advance=ticks=>{for(let k=0;k<ticks;k++)for(const c of cast)c.drive.step(sequence((c.drive.time+c.phase)%12))}
    advance(Math.round(time/TIMESTEP))
    render()
    const eye=new PerspectiveCamera(36,camera.aspect,1,240),y=yaw*Math.PI/180,p=pitch*Math.PI/180
    eye.position.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(distance);eye.position.y+=5
    eye.lookAt(0,5,0)
    const pixel=new Uint8Array(4),gl=r.getContext()
    const spent={move:0,pose:0,draw:0};let stats
    for(let i=0;i<frames;i++){
      const t0=performance.now();advance(2)
      const t1=performance.now()
      for(const c of cast){c.drive.pose();c.view.apply(c.drive);c.wake.update(c.drive)}
      const t2=performance.now()
      r.shadowMap.needsUpdate=true
      stats=pipeline.draw(eye,room.root);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      spent.move+=t1-t0;spent.pose+=t2-t1;spent.draw+=performance.now()-t2
    }
    for(const k in spent)spent[k]=+(spent[k]/frames).toFixed(2)
    return {count,...stats,...spent,stands:cast.map(c=>c.view.stats.triangles)}
  }
  return {inspectModel,crowd}
}
