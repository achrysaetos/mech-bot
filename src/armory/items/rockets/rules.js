// Three drawers in each pod. A pull of the trigger empties one in both pods, and holding it goes on to the next. An
// empty drawer slams back. While the pods load, new rockets go in from behind, and the drawers are driven home one by one.
import {Vector3} from 'three'
import {ROWS, TUBES} from './model.js'
import {worn, counting, loading, slam, to} from '../tubes.js'

const {ceil}=Math
const LAST=.92,BEAT=.16       // when the last drawer comes home, and the first ones before it, as shares of the wait
const DEEP=TUBES.length/ROWS.length
export const rules=battle=>{
  const all=worn(battle,'rockets',()=>({rows:ROWS.map(()=>({x:0,v:0,hot:0})),jolt:0,push:0,gone:TUBES.map(()=>0)}))
  return {
    ...counting(battle,all),
    fired(f,w){const b=all.find(b=>b.w===w);if(b)b.rows[TUBES[ceil(b.spent/2)-1].row].hot=1},
    before(dt){
      for(const b of all){
        const {f,w,rows,gone,cue}=b,u=loading(b)
        if(u!==null){w.turn=0;if(u===1)b.spent=0}
        const begun=ceil(b.spent/2/DEEP),home=j=>LAST-(begun-1-j)*BEAT
        rows.forEach((r,j)=>{
          const empty=j<begun&&(u!==null||b.spent>=2*DEEP*(j+1)),shut=u!==null&&u>=home(j)
          if(slam(r,empty&&!shut?1:0,dt)){
            // Half a tonne that stops dead shakes the pod, and the mech feels both of them.
            b.push+=r.x?-9:14;f.drive.stand.recoil(3,new Vector3(0,0,r.x?-1:1))
            battle.emit('gear',{who:f.id,weapon:w.id,what:r.x?'back':'home'})
          }
          r.hot=to(r.hot,0,dt/4)
          cue('row'+j,r.x);cue('hot'+j,r.hot**2)
        })
        b.push-=(900*b.jolt+26*b.push)*dt;b.jolt+=b.push*dt;cue('jolt',b.jolt)
        // Both pods show the same tube empty, once the second one has fired it.
        TUBES.forEach(({row},i)=>{
          const empty=!b.stuck.has(i+1)&&(b.spent>=2*(i+1)||u!==null&&row<begun&&b.spent>2*i),filled=u!==null&&u>=home(row)-BEAT*(.85-.25*(i%DEEP))
          gone[i]=empty&&!filled?1:to(gone[i],0,dt*6)
          cue('gone'+(i+1),gone[i])
        })
      }
    }
  }
}
