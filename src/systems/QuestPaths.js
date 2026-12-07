import {Vector3} from 'three';
import {height,roadDistance,waterDistance} from '../terrain/region.js';
import {crownvale} from '../data/crownvale.js';
import {STEP} from '../physics/CollisionWorld.js';

// A min-heap keeps the open set cheap on long cross-region searches.
class Frontier{
  nodes=[];
  push(entry){
    let i=this.nodes.length;this.nodes.push(entry);
    while(i){const parent=(i-1)>>1;if(this.nodes[parent].score<=entry.score)break;
      this.nodes[i]=this.nodes[parent];i=parent}
    this.nodes[i]=entry;
  }
  pop(){
    const first=this.nodes[0],last=this.nodes.pop();
    if(this.nodes.length){let i=0;
      while(2*i+1<this.nodes.length){let child=2*i+1;
        if(child+1<this.nodes.length&&this.nodes[child+1].score<this.nodes[child].score)child++;
        if(this.nodes[child].score>=last.score)break;
        this.nodes[i]=this.nodes[child];i=child}
      this.nodes[i]=last;
    }
    return first;
  }
}

const offsets=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
export class QuestPaths{
  constructor(world,actor){
    this.world=world;this.actor=actor;this.cache=new Map();this.links=new Map();
    this.movers=world.layers.filter(l=>l.moving).map(l=>[l,l.offset.clone(),l.enabled]);
  }
  refresh(){
    let changed=false;
    for(const entry of this.movers){const [layer,old,enabled]=entry;if(enabled!==layer.enabled||old.distanceToSquared(layer.offset)>.01){entry[2]=layer.enabled;old.copy(layer.offset);changed=true}}
    if(changed){this.cache.clear();this.links.clear()}
    return changed;
  }
  surface(x,z){
    const b=crownvale.bounds;
    if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)return null;
    const bridge=Math.abs(z+6)<1.12&&Math.abs(x-15)<8.25;
    if(!bridge&&waterDistance(x,z)<.36)return null;
    const y=height(x,z),origin=new Vector3(x,y+(bridge?5:.34),z);
    const hit=this.world.floor(origin,0);
    if(!hit||hit.face.normal.y<.72||(!bridge&&Math.abs(hit.point.y-y)>.5))return null;
    if(bridge&&waterDistance(x,z)<.36&&hit.kind==='terrain')return null;
    if(!this.world.canStand(this.actor,hit.point,false,STEP))return null;
    return hit.point;
  }
  cell(x,z){
    const id=x+','+z;
    if(!this.cache.has(id)){const p=this.surface(x,z);
      this.cache.set(id,p?{id,p,road:roadDistance(x,z)<1.9}:null)}
    return this.cache.get(id);
  }
  connected(a,b){
    const id=a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;
    if(this.links.has(id))return this.links.get(id);
    const d=a.p.distanceTo(b.p),mid=a.p.clone().lerp(b.p,.5);
    const floor=this.surface(mid.x,mid.z);
    let ok=!!floor&&Math.abs(floor.y-mid.y)<.33&&Math.abs(a.p.y-b.p.y)<d*.69;
    if(ok){
      // The swept centre catches thin walls that fall between sampled capsules.
      const origin=a.p.clone();origin.y+=.85;
      ok=!this.world.cast(origin,b.p.clone().sub(a.p).normalize(),d);
    }
    this.links.set(id,ok);return ok;
  }
  *search(start,goal){
    const open=new Frontier(),cost=new Map(),parents=new Map();
    const dist=p=>Math.hypot(goal.x-p.x,goal.z-p.z);
    let first=null,bestDistance=Infinity;
    const sx=Math.round(start.x),sz=Math.round(start.z);
    for(let ring=0;ring<=3&&!first;ring++)for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==ring)continue;
      yield;
      const n=this.cell(sx+dx,sz+dz);if(!n)continue;
      const d=n.p.distanceTo(start);
      if(d>=bestDistance)continue;
      const origin=start.clone();origin.y+=.8;
      const end=n.p.clone();end.y+=.8;
      if(d>.01&&this.world.cast(origin,end.sub(origin).normalize(),d))continue;
      first=n;bestDistance=d;
    }
    if(!first)return [];
    open.push({node:first,g:0,score:dist(first.p)});cost.set(first.id,0);
    let best=first,closest=dist(first.p),expanded=0;
    // Once near a solid target (or cliff), return its nearest reachable approach.
    let nearBudget=Infinity;
    while(open.nodes.length&&expanded<14000&&nearBudget>0){
      const {node,g}=open.pop();if(g!==cost.get(node.id))continue;
      expanded++;nearBudget--;
      const remaining=dist(node.p);
      if(remaining<closest){closest=remaining;best=node}
      if(remaining<.8)break;
      if(remaining<4)nearBudget=Math.min(nearBudget,200);
      for(const [dx,dz] of offsets){
        yield;
        const x=node.p.x+dx,z=node.p.z+dz,n=this.cell(x,z);
        if(!n||!this.connected(node,n))continue;
        if(dx&&dz&&(!this.cell(x,node.p.z)||!this.cell(node.p.x,z)))continue;
        const next=g+node.p.distanceTo(n.p)*(n.road?1:1.4);
        if(next>=(cost.get(n.id)??Infinity))continue;
        cost.set(n.id,next);parents.set(n.id,node);
        open.push({node:n,g:next,score:next+dist(n.p)*1.14});
      }
    }
    const path=[];for(let n=best;n;n=parents.get(n.id))path.push(n.p);
    path.reverse();return path;
  }
}
