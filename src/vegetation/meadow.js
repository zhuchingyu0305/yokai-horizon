import {lots,inLot} from '../data/westmere.js';
import {surfaces} from '../data/surfaces.js';
import * as T from 'three';
import {height,roadDistance,waterDistance} from '../terrain/region.js';
import {random,paint,haze,ball,pole,spike} from '../shaders/palette.js';

export function landscape(scene,collision){
  const rand=random(928), dummy=new T.Object3D(), batches=new Map();
  const wind={value:0}, hero={value:new T.Vector3()};
  const solids=[];let treeTint=null;
  function scatter(key,geo,color,x,y,z,sx,sy,sz,tilt=0){
    const tile=key==='grass'?50:64;
    const cell=key+':'+Math.floor(x/tile)+':'+Math.floor(z/tile);
    if(!batches.has(cell))batches.set(cell,{key,geo,color,items:[],tints:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(0,rand()*6.28,tilt);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
    const batch=batches.get(cell);batch.items.push(dummy.matrix.clone());
    if(treeTint)batch.tints.push(treeTint);
  }
  const crown=new T.IcosahedronGeometry(1,1),cp=crown.attributes.position,cn=crown.attributes.normal,shades=[];
  for(let i=0;i<cp.count;i++){
    const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),bulge=1+.09*Math.sin(x*8+y*4)*Math.cos(z*7);
    cp.setXYZ(i,x*bulge,y*bulge,z*bulge);cn.setXYZ(i,x*.86,(y+.28)*.82,z*.86);
    const light=.82+.16*(y+1)/2;shades.push(light,light,.94*light);
  }
  crown.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const leaves=document.createElement('canvas');leaves.width=leaves.height=64;const ctx=leaves.getContext('2d');
  for(let i=0;i<15;i++){const a=i*2.4,r=5+3*(i%7);ctx.fillStyle=i%2?'#fffdeb':'#d8e1ba';ctx.beginPath();ctx.ellipse(32+r*Math.cos(a),32+r*Math.sin(a),8,3.6,a,0,7);ctx.fill()}
  const leafMap=new T.CanvasTexture(leaves);leafMap.colorSpace=T.SRGBColorSpace;
  const leafPlane=new T.PlaneGeometry(1,1);
  function oak(x,z,size,type){
    const y=height(x,z),birch=type===1,pine=type===2,pink=type===3,dead=type===4;
    const bark=birch?'#e8dcc0':dead?'#857365':'#735444',wood=birch?'birch':'bark';
    const tint=rand();treeTint=new T.Color().setRGB(.90+.10*tint,.91+.09*(1-tint),.84+.13*tint);
    const turn=rand()*6.28,lean=Math.sin(turn)*.13;
    scatter(wood,pole,bark,x,y+size*.84,z,.69*size,1.68*size,.65*size,lean);
    scatter(wood,pole,bark,x-lean*size,y+2.49*size,z,.50*size,1.72*size,.48*size,-lean*.8);
    for(let k=0;k<4;k++){
      const a=turn+k*1.59,c=Math.cos(a),s=Math.sin(a);
      scatter('roots',ball,bark,x+.30*c*size,y+.105*size,z+.30*s*size,.46*size,.21*size,.31*size);
      scatter('limbs',pole,bark,x+.40*c*size,y+(2+k*.19)*size,z+.35*s*size,.22*size,1.45*size,.22*size,c*.68);
    }
    for(let k=0;k<5;k++){
      const a=k*2.4+turn,r=(.55+.13*k)*size,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      scatter('leafLitter',ball,pink?'#d78a91':'#af8553',px,height(px,pz)+.045,pz,.14,.035,.075);
      if(k===1)scatter('rootMoss',ball,'#75965c',px,height(px,pz)+.09,pz,.26,.12,.21);
      if(k===2&&!pine){scatter('stalk',pole,'#ddc9ad',px,height(px,pz)+.12,pz,.075,.24,.075);scatter('mushroomCap',ball,'#cf886b',px,height(px,pz)+.25,pz,.18,.08,.16)}
    }
    if(dead){treeTint=null;return}
    const key=pine?'pine':pink?'blossom':birch?'lime':'oak';
    const palette=pine?['#386f61','#4d8971']:pink?['#d9899b','#efb5bd']:birch?['#9db857','#b7c76a']:['#539558','#76a862'];
    for(let k=0;k<(pine?5:11);k++){
      const a=turn+k*2.4,r=pine?0:(1.1-.074*k)*size;
      const cx=x+Math.cos(a)*r,cz=z+Math.sin(a)*r,w=(pine?1.76-.26*k:1.23-.04*k)*size;
      const cy=y+(2.65+k*(pine?.42:.133))*size;
      scatter(key+(k%2),pine?spike:crown,palette[k%2],cx,cy,cz,w,(pine?1.9:1.04)*size,w*.91);
      if(!pine&&k%2===0)scatter('edge'+key,leafPlane,palette[1],cx+Math.cos(a)*w*.9,cy,cz+Math.sin(a)*w*.9,size*.98,size*.8,1);
    }
    treeTint=null;
  }
  oak(18,24,3.4,0);
  oak(5,19,1.25,3);oak(-26,-30,1.12,4);
  const flowerColors=['#f3bf64','#f5ddd1','#a490ec','#ed8899'];
  for(let i=0;i<48000;i++){
    const reach=i<33000?62:203,x=(rand()*2-1)*reach,z=(rand()*2-1)*reach,y=height(x,z);
    if(waterDistance(x,z)<.4||roadDistance(x,z)<1.9||y>43||Math.abs(height(x+1,z)-y)>.78)continue;
    if(x>-36&&x<22&&z>-26&&z<42&&lots.some(b=>inLot(b,x,z,2.6)))continue;
    const size=.23+rand()*.48;
    scatter('grass',blade,'#78ac53',x,y,z,size,size,size);
    if(i%36===0){
      const color=flowerColors[Math.floor(rand()*4)];
      for(let k=0;k<4;k++){
        const fx=x+rand()*.8,fz=z+rand()*.8,fy=height(fx,fz);
        scatter('stem',pole,'#448954',fx,fy+.2,fz,.035,.4,.035);
        scatter(color,ball,color,fx,fy+.42,fz,.11,.075,.11);
      }
    }
    if(i%137===0 && (z<-13||reach>100) && Math.hypot(x+20,z+32)>9 && Math.hypot(x-5,z+22)>5)oak(x,z,.85+rand()*1.45,z<-28&&i%9===0?4:i%4);
    if(i%509===0 && roadDistance(x,z)>3){
      for(let k=0;k<4;k++)scatter('bush',ball,'#649b62',x+Math.sin(k)*.38,y+.33,z+Math.cos(k)*.31,.52,.42+rand()*.25,.5);
    }
    if(i%211===0)scatter('moss',ball,'#719079',x,y+.18,z,.4+rand(),.45,.9);
    if(i%93===0&&z<-15)scatter('caps',spike,'#b49cde',x,y+.24,z,.27,.3,.27);
  }
  const groups=[],lods=[],materials=new Map();
  for(const {key,geo,color,items,tints} of batches.values()){
    const mat=materials.get(key)||paint(color).clone();materials.set(key,mat);
    const canopy=/^(oak|lime|pine|blossom)/.test(key),edge=key.startsWith('edge');
    if(geo===crown)mat.vertexColors=true;
    if(edge){mat.map=leafMap;mat.alphaTest=.42}
    if(key==='grass'||canopy||edge||flowerColors.includes(key)){
      mat.side=T.DoubleSide;
      mat.onBeforeCompile=s=>{
        haze(s);
        s.uniforms.meadowTime=wind;s.uniforms.traveler=hero;
        s.vertexShader='uniform float meadowTime; uniform vec3 traveler;\n'+s.vertexShader;
        s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 field=instanceMatrix[3].xz;float tip=max(position.y,0.);
        transformed.x+=tip*sin(field.x*.29+field.y*.2+meadowTime*1.8)*.17;
        vec2 away=field-traveler.xz;transformed.xz+=tip*away*(1.-smoothstep(.1,1.4,length(away)))*.8;`);
      };
    }
    const mesh=new T.InstancedMesh(geo,mat,items.length);items.forEach((m,i)=>{mesh.setMatrixAt(i,m);if(tints[i])mesh.setColorAt(i,tints[i])});mesh.receiveShadow=true;
    mesh.castShadow=canopy||['bark','birch'].includes(key);
    if(['bark','birch','moss'].includes(key))collision.addMesh(mesh,key==='moss'?surfaces.rock:surfaces.matureTrunk);
    mesh.computeBoundingSphere();
    if(canopy||edge||key==='moss'){
      const coarse=new T.InstancedMesh(key.startsWith('pine')?spike:new T.IcosahedronGeometry(1,0),paint(color),items.length);
      coarse.instanceColor=mesh.instanceColor;coarse.instanceMatrix=mesh.instanceMatrix;coarse.boundingSphere=mesh.boundingSphere.clone();
      coarse.receiveShadow=true;scene.add(coarse);
      let far=null;
      if(canopy){const fm=new T.MeshBasicMaterial({color,map:leafMap,alphaTest:.28,side:T.DoubleSide});
        fm.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          mvPosition.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz))*2.45;
          gl_Position=projectionMatrix*mvPosition;`);};
        far=new T.InstancedMesh(leafPlane,fm,items.length);far.instanceColor=mesh.instanceColor;far.instanceMatrix=mesh.instanceMatrix;far.boundingSphere=mesh.boundingSphere.clone();scene.add(far);
      }
      lods.push({mesh,coarse,far,edge});
    }
    scene.add(mesh);
    if(key==='grass')groups.push(mesh);
  }
  return {solids,update(t,p){wind.value=t;hero.value.copy(p);
    for(const {mesh,coarse,far,edge} of lods){const d=mesh.boundingSphere.center.distanceTo(p);
      mesh.visible=d<80;coarse.visible=!edge&&d>=80&&(!far||d<145);if(far)far.visible=d>=145}
  },density(fraction){for(const g of groups)g.count=Math.floor(g.instanceMatrix.count*fraction)}};
}
const blade=new T.BufferGeometry();
const verts=[];
for(let i=0;i<5;i++){
  const a=i*2.4,x=Math.cos(a),z=Math.sin(a);
  verts.push(x*.14-.065,0,z*.14,x*.14+.065,0,z*.14,x*.46,.8+i*.08,z*.36);
}
blade.setAttribute('position',new T.Float32BufferAttribute(verts,3));blade.computeVertexNormals();
