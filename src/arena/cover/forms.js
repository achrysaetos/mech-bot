// The kinds of cover that break: how the concrete tapers, and the steel that is bolted to it.
// taper(y,size) gives [x,z], the share of the box that the concrete fills at that height. Steel reaches the
// edge of the box, because that is where shots stop. fit() hangs every fitting on one block, and it goes with it.
const {abs,min,max,round,PI}=Math
const PAINTED=2,STEEL=3,LAMP=5,GLASS=6
export const OCHRE=1,SLATE=2,PALE=3,OXIDE=4,TANK=5
const ramp=(...at)=>t=>{let i=1;while(i<at.length-1&&t>at[i][0])i++;const [a,x]=at[i-1],[b,y]=at[i];return x+(y-x)*max(0,min(1,(t-a)/(b-a)))}
const each=(n,f)=>{for(let i=0;i<n;i++)f(i)}

const wide={
  rampart:ramp([0,1],[.06,1],[.11,.9],[1,.8]),
  bulwark:ramp([0,1],[.13,1],[.2,.9],[.75,.82],[1,.62]),
  barrier:ramp([0,1],[.1,1],[.42,.7],[1,.56]),
  pylon:ramp([0,1],[.07,1],[.1,.86],[.86,.86],[.89,.97],[1,.97])
}
export const FORMS={
  // Precast walls between steel columns, like the shoring of a deep pit. Its number is on the lid as well, for the high camera.
  rampart:{skin:0,taper:(y,[,H])=>[1,wide.rampart(y/H)],fit({size:[W,H,D],grid:[A,B,C],lat,slab,bolt}){
    const u=W/A,v=H/B
    each(A,i=>[0,C-1].forEach(k=>{
      const way=k?1:-1,x=(i+.5)*u-W/2
      // Columns stand on every other block.
      if(i%2===0||i===A-1)each(B,j=>{
        const at=[i,j,k],y=(j+.5)*v,face=lat.warp([0,y,D/2])[2],out=D/2-.1
        slab(at,{at:[x,y,way*out],size:[.92,v-.03,.16],cut:.03,back:[2,-way],type:PAINTED,paint:SLATE})
        slab(at,{at:[x,y,way*(face+out)/2],size:[.2,v-.03,max(.1,out-face+.1)],cut:0,back:[2,-way],type:PAINTED,paint:SLATE})
        for(const e of [-1,1])bolt(at,[x+e*.33,y+e*(v/2-.24),way*(out+.08)],2,way,.085)
        if(j===0)slab(at,{at:[x,.34,way*(D/2-.02)],size:[1.3,.68,.2],cut:.05,back:[2,-way],type:PAINTED,paint:OCHRE})
      })
      // A channel along the top holds the panels together.
      const y=H-.2,z=lat.warp([0,H,D/2])[2]
      slab([i,B-1,k],{at:[x,y,way*(z-.06)],size:[u-.03,.44,.5],cut:.05,type:PAINTED,paint:i%4<2?OCHRE:SLATE})
      if(i%3===1)slab([i,B-1,k],{at:[x,y+.02,way*(z+.21)],size:[1.1,.12,.06],cut:0,back:[2,-way],type:LAMP})
      if(C>1&&k)slab([i,B-1,k],{at:[x,H-.03,0],size:[u-.12,.1,z*2-.7],cut:.03,type:STEEL,paint:100+round(lat.number*255)})
    }))
    for(const s of [-1,1])each(B,j=>slab([s>0?A-1:0,j,0],{at:[s*(W/2+.02),(j+.5)*v,0],size:[.14,v-.04,1.5],cut:.03,back:[0,-s],type:PAINTED,paint:j%2?SLATE:OCHRE}))
  }},
  // A block with thick armour plates bolted over the concrete.
  bulwark:{skin:1,taper:(y,[,H])=>[1,wide.bulwark(y/H)],fit({size:[W,H,D],grid:[A,B,C],lat,rnd,slab,bolt}){
    const u=W/A,v=H/B
    each(A,i=>[0,C-1].forEach(k=>{
      const way=k?1:-1,x=(i+.5)*u-W/2
      each(B,j=>{
        const at=[i,j,k],y=(j+.5)*v,lo=lat.warp([0,y-v*.4,D/2])[2],hi=lat.warp([0,y+v*.4,D/2])[2],lean=way*(lo-hi)/(v*.8),z=(lo+hi)/2
        if(j===0){
          slab(at,{at:[x,.32,way*(D/2-.02)],size:[u-.05,.64,.22],cut:.06,back:[2,-way],type:PAINTED,paint:SLATE})
          if(i%2)slab(at,{at:[x,.34,way*(D/2+.1)],size:[.7,.34,.1],cut:.04,back:[2,-way],type:PAINTED,paint:OCHRE})
          return
        }
        const paint=j===B-1?SLATE:(i+j)%5===0?PALE:(i*3+j)%7===2?OCHRE:PALE,skew=[2,-lean,1],w=u-.1,h=v-.1
        slab(at,{at:[x,y,way*(z+.07)],size:[w,h,.2],cut:.045,back:[2,-way],type:PAINTED,paint,skew})
        for(const e of [-1,1])for(const f of [-1,1])bolt(at,[x+e*(w/2-.17),y+f*(h/2-.17),way*(z+.17)-lean*f*(h/2-.17)],2,way,.065)
        if(j===1&&i%3===1){slab(at,{at:[x,y,way*(z+.2)],size:[1,.5,.12],cut:.04,back:[2,-way],type:STEEL,skew});slab(at,{at:[x,y+.02,way*(z+.27)],size:[.72,.12,.05],cut:0,back:[2,-way],type:GLASS})}
      })
      slab([i,B-1,k],{at:[x,H-.06,way*D*.15],size:[u-.05,.16,D*.3],cut:.05,back:[1,-1],type:PAINTED,paint:SLATE})
      if(i%3===1&&k)slab([i,B-1,k],{at:[x,H+.08,0],size:[.5,.2,.9],cut:.06,type:STEEL})
    }))
    for(const s of [-1,1])each(B,j=>{
      const y=(j+.5)*v,z=lat.warp([0,y,D/2])[2],at=[s>0?A-1:0,j,0]
      slab(at,{at:[s*(W/2-.02),y,0],size:[.2,v-.08,z*1.62],cut:.05,back:[0,-s],type:PAINTED,paint:j%2?PALE:SLATE})
      for(const e of [-1,1])bolt(at,[s*(W/2+.08),y,e*z*.68],0,s,.075)
    })
  }},
  // Three lengths of roadside barrier, as high as a mech's knee.
  barrier:{skin:2,taper:(y,[,H])=>[1,wide.barrier(y/H)],fit({size:[W,H,D],grid:[A,B,C],lat,slab,bolt}){
    const u=W/A,top=lat.warp([0,H,D/2])[2]
    each(A,i=>{
      const x=(i+.5)*u-W/2
      slab([i,B-1,0],{at:[x,H-.03,0],size:[u-.04,.16,top*2-.24],cut:.05,back:[1,-1],type:PAINTED,paint:SLATE})
      if(i%3===1)for(const e of [-1,1])slab([i,B-1,0],{at:[x+e*.3,H+.16,0],size:[.1,.34,.5],cut:.03,type:STEEL})
      ;[0,C-1].forEach(k=>{
        const way=k?1:-1
        slab([i,0,k],{at:[x,.16,way*(D/2-.03)],size:[u-.06,.32,.16],cut:.04,back:[2,-way],type:PAINTED,paint:i%2?SLATE:OCHRE})
        if(i%4===2)slab([i,B-1,k],{at:[x,H-.42,way*(top+.05)],size:[.9,.14,.1],cut:.03,back:[2,-way],type:LAMP})
        // Straps over the joints between two lengths.
        if(i===2||i===5)each(B,j=>{
          const y=(j+.5)*H/B,z=lat.warp([0,y,D/2])[2],lo=lat.warp([0,y-.5,D/2])[2],hi=lat.warp([0,y+.5,D/2])[2]
          slab([i,j,k],{at:[x+u/2*(i===2?1:-1)*.92,y,way*(z+.05)],size:[.42,H/B-.1,.16],cut:.03,back:[2,-way],type:PAINTED,paint:SLATE,skew:[2,-way*(lo-hi),1]})
        })
      })
    })
    for(const s of [-1,1])each(B,j=>{const y=(j+.5)*H/B,z=lat.warp([0,y,D/2])[2];slab([s>0?A-1:0,j,0],{at:[s*(W/2+.01),y,0],size:[.16,H/B-.08,z*1.5],cut:.04,back:[0,-s],type:PAINTED,paint:j===1?OCHRE:SLATE})})
  }},
  // A tower: a concrete shaft with steel corners and collars, a lamp head and a ladder.
  pylon:{skin:3,taper:(y,[,H])=>{const w=wide.pylon(y/H);return [w,w]},fit({size:[W,H,D],grid:[A,B,C],lat,slab,bolt}){
    const v=H/B
    each(B,j=>{
      const y=(j+.5)*v,[X,,Z]=lat.warp([W/2,y,D/2])
      for(const s of [-1,1])for(const way of [-1,1]){
        const at=[s>0?A-1:0,j,way>0?C-1:0],paint=j===1?OCHRE:SLATE
        slab(at,{at:[s*(X-.36),y,way*(Z+.08)],size:[1,v-.03,.2],cut:.04,back:[2,-way],type:PAINTED,paint})
        slab(at,{at:[s*(X+.08),y,way*(Z-.36)],size:[.2,v-.03,1.08],cut:.04,back:[0,-s],type:PAINTED,paint})
        const f=way*s;bolt(at,[s*(X-.6),y+f*(v/2-.3),way*(Z+.18)],2,way,.09);bolt(at,[s*(X+.18),y-f*(v/2-.3),way*(Z-.62)],0,s,.09)
      }
      // Collars, and the head that carries the lamps.
      const last=j===B-1
      if(j===0||j===3||last)each(A,i=>[0,C-1].forEach(k=>{
        const way=k?1:-1,x=((i+.5)/A-.5)*2*(X+.02),w=2*X/A-.04,at=[i,j,k],h=last?.6:.42,yy=last?H-.32:j?y+v/2-.24:.3
        slab(at,{at:[x,yy,way*(D/2-.06)],size:[w,h,.4],cut:.06,back:[2,-way],type:PAINTED,paint:j===0?OCHRE:SLATE})
        if(last&&(i===1||i===2))slab(at,{at:[x,yy-.62,way*(Z+.02)],size:[w*.8,.34,.16],cut:.05,back:[2,-way],type:LAMP})
      }))
      if(j===0||j===3||last)[-1,1].forEach(s=>each(C,k=>slab([s>0?A-1:0,j,k],{at:[s*(W/2-.06),last?H-.32:j?y+v/2-.24:.3,(k?1:-1)*D*.25],size:[.4,last?.6:.42,D/2-.05],cut:.06,back:[0,-s],type:PAINTED,paint:j===0?OCHRE:SLATE})))
      // The status strip in the middle of both faces.
      if(j>3&&!last)each(C,k=>{const way=k?1:-1;if(k===0||k===C-1){
        slab([1,j,k],{at:[-.5,y,way*(Z+.03)],size:[.16,v-.06,.2],cut:0,back:[2,-way],type:STEEL});slab([2,j,k],{at:[.5,y,way*(Z+.03)],size:[.16,v-.06,.2],cut:0,back:[2,-way],type:STEEL})
        for(const e of [-.3,.3])slab([e<0?1:2,j,k],{at:[e*.62,y+e,way*(Z+.02)],size:[.62,.42,.08],cut:0,back:[2,-way],type:GLASS})
      }})
      // The ladder up one side, and pipes up the other.
      if(j){
        for(const e of [-1,1])slab([A-1,j,e>0?C-1:0],{at:[X+.42,y,e*.42],size:[.1,v,.1],cut:0,type:PAINTED,paint:OCHRE})
        each(4,r=>slab([A-1,j,0],{at:[X+.42,(j+(r+.5)/4)*v,0],size:[.06,.06,.8],cut:0,type:STEEL}))
        slab([A-1,j,0],{at:[X+.2,y,0],size:[.42,.1,.7],cut:0,type:STEEL})
        for(const [z,r] of [[-.55,.26],[-.1,.2],[.32,.26]])slab([0,j,z>0?C-1:0],{at:[-X-.2,y,z],size:[r,v-.02,r],cut:.07,back:[0,1],type:PAINTED,paint:z<-.3?OXIDE:PALE})
        slab([0,j,0],{at:[-X-.22,y+v*.3,-.1],size:[.42,.16,1.4],cut:0,type:STEEL})
      }
    })
    slab([1,B-1,0],{at:[-.9,H+.35,0],size:[1.7,.7,1.5],cut:.12,type:PAINTED,paint:SLATE});slab([2,B-1,0],{at:[1.3,H+.2,.2],size:[1.2,.42,1.6],cut:.08,type:PAINTED,paint:PALE})
    slab([1,B-1,0],{at:[-1.4,H+1.5,.3],size:[.1,2.4,.1],cut:.03,type:STEEL})
  }}
}
