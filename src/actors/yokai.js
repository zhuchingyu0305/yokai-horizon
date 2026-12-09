import * as T from 'three';
import {shape,ball,spike,pole,box,haze} from '../shaders/palette.js';

// Yokai of Crownvale, built from the same faceted shapes as the woodland creatures.
//   kodama   small tree spirits in Hollowroot; never fight. Walk up with the sword sheathed and
//            one rattles its head and leaves Spirit Moss; strike at it and it sinks into the roots.
//   lantern  chōchin-obake: an old paper lantern that woke up. Only at night, floats over the
//            lantern road and lashes with its tongue.
//   kappa    river imp with a water dish on its head. A heavy blow spills the dish and stuns it.
//   tanuki   sits by the road disguised as an iron kettle; comes too close and it pops out.
// Each returns a Group whose userData.animate(state,dt,player) is driven by CombatSystem. Extra
// states: 'greet' and 'hide' (kodama), 'stunned' (kappa), 'disguised' and 'reveal' (tanuki).

const glow=(color,intensity=1.6)=>{const m=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.9});m.onBeforeCompile=haze;return m};
const lerp=T.MathUtils.damp;

function walker(g,legs,body,bounce=.05){
  let phase=0;const last=g.position.clone();
  return dt=>{const step=Math.min(.25,g.position.distanceTo(last));last.copy(g.position);phase+=step*8;
    const stride=Math.sin(phase)*Math.min(1,step/(dt*1.2+1e-4));
    legs.forEach((leg,i)=>leg.rotation.x=(i%2?1:-1)*stride*.6);body.position.y=Math.abs(stride)*bounce;return stride};
}
const dying=(body,dt)=>{body.rotation.z=lerp(body.rotation.z,1.35,7,dt)};

function kodama(){
  const g=new T.Group(),body=new T.Group(),head=new T.Group();g.add(body);
  const bark='#dfe6d3',hole='#2b3029';
  shape(body,pole,bark,0,.2,0,.22,.4,.2);
  for(const s of [-1,1])shape(body,pole,bark,s*.15,.26,0,.05,.22,.05).rotation.z=s*.5;
  head.position.y=.58;body.add(head);
  shape(head,ball,bark,0,0,0,.24,.21,.22);
  for(const s of [-1,1])shape(head,ball,hole,s*.085,.03,.19,.045,.05,.03);
  shape(head,ball,hole,0,-.08,.2,.03,.04,.025);
  let age=Math.random()*10,rattle=0,hide=0;
  g.userData.animate=(state,dt,player)=>{
    age+=dt;
    if(state==='greet')rattle=1.2;
    rattle=Math.max(0,rattle-dt);
    head.rotation.z=rattle>0?Math.sin(age*38)*.32*Math.min(1,rattle):Math.sin(age*1.3)*.06;
    head.rotation.x=Math.sin(age*.9)*.05;
    hide=lerp(hide,state==='hide'?1:0,6,dt);
    body.scale.setScalar(Math.max(.001,1-hide));body.position.y=-hide*.5;
    if(player){const a=Math.atan2(player.position.x-g.position.x,player.position.z-g.position.z)-g.rotation.y;
      body.rotation.y=lerp(body.rotation.y,Math.atan2(Math.sin(a),Math.cos(a))*.8,3,dt)}
    if(state==='death')dying(body,dt);
  };
  g.userData.height=.82;
  return g;
}

function lantern(){
  const g=new T.Group(),body=new T.Group(),tongue=new T.Group();g.add(body);
  const paper=glow('#f4cf86',1.25),rib='#5a3a2a',cap='#2c2422';
  shape(body,ball,paper,0,0,0,.34,.44,.34);
  for(const y of [-.27,-.09,.09,.27]){const r=Math.sqrt(1-(y/.44)**2)*.345;
    const ring=shape(body,new T.TorusGeometry(1,.035,5,18),rib,0,y,0,r,r,r);ring.rotation.x=Math.PI/2}
  shape(body,pole,cap,0,.45,0,.32,.08,.32);shape(body,pole,cap,0,-.45,0,.3,.07,.3);
  shape(body,pole,cap,0,.56,0,.03,.18,.03);
  // One big eye and a split mouth torn in the paper.
  shape(body,ball,'#fbf6ea',.04,.12,.29,.12,.12,.07);
  shape(body,ball,'#1c1414',.06,.12,.355,.05,.05,.03);
  shape(body,box,'#2a1414',0,-.13,.32,.3,.05,.06).rotation.z=-.12;
  tongue.position.set(0,-.14,.33);body.add(tongue);
  shape(tongue,box,'#d24a5c',0,-.2,.03,.09,.42,.035);
  shape(tongue,ball,'#d24a5c',0,-.42,.03,.06,.05,.03);
  let age=Math.random()*10;
  g.userData.animate=(state,dt)=>{
    age+=dt;
    body.position.y=1.25+Math.sin(age*2.1)*.12;
    body.rotation.z=Math.sin(age*1.4)*.12;
    const lash=state==='combo1'?1:0;
    tongue.rotation.x=lerp(tongue.rotation.x,lash?-1.3+Math.sin(age*30)*.25:Math.sin(age*3)*.15,lash?14:5,dt);
    tongue.scale.y=lerp(tongue.scale.y,lash?1.8:1,10,dt);
    paper.emissiveIntensity=1.1+Math.sin(age*7)*.12+Math.sin(age*13.7)*.08+(state==='hurt'?1.2:0);
    body.rotation.x=state==='run'?.25:0;
    if(state==='death'){body.position.y-=dt*1.5;dying(body,dt)}
  };
  g.userData.height=1.7;
  return g;
}

function kappa(){
  const g=new T.Group(),body=new T.Group(),legs=[],water=new T.Group();g.add(body);
  const skin='#6fa673',belly='#c9d79a';
  shape(body,ball,skin,0,.62,0,.34,.36,.3);
  shape(body,ball,belly,0,.6,.15,.25,.28,.18);
  shape(body,ball,'#5d6b3c',0,.66,-.2,.33,.36,.17);// shell
  for(let i=0;i<5;i++)shape(body,ball,'#4b5631',(i-2)*.11,.66+((i%2)*.12-.06),-.34,.07,.08,.03);
  shape(body,ball,skin,0,1.08,.02,.26,.24,.25);// head
  shape(body,spike,'#e2b84a',0,1.0,.26,.08,.18,.07).rotation.x=Math.PI/2;// beak
  for(const s of [-1,1]){shape(body,ball,'#fdf7dd',s*.1,1.12,.2,.06,.065,.04);shape(body,ball,'#1b1b16',s*.1,1.12,.235,.03,.035,.02)}
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;shape(body,spike,'#2f3b2c',Math.sin(a)*.24,1.2,Math.cos(a)*.24,.05,.12,.05).rotation.set(Math.cos(a)*.9,0,-Math.sin(a)*.9)}
  shape(body,pole,'#e8e2cf',0,1.3,0,.36,.05,.36);// the dish
  water.position.y=1.33;body.add(water);shape(water,pole,glow('#7cc9dc',.35),0,0,0,.3,.02,.3);
  for(const s of [-1,1]){
    const arm=new T.Group();arm.position.set(s*.34,.75,.02);body.add(arm);
    shape(arm,pole,skin,0,-.15,0,.08,.32,.08);shape(arm,spike,skin,0,-.33,.02,.08,.1,.05).rotation.x=Math.PI;legs.push(arm);
    const leg=new T.Group();leg.position.set(s*.15,.32,0);body.add(leg);
    shape(leg,pole,skin,0,-.15,0,.1,.32,.1);shape(leg,box,skin,0,-.3,.07,.14,.03,.2);legs.push(leg);
  }
  const walk=walker(g,legs,body,.06);let age=0,spilled=0;
  g.userData.animate=(state,dt)=>{
    age+=dt;walk(dt);
    spilled=lerp(spilled,state==='stunned'?1:0,8,dt);
    water.scale.setScalar(Math.max(.001,1-spilled));
    body.rotation.z=state==='stunned'?Math.sin(age*9)*.18:lerp(body.rotation.z,0,8,dt);
    if(state==='combo1')legs[0].rotation.x=legs[2].rotation.x=-1.8+Math.sin(age*20)*.2;
    if(state==='death')dying(body,dt);
  };
  g.userData.height=1.4;
  return g;
}

function tanuki(){
  const g=new T.Group(),body=new T.Group(),kettle=new T.Group(),puff=new T.Group(),legs=[];g.add(body,kettle,puff);
  const fur='#8a6a4c',dark='#3b2f28',cream='#ead6b0';
  shape(body,ball,fur,0,.48,0,.36,.4,.34);
  shape(body,ball,cream,0,.44,.2,.26,.28,.16);
  shape(body,ball,fur,0,.98,.04,.26,.23,.24);
  shape(body,ball,dark,0,.97,.2,.2,.08,.08);// eye mask
  for(const s of [-1,1]){shape(body,ball,'#f8f1de',s*.08,.99,.27,.04,.04,.02);shape(body,spike,dark,s*.15,1.18,0,.07,.1,.05)}
  shape(body,ball,dark,0,.92,.29,.04,.035,.03);
  shape(body,spike,'#79a85a',.04,1.26,.02,.14,.04,.1).rotation.z=.4;// the leaf
  const tail=new T.Group();tail.position.set(0,.3,-.3);body.add(tail);
  for(let i=0;i<3;i++)shape(tail,ball,i%2?dark:fur,0,-.02*i,-.12-.14*i,.13,.13,.12);
  for(const s of [-1,1]){const leg=new T.Group();leg.position.set(s*.17,.18,.04);body.add(leg);shape(leg,pole,dark,0,-.08,0,.12,.2,.12);legs.push(leg)}
  // The disguise: an iron tea kettle.
  shape(kettle,ball,'#4a4f52',0,.3,0,.36,.3,.36);shape(kettle,pole,'#3b3f42',0,.58,0,.18,.08,.18);
  shape(kettle,ball,'#5b6266',0,.65,0,.06,.04,.06);
  shape(kettle,spike,'#4a4f52',.38,.38,0,.07,.32,.07).rotation.z=-1.1;
  const handle=shape(kettle,new T.TorusGeometry(.3,.025,5,16,Math.PI),'#2c2f31',0,.6,0);
  for(let i=0;i<7;i++)shape(puff,ball,'#f3efe6',Math.sin(i*2.4)*.35,.45+Math.cos(i*1.7)*.3,Math.cos(i*2.4)*.35,.22,.22,.22);
  puff.visible=false;
  const walk=walker(g,legs,body,.05);let age=0,reveal=0,belly=0;
  body.visible=false;
  g.userData.animate=(state,dt)=>{
    age+=dt;
    if(state==='disguised'){body.visible=false;kettle.visible=true;kettle.rotation.z=Math.sin(age*.7)>.97?Math.sin(age*40)*.05:0;return}
    if(state==='reveal'){reveal=.6;puff.visible=true}
    if(reveal>0){reveal-=dt;puff.scale.setScalar(1+(.6-reveal)*2);puff.children.forEach(m=>m.material.opacity=Math.max(0,reveal/.6));if(reveal<=0)puff.visible=false}
    kettle.visible=false;body.visible=true;walk(dt);
    tail.rotation.y=Math.sin(age*5)*.4;
    belly=lerp(belly,state==='combo1'?1:0,12,dt);
    body.scale.set(1+belly*.15,1-belly*.05,1+belly*.25);
    if(state==='death')dying(body,dt);
  };
  for(const m of puff.children){m.material=m.material.clone();m.material.transparent=true}
  g.userData.height=1.3;
  return g;
}

export const yokaiKinds=['kodama','lantern','kappa','tanuki'];
export function yokai(kind){return {kodama,lantern,kappa,tanuki}[kind]()}
