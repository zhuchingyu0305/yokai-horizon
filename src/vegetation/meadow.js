import {lots,inLot} from '../data/westmere.js';
import {surfaces} from '../data/surfaces.js';
import * as T from 'three';
import {height,roadDistance,waterDistance} from '../terrain/region.js';
import {random,paint,haze,ball,pole,spike} from '../shaders/palette.js';

export function landscape(scene,collision){
  let rand=random(928);const leafSpin=random(5150);const dummy=new T.Object3D(), batches=new Map();
  const wind={value:0}, hero={value:new T.Vector3()};
  const solids=[];let treeTint=null;
  function scatter(key,geo,color,x,y,z,sx,sy,sz,tilt=0,spin=rand){
    const tile=key==='grass'?50:64;
    const cell=key+':'+Math.floor(x/tile)+':'+Math.floor(z/tile);
    if(!batches.has(cell))batches.set(cell,{key,geo,color,items:[],tints:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(0,spin()*6.28,tilt);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
    const batch=batches.get(cell);batch.items.push(dummy.matrix.clone());
    if(treeTint)batch.tints.push(treeTint);
  }
  // Lumpy canopy chunk with baked top-lit occlusion; the low-detail copy keeps the same silhouette for mid-distance LOD.
  function canopyChunk(detail){
    const g=new T.IcosahedronGeometry(1,detail),cp=g.attributes.position,cn=g.attributes.normal,shades=[];
    for(let i=0;i<cp.count;i++){
      const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),bulge=1+.13*Math.sin(x*8+y*4)*Math.cos(z*7)+.07*Math.sin(x*17-z*13+y*11);
      cp.setXYZ(i,x*bulge,y*bulge,z*bulge);cn.setXYZ(i,x*.86,(y+.28)*.82,z*.86);
      const light=.62+.38*Math.pow((y+1)/2,1.4);shades.push(light,light,.92*light);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(shades,3));return g;
  }
  const crown=canopyChunk(2),crownFar=canopyChunk(1);
  const leaves=document.createElement('canvas');leaves.width=leaves.height=256;const ctx=leaves.getContext('2d');
  const leafRand=random(77);
  for(let i=0;i<120;i++){
    const a=leafRand()*6.28,r=Math.sqrt(leafRand())*96,x=128+r*Math.cos(a),y=128+r*Math.sin(a),tone=200+Math.floor(leafRand()*55);
    ctx.fillStyle=`rgb(${tone},${tone},${Math.floor(tone*.86)})`;ctx.beginPath();ctx.ellipse(x,y,13+leafRand()*8,5+leafRand()*3,leafRand()*6.28,0,7);ctx.fill();
  }
const leafMap=new T.CanvasTexture(leaves);leafMap.colorSpace=T.SRGBColorSpace;
  // Opaque leaf mass for the canopy chunks: shaded gaps between overlapping leaves instead of a smooth ball.
  const mass=document.createElement('canvas');mass.width=mass.height=256;const mctx=mass.getContext('2d');
  mctx.fillStyle='#7a7a6e';mctx.fillRect(0,0,256,256);
  for(let i=0;i<420;i++){
    const x=leafRand()*256,y=leafRand()*256,tone=150+Math.floor(leafRand()*105),a=leafRand()*6.28;
    for(const [ox,oy] of [[0,0],[256,0],[-256,0],[0,256],[0,-256]]){
      mctx.fillStyle=`rgb(${tone},${tone},${Math.floor(tone*.88)})`;mctx.beginPath();mctx.ellipse(x+ox,y+oy,9+leafRand()*5,4+leafRand()*2,a,0,7);mctx.fill();
    }
  }
  const leafMass=new T.CanvasTexture(mass);leafMass.colorSpace=T.SRGBColorSpace;leafMass.wrapS=leafMass.wrapT=T.RepeatWrapping;leafMass.repeat.set(3,2);
  leafMass.anisotropy=4;
  // Furrowed bark: vertical ridges with lichen flecks, tiled around trunks and limbs.
  const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=256;const bctx=barkCanvas.getContext('2d');
  bctx.fillStyle='#c4bdb1';bctx.fillRect(0,0,128,256);
  for(let i=0;i<70;i++){
    let x=leafRand()*128;const w=1+leafRand()*3,shade=105+Math.floor(leafRand()*55);
    bctx.strokeStyle=`rgb(${shade},${shade-6},${shade-12})`;bctx.lineWidth=w;bctx.beginPath();bctx.moveTo(x,0);
    for(let y=0;y<=256;y+=16){x+=(leafRand()-.5)*5;bctx.lineTo(x,y)}bctx.stroke();
  }
  for(let i=0;i<90;i++){const t=170+Math.floor(leafRand()*60);bctx.fillStyle=`rgba(${t},${t+8},${t-20},.55)`;bctx.fillRect(leafRand()*128,leafRand()*256,2+leafRand()*4,1+leafRand()*3)}
  const barkMap=new T.CanvasTexture(barkCanvas);barkMap.colorSpace=T.SRGBColorSpace;barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;barkMap.repeat.set(2,1);barkMap.anisotropy=4;
  const leafPlane=new T.PlaneGeometry(1,1);
  function oak(x,z,size,type){
    const y=height(x,z),birch=type===1,pine=type===2,pink=type===3,dead=type===4;
    const bark=birch?'#ece4d2':dead?'#8a7c6e':'#7a6552',wood=birch?'birch':'bark';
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
    const palette=pine?['#2c5a44','#3b6e52']:pink?['#f2a7b8','#fbc9d2']:birch?['#86a447','#9db556']:['#3f7a3b','#5a8f45'];
    for(let k=0;k<(pine?5:11);k++){
      const a=turn+k*2.4,r=pine?0:(1.1-.074*k)*size;
      const cx=x+Math.cos(a)*r,cz=z+Math.sin(a)*r,w=(pine?1.76-.26*k:1.23-.04*k)*size;
      const cy=y+(2.65+k*(pine?.42:.133))*size;
      scatter(key+(k%2),pine?spike:crown,palette[k%2],cx,cy,cz,w,(pine?1.9:1.04)*size,w*.91);
      // Leaf cards spin on their own generator; the authored stream advances exactly as the original one-card-per-pair layout did.
      if(!pine&&k%2===0)rand();
      if(!pine)for(let e=0;e<3;e++){const b=a+e*2.1;scatter('edge'+key,leafPlane,palette[e%2],cx+Math.cos(b)*w*.82,cy+(e-1)*w*.42,cz+Math.sin(b)*w*.82,size*1.45,size*1.2,1,0,leafSpin)}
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
    scatter('grass',blade,'#6a9a42',x,y,z,size,size,size);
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
      for(let k=0;k<4;k++)scatter('bush',ball,'#4c7f45',x+Math.sin(k)*.38,y+.33,z+Math.cos(k)*.31,.52,.42+rand()*.25,.5);
    }
    if(i%211===0)scatter('moss',ball,'#719079',x,y+.18,z,.4+rand(),.45,.9);
    if(i%93===0&&z<-15)scatter('caps',spike,'#b49cde',x,y+.24,z,.27,.3,.27);
  }
  // Short near-field turf, seeded separately so the authored scatter above keeps its layout.
  const turf=random(4401),keep=rand;rand=turf;
  for(let i=0;i<30000;i++){
    const x=(turf()*2-1)*48,z=(turf()*2-1)*48,y=height(x,z);
    if(waterDistance(x,z)<.4||roadDistance(x,z)<1.7||Math.abs(height(x+1,z)-y)>.78)continue;
    if(lots.some(b=>inLot(b,x,z,2.4)))continue;
    const size=.16+turf()*.32;scatter('grass',blade,'#6a9a42',x,y,z,size,size,size);
  }
  rand=keep;
  const groups=[],lods=[],materials=new Map();
  for(const {key,geo,color,items,tints} of batches.values()){
    const mat=materials.get(key)||paint(color).clone();materials.set(key,mat);
    const canopy=/^(oak|lime|pine|blossom)/.test(key),edge=key.startsWith('edge');
    if(geo===crown){mat.vertexColors=true;mat.map=leafMass}
    if(geo===spike&&key.startsWith('pine'))mat.map=leafMass;
    if(['bark','birch','limbs','roots'].includes(key)){mat.map=barkMap;mat.roughness=.95}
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
        vec2 away=field-traveler.xz;transformed.xz+=tip*away*(1.-smoothstep(.1,1.4,length(away)))*.8;
        bladeHeight=clamp(position.y/1.1,0.,1.);`);
        s.vertexShader='varying float bladeHeight;\n'+s.vertexShader;
        if(edge)s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3(position.x,position.y+.55,.45));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif');
        if(canopy||edge)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 leafEye=normalize(cameraPosition-vWorldPoint);
        float backlit=pow(max(dot(-leafEye,normalize(sunDir)),0.),3.)*smoothstep(-.05,.25,sunDir.y);
        totalEmissiveRadiance+=diffuseColor.rgb*sunTint*(backlit*.5+.06);`);
        if(key==='grass')s.fragmentShader='varying float bladeHeight;\n'+s.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
        diffuseColor.rgb*=mix(.42,1.12,bladeHeight);`);
      };
    }
    const mesh=new T.InstancedMesh(geo,mat,items.length);items.forEach((m,i)=>{mesh.setMatrixAt(i,m);if(tints[i])mesh.setColorAt(i,tints[i])});mesh.receiveShadow=true;
    mesh.castShadow=canopy||['bark','birch'].includes(key);
    if(['bark','birch','moss'].includes(key))collision.addMesh(mesh,key==='moss'?surfaces.rock:surfaces.matureTrunk);
    mesh.computeBoundingSphere();
    if(canopy||edge||key==='moss'){
      const coarse=new T.InstancedMesh(key.startsWith('pine')?spike:canopy?crownFar:new T.IcosahedronGeometry(1,0),canopy?mat:paint(color),items.length);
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
    for(const mesh of groups)mesh.visible=mesh.boundingSphere.distanceToPoint(p)<82;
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
blade.setAttribute('position',new T.Float32BufferAttribute(verts,3));
// Lawn-style normals: blades share the ground's light instead of flickering per facet.
blade.setAttribute('normal',new T.Float32BufferAttribute(verts.map((_,i)=>i%3===1?1:0),3));
