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
export const PITCH=20                            // from one berth to the next, along the aisle
// The gun wall closes the +z end and looks down the hall. Slots hold one gun each, muzzle to the left.
// `at` is the middle of the gun. The wall is as thick as z 24.4 to 26.
export const WALL={z:24.4,slots:[0,1,2,3,4,5,6,7].map(i=>({at:[(i%4-1.5)*8.6,i<4?9.2:4.4,23.4]}))}
export const START={at:[2.6,17],look:[-1.5,5.2,-30]}
// Where you may walk, before the things that stand in the way.
export const FLOOR={x:[-23,23],z:[-57,22.5]}
export const berthOf=(mechs,id)=>BERTHS[mechs.findIndex(m=>m.id===id)]
// A point in the frame of a berth: `ahead` of the mech, `side` to its left, `up` from the floor.
export const beside=({at,yaw},side,up,ahead)=>[at[0]+Math.sin(yaw)*ahead+Math.cos(yaw)*side,up,at[1]+Math.cos(yaw)*ahead-Math.sin(yaw)*side]
// Rectangles [x0,z0,x1,z1] that a person cannot walk through: feet and service towers of a berth.
const box=(b,side,ahead,w,d)=>{const [x,,z]=beside(b,side,0,ahead),turned=Math.abs(Math.sin(b.yaw))>.5,[u,v]=turned?[d,w]:[w,d];return [x-u/2,z-v/2,x+u/2,z+v/2]}
export const BLOCKS=BERTHS.flatMap(b=>[
  ...(b.n<6?[box(b,2,.4,3,4.6),box(b,-2,.4,3,4.6)]:[]),
  box(b,7.4,-2,2.6,7),box(b,-7.4,-2,2.6,7),box(b,0,-7.4,17.4,4)
])
// Keep a person of radius r outside the blocks and inside the floor. Slides along what it meets.
export function clear([x,z],r=.45,blocks=BLOCKS){
  for(let pass=0;pass<2;pass++)for(const [x0,z0,x1,z1] of blocks){
    const l=x-(x0-r),t=z-(z0-r),q=x1+r-x,b=z1+r-z,m=Math.min(l,t,q,b)
    if(m<=0)continue
    if(m===l)x=x0-r;else if(m===q)x=x1+r;else if(m===t)z=z0-r;else z=z1+r
  }
  return [Math.min(FLOOR.x[1]-r,Math.max(FLOOR.x[0]+r,x)),Math.min(FLOOR.z[1]-r,Math.max(FLOOR.z[0]+r,z))]
}
