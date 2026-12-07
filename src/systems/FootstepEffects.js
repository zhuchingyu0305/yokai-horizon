import * as THREE from 'three';

export class FootstepEffects {
  constructor(scene){this.scene=scene;this.particles=[];this.geometry=new THREE.SphereGeometry(.065,6,5);this.material=new THREE.MeshBasicMaterial({color:'#b5a07c',transparent:true,opacity:.42,depthWrite:false});}
  emit(x,y,z,side=0,count=4){for(let i=0;i<count;i++){const puff=new THREE.Mesh(this.geometry,this.material.clone());puff.position.set(x+side+(Math.random()-.5)*.24,y+.04,z+(Math.random()-.5)*.22);puff.scale.setScalar(.45+Math.random()*.5);puff.userData.life=.42+Math.random()*.14;puff.userData.vy=.18+Math.random()*.22;this.scene.add(puff);this.particles.push(puff);}}
  update(dt){for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.userData.life-=dt;p.position.y+=p.userData.vy*dt;p.userData.vy*=.96;p.scale.multiplyScalar(1+dt*1.2);p.material.opacity=Math.max(0,p.userData.life*1.1);if(p.userData.life<=0){this.scene.remove(p);p.material.dispose();this.particles.splice(i,1);}}}
}
