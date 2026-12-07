import * as T from 'three';

// A survey mannequin, with the soles at 0 and the crown at exactly 1.60 metres.
export function scaleFigure(){
  const group=new T.Group();group.name='1.60 m scale reference';
  const material=new T.MeshBasicMaterial({color:0x97ede2,wireframe:true});
  function part(g,x,y,z){const m=new T.Mesh(g,material);m.position.set(x,y,z);group.add(m);return m}
  part(new T.SphereGeometry(.11,12,8),0,1.49,0);
  part(new T.CapsuleGeometry(.15,.29,4,10),0,1.085,0);
  for(const s of [-1,1]){
    part(new T.CapsuleGeometry(.071,.68,3,8),s*.09,.411,0);
    part(new T.CapsuleGeometry(.046,.43,3,8),s*.206,1.03,0).rotation.z=s*.1;
  }
  const points=[[.32,0],[.32,1.6],[.25,1.6],[.40,1.6],[.32,1.6],[.32,0],[.25,0],[.40,0]].map(([x,y])=>new T.Vector3(x,y,0));
  group.add(new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xffdf9d})));
  group.position.x=.83;return group;
}
