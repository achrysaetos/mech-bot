export default {id:'heavy',draft:true,name:'Heavy armor',slot:'armor',mass:8,text:'Thick steel. You take far more, and you walk like it.',good:'machine guns, a straight shootout',cost:'getting behind you, plasma',
  outfit:spec=>({...spec,zones:{...spec.zones,core:{...spec.zones.core,hp:Math.round((spec.zones.core?.hp??420)*1.25)}}})}
