// Arena floor plans. Plain data: the battle collides with `solids`, the pilots steer around
// them and the scenery draws them. Field reference for solids: src/combat/README.md
// `kind` picks the drawing. Angles are measured from +Z towards +X.
//
// The Crucible is a mirror image left and right (X), because a duel starts at its left and right
// ends. North (+Z) are the Stacks: tall steel, narrow lanes, no long shots. South (-Z) is the Range:
// low walls and lanes of 100 m. Each round raises and sinks some of the cover, see `stages`.
const TAU=Math.PI*2,D=Math.PI/180
export const around=(angle,r)=>[Math.sin(angle)*r,Math.cos(angle)*r]

// The kinds of cover.
export const COVER={
  dome:{r:9,height:8.4,material:'steel'},
  silo:{r:5.6,height:25,material:'steel'},
  pylon:{size:[8,15,5],material:'steel'},
  rampart:{size:[20,9.4,5],material:'concrete'},
  bulwark:{size:[11,6.4,4],material:'steel'},
  barrier:{size:[15,5,3.4],material:'concrete'}
}
// name, kind, x, z, yaw in degrees, the rounds it stands in. A piece off the middle line stands there twice.
const PLAN=[
  ['core','dome',0,0,0,'12'],
  // Both ends: something to step out from behind, on the way to everything else.
  ['door','bulwark',62,0,90,'123'],
  ['wing','barrier',38,-13,58,'13'],
  ['flank','bulwark',37,14,-55,'2'],
  // The Stacks.
  ['silo','silo',50,56,0,'123'],
  ['inner','pylon',25,45,18,'13'],
  ['spine','pylon',13,69,0,'1'],
  ['outer','pylon',38,88,-24,'12'],
  ['guard','pylon',80,38,64,'12'],
  ['nook','rampart',74,70,46,'1'],
  ['hall','rampart',27,60,90,'2'],
  // The Range.
  ['ridge','rampart',0,-66,0,'1'],
  ['step','barrier',28,-46,-12,'1'],
  ['bank','barrier',54,-50,24,'13'],
  ['far','barrier',34,-90,-20,'1'],
  ['post','pylon',72,-68,-46,'12'],
  ['lee','bulwark',84,-36,66,'1'],
  ['mast','pylon',22,-52,12,'2'],
  ['yard','bulwark',50,-28,40,'2'],
  ['dyke','rampart',46,-74,-32,'2'],
  // The last round is fought in the middle, where the ring closes and the reactor has sunk away.
  ['fang','bulwark',26,-40,-30,'3']
]
const NAMES=['steel','storm','fire']
const pieces=PLAN.flatMap(([name,kind,x,z,yaw,rounds])=>(x?[1,-1]:[1]).map(side=>({
  id:name+(x?side>0?'E':'W':''),kind,at:[x*side,z],yaw:yaw*side*D,rounds,...COVER[kind]
})))

const crucible={
  radius:116,
  // Every piece that ever stands here, and the plan of each round. A match without rounds stays in the first.
  pieces,
  stages:NAMES.map((name,i)=>({name,radius:116,solids:pieces.filter(p=>p.rounds.includes(i+1))})),
  get solids(){return this.stages[0].solids},
  // The armoured wall: its inner face, how high the steel and the glass on it reach, and the bearings without glass.
  wall:{r:124,height:9,glass:15,open:[125,235]},
  // The two ends, facing each other over the reactor. Crews work here between the rounds.
  corners:[{at:[88,0],yaw:-TAU/4},{at:[-88,0],yaw:TAU/4}],
  // The doors behind the corners, where the mechs walk in. A clear lane leads from each to its corner.
  gates:[{at:[124,0],yaw:-TAU/4},{at:[-124,0],yaw:TAU/4}],
  // Where the cranes set gun racks down: one in the Stacks, one on the Range. The middle is for the last round.
  pads:[{at:[0,34],yaw:0},{at:[0,-34],yaw:TAU/2}],
  prize:{at:[0,0],yaw:0}
}
export const grounds=[crucible]

// Starting places, facing the middle. A duel starts in the corners. Teams get one half each.
export function stations(ground,teams){
  const count=teams.length,sides=[...new Set(teams)],taken=[]
  if(count===2)return ground.corners.map(c=>({at:[...c.at],yaw:c.yaw}))
  // The free spot closest to where it should be, along the edge first and inwards after that.
  const place=a=>{
    for(let k=0;k<400;k++){
      const step=Math.ceil(k%40/2)*(k%2?1:-1),r=ground.radius-11-Math.floor(k/40)*3,b=a+step*.02,at=around(b,r)
      if(taken.some(p=>Math.hypot(p[0]-at[0],p[1]-at[1])<13)||ground.solids.some(s=>Math.hypot(s.at[0]-at[0],s.at[1]-at[1])<7+(s.r??Math.hypot(s.size[0],s.size[2])/2)))continue
      taken.push(at)
      return {at,yaw:b+Math.PI}
    }
    throw Error('No room for '+count+' mechs')
  }
  if(sides.length===count)return teams.map((_,i)=>place(TAU*(i/count+1/4)))
  const seen={}
  return teams.map(team=>{
    const side=sides.indexOf(team),size=teams.filter(t=>t===team).length,i=seen[team]=(seen[team]??-1)+1
    const width=Math.min(.8/sides.length,.055*(size-1))
    return place(TAU*(side/sides.length+1/4)+TAU*width*(size>1?i/(size-1)-.5:0))
  })
}
