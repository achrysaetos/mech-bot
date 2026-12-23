// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights. `loadout` is what its mech carries, see src/armory/README.md; left out, it is what the class comes with. Every
// field goes to the pilot: `pilot:{...rival}`.
export const RIVALS=[
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Steps out from a corner, lets the rifle do the work, and is gone again.',skill:.6,call:'breach'},
  {id:'brandt',name:'Brandt',mech:'thunderhead',line:'Digs in far away and shells whatever you hide behind.',skill:.6,call:'siege'},
  {id:'sable',name:'Sable',mech:'longreach',line:'Waits on one knee for you to stand still, then fires one shot.',skill:.65,call:'siege'},
  {id:'kessel',name:'Kessel',mech:'broadside',line:'Fires rockets from behind cover until your guns are empty, then brings the cannons.',skill:.6,call:'breach'},
  {id:'wren',name:'Wren',mech:'stiletto',line:'Runs circles until your big gun is empty, then goes for your back.',skill:.6,call:'cutter'}
]
