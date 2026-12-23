// Holds a fight at 60 pictures a second by drawing fewer pixels when the graphics card needs too
// long, and more again when it has time. It asks the card how long a picture took. Browsers that do
// not tell, such as Safari, get the older way: draw less when pictures come late, and go back if
// that did not help, because then something else is the limit.
export const GOAL=12.5,LATE=14.8,EARLY=11
const WINDOW=30,SETTLE=8        // pictures per decision, pictures to skip after a change
const {min,max}=Math
const middle=list=>list.toSorted((a,b)=>a-b)[list.length>>1]

// The scale at which a picture that took `ms` at `scale` takes GOAL. `way` is one of WAYS in quality.js.
export function fit(scale,ms,{cost,least}){
  const want=cost(scale)*GOAL/ms
  let low=least,high=1
  for(let i=0;i<12;i++){const mid=(low+high)/2;cost(mid)>want?high=mid:low=mid}
  return low
}

// `ask` is the timer of the graphics card, or null.
export function pacer(ask,way){
  const {least}=way
  let scale=1,list=[],skip=SETTLE,late=0,early=0,shown=null
  // For the older way.
  let sum=0,count=0,slow=0,before=null,rest=0,wait=12
  function change(to){
    to=min(1,max(least,to))
    if(Math.abs(to-scale)<.02)return
    scale=to;list=[];skip=SETTLE;late=early=0
  }
  function decide(){
    const ms=shown=middle(list)
    list=[]
    late=ms>LATE?late+1:0;early=ms<EARLY&&scale<1?early+1:0
    // Down at once when it is far off, otherwise after a second look. Up only after a calm while.
    if(late>1||ms>LATE*1.3)change(fit(scale,ms,way))
    else if(early>5)change(min(scale*1.1,fit(scale,ms,way)))
  }
  function guess(interval){
    sum+=interval
    if(++count<45)return
    const mean=sum/count
    sum=count=0
    if(before&&mean>before.mean*.93){scale=before.scale;before=null;rest=wait;wait*=4;return}
    before=null
    if(rest>0){rest--;return}
    slow=mean>18.5?slow+1:0
    if(slow>1&&scale>least){before={mean,scale};scale=max(least,scale*.82)}
  }
  return {
    get scale(){return scale},
    // Milliseconds of the card for a picture, the middle value of the last half second. Null if it does not tell.
    get card(){return shown},
    set(value){scale=min(1,max(least,value));list=[];skip=SETTLE;late=early=0;before=null},
    draw(picture){ask?ask.time(picture):picture()},
    // After every picture, with the time since the last one.
    frame(interval){
      if(!ask)return guess(interval)
      for(const ms of ask.answers()){
        if(skip>0)skip--
        else if(list.push(ms)===WINDOW)decide()
      }
    }
  }
}

// One query around a whole picture. Parts of a picture cannot be timed this way, see meter.js.
export function timer(gl){
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return null
  const waiting=[],spare=[],found=[]
  return {
    time(picture){
      if(waiting.length>7)return picture()
      const q=spare.pop()??gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);picture();gl.endQuery(ext.TIME_ELAPSED_EXT)
      waiting.push(q)
    },
    // Answers come a few pictures later. After a break in the clock of the card none of them counts.
    answers(){
      found.length=0
      const broken=gl.getParameter(ext.GPU_DISJOINT_EXT)
      while(waiting.length&&(broken||gl.getQueryParameter(waiting[0],gl.QUERY_RESULT_AVAILABLE))){
        const q=waiting.shift()
        if(!broken)found.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
        spare.push(q)
      }
      return found
    }
  }
}
