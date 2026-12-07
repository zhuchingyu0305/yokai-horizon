import * as T from 'three';
import {palette as P} from './design.js';

const leaf=new T.Shape();
leaf.moveTo(0,-1);leaf.bezierCurveTo(-.87,-.3,-.69,.45,0,1);leaf.bezierCurveTo(.74,.43,.86,-.3,0,-1);
const ear=new T.Shape();ear.moveTo(-.88,-.72);ear.quadraticCurveTo(-.93,-.97,.6,-.83);ear.quadraticCurveTo(1,-.8,.90,-.46);ear.lineTo(.12,.94);ear.quadraticCurveTo(.04,1.09,-.1,.91);ear.closePath();
const star=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.43:1;star[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))}star.closePath();
function relief(shape){return new T.ExtrudeGeometry(shape,{depth:.30,bevelEnabled:true,bevelSegments:2,bevelSize:.065,bevelThickness:.12,curveSegments:8})}
const forms={
  bead:new T.SphereGeometry(1,14,10),tip:new T.ConeGeometry(1,2,10),facet:new T.OctahedronGeometry(1),
  ring:new T.TorusGeometry(1,.14,7,30),fineRing:new T.TorusGeometry(1,.065,6,34),
  leaf:relief(leaf),ear:relief(ear),star:relief(star),block:new T.BoxGeometry(2,2,2),
  stem:new T.CylinderGeometry(.76,1,2,9)
};
const matte=new T.MeshToonMaterial({color:0xffffff});
const polish=new T.MeshStandardMaterial({color:0xffffff,metalness:.32,roughness:.27});
const rot=new T.Quaternion(),euler=new T.Euler(),pos=new T.Vector3(),scale=new T.Vector3();
export function ornaments(root,s){
  const batches=new Map(),springs=[];
  function piece(parent,form,color,x,y,z,sx,sy,sz,rz=0,rx=0){
    const metal=['gold','silver','warmMetal'].includes(color);
    const key=[parent.id,form,metal].join('/');
    if(!batches.has(key))batches.set(key,{parent,geo:forms[form],mat:metal?polish:matte,parts:[]});
    const m=new T.Matrix4().compose(pos.set(x,y,z),rot.setFromEuler(euler.set(rx,0,rz)),scale.set(sx,sy,sz));
    batches.get(key).parts.push([m,new T.Color(P[color]??color)]);
  }
  function pivot(x,y,z,mass=1){
    const bone=new T.Bone();bone.position.set(x,y,z);root.add(bone);springs.push({bone,mass,angle:0,velocity:0});return bone;
  }
  function twig(side,x,y,tx,ty,width){
    const dx=(tx-x)*side,dy=ty-y;
    piece(root,'stem','gold',(x+tx)*side/2,(y+ty)/2,.004,width,Math.hypot(dx,dy)/2,width,-Math.atan2(dx,dy));
    piece(root,'bead','gold',tx*side,ty,.004,width*.82,width*.82,width*.82);
  }
  const color=s.color,shape=s.shape;
  for(const sign of [-1,1]){
    const x=.112*sign;
    if(shape==='rabbit'){
      const b=pivot(x,.116,-.032,1.4);piece(b,'bead','gold',sign*.016,.077,0,.038,.11,.024,-sign*.17);
      piece(b,'bead',color,sign*.016,.077,.005,.036,.107,.024,-sign*.17);
      piece(b,'bead','rose',sign*.017,.08,.026,.022,.077,.006,-sign*.17);
      piece(b,'bead','pink',sign*.014,.086,.031,.015,.066,.004,-sign*.17);
    }else if(['cat','fox','squirrel','owl','badger'].includes(shape)){
      const b=pivot(sign*.125,.116,-.026);
      const feather=shape==='owl'||shape==='squirrel',form=feather?'leaf':'ear',h=feather?.063:.061;
      piece(b,form,'gold',0,.022,0,.051,h,.035,-sign*.22);
      piece(b,form,shape==='owl'?'leaf':color,0,.022,.008,.048,h*.94,.032,-sign*.22);
      piece(b,form,shape==='owl'?'frog':'pink',0,.02,.023,.029,h*.64,.023,-sign*.22);
    }else if(['bear','hamster','boar','ox','ram','sheep','deer','puppy'].includes(shape)){
      const b=pivot(sign*(shape==='puppy'?.165:.14),.087,-.026);
      const hanging=shape==='puppy',long=['deer','ox','sheep','puppy'].includes(shape),y=hanging?-.054:.025;
      piece(b,'bead','gold',sign*.012,y,0,.041,long?.060:.042,.021,-sign*(hanging?.21:long?.9:.35));
      piece(b,'bead',color,sign*.012,y,.005,.039,long?.058:.04,.021,-sign*(hanging?.21:long?.9:.35));
      piece(b,'bead',s.category==='craft'?'wood':'rose',sign*.014,y,.022,.023,.028,.005,-sign*.8);
    }else if(shape==='frog'){
      piece(root,'bead','frog',sign*.093,.103,-.008,.053,.05,.028);piece(root,'bead','mint',sign*.093,.107,.003,.045,.043,.023);
    }else if(shape==='moth'){
      for(let j=0;j<2;j++)piece(root,'leaf',j?'navy':'teal',sign*.152,.055-j*.086,-.024,.072,.098,.035,-sign*(j?1.87:.89));
    }else if(shape==='fish'||shape==='swan'){
      for(let j=0;j<3;j++)piece(root,'leaf',j%2?'warm':color,sign*(.136+j*.008),.016+j*.029,-.023,.029,.070,.026,-sign*(.62+j*.17));
    }
    if(['ox','ram','sheep','boar'].includes(shape)){
      if(shape==='ram'||shape==='sheep')piece(root,'ring','gold',sign*.134,.116,.012,.047,.042,.037,-sign*.3);
      else piece(root,'tip',shape==='boar'?'ivory':'warm',sign*.136,shape==='boar'?-.065:.136,.003,.022,.049,.022,-sign*.48);
    }
    if(s.category==='craft'){
      piece(root,'leaf',s.base==='bear'?'brown':'silver',sign*.081,.084,.032,.020,.067,.018,-sign*1.04);
      for(let i=0;i<3;i++)piece(root,'bead','gold',sign*(.14-i*.011),-.025-i*.026,.006+i*.006,.004,.004,.004);
    }
    if(shape==='owl'){piece(root,'fineRing','gold',sign*.071,.015,.048,.055,.052,.031);if(sign===1)piece(root,'stem','gold',0,.023,.057,.003,.02,.003,Math.PI/2)}
  }
  if(['raven','sparrow','peacock','swan','chick'].includes(shape)){
    const raven=shape==='raven',length=raven?.085:.034;
    piece(root,'tip',raven?'wood':'gold',0,-.011,.073,.037,length,.024,0,2.22);
    piece(root,'tip',raven?'navy':'warm',0,-.006,.080,.030,length,.020,0,2.22);
  }
  function accessory(kind,slot){
    if(!kind)return;
    const x=slot==='side'?.136:0,y=slot==='chin'?-.15:slot==='side'?.079:.135;
    const b=pivot(x,y,slot==='chin'?.004:slot==='side'?.049:.032,slot==='chin'?1.7:.85);
    const add=(...args)=>piece(b,...args);
    switch(kind){
      case 'antlers':
        for(const sign of [-1,1]){
          twig(sign,.076,.108,.095,.168,.009);twig(sign,.095,.168,.143,.211,.007);twig(sign,.143,.211,.153,.257,.0047);
          twig(sign,.101,.177,.092,.219,.005);twig(sign,.139,.21,.177,.23,.005);
          add('leaf','leaf',sign*.153,.095,.003,.012,.023,.018,-sign*.8);
          add('leaf','frog',sign*.09,.079,.005,.009,.016,.015,sign*.4);
        }
        break;
      case 'bow':case 'ribbon':
        for(const sign of [-1,1]){
          const cx=.092+sign*.025;
          add('ear','gold',cx,.015,.014,.032,.038,.025,sign*1.2);
          add('ear','pink',cx,.015,.023,.029,.034,.018,sign*1.2);
          add('leaf','rose',cx,-.014,.008,.012,.030,.017,sign*.38);
        }
        add('bead','gold',.092,.015,.036,.012,.013,.01);break;
      case 'leafHat':
        add('bead','leaf',0,.007,-.024,.135,.034,.079);
        for(let i=-3;i<=3;i++){
          const a=i*.50;add('leaf',i%2?'leaf':'frog',Math.sin(a)*.089,.024-.018*Math.abs(i),.003+.009*(3-Math.abs(i)),.044,.061,.031,i===0?.62:-Math.sign(i)*(1.2+.16*Math.abs(i)));
        }
        add('stem','brown',.009,.075,-.013,.006,.031,.006,-.36);add('leaf','gold',0,.005,.031,.018,.031,.018,-.4);break;
      case 'leaves':case 'clip':
        for(const sign of [-1,1]){const dx=slot==='top'?sign*.111:sign*.012;add('leaf','gold',dx,.002,.015,.013,.026,.018,-sign*.73)}
        break;
      case 'flower':case 'petals':
        for(let i=0;i<(kind==='flower'?6:9);i++){const a=i*Math.PI*2/(kind==='flower'?6:9),r=kind==='flower'?.023:.07;
          add('leaf',i%2?'pink':kind==='flower'?'cream':'blue',Math.sin(a)*r,Math.cos(a)*r,.012,.014,r*1.04,.024,-a)}
        add('bead','gold',0,0,.021,.012,.013,.009);break;
      case 'bell':case 'coin':case 'hammer':case 'acorn':case 'beads':case 'pearl':case 'crystal':case 'cord':
        add('fineRing','gold',0,-.004,.005,.009,.014,.008);
        if(kind==='hammer'){add('stem','brown',0,-.035,.007,.006,.023,.006,-.35);add('block','gold',-.008,-.054,.009,.021,.009,.009,-.35)}
        else if(kind==='coin'){add('bead','gold',0,-.034,.007,.023,.024,.007);add('fineRing','warm',0,-.034,.014,.016,.017,.009)}
        else if(kind==='bell'){add('bead','gold',0,-.035,.006,.024,.023,.02);add('ring','warm',0,-.042,.006,.024,.02,.014,0,Math.PI/2);add('bead','wood',0,-.048,.02,.003,.006,.003)}
        else {add(kind==='crystal'?'facet':'bead',kind==='acorn'?'brown':kind==='crystal'?'blue':'ivory',0,-.029,.006,.014,.022,.013);
          if(kind==='acorn')add('bead','warm',0,-.018,.006,.018,.012,.016);
          if(kind==='beads'||kind==='cord')for(let i=0;i<3;i++)add('bead',i%2?'gold':'wood',0,-.05-.013*i,.003,.008,.009,.008)}
        break;
      case 'crest':case 'diadem':case 'crown':
        for(const sign of [-1,1])add('leaf','gold',sign*.024,.008,.004,.014,.032,.022,-sign*.78);
        add('facet',kind==='crest'?'gold':'blue',0,.026,.014,.021,.05,.015);
        if(kind==='crest')for(let rank=1;rank<Math.min(4,s.rank??1);rank++){
          add('star','gold',0,-.008-rank*.014,.033,.006,.006,.008);
        }
        break;
      case 'wool':for(let i=-3;i<=3;i++)add('bead','ivory',i*.035,.015-.004*i*i,-.006,.032,.031,.025);break;
      case 'horns':add('facet','silver',0,.007,.009,.019,.032,.014);break;
      case 'cap':
        add('bead','burgundy',0,.009,-.015,.166,.061,.084);
        for(let i=-3;i<=3;i++)add('bead','cream',i*.039,.035-.0024*i*i,.038,.012,.009,.009);break;
      case 'wheat':
        for(const sign of [-1,1])for(let i=0;i<5;i++){
          add('leaf','warm',sign*(.09+.011*i),-.02+i*.017,.003,.013,.028,.022,-sign*(i%2?.8:.20));
        }
        break;
      case 'rays':
        for(let i=-5;i<=5;i++){const a=i*.24;add('tip','gold',.175*Math.sin(a),.161*Math.cos(a)-.135,.0,.017,.026,.011,-a)}
        break;
      case 'fan':
        for(let i=-3;i<=3;i++){const a=i*.32;
          add('leaf','leaf',i*.025,.038-Math.abs(i)*.009,-.003,.025,.068,.02,-a);
          add('bead','gold',i*.036,.071-Math.abs(i)*.015,.01,.013,.018,.004,-a);
          add('bead','teal',i*.036,.071-Math.abs(i)*.015,.015,.008,.011,.004,-a);
        }break;
      case 'plume':case 'fin':
        for(let i=-1;i<=1;i++){const a=i*.42;add('leaf',kind==='fin'?'frog':i===0?'blue':'ivory',i*.017,.031-Math.abs(i)*.006,.003,.018,.056,.021,-a+.23)}
        break;
      case 'hood':
        add('bead',s.color,0,-.119,-.13,.196,.201,.147);
        for(const sign of [-1,1])add('leaf',s.color,sign*.158,-.18,-.074,.050,.137,.065,sign*.14);
        break;
      case 'veil':for(let i=0;i<3;i++)add('leaf',i%2?'navy':'teal',i*.011,-.059,-.02,.022,.071,.016,.12*i);break;
      case 'antennae':for(const sign of [-1,1]){add('stem','gold',sign*.05,.039,-.007,.003,.049,.003,-sign*.50);add('bead','mint',sign*.074,.083,-.007,.008,.008,.006)}break;
      case 'scarf':add('bead','blue',0,0,-.069,.108,.025,.069);break;
      case 'star':add('star','gold',0,0,.01,.023,.023,.025);break;
    }
  }
  for(const [slot,kind] of Object.entries(s.slots))accessory(kind,slot);
  for(const {parent,geo,mat,parts} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);mesh.castShadow=true;
    parts.forEach(([transform,color],i)=>{mesh.setMatrixAt(i,transform);mesh.setColorAt(i,color)});mesh.computeBoundingSphere();parent.add(mesh);
  }
  return springs;
}
