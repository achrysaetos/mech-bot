// Draws fewer pixels when frames come too slowly. If that does not help, something else is the
// limit, such as a screen that shows 30 frames a second. Then it goes back, and waits longer each time before it tries again.
const WINDOW=45,SLOW=21,LEAST=.6,STEP=.82
export function governor(){
  let scale=1,sum=0,count=0,slow=0,before=null,rest=0,wait=12
  return {
    get scale(){return scale},
    frame(ms){
      sum+=ms
      if(++count<WINDOW)return
      const mean=sum/count
      sum=count=0
      if(before&&mean>before.mean*.93){scale=before.scale;before=null;rest=wait;wait*=4;return}
      before=null
      if(rest>0){rest--;return}
      // Two slow windows in a row, because one hitch says nothing about the card.
      slow=mean>SLOW?slow+1:0
      if(slow>1&&scale>LEAST){before={mean,scale};scale=Math.max(LEAST,scale*STEP)}
    }
  }
}
