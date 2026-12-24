// How each mech takes punishment. Lengths of time are for Kestrel's 40 tonnes and are multiplied by the
// tempo of the body.
//   reel     how a hit rocks it: springs at `hz`, and how `loose` they are
//   stagger  catch steps: `pace` of a step, `lift` of the foot, `dip` of the hips, `sway` of the body,
//            `arms` thrown out for balance, `wide` between the feet
//   knee     beaten to one knee. `hand`, `guard` and `press` say what the arms do, see rise.js
//   rise     up from the ground. `style` is the way: knee, fists or kip. `gun` is the arm with a gun
//            too long to push up with. `wait` is the least it lies there
//   sink     the first half of a death by `kneel`. `both` knees, and `rest` if it stays there for good
//   death    how it goes when nothing throws it: a style of fall.js, how much further `ahead` or `aside`
//            to its left it goes than the last shot pushed
//   limp     its way with bad legs: how far it `sag`s onto one, how far it is `heave`d up over the good one and
//            throws its trunk over it in a `swing`, how much it `spare`s the bad one in time and weight, how much
//            of the foot it lets `drag`, and how far it is `hurt` into a hunch when it is nearly beaten. `guard`
//            is where its arms are held with bad legs
const COMMON={
  tempo:1,
  reel:{hz:1.5,loose:1},
  stagger:{pace:1,lift:1,dip:1,sway:1,arms:1,wide:0},
  knee:{down:null,hand:'down',guard:null,press:false,hold:.35,long:1.25},
  sink:{hand:null,guard:null,press:false,both:false,rest:false,hold:.6},
  fall:{stiff:1},
  death:{style:'kneel',ahead:1.6,aside:0},
  rise:{style:'knee',wait:1.1,seconds:3.9,hold:.25},
  limp:{sag:1,heave:1,swing:1,spare:1,drag:1,hurt:1,guard:{}}
}
const OWN={
  // A duellist: always gets the shield between itself and the shot, props itself on the pike.
  kestrel:{
    knee:{guard:'L',hold:.4},
    rise:{guard:'L',prop:'R',gun:'R',hold:.35},
    sink:{down:'R',hand:'R',guard:'L',hold:.9},
    death:{ahead:.3,aside:2.5},
    // The worse its legs, the more it hides behind the shield.
    limp:{guard:{'shoulder.L':[-.32,-.3,0],'elbow.L':[-.4,-.25,0]}}
  },
  // A gun carriage: every step is a stomp, nothing about it is quick, and the first try fails.
  thunderhead:{
    reel:{hz:1.15,loose:.7},
    stagger:{pace:1.12,lift:.65,dip:1.5,sway:.7,arms:.45,wide:.25},
    knee:{hand:'down',press:true,hold:.7,long:1.5},
    rise:{heaves:2,press:true,seconds:5.4,hold:.4,quick:1.15},
    sink:{both:true,hold:1.1},
    death:{ahead:4},
    // It grinds on. The step hardly changes, the whole block drops, and the foot ploughs the floor.
    limp:{sag:.75,heave:.2,swing:.5,spare:.5,drag:1.2}
  },
  // Tall and top heavy: it sways far, leans on its rifle, and folds up when it is done.
  longreach:{
    reel:{hz:1.25,loose:1.3},
    stagger:{pace:1.08,lift:.9,dip:.8,sway:1.4,arms:.45},
    knee:{down:'L',hand:'up',hold:.45,long:1.35},
    rise:{prop:'R',gun:'R',down:'L',hold:.4},
    death:{style:'crumple',ahead:2.6},
    // It props itself on the bad leg as on a crutch, and swings over it.
    limp:{sag:.85,heave:1.3,swing:.8,spare:1.1}
  },
  // A brawler: wide and low, catches itself on its fists, gets up like an ape, and dies sitting up.
  broadside:{
    stagger:{pace:.95,lift:.8,dip:1.6,sway:.85,arms:1.3,wide:.45},
    knee:{hand:'both',hold:.3,long:1.15},
    rise:{style:'fists',seconds:3.1,hold:.45},
    sink:{hand:'both',both:true,rest:true,hold:1.2},
    // Its short legs do little: it throws the trunk and the heavy arms over, and the bad leg swings after them.
    limp:{sag:.9,heave:1.1,swing:2,spare:.9}
  },
  // Light: many quick steps, and it is on its feet again before the dust settles.
  stiletto:{
    reel:{hz:1.9,loose:1.25},
    stagger:{pace:.78,lift:1.2,dip:.9,sway:1.25,arms:1.5},
    knee:{hand:'down',hold:.08,long:.85},
    rise:{style:'kip',wait:.7,seconds:1.6,hold:.1},
    death:{style:'skid',ahead:0},
    // It hops on the good leg, holds the other one up and hardly sets it down.
    limp:{sag:.8,heave:1.4,drag:-1,hurt:.8}
  }
}
export const poiseOf=mech=>{
  const own=OWN[mech.id]??{}
  return Object.fromEntries(Object.entries(COMMON).map(([k,v])=>[k,typeof v==='object'?{...v,...own[k]}:own[k]??v]))
}
