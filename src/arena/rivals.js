// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights. Every field goes to the pilot: `pilot:{...rival}`.
export const RIVALS=[
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Steps out from a corner, lets the rifle do the work, and is gone again.',skill:.6,support:['smoke','interceptor'],call:'breach'},
  {id:'brandt',name:'Brandt',mech:'thunderhead',line:'Digs in far away and shells whatever you hide behind.',skill:.6,support:['bricks','smoke'],call:'siege'},
  {id:'sable',name:'Sable',mech:'longreach',line:'Waits on one knee for you to stand still, then fires one shot.',skill:.65,support:['smoke','interceptor'],call:'siege'},
  {id:'kessel',name:'Kessel',mech:'broadside',line:'Fires rockets from behind cover until your guns are empty, then brings the cannons.',skill:.6,support:['bricks','interceptor'],call:'breach'},
  {id:'wren',name:'Wren',mech:'stiletto',line:'Runs circles until your big gun is empty, then goes for your back.',skill:.6,support:['smoke','interceptor'],call:'cutter'}
]
