import {Vector3,Ray,DoubleSide} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {localPoint} from '../data/westmere.js';

export class BuildingShell{
  constructor(plan,base){
    this.plan=plan;this.base=base;this.eave=base+.18+plan.floors*2.95;
    this.rise=plan.floors===2?2.4:2.05;
  }
  contains(p){
    const q=localPoint(this.plan,p),{w,d}=this.plan;
    return Math.abs(q.x)<w/2&&Math.abs(q.z)<d/2&&
      p.y<this.eave+this.rise*(1-Math.abs(q.x)/(w/2+.42))-.035;
  }
  outward(hit){
    const q=localPoint(this.plan,hit.point),n=hit.face.normal;
    const local=localPoint(this.plan,{x:this.plan.x+n.x,z:this.plan.z+n.z});
    const {w,d}=this.plan;
    return (Math.abs(q.x)>=w/2-.03&&q.x*local.x>0&&Math.abs(local.x)>.65)||
           (Math.abs(q.z)>=d/2-.03&&q.z*local.z>0&&Math.abs(local.z)>.65);
  }
  crossing(a,b){
    if(!this.door||this.door.layer.enabled||a.distanceToSquared(b)>.64)return 0;
    const u=localPoint(this.plan,a),v=localPoint(this.plan,b),front=this.plan.d/2;
    if((u.z>=front)===(v.z>=front))return 0;
    const t=(front-u.z)/(v.z-u.z),x=u.x+(v.x-u.x)*t,y=a.y+(b.y-a.y)*t;
    return Math.abs(x)<=.52&&y>=this.base-.25&&y<this.base+.64?(v.z<front?1:-1):0;
  }
}
// Landmark towers have polygonal drums. Test their closed mesh in local space
// so open watch platforms and the space beneath the canopy remain accessible.
export function closedLandmark(plan,meshes){
  const parts=meshes.map(mesh=>{
    mesh.updateWorldMatrix(true,false);
    const g=mesh.geometry;g.computeBoundingBox();
    return {inverse:mesh.matrixWorld.clone().invert(),box:g.boundingBox,bvh:new MeshBVH(g.clone())};
  });
  const ray=new Ray(undefined,new Vector3(.86,.13,.48).normalize());
  return {plan,base:meshes[0].parent.position.y,contains(p){
    return parts.some(({inverse,box,bvh})=>{
      ray.origin.copy(p).addScaledVector(sky,.02).applyMatrix4(inverse);
      if(!box.containsPoint(ray.origin))return false;
      const hit=bvh.raycastFirst(ray,DoubleSide);
      return hit&&hit.face.normal.dot(ray.direction)>0;
    });
  }};
}
const sky=new Vector3(0,1,0);
export function validLanding(c,hit){
  if(!hit||hit.layer.enabled===false||!c.collision.layers.includes(hit.layer)||!c.collision.canStand(c.player,hit.point))return false;
  if(c.collision.buildings.some(b=>b.contains(hit.point)))return false;
  return !hit.layer.building||(!c.collision.cast(hit.point.clone().addScaledVector(sky,.02),sky)&&
    ['roof','platform'].includes(hit.layer.part));
}
