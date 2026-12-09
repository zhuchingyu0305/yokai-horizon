import * as T from 'three';

export function waterfall(scene,x,z,top){
  const time={value:0},vertices=[],uv=[],indices=[];
  // The lip follows the curved rock, then peels away into a vertical curtain.
  const profile=[[0,top],[-1.8,top-.35],[-3.35,top-1.25],[-4.35,top-2.45],[-5.0,top-4],[-5.23,top-5.7],[-5.3,-.23]];
  for(let row=0;row<profile.length;row++)for(let j=0;j<=16;j++){
    const u=j/16,[dx,y]=profile[row];
    vertices.push(x+dx-.055*Math.sin(j*2),y+.05*Math.cos(j),z+(u-.5)*(2+row*.09));
    uv.push(u,row/(profile.length-1));const a=row*17+j;if(j&&row)indices.push(a-18,a-1,a,a-18,a,a-17);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const mat=new T.MeshPhongMaterial({transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide,shininess:48});
  mat.onBeforeCompile=s=>{
    s.uniforms.flowTime=time;s.vertexShader='varying vec2 sheetUv;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nsheetUv=uv;');
    s.fragmentShader='varying vec2 sheetUv;uniform float flowTime;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float flow=sheetUv.y*19.-flowTime*3.8;
      float threads=sin(sheetUv.x*79.+sin(flow)*.8)+sin(sheetUv.x*37.-flow*.7)*.43;
      float white=smoothstep(.4,1.42,threads)+.30*smoothstep(.6,1.,sheetUv.y);
      diffuseColor.rgb=mix(vec3(.12,.47,.49),vec3(.79,.94,.91),clamp(white,0.,1.));
      diffuseColor.a*=smoothstep(0.,.07,min(sheetUv.x,1.-sheetUv.x))*(.74+.25*white);`);
  };
  const sheet=new T.Mesh(g,mat);sheet.receiveShadow=true;sheet.renderOrder=2;scene.add(sheet);
  const positions=new Float32Array(48*3),drops=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);drops.setAttribute('position',attr);
  const spray=new T.Points(drops,new T.PointsMaterial({color:'#d6eeeb',size:.047,transparent:true,opacity:.62,depthWrite:false}));spray.frustumCulled=false;spray.renderOrder=3;scene.add(spray);
  return (t,night)=>{
    time.value=t;spray.material.opacity=.62-night*.36;
    for(let i=0;i<48;i++){
      const phase=(t*(.65+(i%5)*.12)+i*.618)%1,angle=i*2.4;
      attr.setXYZ(i,x-5.3-Math.abs(Math.cos(angle))*phase*.82,-.17+3.4*phase*(1-phase),z+Math.sin(i*3.7)*1.25+Math.sin(angle)*phase*.55);
    }
    attr.needsUpdate=true;
  };
}
