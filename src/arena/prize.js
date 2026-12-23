// The winner of a duel takes the gun off the loser's right arm, unless that gun was destroyed.
const under=(mech,joint,top)=>joint===top||!!joint&&under(mech,mech.joints[joint].parent,top)
// The gun that belongs on a mech's right arm.
export const ownGun=f=>f.hand?.home??Object.values(f.mech.weapons).find(w=>w.mounts.every(m=>under(f.mech,f.mech.parts[f.mech.mounts[m].part].joint,'elbow.R')))?.id??null
// A gun that can change hands may lie in a rack or be in the rival's hand, or its crew keeps it since a break.
const whole=(battle,f,id)=>f.hand
  ?f.hand.kept||battle.fighters.some(g=>g.hand?.gun?.id===id&&(g===f||g.hand.home!==id))||battle.racks.some(r=>r.gun?.id===id||r.spare?.id===id)
  :!f.weapons[id].disabled
// {mech, weapon, name} for the gun of the fallen mech, or null when it is gone.
export function prizeOf(battle,f){
  const weapon=ownGun(f)
  return weapon&&whole(battle,f,weapon)?{mech:f.mech.id,weapon,name:f.mech.weapons[weapon].name}:null
}
