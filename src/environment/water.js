import {riverSurface} from './riverSurface.js';
import * as T from 'three';
import {riverX,height} from '../terrain/region.js';
import {shape,ball,box,random} from '../shaders/palette.js';
import {reedPond} from '../terrain/frontiers.js';
export function lakeOutcrop(scene,collision){
  const rock=shape(scene,ball,'#8b9e93',38,.7,56,1.8,3,1.8);collision.addMesh(rock);return rock;
}
export function waterways(scene,collision,sunDirection){
  lakeOutcrop(scene,collision);
  const {material:water,time}=riverSurface(sunDirection);
  // Sample the riverbed on the same terrain used by physics. The water extends
  // under both banks so the terrain, rather than a straight mesh edge, cuts the shore.
  function basin(rows,columns,surfaceY,point,current=()=>[0,0]){
    const positions=[],depth=[],flow=[],indices=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
      const [x,z]=point(i,j);positions.push(x,surfaceY,z);depth.push(surfaceY-height(x,z));flow.push(...current(i,j,x,z));
      if(i&&j){const d=i*(columns+1)+j,b=d-columns-1;indices.push(b-1,d-1,b,d-1,d,b)}
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('bedDepth',new T.Float32BufferAttribute(depth,1));geometry.setAttribute('flow',new T.Float32BufferAttribute(flow,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,water);mesh.receiveShadow=true;mesh.renderOrder=1;scene.add(mesh);// transparent layers draw in a fixed order: river, then falls and wakes, then spray
  }
  basin(12,48,reedPond.level,(i,j)=>{const a=j*Math.PI/24,r=1.3*i/12;
    return [reedPond.x+reedPond.rx*r*Math.cos(a),reedPond.z+reedPond.rz*r*Math.sin(a)]});
  basin(16,64,0,(i,j)=>[(j/64-.5)*1700,590+i*17],()=>[.08,.12]);
  // River current follows the channel and slows toward the banks.
  basin(446,12,-.22,(i,j)=>{const z=i-223;return [riverX(z)+(j-6)*1.2,z]},(i,j,x,z)=>{
    const dx=(riverX(z+1)-riverX(z-1))/2,l=Math.hypot(dx,1),speed=.95*Math.sqrt(Math.max(0,1-Math.abs(j-6)/6.5));
    return [dx/l*speed,1/l*speed];
  });
  basin(23,96,-.215,(ring,segment)=>{
    const a=segment*Math.PI/48,r=ring/23;
    return [38+23*r*Math.cos(a),46+31*r*Math.sin(a)];
  });
  for(let i=-6;i<=6;i++){
    const x=15+i*.88,y=1.05+.6*Math.cos((x-15)*.273);
    collision.addMesh(shape(scene,box,'#a68b67',x,y-.14,-6,.86,.28,3.1));// 2 cm gaps between planks; rail ends no longer flush with plank ends
    for(const side of [-1,1])collision.addMesh(shape(scene,box,'#d7c29c',x,y+.14,-6+side*1.5,.9,.55,.23));
  }
  for(const side of [-1,1]){
    const end=15+side*5.72;
    for(let i=0;i<4;i++){const x=end+side*(.3+i*.6),y=T.MathUtils.lerp(1.09,height(x,-6)+.03,(i+1)/4);// last step 3 cm above the ground, not in its plane
      collision.addMesh(shape(scene,box,'#ac997e',x,y-.13,-6,.62,.26,2.8))}
  }
  const rand=random(614),fish=[];
  for(let i=0;i<32;i++){
    const z=rand()*43-17,x=riverX(z)+(rand()-.5)*3.7;
    shape(scene,ball,'#82af6d',x,-.15,z,.2,.025,.16);
    if(i%4===0)fish.push(shape(scene,ball,'#e8a360',x,-.16,z,.09,.04,.25));
    const bx=riverX(z)+3;shape(scene,box,'#a1a861',bx,height(bx,z)+.4,z,.045,.9,.06);
  }
  return t=>{time.value=t;fish.forEach((f,i)=>{f.position.x=riverX(f.position.z)+Math.sin(t*.6+i)*1.3;f.rotation.y=Math.cos(t*.6+i)})};
}
