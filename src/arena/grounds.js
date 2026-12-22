// Arena floor plans. Plain data: the battle collides with `solids`, the pilots steer around
// them and scenery.js draws them. Field reference for solids: src/combat/README.md
// `kind` picks the drawing. Angles are measured from +Z towards +X.
const TAU=Math.PI*2
export const around=(angle,r)=>[Math.sin(angle)*r,Math.cos(angle)*r]
const ring=(count,r,turn,make)=>Array.from({length:count},(_,i)=>{
  const a=(i/count+turn)*TAU
  return {at:around(a,r),yaw:a,...make(i)}
})

const crucible={
  id:'crucible',name:'The Crucible',radius:79,
  solids:[
    {kind:'dome',at:[0,0],r:7,height:7},
    ...ring(6,28,0,i=>i%2?{kind:'bulwark',size:[11,6.4,4]}:{kind:'pylon',size:[8,15,5]}),
    ...ring(6,52,1/12,i=>i%2?{kind:'barrier',size:[15,5,3.4]}:{kind:'pylon',size:[8,15,5]})
  ]
}
export const grounds=[crucible]

// Starting places, facing the middle. A duel starts closer than a brawl. Teams get one half each.
export function stations(ground,teams){
  const count=teams.length,sides=[...new Set(teams)]
  const face=(a,r)=>({at:around(a,r),yaw:a+Math.PI})
  if(count===2)return [face(TAU/12,44),face(TAU*7/12,44)]
  if(sides.length===count)return teams.map((_,i)=>face(TAU*(i/count+1/24),ground.radius-15))
  const seen={}
  return teams.map(team=>{
    const side=sides.indexOf(team),size=teams.filter(t=>t===team).length,i=seen[team]=(seen[team]??-1)+1
    const width=Math.min(.8/sides.length,.075*(size-1))
    return face(TAU*(side/sides.length+1/12)+TAU*width*(size>1?i/(size-1)-.5:0),ground.radius-15)
  })
}
