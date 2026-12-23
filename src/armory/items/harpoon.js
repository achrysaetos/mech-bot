import {smith} from '../../arsenal/gunsmith.js'
import model from './harpoon/model.js'

export default smith({id:'harpoon',name:'Harpoon',slot:'hand',text:'Hooks a part and drags them out of cover. Tears off what already hangs loose.',good:'runners, snipers',cost:'a heavier mech, a shot cable',
  family:'big',mass:4,kick:10,hp:150,shots:null,weapon:{kind:'shell',damage:30,cooldown:4,speed:110,range:60,heat:10,radius:.25,kick:.5}},{...model,
  signals:{reel:at=>at('spool'),lay:at=>at('wind'),grip:()=>0,scorch:at=>at('burned'),reach:()=>0,swing:()=>0,stored:()=>0}})
