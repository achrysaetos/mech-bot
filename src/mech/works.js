// What is inside a mech and can break: its machinery, and the armour plate in front of it.
// A blueprint gets the usual set from its joints, jets and guns. Field reference: src/mechs/README.md,
// what each kind costs once it is worn: combat/wear.js.
import {Vector3} from 'three'

const vector=(...v)=>new Vector3(...v),{abs,max,min}=Math
export const SIDES=['front','side','rear','top']
// What the kinds are called on the display.
export const KINDS={
  hip:'hip',knee:'knee',ankle:'ankle',shoulder:'shoulder',elbow:'elbow',
  barrel:'barrel',feed:'loader',motor:'mount',
  reactor:'reactor',cooling:'radiator',thruster:'thruster',gyro:'gyro',optics:'sensors'
}
// Armour as a share of the health of its zone.
const PLATE={
  core:{front:.24,side:.2,rear:.11,top:.13},
  head:{front:.25,side:.2,rear:.12,top:.15},
  arm:{front:.3,side:.24,rear:.15,top:.18},
  // Joints that carry the whole machine have less room for plate.
  leg:{front:.24,side:.2,rear:.13,top:.15},
  gear:{front:.22,side:.2,rear:.14,top:.14}
}
const LIMB=/^(arm|leg)[LR]$/
const flatten=(z,shares)=>Object.fromEntries(SIDES.map(s=>[s,Math.round(z.hp*shares[s])]))
export function platesOf(zone,works){
  const {plate}=zone,rows=PLATE[zone.vital?'core':zone.name==='head'?'head':LIMB.exec(zone.name)?.[1]??'gear']
  if(plate===null||!plate&&!works.length)return null
  return {...Object.fromEntries(SIDES.map(s=>[s,0])),...plate??flatten(zone,rows)}
}

// Machinery of one kind on both sides of the body has these ids: knee.L, thruster.R, barrel.rail.
const sideOf=x=>abs(x)<.2?null:x>0?'L':'R'
const middle=points=>points.reduce((sum,p)=>sum.add(vector(...p)),vector()).divideScalar(points.length||1).toArray()
const centre=v=>v.shape==='box'?v.at:middle([v.a,v.b])

export function worksOf({joints,parts,mounts,jets,weapons,zones,owner,hit,chassis,hand},given={}){
  const works={},put=(id,row)=>{if(row.zone&&zones[row.zone])works[id]={load:1,...row}}
  // The zone that a joint belongs to is that of the parts on it, or else of the joint above.
  const home=joint=>{
    for(let n=joint;n;n=joints[n]?.parent){const part=Object.values(parts).find(p=>p.joint===n&&owner[p.name]);if(part)return owner[part.name]}
    return null
  }
  const at=(kind,joint,extra)=>joints[joint]&&put(joint.replace(/^[a-z]+/,kind),{kind,joint,at:joints[joint].at,zone:home(joint),...extra})
  for(const {id,joints:[hip,knee,ankle]} of chassis.legs||[])for(const [kind,joint] of [['hip',hip],['knee',knee],['ankle',ankle]])at(kind,joint,{side:id})
  for(const side of ['L','R'])for(const kind of ['shoulder','elbow'])at(kind,kind+'.'+side,{side})
  const inside=(name,part)=>hit.find(v=>v.zone===name&&v.part===part)??hit.find(v=>v.zone===name)
  const body=(id,kind,zone,part,back=0)=>{const v=zones[zone]&&inside(zone,part);if(v){const [x,y,z]=centre(v);put(id,{kind,zone,joint:v.joint,at:[x,y,z+back]})}}
  const core=Object.values(zones).find(z=>z.vital)?.name
  if(chassis.legs){
    body('reactor','reactor',core,'chest');body('gyro','gyro',core,'waist');body('cooling','cooling',core,'back')
    body('optics','optics','head','head')
  }
  // Nozzles on one side of the body and in one zone are one thruster.
  const nozzles={}
  for(const j of jets){const zone=home(j.joint),side=sideOf(j.at[0])??'C';(nozzles[side+'|'+zone]??=[]).push(j)}
  for(const [key,list] of Object.entries(nozzles)){
    const [side,zone]=key.split('|'),id='thruster.'+(LIMB.test(zone)?zone:side)
    put(id,{kind:'thruster',side,zone,joint:list[0].joint,at:middle(list.map(j=>j.at)),load:list.length/jets.length})
  }
  for(const j of Object.values(joints))if(j.aim&&j.name!=='chest'&&!j.name.startsWith('shoulder'))put('motor.'+j.name,{kind:'motor',joint:j.name,at:j.at,zone:home(j.name),turns:j.name})
  // Weapons that share a barrel are one gun. One with barrels on both sides of the body is two.
  // A barrel moves on joints of its own. The loader sits on what they hang from: a mount, or the arm.
  const seat=n=>joints[n].aim||!joints[n].parent||/^(elbow|wrist|chest)\b/.test(n)?n:seat(joints[n].parent)
  const guns=[]
  for(const w of Object.values(weapons)){
    if(!w.mounts.length||w.kind==='melee')continue
    const old=guns.find(g=>g.mounts.some(m=>w.mounts.includes(m)))
    if(old){old.weapons.push(w);old.mounts=[...new Set([...old.mounts,...w.mounts])]}
    else guns.push({weapons:[w],mounts:[...w.mounts]})
  }
  for(const g of guns){
    const id=(g.weapons.find(w=>hand?.guns[w.id])??g.weapons[0]).id,split=new Set(g.mounts.map(m=>sideOf(mounts[m].at[0]))).size>1
    for(const side of split?['L','R']:[null]){
      const own=g.mounts.filter(m=>!side||(sideOf(mounts[m].at[0])??'L')===side),first=mounts[own[0]],key=id+(side?'.'+side:'')
      const shoots=g.weapons.some(w=>w.kind!=='missile'),joint=shoots?seat(first.joint):first.joint
      const tip=vector(...middle(own.map(m=>mounts[m].at))),dir=vector(...first.dir),long=min(9,max(1.4,tip.clone().sub(vector(...joints[joint].at)).dot(dir)))
      const back=share=>tip.clone().addScaledVector(dir,-share*long).toArray(),row={joint,zone:zones[id]?id:owner[first.part]??home(joint),mounts:own,weapons:g.weapons.map(w=>w.id),...side&&{side}}
      // A barrel is hit anywhere along its length.
      if(shoots)put('barrel.'+key,{kind:'barrel',at:back(.3),along:[0,.15,.3,.45,.6].map(back),...row,joint:first.joint})
      put('feed.'+key,{kind:'feed',at:back(.95),...row})
    }
  }
  for(const [id,row] of Object.entries(given)){if(row===null)delete works[id];else works[id]={load:1,...works[id],...row}}
  for(const [id,w] of Object.entries(works))Object.assign(w,{id,name:w.name??KINDS[w.kind]})
  return works
}

// How a body without a scratch works: factors on what it can do, for each mount how many radians its barrel points
// to the left and up of the line it is aimed along, and how far each piece of machinery is gone.
export const SOUND=Object.freeze({speed:1,turn:1,grip:1,leap:1,boost:1,veer:0,kick:1,cooling:1,heat:1,sight:1,sway:1,lame:Object.freeze({L:0,R:0}),servo:Object.freeze({}),bend:Object.freeze({}),k:Object.freeze({})})
