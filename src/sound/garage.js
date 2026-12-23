// The title and the service hall. The person walks among machines that sleep, so the place is close, dark and quiet.
// Events: window.dispatchEvent(new CustomEvent('garage',{detail:{type,...}})), see src/garage/.
// `still` ends what a fight left behind: a paused one keeps its engines and its slow motion.
export function garage({bank,settle,mixer,still}){
  const beds=[],self={beds,open:false,wake(){if(self.open&&!beds.length)hum(true)}}
  const hum=on=>{
    for(const l of beds.splice(0))l.end(.4)
    if(on)for(const [name,gain] of [['place.hall',0],['place.wind',-14]]){const l=mixer()?.hold(name);l?.set({gain,time:.8});if(l)beds.push(l)}
  }
  const play=(name,o)=>mixer()?.play(name,o),MOMENTS={
    async enter(){self.open=true;still();settle();await bank.fill([]);if(self.open)hum(true)},
    leave(){self.open=false;hum(false);settle()},
    // The ear is where the person stands. Which way they look is not told, so nothing is left or right.
    step({at}){const m=mixer();if(m&&at){m.listen({x:at[0],y:1.7,z:at[2]},0);m.side={x:0,z:0}}play('ui.foot',{rate:.94+Math.random()*.12})},
    near:({mech})=>{play('ui.near');play(mech+'.creak',{when:.5,gain:-8})},
    lamp:({at})=>play('place.lamp',{at,gain:-4}),
    stomp:({at,mass=1})=>play((mass>1.2?'thunderhead':'kestrel')+'.step',{at,gain:-3,near:true}),
    fit:({what})=>play(what==='gun'||what==='call'?'aid.claws':'place.hoist',{gain:-6}),
    launch:()=>{play('place.siren',{gain:-6});play('place.gate',{when:.5})},
    prize:()=>{play('aid.claws',{gain:-2,when:3.4});play('place.hoist')},
    power:({mech,on})=>play(mech+(on?'.wake':'.dead'),{gain:-4}),
    servo:({mech,speed=1})=>play(mech+'.creak',{gain:-10+3*Math.min(2,speed),rate:.9+.15*Math.min(2,speed)}),
    ui:({kind})=>play({move:'ui.move',pick:'ui.pick',back:'ui.back'}[kind])
  }
  addEventListener('garage',({detail})=>MOMENTS[detail?.type]?.(detail))
  return self
}
