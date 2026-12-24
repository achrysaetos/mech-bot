// The frame between a big item and a back that is not made for it: four tubes and a shoe. `foot` is where the shoe sits
// on each class, up and ahead of the seat, in metres of the mech. An item that lies on its own has none.
import {far} from '../../arsenal/gunsmith.js'
export function bracket(f,foot){
  const at=foot[f.kit.mech.id]
  if(!at)return
  const [y,z]=at.map(n=>n/f.grow),lite=far(f)
  for(const s of [-1,1])for(const up of lite?[.3]:[.45,-.25])f.link('steel/mid',[s*.36,up,-.06],[s*.3,y,z],lite?.12:.085,.012,16)
  f.hull('cast/frame','y',[[y-.24,0,z,.9,.42,.08],[y+.2,0,z,.78,.34,.08]],.02)
  if(!lite)for(const s of [-1,1])f.disk('steel/mid',[s*.4,y+.02,z],'x',.13,.12,.02,20)
}
