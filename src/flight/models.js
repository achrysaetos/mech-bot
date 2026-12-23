import * as T from 'three'
export const MODELS={dart:{length:1.3,radius:.06},petal:{length:.8,radius:.16},ap:{length:1.1,radius:.13},he:{length:1.3,radius:.2},cannon:{length:.5,radius:.07},bomb:{length:1,radius:.16},missile:{length:2,radius:.15},rocket:{length:1.9,radius:.13},micro:{length:1.1,radius:.07},siege:{length:4.5,radius:.28},cap:{length:.05,radius:.2}}
export const forge=n=>new T.CylinderGeometry(MODELS[n].radius*.6,MODELS[n].radius,MODELS[n].length,16).rotateX(Math.PI/2)
export const material=()=>new T.MeshStandardMaterial({color:0x777770,metalness:.4,roughness:.5})
