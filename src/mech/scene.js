// The key poses of the big moments: entrances, crew breaks, finishing blows, victory. Nothing plays here
// until a script in src/scenes/ asks for it, so a fight never notices this layer.
export const scene=drive=>{
  let runs=[]
  return drive.scene={
    // Begin a clip on top of the one that plays, which it replaces within `fade` seconds. `loop` starts it
    // again at its end. A clip that is not looped stays in its last key until the next one or clear().
    play(clip,{fade=.2,loop=false,tempo=1,mirror=false,at=0}={}){
      for(const r of runs)r.goal=0
      runs.push({run:clip.start({tempo,mirror,size:drive.size,at}),loop,fade,w:fade?0:1,goal:1})
    },
    clear(fade=.4){for(const r of runs)Object.assign(r,{goal:0,fade})},
    get playing(){return runs.some(r=>r.goal)},
    reset(){runs=[]},
    step(dt){
      if(!runs.length)return
      for(const [i,r] of runs.entries()){
        for(const mark of r.run.step(dt))drive.mark(mark)
        if(r.loop&&r.run.done)r.run.t%=r.run.clip.length
        const step=r.fade?dt/r.fade:1
        // What it replaces stays below until the new one has come in.
        if(r.goal)r.w=Math.min(1,r.w+step)
        else if(runs.slice(i+1).every(n=>!n.goal||n.w===1))r.w=runs.some(n=>n.goal)?0:Math.max(0,r.w-step)
      }
      runs=runs.filter(r=>r.w>0||r.goal)
    },
    pose(rig){for(const {run,w} of runs)run.pose(rig,w*w*(3-2*w))}
  }
}
