// What a shot counts as, for everything that answers one kind of fire. A gun can say so itself with `family`.
//   explosive  missiles, and shells that burst
//   big        one heavy shot
//   stream     many light ones
export const BIG=30                // damage that makes a shot big
export const family=s=>s.family||(s.kind==='missile'||s.kind==='shell'&&s.splash>0?'explosive':s.damage>=BIG?'big':'stream')
// What can be shot out of the air. The siege tube's rocket wears a steel nose that small rounds bounce off.
export const catchable=s=>!s.armoured&&['missile','shell'].includes(s.kind)&&!s.throws&&!s.returns&&family(s)==='explosive'
