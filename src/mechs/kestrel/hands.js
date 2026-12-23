// Both hands, drawn once for the left. Origin at the wrist, fingers towards -y, the palm faces -x and
// the thumb is on +z. The fist closes round a bar along z at GRIP.
export const GRIP=[-.16,-.70,0],KNUCKLE=[.16,-.60,0],MIDDLE=[.03,-.93,0]
export function palm(f){f.pad('dark',[.05,-.3,0],.36,.62,.72)}
export function fingers(f){for(let i=0;i<4;i++)f.link('mid',[KNUCKLE[0],KNUCKLE[1],.27-i*.18],[MIDDLE[0],MIDDLE[1],.27-i*.18],.085)}
export function tips(f){for(let i=0;i<4;i++)f.link('mid',[MIDDLE[0],MIDDLE[1],.27-i*.18],[-.3,-.88,.27-i*.18],.08)}
export function thumb(f){f.link('mid',[-.05,-.25,.38],[-.3,-.6,.42],.09)}
