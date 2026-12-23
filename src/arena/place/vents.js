// The pumps under the floor blow off steam through six vents at the foot of the wall, and the reactor breathes
// while its dome is closed. The steam itself belongs to the effects: it takes the light of the place and the wind.
const {sin,cos,min,PI}=Math
const D=PI/180,WALL=[20,52,128,-20,-52,-128].map((a,i)=>({at:[sin(a*D)*121.6,.6,cos(a*D)*121.6],up:{x:-sin(a*D)*2.2,y:7,z:-cos(a*D)*2.2},wait:2+i*2.3,blow:0,push:0,id:'vent'+i}))
export const VENTS=WALL.map(({id,at})=>({id,kind:'vent',at,level:0}))
export function vents({place,fx}){
  const spots=WALL.map((w,i)=>({...w,noise:place.noises.find(n=>n.id===w.id),due:0})),crown={at:{x:0,y:7.6,z:0},up:{x:0,y:2.4,z:0},wait:3},out={x:0,y:0,z:0}
  return {update(dt){
    if(!dt)return
    const cold=.7+.5*place.weather.wet
    for(const s of spots){
      if(s.blow>0){
        // A burst starts hard and dies away.
        s.blow-=dt;s.push=min(1,s.push+dt*5)*(s.blow<.8?.6+.5*s.blow:1)
        if((s.due-=dt)<0){
          s.due=.16+Math.random()*.08
          out.x=s.up.x*s.push+(Math.random()-.5);out.y=s.up.y*s.push;out.z=s.up.z*s.push+(Math.random()-.5)
          fx.burst('steam',{x:s.at[0],y:s.at[1],z:s.at[2]},{size:(1.1+Math.random()*.7)*cold,v:out})
        }
        if(s.blow<=0)s.wait=7+Math.random()*16
      }else{s.push=0;if((s.wait-=dt)<0)s.blow=1.2+Math.random()*1.8}
      s.noise.level=s.push
    }
    if(!place.sunk&&(crown.wait-=dt)<0){crown.wait=.5+Math.random()*.5;fx.burst('steam',crown.at,{size:1.4*cold,v:crown.up})}
  }}
}
