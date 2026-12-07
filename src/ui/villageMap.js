import {lots,plaza,lanes,streetWidth} from '../data/westmere.js';
export function drawWestmere(ctx){
  ctx.save();
  ctx.fillStyle='#a29174';ctx.fillRect(plaza.x-plaza.w/2,plaza.z-plaza.d/2,plaza.w,plaza.d);
  ctx.lineWidth=streetWidth;ctx.strokeStyle='#ab9877';ctx.lineJoin='round';
  for(const lane of lanes){ctx.beginPath();lane.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke()}
  for(const b of lots){
    ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.yaw);ctx.fillStyle=b.roof??'#867f72';ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d);
    ctx.lineWidth=.40;ctx.strokeStyle='#e7d6ad';ctx.strokeRect(-b.w/2,-b.d/2,b.w,b.d);ctx.restore();
    if(b.enterable){
      ctx.save();ctx.translate(b.x,b.z);ctx.scale(1.65,1.65);ctx.fillStyle='#253633';ctx.strokeStyle='#ffe4a2';ctx.lineWidth=.48;
      ctx.fillRect(-1.35,-1.7,2.7,3.4);ctx.strokeRect(-1.35,-1.7,2.7,3.4);
      ctx.fillStyle='#ffe4a2';ctx.fillRect(.32,-.04,.52,.48);ctx.restore();
    }
  }
  ctx.restore();
}
