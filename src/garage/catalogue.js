// STAND-INS until src/arsenal/ and src/combat/support.js are on the shared branch. Same shape as theirs.
export const GUNS={
  breach:{id:'breach',name:'Breach cannon',family:'stream',shots:6,good:'Beats anyone who rushes you.',cost:'Six shots, and it kicks hard enough to push you back.',home:null},
  cutter:{id:'cutter',name:'Cutting beam',family:'stream',shots:5,good:'Beats anyone who stands still.',cost:'Five burns, and each one heats you up.',home:null},
  siege:{id:'siege',name:'Siege tube',family:'explosive',shots:1,good:'Beats anyone who hides.',cost:'One shot, and the blast behind you hurts too.',home:null}
}
export const SYSTEMS={
  smoke:{name:'Smoke',full:2,text:'Hides a cool machine. A hot one still glows through.'},
  bricks:{name:'Reactive bricks',full:6,text:'Each brick eats one big shot. Light guns knock them off.'},
  interceptor:{name:'Interceptor',full:8,text:'Shoots down rockets, missiles and shells. Not bullets or beams.'}
}
// A mech's own gun, which you can win: the weapon that sits in its right hand.
const HANDS={kestrel:'pike',thunderhead:'autocannon',longreach:'rail',stiletto:'smgR',broadside:'rotaryR'}
const WORTH={
  pike:['Accurate at any range.','Slow between shots.'],autocannon:['Steady fire that wears armour down.','Needs you to stay on target.'],
  rail:['One shot can take a limb off.','You have to charge it, and everyone sees that.'],smgR:['Tears up anything close.','Useless beyond thirty metres.'],
  rotaryR:['Never stops once it spins.','Takes a moment to spin up.']
}
export const gunsOf=mechs=>({...GUNS,...Object.fromEntries(mechs.flatMap(m=>{
  const id=HANDS[m.id],w=m.weapons[id]
  return w?[[id,{id,name:w.name.replace(/^(Right|Left) (.)/,(_,s,c)=>c.toUpperCase()),family:'stream',shots:null,good:WORTH[id][0],cost:WORTH[id][1],home:m.id}]]:[]
}))})
