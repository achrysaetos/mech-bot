// The five pilots you can fight, one for each mech. `line` is one true sentence about how this pilot
// fights. `loadout` is what its mech carries, see src/armory/README.md; left out, it is what the class comes with. Every
// field goes to the pilot: `pilot:{...rival}`.
// Each loadout is one idea, and each has a hole in it that you can find.
export const RIVALS=[
  // The missiles make you move, and the heavy cannon waits for the place where you end up. The smoke gets it back behind its
  // own corner. It carries nothing against someone who stays close.
  {id:'ibarra',name:'Ibarra',mech:'kestrel',line:'Sends missiles to make you move, and waits with the heavy cannon where you end up.',skill:.6,call:'breach',
    loadout:{right:'pike',left:'shield',shoulders:'rack',back:null,hip:'smoke',armor:null}},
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
  // It wants your big shot to miss and then your back. The twin guns sting you from afar, the thrusters throw it aside, and
  // fire is what gets through thick plates. It has one jolt every few seconds and none when it is hot, so whoever holds
  // the aim until then hits it.
  {id:'wren',name:'Wren',mech:'stiletto',line:'Stings you from afar, jolts aside when you aim a big gun, and sets fire to your back.',skill:.6,call:'cutter',
    loadout:{right:'smg',left:'flamethrower',shoulders:'guns',back:'sidejets',hip:null,armor:null}}
]
