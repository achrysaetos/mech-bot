// A gun that is fed from elsewhere on the body fires on without its feed, but slower. The zone of the
// feed says how much slower: zones:{belt:{hp:110,sheds:true,lost:{feed:{rotaryR:1.8}}}}. wear.js puts it on the clock.
export const starved=(f,id)=>f.gone.reduce((slow,zone)=>slow*(f.mech.zones[zone].lost.feed?.[id]??1),1)
