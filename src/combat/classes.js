// The trade of a pilot, one rule each. A rule pays for one thing that a pilot does well, and the display can
// say at any moment how far it has got: f.knack is {class, level} with a level from 0 to 1.
export const CLASS={
  breaker:{full:170,most:.35,keep:4},          // damage on one part until it bites deepest, how much deeper, and seconds until it is forgotten
  marksman:{calm:2,still:1.4,more:.2,through:.5,true:.25},   // seconds of quiet, m/s that count as standing, and what the shot gets
  skirmisher:{walk:.6,cools:.16,most:9},       // share of its walking speed, heat that each point of damage takes off, and the most in a second
  bulwark:{time:3,faster:1.3,least:6},         // seconds, how much faster the guns load, and the damage that counts as a blow
  engineer:{more:1.25,jobs:2,brick:1.25}
}
export const classOf=f=>f.mech.fit?.class??null
const {min,max}=Math

export const classes=battle=>{
  for(const f of battle.fighters)f.knack={class:classOf(f),level:0,zone:null,foe:null,quiet:0,left:0,spent:0,hot:null,marks:new Set()}
  const level=(f,to)=>{const k=f.knack,was=k.level;k.level=to;if(to>=1&&was<1&&k.class==='breaker')battle.deed(f.id,'class','times');if(to>=1&&was<1)battle.emit('knack',{who:f.id,class:k.class,on:true})}
  return {
    before(dt){
      for(const f of battle.fighters){
        const k=f.knack
        if(k.class==='breaker'&&k.level&&(k.left=max(0,k.left-dt))===0){level(f,0);k.zone=null}
        if(k.class==='marksman'){
          const {calm,still,more,through}=CLASS.marksman
          for(const s of battle.shots)if(k.marks.delete(s.id))s.spec={...s.spec,damage:s.spec.damage*(1+more),pierce:through}
          k.quiet=f.drive.vel.length()<still&&f.drive.altitude<=0?k.quiet+dt:0
          level(f,min(1,k.quiet/calm))
        }
        if(k.class==='skirmisher'){k.spent=max(0,k.spent-CLASS.skirmisher.most*dt);k.level=min(1,f.drive.vel.length()/(f.mech.chassis.walk*CLASS.skirmisher.walk))}
        if(k.class==='bulwark'&&k.left){
          k.left=max(0,k.left-dt);k.level=k.left/CLASS.bulwark.time
          for(const w of Object.values(f.weapons))if(w.phase==='ready'&&w.clock){w.clock=max(1e-5,w.clock-dt*(CLASS.bulwark.faster-1));battle.deed(f.id,'class','gain',dt*(CLASS.bulwark.faster-1))}
        }
      }
    },
    spread:(radians,f,spec)=>f.knack.class==='marksman'&&(f.knack.level===1||f.knack.hot===spec.id)?radians*CLASS.marksman.true:radians,
    // A marksman has waited for one pull of the trigger, with every round of its burst.
    fired(f,w){
      const k=f.knack
      if(k.class!=='marksman')return
      if(k.level===1){k.hot=w.id;battle.deed(f.id,'class','times')}
      if(k.hot===w.id){
        if(['shell','missile'].includes(w.spec.kind))for(let i=0;i<(w.spec.pellets??1);i++)k.marks.add(battle.count-i)
        if(w.left<=1)k.hot=null
      }
      k.quiet=k.level=0
    },
    blow(amount,{by,who,zone,side}){
      if(by===who)return amount
      const k=by.knack,mine=CLASS[k.class]
      if(k.class==='breaker'&&!zone.vital){
        const same=k.zone===zone.name&&k.foe===who.id
        const more=amount*mine.most*(same?k.level:0)
        amount+=more;battle.deed(by.id,'class','gain',more)
        level(by,min(1,(same?k.level:0)+amount/mine.full))
        Object.assign(k,{zone:zone.name,foe:who.id,left:mine.keep})
      }
      if(k.class==='skirmisher'&&k.level===1&&(side==='side'||side==='rear')&&k.spent<mine.most){
        const cool=min(amount*mine.cools,mine.most-k.spent,by.heat)
        by.heat-=cool;k.spent+=cool
        if(cool)battle.deed(by.id,'class','times');battle.deed(by.id,'class','gain',cool)
      }
      if(who.knack.class==='bulwark'&&side==='front'&&amount>=CLASS.bulwark.least){battle.deed(who.id,'class','times');who.knack.left=CLASS.bulwark.time;who.knack.level=1}
      return amount
    }
  }
}
