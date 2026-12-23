// How each mech takes punishment, as numbers. Lengths of time are for Kestrel's 40 tonnes and are
// multiplied by the tempo of the body.
const COMMON={
  tempo:1,
  reel:{hz:1.5,loose:1},
  stagger:{},
  knee:{down:null,hand:'down',hold:.35,long:1.25},
  sink:{hand:null,hold:.6},
  fall:{stiff:1},
  death:{style:'kneel',ahead:1.6},
  rise:{wait:1.1,seconds:3.9,hold:.25}
}
const MANNERS={}
export const mannerOf=mech=>{
  const own=MANNERS[mech.id]??{}
  return Object.fromEntries(Object.entries(COMMON).map(([k,v])=>[k,typeof v==='object'?{...v,...own[k]}:own[k]??v]))
}
