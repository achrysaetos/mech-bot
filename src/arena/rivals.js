// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights. `loadout` is what its mech carries, see src/armory/README.md; left out, it is what the class comes with. Every
// field goes to the pilot: `pilot:{...rival}`.
// Each loadout is one idea, and each has a hole in it that you can find.
export const RIVALS=[
  // Fire over the wall, and the heavy cannon stays loaded for whoever runs out of it. The smoke gets it back behind its own
  // corner. It carries nothing against someone who stays in the open and close.
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Burns you out of your hiding place and waits with the heavy cannon where you come out.',skill:.6,call:'breach',
    loadout:{right:'pike',left:'shield',shoulders:'napalm',back:null,hip:'smoke',armor:null}},
  // The howitzers want you far away and the shotgun wants you close. The harpoon is the way from one to the other, and
  // the drones watch the corner that the shells cannot reach. No gun of it is good at 50 metres.
  {id:'brandt',name:'Brandt',mech:'thunderhead',line:'Shells whatever you hide behind, and hooks you in front of the shotgun when you come out.',skill:.6,call:'siege',
    loadout:{right:'breach',left:'harpoon',shoulders:'howitzers',back:'drones',hip:'interceptor',armor:null}},
  // One shot, one leap. The machine gun is for the way, and a charge lies where a chaser has to pass. It breaks when you
  // reach it.
  {id:'sable',name:'Sable',mech:'longreach',line:'Fires one shot, leaps to the next window, and leaves a charge where you will follow.',skill:.65,call:'siege',
    loadout:{right:'rail',left:'machinegun',shoulders:null,back:'leapjets',hip:'charges',armor:null}},
  // The rockets hold you behind your wall while it walks. In front of the wall it is fire and overdrive. Behind that much
  // steel it cannot follow anybody who keeps moving.
  {id:'kessel',name:'Kessel',mech:'broadside',line:'Pins you with rockets, walks in, and burns you when your guns are empty.',skill:.6,call:'breach',
    loadout:{right:'rotary',left:'flamethrower',shoulders:'rockets',back:'overdrive',hip:null,armor:'heavy'}},
  // It wants your big shot to miss. The thrusters see to that, and until the next one is loaded it has everything it
  // owns in your back. Whoever keeps the shot until it has jolted has beaten it.
  {id:'wren',name:'Wren',mech:'stiletto',line:'Draws your big shot, jolts aside, and is behind you before the next one is loaded.',skill:.6,call:'cutter',
    loadout:{right:'smg',left:'smg',shoulders:'swarm',back:'sidejets',hip:'smoke',armor:null}}
]
