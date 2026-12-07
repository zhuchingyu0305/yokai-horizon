import * as T from 'three';
import {lookoutObjective,lookoutQuest,guideConfig as cfg} from '../data/questGuidance.js';
import {crownvale} from '../data/crownvale.js';
import {route} from '../terrain/region.js';
import {QuestPaths} from './QuestPaths.js';
import {GuideTrail} from '../ui/guideTrail.js';

export function roadApproach(point){
  // This road is already charted on both maps before the landmarks are discovered.
  let nearest,best=Infinity;
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[bx,bz]=route[i],dx=bx-x,dz=bz-z;
    const t=T.MathUtils.clamp(((point.x-x)*dx+(point.z-z)*dz)/(dx*dx+dz*dz),0,1);
    const p=new T.Vector3(x+t*dx,0,z+t*dz),d=Math.hypot(p.x-point.x,p.z-point.z);
    if(d<best){nearest=p;best=d}
  }
  return nearest;
}
export class QuestGuidance{
  constructor(game){
    this.g=game;this.nav=new QuestPaths(game.world.collision,game.player.root);
    this.trail=new GuideTrail(game.scene);this.path=[];this.age=0;this.nextPlan=0;this.remaining=0;
    this.tracked=Object.hasOwn(game.saved,'trackedQuest')?game.saved.trackedQuest:crownvale.quest.id;
    this.located=!!game.saved.lookoutLocated;
    this.turn=localStorage.getItem('crownvale-guide-camera')!=='off';
    this.always=localStorage.getItem('crownvale-guide-marker')==='always';
    const duration=Number(localStorage.getItem('crownvale-guide-duration'));
    this.duration=[5,10,15,20].includes(duration)?duration:cfg.duration;
    this.marker=document.createElement('div');this.marker.className='guide-marker';this.marker.hidden=true;
    this.symbol=document.createElement('b');this.caption=document.createElement('span');
    this.marker.append(this.symbol,this.caption);document.querySelector('#hud').append(this.marker);
    this.projected=new T.Vector3();this.sync();
  }
  resolve(id=this.tracked){
    const g=this.g;
    let def,key,title,step;
    if(id===crownvale.quest.id&&!g.quest.completed){
      const stage=g.quest.stage;def=crownvale.quest.objectives[stage];if(!def)return null;
      title=crownvale.quest.title;step=crownvale.quest.steps[stage];key='archive-'+stage;
      if(def.sequence&&g.leverPulled){
        const i=g.puzzleIndex,stone=g.world[def.sequence.collection][i];if(!stone)return null;
        return {key:key+'-'+i,title,step,name:def.sequence.name+' '+(i+1),action:def.sequence.action+' '+(i+1),area:def.area,point:stone.root.position};
      }
    }else if(id===lookoutQuest.id&&!g.outlookClaimed){
      def=lookoutObjective;key='lookout';title=lookoutQuest.title;step=lookoutQuest.steps[Number(this.located)];
    }else return null;
    const point=def.entity?g.world[def.entity].position:this.location(def.position);
    return {...def,key,title,step,point};
  }
  location([x,z]){return new T.Vector3(x,this.g.world.sampleHeight(x,z),z)}
  track(id){
    this.arrivalTrail=false;this.tracked=id;this.key=null;this.remaining=0;this.sync();this.g.save();
  }
  sync(){
    this.target=this.resolve();
    const key=this.target?.key??'';
    if(this.key!==key){
      this.key=key;this.arrived=false;this.fade=0;this.request=null;this.lastStart=null;
      if(!this.arrivalTrail)this.setPath([]);this.turnTime=0;
    }
    const t=this.target;
    const line=t?(this.arrived&&t.action?t.action+' · F':t.step):'Open the quest log (J) to choose one.';
    // QuestSystem also posts campaign updates for untracked objectives.
    if(this.g.hud.questLine!==line||this.g.hud.questTitle!==(t?.title??'No active quest')){
      this.g.hud.quest(t?.title??'No active quest',line);
    }
  }
  trigger(){
    this.sync();
    if(!this.target){this.g.hud.toast('No active quest. Open the quest log (J) to choose one.');return}
    this.arrivalTrail=false;this.remaining=this.duration;
    if(this.arrived)this.fade=1;
    if(!this.request)this.lastStart=null;
    this.turnTime=this.turn?1:0;
    this.lastYaw=this.g.controller.yaw;
  }
  setPath(path){this.path=path;this.trail.set(path)}
  get markerAlpha(){return this.arrived?this.fade:Math.min(1,this.always?1:this.remaining)}
  get showMarker(){return !!this.target&&this.markerAlpha>0}
  arrive(){
    this.arrived=true;this.fade=.65;this.arrivalTrail=this.remaining>0;this.remaining=Math.min(this.remaining,.65);
    const g=this.g,t=this.target;this.request=null;
    g.audio.note(880,.32,.028,'sine',1.25);
    this.project(g.camera);
    this.marker.animate([{filter:'brightness(2)',scale:'1.22'},{filter:'brightness(1)',scale:'1'}],{duration:550});
    this.sparkle?.remove();
    const sparkle=document.createElement('i');sparkle.className='guide-sparkle';this.marker.before(sparkle);this.sparkle=sparkle;
    sparkle.style.left=this.marker.style.left;sparkle.style.top=this.marker.style.top;
    sparkle.onanimationend=()=>sparkle.remove();
    if(t.travel){
      const fading=this.marker.cloneNode(true);this.marker.before(fading);
      fading.animate([{opacity:1},{opacity:0}],{duration:650}).onfinish=()=>fading.remove();
    }
    if(t.travel){g.quest.reachedRuin();g.save()}
    if(t.key==='lookout'&&!this.located){this.located=true;g.save()}
  }
  plan(p,goal){
    this.nextPlan=this.age+cfg.interval;
    const changed=this.nav.refresh();
    if(changed)this.request=null;
    if(!this.request&&(changed||!this.lastStart||this.lastStart.distanceToSquared(p)>1||
       this.lastGoal.distanceToSquared(goal)>.8)){
      this.lastStart=p.clone();this.lastGoal=goal.clone();this.request=this.nav.search(this.lastStart,this.lastGoal);
    }
  }
  update(dt){
    this.age+=dt;this.remaining=Math.max(0,this.remaining-dt);this.fade=Math.max(0,this.fade-dt);
    if(this.arrivalTrail&&this.remaining===0){this.arrivalTrail=false;this.setPath([])}
    this.sync();const t=this.target,c=this.g.controller,p=c.player.position;
    if(!t){this.trail.draw(this.age,0);return}
    const distance=p.distanceTo(t.point);
    if(!this.arrived&&distance<=cfg.arrival)this.arrive();
    else if(this.arrived&&distance>cfg.arrival+1){this.arrived=false}
    if(this.turnTime>0){
      if(Math.abs(c.yaw-this.lastYaw)>.001)this.turnTime=0;
      else{
        const yaw=Math.atan2(p.x-t.point.x,p.z-t.point.z);
        const delta=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw));
        if(Math.hypot(p.x-t.point.x,p.z-t.point.z)>.2)c.yaw+=delta*(1-Math.exp(-5*dt));
        this.lastYaw=c.yaw;this.turnTime=Math.max(0,this.turnTime-dt);
      }
    }
    if(this.remaining>0&&!this.arrived&&!this.arrivalTrail){
      if(this.age>=this.nextPlan){
        const goal=this.g.discovered.has(t.area)?t.point:roadApproach(t.point);
        this.plan(p,goal);
      }
      this.advanceSearch();
    }else this.request=null;
    this.trail.draw(this.age,Math.min(1,this.remaining));
  }
  advanceSearch(){
    if(!this.request)return;
    const deadline=performance.now()+cfg.searchBudgetMs;
    do{
      const result=this.request.next();
      if(result.done){
        this.request=null;
        const path=result.value;
        if(path.length&&this.lastStart.distanceTo(path[0])<1.25){
          const ground=this.nav.surface(this.lastStart.x,this.lastStart.z);
          if(ground)path.unshift(ground);
        }
        this.setPath(path);return;
      }
    }while(performance.now()<deadline);
  }
  project(camera){
    this.marker.hidden=!this.showMarker;if(this.marker.hidden)return;
    const t=this.target,p=this.g.player.root.position,v=this.projected.copy(t.point);v.y+=t.entity==='npc'?2.05:1.25;
    v.applyMatrix4(camera.matrixWorldInverse);
    const behind=v.z>=0;
    if(Math.abs(v.z)<.0001)v.z=behind?.0001:-.0001;
    v.applyMatrix4(camera.projectionMatrix);
    let x=v.x,y=v.y;if(behind){x=-x;y=-y;if(Math.abs(x)+Math.abs(y)<.001)y=-1}
    const host=this.g.canvas,w=host.clientWidth,h=host.clientHeight;
    const lx=Math.max(.1,1-190/w),ly=Math.max(.1,1-92/h);
    const edge=behind||Math.abs(x)>lx||Math.abs(y)>ly;
    if(edge){const fit=Math.max(.0001,Math.abs(x)/lx,Math.abs(y)/ly);x/=fit;y/=fit}
    const dist=p.distanceTo(t.point),rise=t.point.y-p.y;
    this.marker.style.left=(50+50*x)+'%';this.marker.style.top=(50-50*y)+'%';this.marker.style.opacity=this.markerAlpha;
    this.symbol.textContent=edge?'➤':'◆';this.symbol.style.transform='rotate('+(edge?Math.atan2(-y*h,x*w):0)+'rad) scale('+T.MathUtils.clamp(1.05-dist/320,.72,1)+')';
    this.caption.textContent=t.name+' · '+Math.round(dist)+' m'+(rise>3&&(t.elevated||this.path.at(-1)?.y<t.point.y-2)?' · ↑ '+Math.round(rise)+' m':'');
  }
}
