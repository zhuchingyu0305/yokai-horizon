// A1 survey. Coordinates and dimensions are metres; positive local Z is the front door.
export const buildings=[
  {id:'inn',enterable:true,kind:'inn',x:-22,z:2,yaw:Math.PI/2,w:12,d:14,floors:2,roof:'#578c88'},
  {id:'forge',kind:'forge',x:-22,z:17,yaw:Math.PI/2,w:8,d:10,floors:1,roof:'#ae634e'},
  {id:'herbalist',kind:'cottage',x:14,z:12,yaw:-Math.PI/2,w:6,d:7,floors:1,roof:'#ba6b51'},
  {id:'weaver',kind:'balcony',x:-9,z:21,yaw:Math.PI,w:8,d:10,floors:2,roof:'#59877e'},
  {id:'farmhouse',kind:'cottage',x:1,z:32,yaw:Math.PI,w:6,d:7,floors:1,roof:'#bd7959'},
  {id:'northHouse',kind:'balcony',x:-5,z:-15,yaw:0,w:8,d:10,floors:2,roof:'#a86257'}
];
export const inn=buildings[0],tower={x:-14,z:-12,w:6,d:6,yaw:0},mill={x:-22,z:32,w:5,d:5,yaw:0};
export const plaza={x:-4,z:3,w:20,d:20},streetWidth=3.6;
export const lanes=[
  [[-15,2],[-4,2],[8,2]], [[-14,2],[-14,15],[-17,17]], [[-9,16],[-9,3],[-9,-8],[-5,-9]],
  [[0,28],[0,15],[4,15]], [[5,12],[9,12]], [[-14,15],[-16,28],[-20,29]]
];
export const lampPosts=[[-12,-5],[4,11],[-14,5],[6,2]];
export function lotPoint(b,x,z){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return {x:b.x+c*x+s*z,z:b.z-s*x+c*z};
}
export function inLot(b,x,z,margin=0){
  const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0);
  return Math.abs(dx*c-dz*s)<b.w/2+margin&&Math.abs(dx*s+dz*c)<b.d/2+margin;
}
export const lots=[...buildings,tower,mill];
export const kitchen=lotPoint(inn,-3,2),bed=lotPoint(inn,3,-2);

export const chair=lotPoint(inn,-3,3.13);
export function localPoint(b,p){
  const x=p.x-b.x,z=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  return {x:c*x-s*z,z:s*x+c*z};
}
