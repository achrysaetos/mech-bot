// Rules for a gun with several barrels that fire in turn. Each of them runs back alone, and the drum moves on by one.
// It writes the levels that the joints of the gun read:
//   shot0, shot1 ...  1 when that barrel fires, and back to 0 while it runs out again
//   sent              how many shots it has fired, a moment late
//   warm              1 after a shot, gone after `cool` seconds
const {min, max, exp}=Math
export const barrels=(id,{back=.3,step=.09,cool=1.2}={})=>battle=>{
  const own=new Map(battle.fighters.filter(f=>f.weapons[id]).map(f=>[f,{sent:0,shown:0}]))
  return {
    fired(f,w){
      if(w.id!==id)return
      const {mounts}=w.spec,{cues}=f.drive,i=(w.turn+mounts.length-1)%mounts.length
      own.get(f).sent++;cues['shot'+i+'.'+id]=1;cues['warm.'+id]=min(1,(cues['warm.'+id]??0)+.6)
    },
    after(dt){
      for(const [f,s] of own){
        const {cues}=f.drive,{mounts}=f.weapons[id].spec
        for(let i=0;i<mounts.length;i++){const cue='shot'+i+'.'+id;if(cues[cue])cues[cue]=max(0,cues[cue]-dt/back)}
        s.shown=min(s.sent,s.shown+dt/step);cues['sent.'+id]=s.shown
        if(cues['warm.'+id])cues['warm.'+id]=cues['warm.'+id]<.004?0:cues['warm.'+id]*exp(-dt*3/cool)
      }
    }
  }
}
// The signals that joints use: `back0` for the run of a barrel, and `turned` for a drum. A barrel jumps back and creeps out.
export const signals=n=>({...Object.fromEntries(Array.from({length:n},(_,i)=>['back'+i,at=>{const u=at('shot'+i);return u*u*(3-2*u)}])),turned:at=>at('sent'),glow:at=>at('warm')})
