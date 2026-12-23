// The hangar as a place. Block-out: replaced by the finished one.
import * as T from 'three'
import {BERTHS, DOOR, HALL, beside} from './plan.js'
import {berths} from './berth.js'
import {gunWall} from './wall.js'
import {props} from './props.js'

export function hangar({software=false}={}){
  const root=new T.Group(),air=new T.Group();root.name='hangar'
  const grey=new T.MeshStandardMaterial({color:0x2c3136,roughness:.7,metalness:.2}),dark=new T.MeshStandardMaterial({color:0x14171a,roughness:.8,metalness:.3})
  const box=(m,x,y,z,w,h,d,yaw=0)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.rotation.y=yaw;b.castShadow=b.receiveShadow=true;b.userData.still=true;root.add(b);return b}
  const [x0,x1]=HALL.x,[z0,z1]=HALL.z,W=x1-x0,L=z1-z0,H=HALL.height,cz=(z0+z1)/2
  box(grey,0,-.25,cz,W,.5,L);box(dark,0,H+.25,cz,W,.5,L);box(grey,x0-.25,H/2,cz,.5,H,L);box(grey,x1+.25,H/2,cz,.5,H,L);box(grey,0,H/2,z1+.25,W,H,.5)
  for(const s of [-1,1])box(grey,s*(W/4+DOOR.width/4),H/2,z0,W/2-DOOR.width/2,H,1)
  box(grey,0,(H+DOOR.height)/2,z0,DOOR.width,H-DOOR.height,1)
  const leaf=box(dark,0,DOOR.height/2,z0,DOOR.width,DOOR.height,.8)
  const dim=n=>new T.Color(n),light={
    key:{at:[0,25,-52],to:[0,0,-6],dir:[0,.4,-1],color:dim(0xcfe0ff),power:900,angle:.62},
    sky:{color:dim(0x6f86a0),ground:dim(0x1c1a18),power:.35},
    haze:{color:dim(0x1b242c),density:.012},
    floods:BERTHS.map(b=>({at:beside(b,1.5,21,13),to:beside(b,0,6,0),color:dim(0xfff0dc),power:0,angle:.5,shaft:true}))
  }
  const moods={idle:[0xfff0dc,520],you:[0xffdcae,900],foe:[0xff8a62,620],off:[0xfff0dc,0]},now=BERTHS.map(()=>({power:0,want:0,tint:dim(0xfff0dc)}))
  const docks=berths(root),guns=gunWall(root),loose=props(root,{software})
  let open=0,want=0
  return {root,air,light,slots:guns.slots,background:dim(0x05070a),fog:new T.Fog(0x141b21,20,150),blocks:[...docks.blocks,...guns.blocks,...loose.blocks],
    // mood: 'off', 'idle', 'you' or 'foe'
    berth(i,mood){const [c,p]=moods[mood];now[i].want=p;now[i].tint.set(c);docks.set(i,mood)},
    door(to){want=to},
    seat:guns.seat,
    // eye is where the camera is, phase is the phase of garage.js.
    update(dt,{eye,phase}={}){
      docks.update(dt);guns.update(dt);loose.update(dt)
      open+=(want-open)*Math.min(1,dt*1.5);leaf.position.y=DOOR.height*(.5+open)
      now.forEach((n,i)=>{n.power+=(n.want-n.power)*Math.min(1,dt*5);const f=light.floods[i];f.power=n.power;f.color.lerp(n.tint,Math.min(1,dt*4))})
    }}
}
