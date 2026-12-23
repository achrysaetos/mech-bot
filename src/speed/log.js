// What a fight ran like on this machine: how evenly the pictures came, what the graphics card and
// the page needed for them, and what happened in the pictures that came late.
const LONG=40,KEEP=12
const round=(n,d=1)=>+n.toFixed(d)
// Counts of times in half milliseconds, so that a long fight takes no memory.
function counts(){
  const bins=new Uint32Array(400);let total=0,sum=0
  return {
    add(ms){bins[Math.min(399,Math.max(0,ms*2|0))]++;total++;sum+=ms},
    get total(){return total},get mean(){return total?sum/total:0},
    share(p){let n=0;for(let i=0;i<400;i++)if((n+=bins[i])>=p*total)return (i+1)/2;return 0}
  }
}
export function log(){
  let gaps,work,late,least,happened=[],near=[0,0,0]
  function reset(){gaps=counts();work=counts();late=[];least=1;happened=[];near=[0,0,0]}
  reset()
  return {reset,
    event(e){if(happened.length<8&&!happened.includes(e.type))happened.push(e.type)},
    // `gap` is the time that the last picture stood, `busy` what the page itself worked on it.
    frame(gap,busy,at,scale){
      gaps.add(gap);work.add(busy);least=Math.min(least,scale)
      near[0]+=gap;near[1]+=busy;near[2]++
      if(gap>LONG){
        late.push({at:round(at),gap:round(gap),busy:round(busy),after:happened.join(' ')})
        if(late.length>KEEP)late.sort((a,b)=>b.gap-a.gap).length=KEEP
      }
      happened=[]
    },
    // Since the last call.
    recent(){
      const [gap,busy,n]=near
      near=[0,0,0]
      return {perSecond:gap?Math.round(1000*n/gap):0,busy:round(n?busy/n:0)}
    },
    read:()=>({pictures:gaps.total,perSecond:round(gaps.total?1000/gaps.mean:0),gap:{middle:gaps.share(.5),p95:gaps.share(.95),p99:gaps.share(.99)},
      busy:{middle:work.share(.5),p99:work.share(.99)},leastScale:round(least,2),late:late.toSorted((a,b)=>a.at-b.at)})
  }
}
