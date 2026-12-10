// When a defeated creature comes back, by encounter kind (in-game time, WorldClock hours).
//   'morning'  at the first 6:00 after its defeat (lantern ghosts: so the next night)
//   a number   that many in-game days after its defeat
//   null       never: story enemies stay gone
// Kodama are never defeated; for them this is when a befriended one has a new gift.
export const respawn={wolf:'morning',boar:'morning',slime:'morning',bandit:'morning',kappa:'morning',lantern:'morning',kodama:2,tanuki:3,guardian:null};

// The clock hour at which a creature of `kind` defeated at `hours` returns (Infinity: never).
export function returnsAt(kind,hours){
  const rule=respawn[kind];
  if(rule==null)return Infinity;
  if(rule==='morning')return (Math.floor((hours-6)/24)+1)*24+6;
  return hours+rule*24;
}
