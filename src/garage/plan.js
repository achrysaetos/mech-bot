// The service hangar of the Crucible, as plain data in metres. The aisle runs along z. You come in at
// the +z end, the launch door to the arena is at the -z end. Three berths on the left, three on the right.
const R=Math.PI/2
export const EYE=1.72
export const HALL={x:[-25,25],z:[-60,26],height:27}
export const DOOR={at:[0,-60],width:24,height:19}
// A mech stands on `at` and faces the aisle. `n` is the number on its berth. The sixth berth is empty.
export const BERTHS=[
  {n:1,at:[-15,-4],yaw:R},{n:2,at:[15,-4],yaw:-R},
  {n:3,at:[-15,-24],yaw:R},{n:4,at:[15,-24],yaw:-R},
  {n:5,at:[-15,-44],yaw:R},{n:6,at:[15,-44],yaw:-R}
]
// Who stands where. A mech that is not listed here takes the next free berth.
const LINE=['kestrel','thunderhead','longreach','broadside','stiletto']
export const lineUp=mechs=>[...LINE.map(id=>mechs.find(m=>m.id===id)).filter(Boolean),...mechs.filter(m=>!LINE.includes(m.id))].slice(0,BERTHS.length)
export const PITCH=20                            // from one berth to the next, along the aisle
// The gun rack closes the +z end and looks down the hall. It is as thick as z 24.4 to 26, and the guns lie
// in front of it, muzzle to the right. `x,y` is the middle of a gun, `w` the room for it. A gun without a bay
// of its own takes the spare one. The hoist runs at height `rail`.
export const WALL={z:24.4,width:32,rail:18.6}
export const BAYS={
  breach:{x:10.4,y:4.3,w:9.6},cutter:{x:0,y:4.3,w:9.6},siege:{x:-10.4,y:4.3,w:9.6},
  rail:{x:6.6,y:8.5,w:16},pike:{x:-8.8,y:8.5,w:11},
  smgR:{x:10.4,y:12.6,w:9.6},autocannon:{x:0,y:12.6,w:9.6},spare:{x:-10.4,y:12.6,w:9.6}
}
export const START={at:[2.6,17],look:[-1.5,5.2,-30]}
// Where you may walk, before the things that stand in the way.
export const FLOOR={x:[-23,23],z:[-57,22.6]}
// A point in the frame of a berth: `ahead` of the mech, `side` to its left, `up` from the floor.
export const beside=({at,yaw},side,up,ahead)=>[at[0]+Math.sin(yaw)*ahead+Math.cos(yaw)*side,up,at[1]+Math.cos(yaw)*ahead-Math.sin(yaw)*side]
// Rectangles [x0,z0,x1,z1] that a person cannot walk through: feet and service towers of a berth.
const box=(b,side,ahead,w,d)=>{const [x,,z]=beside(b,side,0,ahead),turned=Math.abs(Math.sin(b.yaw))>.5,[u,v]=turned?[d,w]:[w,d];return [x-u/2,z-v/2,x+u/2,z+v/2]}
export const BLOCKS=BERTHS.flatMap(b=>[
  ...(b.n<6?[box(b,2,.4,3,4.6),box(b,-2,.4,3,4.6)]:[]),
  box(b,7.4,-2,2.6,7),box(b,-7.4,-2,2.6,7),box(b,0,-7.4,17.4,4)
])
// Keep a person of radius r outside the blocks and inside the floor. Slides along what it meets, and
// never leaves a block on a side where there is no floor.
export function clear([x,z],r=.45,blocks=BLOCKS){
  const [west,east]=[FLOOR.x[0]+r,FLOOR.x[1]-r],[north,south]=[FLOOR.z[0]+r,FLOOR.z[1]-r]
  x=Math.min(east,Math.max(west,x));z=Math.min(south,Math.max(north,z))
  for(let pass=0;pass<4;pass++)for(const [x0,z0,x1,z1] of blocks){
    const ways=[[x-(x0-r),x0-r,z],[x1+r-x,x1+r,z],[z-(z0-r),x,z0-r],[z1+r-z,x,z1+r]]
    if(ways.some(([d])=>d<=1e-9))continue
    const [best]=ways.filter(([,u,v])=>u>=west&&u<=east&&v>=north&&v<=south).sort((a,b)=>a[0]-b[0])
    if(best)[,x,z]=best
  }
  return [x,z]
}
