import {Vector3,MathUtils} from 'three';
import {validLanding} from '../physics/BuildingShell.js';

const down=new Vector3(0,-1,0);
// Lift outside the overhang before moving across it. Check the whole capsule
// path, including the return to standing height on a pitched roof.
export function roofMantle(c,wall){
  const p=c.player.position,shell=wall.layer.building,dir=wall.normal.clone().setY(0).normalize();
  const target=p.clone().addScaledVector(dir,-.83);
  const startY=shell.eave+shell.rise+1;
  target.y=startY;
  let hit=c.collision.climbCast(target,down,startY-p.y+.02),clearance=.72;
  const inReach=h=>h?.layer.building===shell&&h.face.normal.y>.766&&h.point.y>p.y+.05&&
    h.point.y-p.y<=2.22+.85*Math.hypot(h.face.normal.x,h.face.normal.z)/h.face.normal.y;
  if(!inReach(hit)||hit.layer.part!=='roof'||!validLanding(c,hit)){
    // The front balcony projects past the eaves. Reach around its outer lip
    // before rising; later the upper facade can be climbed from the balcony.
    target.copy(p).addScaledVector(dir,.50).y=startY;
    hit=c.collision.climbCast(target,down,startY-p.y+.02);
    if(!inReach(hit)||hit.layer.part!=='platform'||!validLanding(c,hit))return null;
    clearance=1.38;
  }
  const outside=p.clone().addScaledVector(dir,clearance);
  const above=outside.clone().setY(hit.point.y+.28);
  const path=[p.clone(),outside,above,hit.point.clone().setY(above.y),hit.point];
  const lengths=[0];let total=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],len=a.distanceTo(b),n=Math.ceil(len/.09);
    for(let j=1;j<=n;j++){
      const point=a.clone().lerp(b,j/n);
      if(shell.contains(point)||!c.collision.canStand(c.player,point))return null;
    }
    total+=len;lengths.push(total);
  }
  return {path,lengths,total,hit};
}
export function sampleMantle(route,t,out){
  const d=MathUtils.smoothstep(t,0,1)*route.total;
  for(let i=1;i<route.path.length;i++)if(d<=route.lengths[i]){
    return out.lerpVectors(route.path[i-1],route.path[i],(d-route.lengths[i-1])/(route.lengths[i]-route.lengths[i-1]||1));
  }
  return out.copy(route.hit.point);
}
