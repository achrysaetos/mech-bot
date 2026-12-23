// The shield, in four pieces that all share one frame: +z is the way it faces, +y is up and the
// bearing on the forearm is at [PIVOT,0,0]. At rest the leaves and the skirt sit behind the slab.
export const PIVOT=.2,SHOE=-.35
// How far each piece travels in the stance: leaves outwards, skirt down, the whole slab towards -x.
export const LEAF=.86,SKIRT=1.7,SLIDE=1.25
// Turns with the bearing and carries the shoe that the rail of the slab runs on.
export function mount(f){
  f.disk('bronze',[PIVOT,0,-.02],'z',.4,.2);f.pad('dark',[(PIVOT+SHOE)/2,0,.13],1.1,.5,.14);f.pad('nickel',[SHOE,0,.24],.4,.56,.1)
}
export function slab(f){
  f.hull('armor','z',[[.62,0,0,0,0,[[-.95,-3.4],[-.6,-3.75],[.6,-3.75],[.95,-3.4],[.95,1.0],[.5,1.5],[-.5,1.5],[-.95,1.0]]],[.95,0,0,0,0,[[-.75,-3.2],[-.5,-3.55],[.5,-3.55],[.75,-3.2],[.75,.9],[.4,1.3],[-.4,1.3],[-.75,.9]]]],.02)
  f.pad('dark',[.2,0,.29],1.5,.62,.1,.1);f.pad('dark',[0,-1,.46],.1,3,.36,.02)
}
// Drawn for the +x side.
export function leaf(f){f.pad('mid',[.5,-1.05,.42],.84,4.7,.12,.1)}
export function skirt(f){f.pad('frame',[0,-3.1,.55],1.6,1.9,.09,.1);for(const s of [-1,1])f.link('chrome',[s*.5,-1,.55],[s*.5,-4.0,.55],.045)}
