import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,pole,ball,paint,shape,bayer4} from '../shaders/palette.js';

import {plaster,timberWood,masonry,roofTile} from './buildingMaterials.js';
const timber=timberWood('#684a3e'),stone=masonry('#a69887'),cream=plaster('#f9e7c5'),floor=.18,storey=2.95;
import {BuildingShell} from '../physics/BuildingShell.js';
export function cottage(g,plan,lamps,collision){
  const {w,d,floors,kind,roof}=plan,front=d/2,half=w/2,top=floor+floors*storey;
  const shell=new BuildingShell(plan,g.position.y);collision.buildings.push(shell);g.userData.shell=shell;
  function piece(geometry,color,x,y,z,width,height,depth,angle=0,solid=false){
    const mesh=shape(g,geometry,color,x,y,z,width,height,depth);mesh.rotation.z=angle;
    mesh.userData.section=section;
    if(solid){
      let layer='solid';
      if(solid==='wall')layer='climb:'+plan.id+':wall';
      if(solid==='inside')layer='interior:'+plan.id+':inside';
      if(solid==='platform')layer='climb:'+plan.id+':platform';
      collision.addMesh(mesh,layer);
    }
    return mesh;
  }
  let section='base';
  const plank=(x,y,z,a,b,c)=>piece(box,timber,x,y,z,a,b,c);
  const wall=(x,y,z,a,b,c)=>piece(box,cream,x,y,z,a,b,c,0,'wall');
  piece(box,stone,0,floor-.34,0,w+.14,.68,d+.14,0,plan.enterable?'inside':true);
  const mid=(floor+top)/2,h=top-floor;
  {
    section='back';wall(0,mid,-front+.13,w,h,.26);for(const side of [-1,1]){
      // Side walls stop at the inner faces of the front and back walls: overlapping corner blocks z-fought.
      section=side<0?'left':'right';wall(side*(half-.13),mid,0,.26,h,d-.52);
      section='front';const sideWidth=half-.52;wall(side*(.52+sideWidth/2),mid,front-.13,sideWidth,h,.26);
    }
    if(plan.enterable)wall(0,(top+floor+2.1)/2,front-.13,1.04,top-floor-2.1,.26);
    else wall(0,mid,front-.13,1.04,h,.26);
  }
  if(plan.enterable){
    // The stairwell occupies x=3.6..5.4, z=-4..2.4. The landing joins the loft.
    section='loft';
    const slab=(x,z,a,b)=>piece(box,timber,x,floor+storey-.08,z,a,.16,b,0,'inside');
    // Slabs end at the inner wall faces (x ±5.74, z ±6.74): ends flush with the outer walls z-fought.
    const inner=front-.26;
    slab(-1.07,0,9.34,d-.52);slab(5.57,0,.34,d-.52);slab(4.5,(-inner-4)/2,1.8,inner-4);slab(4.5,(inner+2.4)/2,1.8,inner-2.4);
    section='base';
    for(let i=0;i<16;i++){
      const h=storey*(i+1)/16;
      piece(box,'#997451',4.5,floor+h/2,-3.8+i*.4,1.8,h,.4,0,'inside');
    }
    // Existing cooking and rental interactions get properly sized physical fixtures.
    piece(box,'#83644c',-3,floor+.70,2,1.4,.10,.8,0,'inside');
    for(const x of [-3.56,-2.44])for(const z of [1.73,2.27])piece(box,timber,x,floor+.34,z,.1,.68,.1,0,'inside');
    piece(ball,'#45484a',-3,floor+.91,2,.24,.18,.24);
    piece(box,timber,-3,floor+.225,3.13,.52,.45,.52,0,'inside');
    piece(box,timber,-3,floor+.67,3.41,.52,.50,.08,0,'inside');
    piece(box,timber,3,floor+.21,-2,1,.42,2,0,'inside');
    piece(box,'#8299a0',3,floor+.46,-2,.96,.16,1.96);piece(box,'#f2e3ce',3,floor+.57,-2.65,.78,.13,.42);
  }
  function window(x,y,side){
    const z=side*(front+.055);
    plank(x,y,z,1.15,1.26,.12);piece(box,lamps,x,y,z+side*.08,.97,1.12,.06);
    plank(x,y,z+side*.13,.06,1.18,.06);plank(x,y,z+side*.13,1.03,.06,.06);// mullions run 3 cm past the glass edges (no shared planes)
    for(const a of [-1,1])piece(box,'#66837c',x+a*.73,y,z,.26,1.18,.12);
    plank(x,y-.69,z+side*.09,1.22,.18,.28);
    for(let j=-2;j<=2;j++)piece(ball,j%2?'#d38c87':'#bfcf79',x+j*.20,y-.54,z+side*.15,.12,.10,.11);
  }
  for(const side of [-1,1]){
    section=side<0?'back':'front';
    // Posts stand 2 cm proud of the wall corners and stop 5 cm under the wall top (no shared faces).
    for(const x of [-half+.06,-half*.49,half*.49,half-.06])plank(x,mid-.025,side*(front+.025),.16,h-.05,.12);
    section=side<0?'left':'right';for(const z of [-front+.1,0,front-.1])plank(side*half,mid-.025,z,.14,h-.05,.16);
    section=side<0?'back':'front';for(let level=0;level<floors;level++){
      plank(0,floor+(level+1)*storey-.105,side*front,w+.2,.17,.24);// top 2 cm under the loft floor / wall top
      for(const x of [-half*.68,half*.68])window(x,floor+.90+.60+level*storey,side);
    }
  }
  section='front';for(const side of [-1,1])plank(side*.575,floor+1.05,front+.11,.10,2.10,.15);
  plank(0,floor+2.17,front+.11,1.25,.14,.16);
  if(kind!=='inn'){piece(box,'#91664e',0,floor+1.05,front+.12,1.04,2.10,.12);piece(ball,lamps,.36,floor+1,front+.20,.04,.04,.04)}
  section='roof';const rise=floors===2?2.4:2.05,run=half+.42,pitch=Math.atan(rise/run),length=Math.hypot(run,rise);
  // One watertight pitched slab has a continuous ridge, without intersecting box end caps.
  const roofProfile=new T.Shape(),lip=.13/Math.cos(pitch);
  roofProfile.moveTo(-run,lip);roofProfile.lineTo(0,rise+lip);roofProfile.lineTo(run,lip);
  roofProfile.lineTo(run,-lip);roofProfile.lineTo(0,rise-lip);roofProfile.lineTo(-run,-lip);roofProfile.closePath();
  const solidRoof=new T.Mesh(new T.ExtrudeGeometry(roofProfile,{depth:d+.84,bevelEnabled:false}));
  g.add(solidRoof);solidRoof.position.set(0,top,-front-.42);
  collision.addMesh(solidRoof,'climb:'+plan.id+':roof');g.remove(solidRoof);solidRoof.geometry.dispose();solidRoof.material.dispose();
  for(const side of [-1,1]){
    piece(box,roofTile(roof),side*run/2,top+rise/2,0,length,.26,d+.84,-side*pitch);
    for(const z of [-front-.43,front+.43])piece(box,timber,side*run/2,top+rise/2,z,length+.03,.16,.13,-side*pitch);
    const rows=Math.ceil(length/.55),cols=Math.ceil((d+.84)/.62);
    for(let row=0;row<rows;row++){
      const u=(row+.5)/rows;
      for(let col=0;col<cols;col++){
        const color=new T.Color(roof).offsetHSL(0,0,((row*7+col*3)%5-2)*.016);
        // Tiles sit on the slab (offset along its normal, not straight up, which buried them 1-2 cm
        // inside it). Alternate rows lift 2.5 cm and are 3.2 cm narrower, so overlapping courses never
        // share a plane (top faces or side faces).
        const lift=.13+.0275+.006+(row%2)*.025;
        piece(box,roofTile('#'+color.getHexString()),side*(run*u+Math.sin(pitch)*lift),top+rise*(1-u)+Math.cos(pitch)*lift,(col+.5-cols/2)*(d+.84)/cols,length/rows+.025,.055,(d+.84)/cols-.016-(row%2)*.032,-side*pitch);
      }
    }
  }
  const triangle=new T.Shape();triangle.moveTo(-half,0);triangle.lineTo(half,0);triangle.lineTo(half,rise*(1-half/run));triangle.lineTo(0,rise);triangle.lineTo(-half,rise*(1-half/run));triangle.closePath();
  piece(new T.ExtrudeGeometry(triangle,{depth:d,bevelEnabled:false}),cream,0,top,-front,1,1,1,0,'wall');
  plank(0,top+rise/2,front+.04,.16,rise,.12);
  const chimney=top+rise+.20;piece(box,stone,-half*.46,chimney-.87,-d*.24,.67,1.74,.73);piece(box,masonry('#827567'),-half*.46,chimney,-d*.24,.83,.16,.87);
  section='front';if(floors===2){
    const y=floor+storey;piece(box,timber,0,y,front+.62,w*.56,.16,1.24,0,'platform');
    plank(0,y+.95,front+1.20,w*.56,.10,.10);
    for(let i=-3;i<=3;i++)plank(i*w*.09,y+.48,front+1.20,.08,.94,.08);
  }
  if(['inn','forge'].includes(kind)){
    plank(half*.50,2.85,front+.35,.12,.12,.8);piece(box,'#356463',half*.50,2.50,front+.68,.65,.52,.12);
    for(let i=-2;i<=2;i++)piece(box,i%2?'#deb77b':'#b8735d',i*.51,2.65+(i%2?.025:0),front+.62,.52,.1,1.18).rotation.x=.14;// overlapping slats alternate in height
  }
  if(kind==='forge'){
    piece(box,stone,-2,.55,front+1.25,1.24,1.1,1.18,0,true);
    const ember=paint('#fba86c').clone();ember.emissive.set('#ff782e');piece(ball,ember,-2,1.15,front+1.25,.47,.17,.46);
    piece(box,timber,-3,.35,front+2,.55,.7,.46);piece(box,'#56575a',-3,.80,front+2,.78,.2,.44,0,true);
  }
  section='base';const bx=half-.62,bz=front+.65;piece(pole,'#9a7051',bx,.45,bz,.64,.9,.64,0,true);
  for(const y of [.18,.7])piece(pole,'#665c51',bx,y,bz,.65,.055,.65);
  if(kind==='forge'){
    for(let i=0;i<6;i++)piece(pole,'#926c52',-half+.7+(i%3)*.22,.12+Math.floor(i/3)*.20,-front-.48,.21,.91,.21).rotation.x=Math.PI/2;
  }else if(kind==='cottage'){
    for(let i=0;i<2;i++)piece(box,'#d2aa68',half+.48,.24+i*.47,-1,.90,.47,.67,0,true);
    for(const x of [half+.22,half+.70])piece(box,'#907c51',x,.48,-1,.045,.99,.71);
    piece(pole,'#ad7054',-half+.45,.33,front+.50,.49,.65,.49);
    piece(ball,'#698c58',-half+.45,.78,front+.50,.32,.32,.32);
  }else if(kind==='balcony'){
    for(const x of [-1.4,1.4])plank(x,.98,-front-.86,.09,1.96,.09);
    piece(box,'#a58a68',0,1.92,-front-.86,2.8,.035,.035);
    for(let i=-1;i<=1;i++)piece(box,['#f3deb7','#abbbba','#c58983'][i+1],i*.74,1.61,-front-.86,.60,.59,.04);
    plank(-half-.5,.40,0,.55,.10,1.6);
    for(const z of [-.56,.56])plank(-half-.5,.20,z,.43,.4,.12);
  }
  // Preserve the existing material-batched render path. Collision was baked from these same transforms.
  const batches=new Map();
  for(const mesh of g.children){
    mesh.updateMatrix();const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    const section=plan.enterable?mesh.userData.section:'base';
    if(!batches.has(section))batches.set(section,new Map());
    const materials=batches.get(section);
    if(!materials.has(mesh.material))materials.set(mesh.material,[]);
    materials.get(mesh.material).push(geo);
  }
  g.clear();for(const [section,materials] of batches){
    const group=new T.Group();group.name=section;g.add(group);
    for(const [source,geos] of materials){
      const material=plan.enterable&&section!=='base'?source.clone():source;
      if(material!==source){
        // Section copies fade with an ordered dither (see InnInterior): they stay opaque and write
        // depth, so fading walls never sort-flicker against each other or the interior.
        const fade={value:1};material.userData.fade=fade;
        material.onBeforeCompile=(shader,renderer)=>{
          source.onBeforeCompile(shader,renderer);shader.uniforms.houseFade=fade;
          shader.fragmentShader='uniform float houseFade;\n'+bayer4+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nif(houseFade<.999&&bayer4(gl_FragCoord.xy)>=houseFade)discard;');
        };
        material.customProgramCacheKey=()=>'fade:'+source.customProgramCacheKey();
        if(source===lamps)(g.userData.windowLights??=[]).push(material);
      }
      const mesh=new T.Mesh(mergeGeometries(geos),material);
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);geos.forEach(geo=>geo.dispose());
    }
  }
  return new T.Vector3(-half*.46,chimney+.12,-d*.24);
}
