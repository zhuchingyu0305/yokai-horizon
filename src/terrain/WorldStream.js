import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {height} from './region.js';
import {chunkSize,regionAt} from './frontiers.js';

// LODs share a perimeter. At Westmere its 1.5625 m samples exactly match the original mesh.
function tileGeometry(cx,cz,n){
  const pos=[],indices=[],colors=[],tint=new T.Color();
  const left=cx-50,top=cz-50;
  function vertex(x,z){
    const y=height(x,z);
    pos.push(x,y,z);tint.set(regionAt(x,z).color).multiplyScalar(.92+.06*Math.sin(x*.031+z*.022));
    if(y>75)tint.lerp(new T.Color('#dde3e5'),T.MathUtils.smoothstep(y,75,106));
    colors.push(tint.r,tint.g,tint.b);return pos.length/3-1;
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)vertex(left+100*i/n,top+100*j/n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
    if(i&&j&&i<n-1&&j<n-1){indices.push(a,c,b,b,c,d);continue}
    const ring=[];
    function edge(start,end,border){
      ring.push(start);
      if(!border)return;
      for(let k=1;k<64/n;k++){
        const t=k*n/64;
        ring.push(vertex(pos[start*3]*(1-t)+pos[end*3]*t,pos[start*3+2]*(1-t)+pos[end*3+2]*t));
      }
    }
    edge(a,c,i===0);edge(c,d,j===n-1);edge(d,b,i===n-1);edge(b,a,j===0);
    const center=vertex(left+100*(i+.5)/n,top+100*(j+.5)/n);
    ring.forEach((v,k)=>indices.push(center,v,ring[(k+1)%ring.length]));
  }
  const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export class WorldStream{
  constructor(scene,collision,material){
    this.tiles=[];this.collision=collision;this.radius=2;this.loaded=new Set();this.group=new T.Group();scene.add(this.group);
    for(let z=-8;z<=8;z++)for(let x=-8;x<=8;x++){
      if(Math.max(Math.abs(x),Math.abs(z))<=2)continue;
      const far=tileGeometry(x*chunkSize,z*chunkSize,4);
      const mesh=new T.Mesh(far,material);this.group.add(mesh);
      this.tiles.push({x,z,mesh,far,playable:Math.max(Math.abs(x),Math.abs(z))<=7});
    }
  }
  unload(tile){
    this.collision.layers.splice(this.collision.layers.indexOf(tile.layer),1);
    tile.mesh.geometry.dispose();tile.mesh.geometry=tile.far;tile.mesh.receiveShadow=false;
    this.loaded.delete(tile);tile.layer=null;
  }
  update(p){
    const x=Math.round(p.x/chunkSize),z=Math.round(p.z/chunkSize);
    const distance=t=>Math.max(Math.abs(t.x-x),Math.abs(t.z-z));
    for(const tile of this.loaded)if(distance(tile)>this.radius+1)this.unload(tile);
    let next=null,min=Infinity;
    for(const tile of this.tiles){
      if(!tile.playable||tile.layer||distance(tile)>this.radius)continue;
      const d=(tile.x*100-p.x)**2+(tile.z*100-p.z)**2;
      if(d<min){next=tile;min=d}
    }
    if(next){
      const g=tileGeometry(next.x*100,next.z*100,16);
      next.layer={kind:'terrain',g,bvh:new MeshBVH(g),offset:new T.Vector3(),streamed:true};
      this.collision.layers.push(next.layer);next.mesh.geometry=g;next.mesh.receiveShadow=true;this.loaded.add(next);
    }
  }
}
