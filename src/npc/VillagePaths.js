import {inn,inLot} from '../data/westmere.js';
import * as T from 'three';
import {height,waterDistance} from '../terrain/region.js';

// A one-metre village graph. Sample clearance once per cell against the same
// geometry the actors use, including the half-width needed around corners.
export class VillagePaths{
  constructor(collision,door){this.collision=collision;this.door=door;this.cells=new Map()}
  open(x,z){
    const id=x+','+z;if(this.cells.has(id))return this.cells.get(id);
    if(waterDistance(x,z)<.4)return false;
    const y=height(x,z);let open=true;
    if(this.door&&inLot(inn,x,z,1.7)){
      const foot=this.collision.floor(new T.Vector3(x,y+.32,z),0);
      open=!!foot&&this.collision.canStand(null,foot.point,false,0,this.door.layer);
      this.cells.set(id,open);return open;
    }
    for(const [ox,oz] of [[0,0],[-.32,-.32],[.32,.32],[-.32,.32],[.32,-.32]]){
      const hit=this.collision.floor(new T.Vector3(x+ox,y+24,z+oz),0);
      if(hit&&hit.point.y>y+.29){open=false;break}
    }
    this.cells.set(id,open);return open;
  }
  nearest(x,z){
    let best=null,distance=Infinity;
    for(let a=Math.round(x)-3;a<=Math.round(x)+3;a++)for(let b=Math.round(z)-3;b<=Math.round(z)+3;b++){
      const d=Math.hypot(a-x,b-z);if(d<distance&&this.open(a,b)){distance=d;best=[a,b]}
    }
    return best;
  }
  route(p,goal){
    const start=this.nearest(p.x,p.z),end=this.nearest(...goal);if(!start||!end)return [];
    const nodes=[start],parents=new Map([[String(start),null]]);
    let found=false;
    for(const node of nodes){
      if(String(node)===String(end)){found=true;break}
      for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]]){
        const x=node[0]+dx,z=node[1]+dz,key=x+','+z;
        if(x< -32||x>19||z< -23||z>37||parents.has(key)||!this.open(x,z))continue;
        if(dx&&dz&&(!this.open(x,node[1])||!this.open(node[0],z)))continue;
        parents.set(key,node);nodes.push([x,z]);
      }
    }
    if(!found)return [];
    const path=[];for(let n=end;n;n=parents.get(String(n)))path.unshift(n);
    if(Math.hypot(end[0]-goal[0],end[1]-goal[1])<1.1)path.push(goal);
    return path;
  }
}
