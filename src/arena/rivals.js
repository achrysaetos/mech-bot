// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights. Every field goes to the pilot: `pilot:{...rival}`.
export const RIVALS=[
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Fights from the middle of the yard and lets the rifle do the work.',skill:.6,support:['smoke','interceptor'],call:'breach'},
  {id:'brandt',name:'Brandt',mech:'thunderhead',line:'Stays far back and drops shells on you from behind the cover.',skill:.6,support:['bricks','smoke'],call:'siege'},
  {id:'sable',name:'Sable',mech:'longreach',line:'Waits for you to stand still, then fires one shot.',skill:.65,support:['smoke','interceptor'],call:'siege'},
  {id:'kessel',name:'Kessel',mech:'broadside',line:'Walks straight at you and does not let go of the trigger.',skill:.6,support:['bricks','interceptor'],call:'breach'},
  {id:'wren',name:'Wren',mech:'stiletto',line:'Runs circles around you, too close for a long gun.',skill:.6,support:['smoke','interceptor'],call:'cutter'}
]
