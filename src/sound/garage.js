// The title and the service hall. The person walks among machines that sleep, so the place is close, dark and quiet.
// Events: window.dispatchEvent(new CustomEvent('garage',{detail:{type,...}})), see src/garage/.
export function garage({bank,settle,mixer}){
  const beds=[],self={open:false,wake(){if(self.open)hum(true)}}
  const hum=on=>{
    for(const l of beds.splice(0))l.end(.4)
    if(on)for(const [name,gain] of [['place.hall',0],['place.wind',-14]]){const l=mixer()?.hold(name);l?.set({gain,time:.8});if(l)beds.push(l)}
  }
  const play=(name,o)=>mixer()?.play(name,o),MOMENTS={
    async enter(){self.open=true;settle();await bank.fill([]);if(self.open)hum(true)},
    leave(){self.open=false;hum(false);settle()},
    step:()=>play('ui.foot',{rate:.94+Math.random()*.12}),
    near:()=>play('ui.near'),
    fit:({what})=>play(what==='gun'||what==='call'?'aid.claws':'place.hoist',{gain:-4}),
    launch:()=>{play('place.siren',{gain:-4});play('place.gate',{when:.5})},
    prize:()=>{play('aid.claws',{gain:-2});play('place.cheer',{when:.4,gain:-14})},
    ui:({kind})=>play({move:'ui.move',pick:'ui.pick',back:'ui.back'}[kind])
  }
  addEventListener('garage',({detail})=>MOMENTS[detail?.type]?.(detail))
  return self
}
