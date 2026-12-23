// Until src/arsenal lands: turns a gun and a coupling into the parts, joints, mounts, zones and weapons of a blueprint, and
// draws a plain plate with four claws. biped() will do this from the fields `gun` and `coupling`.
export function carry(gun,coupling){
  const {joint,at,turn,feed,grip}=coupling,id=p=>gun.id+'.'+p,fit={feed,grip}
  const own=t=>Object.fromEntries(Object.entries(t||{}).map(([axis,by])=>[axis,Object.fromEntries(Object.entries(by).map(([k,v])=>[k+'.'+gun.id,v]))]))
  const root={joint,at,turn},hang=p=>gun.joints[p.joint]?{joint:id(p.joint),turn}:root
  const parts=Object.fromEntries(Object.entries(gun.parts).map(([name,p])=>[id(name),{...hang(p),zone:gun.id,draw:f=>p.draw(p.joint?f.at(gun.joints[p.joint].at.map(n=>-n)):f,fit),
    hit:p.joint?p.hit.map(h=>shift(h,gun.joints[p.joint].at)):p.hit}]))
  return {
    parts:{coupler:{...root,draw:coupler},...parts},
    joints:Object.fromEntries(Object.entries(gun.joints).map(([name,j])=>[id(name),{part:'coupler',at:j.at,move:own(j.move),turn:own(j.turn)}])),
    mounts:{[gun.id]:gun.joints.barrel?{part:id('barrel'),at:less(gun.muzzle,gun.joints.barrel.at)}:{part:id('body'),at:gun.muzzle}},
    zones:{[gun.id]:{hp:gun.hp,sheds:true}},
    weapons:{[gun.id]:{name:gun.name,slot:gun.slot,mount:gun.id,impulse:gun.kick,...gun.weapon}}
  }
}
const less=(a,b)=>a.map((n,i)=>n-b[i])
const shift=(h,o)=>h.box?{box:[less(h.box[0],o),h.box[1]]}:{...h,capsule:h.capsule.map(p=>less(p,o))}
function coupler(f){
  f.hull('graphite','x',[[0,0,0,.9,.7,.08],[.16,0,0,.9,.7,.08]],.012)
  for(const y of [-1,1])for(const z of [-.28,.28])f.at([0,y*.42,z]).plate('mid','z',[[-.18,-y*.1],[-.18,y*.04],[-.1,y*.08],[.16,y*.08],[.16,-y*.02],[-.04,-y*.02],[-.1,-y*.1]].sort(()=>0),-.09,.09,.012)
}
