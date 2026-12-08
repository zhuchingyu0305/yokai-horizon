import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';

export const STEP=.30, WALKABLE=Math.SQRT1_2;
const down=new T.Vector3(0,-1,0);
const matrix=new T.Matrix4(),v=new T.Vector3(),near=new T.Vector3(),onAxis=new T.Vector3(),normal=new T.Vector3();
const escapeRays=[new T.Vector3(.98,.09,.14).normalize(),new T.Vector3(-.37,.19,.91).normalize(),new T.Vector3(-.57,.23,-.79).normalize()];
const bounds=new T.Box3(),axis=new T.Line3(),ray=new T.Ray();

export class CollisionWorld{
  constructor(scene){
    this.buildings=[];this.scene=scene;this.parts=new Map();this.layers=[];this.actors=new Map();
    this.probes=new T.Group();this.probes.visible=false;scene.add(this.probes);
    this.debug=new T.Group();this.debug.visible=false;scene.add(this.debug);
  }
  addMesh(mesh,kind='solid'){
    if(typeof kind==='object')kind=kind.climbable===false?'noClimb':'climb';
    if(mesh.userData.climbable===false)kind='noClimb';
    mesh.updateWorldMatrix(true,false);
    const g=mesh.geometry,pos=g.attributes.position,idx=g.index;
    let array=this.parts.get(kind);if(!array)this.parts.set(kind,array=[]);
    const count=mesh.isInstancedMesh?mesh.count:1;
    for(let n=0;n<count;n++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(n,matrix);matrix.premultiply(mesh.matrixWorld)}else matrix.copy(mesh.matrixWorld);
      for(let i=0;i<(idx?.count??pos.count);i++){
        v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(matrix);array.push(v.x,v.y,v.z);
      }
    }
  }
  addTree(root,kind){root.traverse(m=>{if(m.isMesh&&!m.userData.decoration)this.addMesh(m,kind)})}
  finish(){
    for(const [kind,positions] of this.parts){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      const [type,id,part]=kind.split(':');
      this.layers.push({kind:type,building:id?this.buildings.find(b=>b.plan.id===id):null,part,g,bvh:new MeshBVH(g),offset:new T.Vector3()});
    }
    this.parts.clear();
  }
  movingBox(mesh){
    const g=mesh.geometry.clone().scale(mesh.scale.x,mesh.scale.y,mesh.scale.z).applyQuaternion(mesh.quaternion);
    const layer={kind:'solid',moving:true,g,bvh:new MeshBVH(g),offset:mesh.position,enabled:true};
    this.layers.push(layer);return layer;
  }
  body(obj,r=.35,h=1.7){obj.userData.collision=this;this.actors.set(obj,{r,h})}
  toggle(){
    if(!this.debug.children.length){
      for(const layer of this.layers){
        if(layer.streamed)continue;
        const lines=new T.LineSegments(new T.WireframeGeometry(layer.g),new T.LineBasicMaterial({color:layer.kind==='climb'?'#ffa748':'#53dce3',transparent:true,opacity:.55}));
        lines.onBeforeRender=()=>{lines.material.opacity=layer.enabled===false?0:.55;lines.position.copy(layer.offset);lines.updateMatrixWorld()};lines.frustumCulled=false;this.debug.add(lines);
      }
      for(const [obj,{r,h}] of this.actors){
        const lines=new T.Mesh(new T.CapsuleGeometry(r,Math.max(0,h-2*r),3,8),new T.MeshBasicMaterial({wireframe:true,color:'#ffe799'}));
        obj.add(lines);lines.position.y=h/2;lines.scale.set(1/obj.scale.x,1/obj.scale.y,1/obj.scale.z);lines.visible=false;obj.userData.debugCapsule=lines;
      }
    }
    this.debug.visible=!this.debug.visible;this.probes.visible=this.debug.visible;
    for(const obj of this.actors.keys())obj.userData.debugCapsule.visible=this.debug.visible;
  }
  cast(origin,dir,max=Infinity,groundOnly=false,filter=null){
    let best=null;
    for(const l of this.layers){
      if(l.enabled===false||(filter&&!filter(l)))continue;
      ray.origin.copy(origin).sub(l.offset);ray.direction.copy(dir);
      const hit=l.bvh.raycastFirst(ray,groundOnly?T.FrontSide:T.DoubleSide,0,max);
      if(hit&&(!best||hit.distance<best.distance)){best=hit;hit.point.add(l.offset);hit.kind=l.kind;hit.layer=l}
    }
    return best;
  }
  climbCast(origin,dir,max){
    return this.cast(origin,dir,max,true,l=>l.kind!=='interior');
  }
  floor(p,raise=.02){const origin=new T.Vector3(p.x,p.y+raise,p.z);return this.cast(origin,down,Infinity,true)}
  embedded(obj,foot){
    // A capsule wholly inside a thick closed mesh can miss every triangle.
    // From its middle, the first faces in several directions are then exit faces.
    const mid=foot.clone();mid.y+=this.actors.get(obj).h*.5;
    return this.layers.some(layer=>{
      if(layer.enabled===false||layer.kind==='terrain')return false;
      ray.origin.copy(mid).sub(layer.offset);
      return escapeRays.every(dir=>{
        ray.direction.copy(dir);
        const hit=layer.bvh.raycastFirst(ray,T.DoubleSide,0,32);
        return hit&&hit.face.normal.dot(dir)>.005;
      });
    });
  }
  canStand(obj,foot,includeActors=true,stepClearance=0,ignoreLayer=null){
    const {r,h}=this.actors.get(obj)??{r:.35,h:1.7};
    for(const layer of this.layers){
      if(layer.enabled===false||layer===ignoreLayer)continue;
      axis.start.copy(foot).sub(layer.offset);axis.start.y+=r+stepClearance;
      axis.end.copy(axis.start);axis.end.y+=h-2*r-stepClearance;
      bounds.makeEmpty().expandByPoint(axis.start).expandByPoint(axis.end).expandByScalar(r);
      const blocked=layer.bvh.shapecast({
        intersectsBounds:box=>box.intersectsBox(bounds),
        intersectsTriangle:tri=>{
          if(tri.closestPointToSegment(axis,near,onAxis)>=r-.002)return false;
          // Only the lower hemisphere can touch the supporting incline.
          tri.getNormal(normal);
          return !(normal.y>=WALKABLE&&onAxis.y<=axis.start.y+.002&&near.y<=axis.start.y);
        }
      });
      if(blocked)return false;
    }
    if(!includeActors)return true;
    for(const [other,body] of this.actors){
      if(other===obj||!other.visible||other.userData.dead||!other.parent)continue;
      const q=other.position,dy=Math.max(0,q.y+body.r-(foot.y+h-r),foot.y+r-(q.y+body.h-body.r));
      if(Math.hypot(foot.x-q.x,dy,foot.z-q.z)<r+body.r)return false;
    }
    return true;
  }
  move(obj,dx,dz,dt,{grounded=true,climb=false,resolveGround=true,slopeSupport=null}={}){
    const p=obj.position,{r,h}=this.actors.get(obj);let climbing=false;
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(.48*r)));
    for(let step=0;step<count;step++){
      const dest=p.clone();dest.x+=dx/count;dest.z+=dz/count;
      const floor=resolveGround&&grounded?this.floor(dest,STEP+.015):slopeSupport;
      if(grounded&&floor){
        const n=floor.face.normal,steep=n.y<WALKABLE;
        if(steep){
          const length=Math.hypot(n.x,n.z)||1;
          const uphill=Math.min(0,((dest.x-p.x)*n.x+(dest.z-p.z)*n.z)/length);
          climbing=climb&&(floor.kind==='climb'||floor.kind==='terrain')&&uphill<0;
          if(!climbing){dest.x+=(dt/count*2.6-uphill)*n.x/length;dest.z+=(dt/count*2.6-uphill)*n.z/length}
        }
        const support=resolveGround&&(steep?this.floor(dest,STEP+.015):floor);
        if(support&&Math.abs(support.point.y-p.y)<=STEP+.001&&(support.face.normal.y>=WALKABLE||climbing))dest.y=support.point.y;
      }
      for(let pass=0;pass<4;pass++){
        let contact=false;
        for(const layer of this.layers){
          if(layer.enabled===false||layer.kind==='terrain')continue;
          axis.start.copy(dest).sub(layer.offset);axis.start.y+=r;
          axis.end.copy(axis.start);axis.end.y+=h-2*r;
          bounds.makeEmpty().expandByPoint(axis.start).expandByPoint(axis.end).expandByScalar(r+.002);
          layer.bvh.shapecast({intersectsBounds:b=>b.intersectsBox(bounds),intersectsTriangle:tri=>{
            const distance=tri.closestPointToSegment(axis,near,onAxis);
            if(distance>=r-.00005)return false;
            // Let the leading edge pass a low riser. The foot ray places the
            // capsule on the tread as soon as its center crosses the edge.
            if(grounded&&Math.max(tri.a.y,tri.b.y,tri.c.y)+layer.offset.y<=p.y+STEP+.001)return false;
            tri.getNormal(normal);
            if(normal.y>=WALKABLE&&near.y+layer.offset.y<=dest.y+STEP+.002)return false;
            const separation=onAxis.clone().sub(near);
            if(Math.abs(separation.y)>r*.97)return false;
            separation.y=0;
            if(separation.lengthSq()<1e-10){separation.copy(normal);separation.y=0}
            if(!separation.lengthSq())return false;
            separation.normalize().multiplyScalar(r-distance+.0001);
            dest.add(separation);axis.start.add(separation);axis.end.add(separation);contact=true;
            if(climb&&layer.kind==='climb'&&dx*normal.x+dz*normal.z<-.00001)climbing=true;
            return false;
          }});
        }
        for(const [other,body] of this.actors){
          if(other===obj||!other.visible||other.userData.dead||!other.parent)continue;
          const q=other.position,dy=Math.max(0,q.y+body.r-(dest.y+h-r),dest.y+r-(q.y+body.h-body.r));
          const min=Math.sqrt(Math.max(0,(r+body.r)**2-dy*dy)),x=dest.x-q.x,z=dest.z-q.z,d=Math.hypot(x,z);
          if(d<min){dest.x+=(d?x/d:1)*(min-d);dest.z+=(d?z/d:0)*(min-d);contact=true}
        }
        if(!contact)break;
      }
      if(climbing)dest.y+=2.75*dt/count;
      p.copy(dest);
    }
    return climbing;
  }
}
