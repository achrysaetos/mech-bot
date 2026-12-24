// The winner of a duel takes the loser's gun, unless that gun was destroyed.
const under=(mech,joint,top)=>joint===top||!!joint&&under(mech,mech.joints[joint].parent,top)
// The gun that belongs on a mech's right arm.
export const ownGun=f=>f.mech.hands.R?.home??Object.values(f.mech.weapons).find(w=>w.mounts.every(m=>under(f.mech,f.mech.parts[f.mech.mounts[m].part].joint,'elbow.R')))?.id??null
// {mech, weapon, name} for the gun of the fallen mech, or null when it is gone. It can also be destroyed in a rack
// or in the hand of the other mech.
export function prizeOf(f){
  const weapon=ownGun(f),{hand}=f,{R}=f.mech.hands,trades=hand&&f.mech.hand===R,lost=R&&(f.zones[weapon].lost||f.zones[R.zone].lost)
  const gone=trades?hand.own.broken||hand.gun===hand.own&&lost:R?lost:f.weapons[weapon]?.disabled
  return weapon&&!gone?{mech:f.mech.id,weapon,name:f.mech.weapons[weapon].name}:null
}
