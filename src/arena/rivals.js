// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights, `weak` where a player who looks at the build finds the way in. `fit` is what the mech wears, see ../armory/README.md.
// Every field goes to the pilot: `pilot:{...rival}`.
export const RIVALS=[
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Steps out from a corner, lets the rifle do the work, and is gone again.',weak:'Bare arms. The rifle hangs on one of them.',skill:.6,call:'breach',
    fit:{gun:'pike',barrel:'hider',rounds:'piercing',frame:'gyro',plates:{chest:'steel',legs:'cage'},support:['smoke','interceptor'],spare:'bricks',class:'marksman'}},
  {id:'brandt',name:'Brandt',mech:'thunderhead',line:'Digs in far away and shells whatever you hide behind.',weak:'Caged in front against rockets. Bullets go through a cage, and the back is bare.',skill:.6,call:'siege',
    fit:{gun:'autocannon',barrel:'jacket',rounds:'crushing',frame:'loader',plates:{chest:'cage',armR:'steel',armL:'steel',legs:'steel'},support:['bricks','smoke'],spare:'interceptor',class:'bulwark'}},
  {id:'sable',name:'Sable',mech:'longreach',line:'Waits on one knee for you to stand still, then fires one shot.',weak:'All cage and no steel. Get close with a light gun.',skill:.65,call:'siege',
    fit:{gun:'rail',barrel:'long',rounds:'piercing',frame:'radiator',plates:{chest:'cage',back:'cage',legs:'cage'},support:['smoke','sounder'],spare:'interceptor',class:'marksman'}},
  {id:'kessel',name:'Kessel',mech:'broadside',line:'Fires rockets from behind cover until your guns are empty, then brings the cannons.',weak:'Steel in front, nothing behind. The guns run hot, so heat finishes them.',skill:.6,call:'breach',
    fit:{gun:'rotaryR',barrel:'jacket',rounds:'crushing',frame:'loader',plates:{chest:'steel',legs:'steel'},support:['bricks','interceptor'],spare:'flush',class:'breaker'}},
  {id:'wren',name:'Wren',mech:'stiletto',line:'Runs circles until your big gun is empty, then goes for your back.',weak:'Thin skins everywhere. Wear steel on your back and make every hit count.',skill:.6,call:'cutter',
    fit:{gun:'smgR',barrel:'long',rounds:'burning',frame:'boosters',plates:{chest:'skin',back:'skin',legs:'skin'},support:['smoke','flush'],spare:'mines',class:'skirmisher'}}
]
