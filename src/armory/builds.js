// Ready builds: one for each class on each mech. Every one holds together around a single idea, stays within the
// weight that the mech can carry, and needs no gun that has to be won first.
import {tidy} from './fit.js'

const all=(kind,...areas)=>Object.fromEntries(areas.map(a=>[a,kind]))
const BUILDS={
  kestrel:{
    breaker:{name:'Locksmith',line:'The pike hits what you point it at. Point it at one arm until the arm is gone.',
      gun:'pike',barrel:'long',rounds:'crushing',frame:'loader',plates:all('steel','chest','armR'),support:['smoke','bricks'],spare:'flush'},
    marksman:{name:'Cold Shot',line:'Stand in your own smoke, listen, and fire. Nobody sees where it came from.',
      gun:'pike',barrel:'hider',rounds:'piercing',frame:'radiator',plates:{chest:'skin',back:'skin',legs:'cage'},support:['smoke','sounder'],spare:'interceptor'},
    skirmisher:{name:'Hit and Gone',line:'A laser needs no lead. Run past, burn the side, and leave a mine for whoever follows.',
      gun:'pulse',barrel:'jacket',rounds:'burning',frame:'boosters',plates:{back:'skin',legs:'steel'},support:['flush','mines'],spare:'smoke'},
    bulwark:{name:'Front Door',line:'Shield up, one step at a time, and a spike for whoever stays in front of you.',
      gun:'spike',barrel:'brake',rounds:'crushing',frame:'none',plates:all('steel','chest','armL'),support:['bricks','smoke'],spare:'interceptor'},
    engineer:{name:'Long Night',line:'Grenades over the wall, mines behind you, and a crew that never sits down.',
      gun:'drum',barrel:'none',rounds:'burning',frame:'loader',plates:all('cage','chest','back','legs'),support:['mines','sounder'],spare:'flush'}
  },
  thunderhead:{
    breaker:{name:'Wrecking Ball',line:'Keep the stream on one part. The howitzers do the rest.',
      gun:'autocannon',barrel:'jacket',rounds:'crushing',frame:'loader',plates:all('steel','chest','legs'),support:['bricks','interceptor'],spare:'smoke'},
    marksman:{name:'Dug In',line:'Spades down, ear to the ground, and every first shell goes through the plate.',
      gun:'autocannon',barrel:'long',rounds:'piercing',frame:'radiator',plates:{chest:'cage',back:'steel',legs:'steel'},support:['sounder','interceptor'],spare:'bricks'},
    skirmisher:{name:'Rolling Thunder',line:'Nobody expects sixty tonnes to come round the corner this fast.',
      gun:'spike',barrel:'brake',rounds:'burning',frame:'boosters',plates:{chest:'skin',back:'skin',legs:'cage'},support:['smoke','mines'],spare:'flush'},
    bulwark:{name:'Seawall',line:'Let them hit you in the front. Your guns load faster for it.',
      gun:'drum',barrel:'none',rounds:'crushing',frame:'gyro',plates:{chest:'steel',armR:'steel',armL:'steel',legs:'cage'},support:['bricks','interceptor'],spare:'smoke'},
    engineer:{name:'Siege Works',line:'Choose the ground, mine it, and shell whatever hides from you.',
      gun:'drum',barrel:'none',rounds:'burning',frame:'loader',plates:{chest:'skin',back:'skin',armR:'cage',legs:'steel'},support:['mines','sounder'],spare:'bricks'}
  },
  longreach:{
    breaker:{name:'Bone Saw',line:'With a brake the rifle fires without kneeling. Take the same arm twice.',
      gun:'rail',barrel:'brake',rounds:'crushing',frame:'loader',plates:{chest:'steel',armR:'cage',legs:'steel'},support:['smoke','sounder'],spare:'flush'},
    marksman:{name:'One Breath',line:'Two seconds of quiet, then one spike of tungsten through the plate.',
      gun:'rail',barrel:'long',rounds:'piercing',frame:'radiator',plates:all('cage','chest','back','legs'),support:['smoke','sounder'],spare:'interceptor'},
    skirmisher:{name:'Fox',line:'Leave the rifle at home. Light, fast, and always on their bad side.',
      gun:'pulse',barrel:'jacket',rounds:'piercing',frame:'boosters',plates:{chest:'skin',back:'skin',legs:'steel'},support:['smoke','flush'],spare:'mines'},
    bulwark:{name:'Pillbox',line:'Face them, take the blow, and answer before they have loaded again.',
      gun:'rail',barrel:'brake',rounds:'standard',frame:'gyro',plates:{chest:'steel',armR:'cage'},support:['bricks','interceptor'],spare:'smoke'},
    engineer:{name:'Trapper',line:'A spike in the leg, a mine on the way out, and all the time in the world.',
      gun:'spike',barrel:'long',rounds:'standard',frame:'loader',plates:{chest:'cage',legs:'skin'},support:['mines','sounder'],spare:'smoke'}
  },
  broadside:{
    breaker:{name:'Can Opener',line:'Both rotaries on one plate, then on what was under it.',
      gun:'rotaryR',barrel:'jacket',rounds:'crushing',frame:'radiator',plates:all('steel','chest','legs'),support:['bricks','interceptor'],spare:'flush'},
    marksman:{name:'Salvo',line:'Wait for the ping, stand still, and send everything at once.',
      gun:'rotaryR',barrel:'long',rounds:'piercing',frame:'radiator',plates:{chest:'steel',back:'skin',legs:'cage'},support:['sounder','interceptor'],spare:'bricks'},
    skirmisher:{name:'Bar Fight',line:'Get in close, get beside them, and burn until they shut down.',
      gun:'rotaryR',barrel:'jacket',rounds:'burning',frame:'boosters',plates:{chest:'cage',back:'skin',legs:'steel'},support:['flush','smoke'],spare:'bricks'},
    bulwark:{name:'Battering Ram',line:'Walk straight at them. Every hit on your chest loads the next spike.',
      gun:'spike',barrel:'brake',rounds:'crushing',frame:'gyro',plates:all('steel','chest','armR'),support:['bricks','flush'],spare:'interceptor'},
    engineer:{name:'Minefield',line:'Rockets from one side, grenades from the other, and mines in between.',
      gun:'drum',barrel:'none',rounds:'burning',frame:'loader',plates:{chest:'skin',back:'cage',legs:'steel'},support:['mines','interceptor'],spare:'flush'}
  },
  stiletto:{
    breaker:{name:'Paper Cuts',line:'Four hundred small rounds into the same shoulder.',
      gun:'smgR',barrel:'jacket',rounds:'crushing',frame:'loader',plates:all('steel','chest'),support:['smoke','flush'],spare:'interceptor'},
    marksman:{name:'Needle',line:'One spike out of the smoke, and gone before it lands.',
      gun:'spike',barrel:'brake',rounds:'piercing',frame:'none',plates:{},support:['smoke','sounder'],spare:'flush'},
    skirmisher:{name:'Hornet',line:'Round and round. Every hit on their back cools your guns.',
      gun:'smgR',barrel:'long',rounds:'burning',frame:'boosters',plates:{chest:'cage',back:'skin',legs:'skin'},support:['smoke','flush'],spare:'mines'},
    bulwark:{name:'Matador',line:'Stand in front of the bull. The laser answers every horn.',
      gun:'pulse',barrel:'none',rounds:'standard',frame:'gyro',plates:all('steel','chest'),support:['interceptor','flush'],spare:'smoke'},
    engineer:{name:'Tripwire',line:'Make them chase you. The corner is already mined.',
      gun:'drum',barrel:'none',rounds:'burning',frame:'radiator',plates:{},support:['mines','sounder'],spare:'smoke'}
  }
}
// The ready builds of a mech: [{class, name, line, fit}], in the order of the classes.
export const buildsOf=mech=>Object.entries(BUILDS[mech.id]??{}).map(([id,{name,line,...fit}])=>({class:id,name,line,fit:tidy(mech,{...fit,class:id})}))
export const buildOf=(mech,id)=>buildsOf(mech).find(b=>b.class===id)
