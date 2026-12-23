// The winner of a duel takes the loser's gun, unless that gun was destroyed.
const under=(mech,joint,top)=>joint===top||!!joint&&under(mech,mech.joints[joint].parent,top)
// The gun that belongs on a mech's right arm.
export const ownGun=f=>f.hand?.home??Object.values(f.mech.weapons).find(w=>w.mounts.every(m=>under(f.mech,f.mech.parts[f.mech.mounts[m].part].joint,'elbow.R')))?.id??null
// {mech, weapon, name} for the gun of the fallen mech, or null when it is gone. `own` is that gun, wherever it is now:
// it can also be destroyed in a rack or in the hand of the other mech.
export function prizeOf(f,own){
  const weapon=ownGun(f),{hand}=f,gone=hand?hand.own.broken||hand.gun===hand.own&&(f.zones[weapon].lost||f.zones[f.mech.hand.zone].lost||own?.hp===0):f.weapons[weapon]?.disabled
  return weapon&&!gone?{mech:f.mech.id,weapon,name:f.mech.weapons[weapon].name}:null
}
