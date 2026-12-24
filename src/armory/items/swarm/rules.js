// The wing cases spring open while the trigger waits, all sixteen leave within a second, and the cases shut again.
// The missiles bloom away from each other first. Then each goes for a spot of its own, and rather for one whose armor
// has gone.
import {CELLS} from './model.js'
import {worn, counting, loading, slam, to} from '../tubes.js'

const LINGER=1.1                      // seconds that the cases stay open after the last missile
const SLOW=20,PULL=62,FAST=46         // it leaves at 20 m/s, and speeds up once it knows where to go
const BLOOM=.2,NEAR=100               // seconds until it turns towards its target, or less when that is close: metres a second
const AGILE=2                         // how much harder it turns while it is slow, as a share. The launcher has told it where to
                                      // go: with sound optics it even comes round from the side, with broken ones the
                                      // mech has to face its target
const BARE=4                          // how much rather it takes a part without armor
export const ORDER=[4,8,3,7,2,6,1,5]  // cells from the outside in

export const rules=battle=>{
  const all=worn(battle,'swarm',()=>({cases:{x:0,v:0},open:0,gone:CELLS.map(()=>0)}))
  // Which of its hit boxes a missile takes. It keeps to it while the target moves.
  const pick=s=>{
    const foe=battle.fighters[s.target],{hit}=foe.mech
    const list=hit.filter(v=>foe.zones[v.zone]&&!foe.zones[v.zone].lost&&!foe.stowed.has(v.zone)&&!foe.away.has(v.zone))
    const side=foe.drive.pos.clone().sub(s.at).normalize()
    const worth=list.map(v=>foe.zones[v.zone].plate?.[foe.facing(v.zone,side)]===0?BARE:1)
    let left=battle.random()*worth.reduce((a,b)=>a+b,0)
    return list[worth.findIndex(n=>(left-=n)<=0)]??null
  }
  return {
    ...counting(battle,all),
    before(dt){
      for(const b of all){
        const {f,w,cue,gone,cases}=b,u=loading(b)
        b.open=w.phase==='windup'||w.phase==='firing'?LINGER:to(b.open,0,dt)
        if(slam(cases,b.open&&!w.disabled&&f.alive?1:0,dt,38)&&!cases.x)battle.emit('gear',{who:f.id,weapon:w.id,what:'shut'})
        cue('open',cases.x)
        if(u!==null&&u>.6)b.spent=0
        ORDER.forEach((n,i)=>{gone[i]=b.spent>2*i&&!b.stuck.has(n)?1:to(gone[i],0,dt*4);cue('gone'+n,gone[i])})
      }
      for(const s of battle.shots)if(s.weapon==='swarm'){
        s.age=(s.age??0)+dt;s.sharp??=s.seek
        s.bloom??=s.target===null?0:Math.min(BLOOM,battle.fighters[s.target].centre.distanceTo(s.at)/NEAR)
        const speed=Math.min(FAST,SLOW+Math.max(0,s.age-s.bloom)*PULL)
        s.vel.setLength(speed);s.seek=s.sharp+AGILE*(FAST-speed)/(FAST-SLOW)
      }
    },
    seek(goal,s){
      if(s.weapon!=='swarm')return goal
      if(!(s.age>s.bloom))return null
      if(s.part===undefined)s.part=pick(s)
      return s.part?battle.fighters[s.target].drive.locate(s.part.joint,s.part.at??s.part.a):goal
    }
  }
}
