// World metres. The original 500 m terrain patch stays at the origin.
export const worldHalf=750, chunkSize=100, coreHalf=250;
export const reedPond={x:-335,z:90,rx:21,rz:17,level:.2};
export const pondRadius=(x,z)=>Math.hypot((x-reedPond.x)/reedPond.rx,(z-reedPond.z)/reedPond.rz);
export const regions=[
  {id:'westmere',name:'Westmere Reach',x:0,z:0,color:'#8ead64'},
  {id:'sunreach',name:'Sunreach Coast',x:0,z:570,color:'#d5bc85'},
  {id:'mistpine',name:'Mistpine Highlands',x:0,z:-590,color:'#92aaa1'},
  {id:'emberfall',name:'Emberfall Canyon',x:580,z:0,color:'#bd7b56'},
  {id:'lumina',name:'Lumina Marsh',x:-580,z:80,color:'#779888'},
  {id:'skyfall',name:'Skyfall Ruins',x:330,z:-390,color:'#9c96ac'}
];
export function regionAt(x,z){
  if(Math.max(Math.abs(x),Math.abs(z))<=coreHalf)return regions[0];
  return regions.reduce((a,b)=>Math.hypot(x-b.x,z-b.z)<Math.hypot(x-a.x,z-a.z)?b:a);
}
const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
function taperPond(y,r){const bank=smooth((r-.63)/.67);return (reedPond.level-1.8)*(1-bank)+y*bank}
export function outerHeight(x,z,legacy){
  const radius=Math.max(Math.abs(x),Math.abs(z)),wave=Math.sin(x*.018)*Math.cos(z*.014);
  const ridge=Math.abs(Math.sin(x*.012+z*.008));
  const north=smooth((-z-185)/315),east=smooth((x-210)/280),south=smooth((z-210)/330);
  const west=smooth((-x-230)/230);
  let y=16+9*wave+7*ridge+north*(26+48*ridge**2)+east*(9+29*smooth((wave+.09)*5));
  y=y*(1-.86*west)*(1-south)+south*(4+4*wave);
  y+=smooth((radius-650)/125)*(1-south)*(65+55*ridge);
  y-=south*smooth((z-635-20*Math.sin(x*.014))/95)*14;
  const blend=smooth((radius-coreHalf)/90);
  const pond=pondRadius(x,z);
  if(pond<1.3)y=taperPond(y,pond);
  return y*blend+(blend<1?legacy(Math.max(-250,Math.min(250,x)),Math.max(-250,Math.min(250,z)))*(1-blend):0);
}
