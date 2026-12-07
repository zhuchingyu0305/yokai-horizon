import * as T from 'three';
import {catalog,categories,palette,baseDesign} from '../characters/masks/design.js';
import {makeMask} from '../characters/masks/model.js';
import './maskGallery.css';

const node=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el};
export class MaskGallery{
  constructor(menus){this.m=menus;this.filter='all';this.rows=[];this.selections=new Map()}
  open(host){
    const root=node('section','mask-gallery');root.setAttribute('aria-label','Artisan’s mask collection');host.append(root);this.root=root;
    const head=node('header','atelier-head'),heading=node('div','atelier-heading');
    heading.append(node('small','','Westmere artisan'),node('h1','','Mask collection'));
    const close=node('button','atelier-close','F9 / Esc　 Close');close.onclick=()=>this.m.show('play');head.append(heading,close);
    this.nav=node('nav','atelier-nav');this.nav.setAttribute('aria-label','Mask categories');
    for(const [key,label] of Object.entries({all:'All masks',...categories})){
      const b=node('button','',label);b.dataset.group=key;
      b.onclick=()=>{this.filter=key;this.list.scrollTop=0;this.refresh()};this.nav.append(b);
    }
    this.list=node('div','atelier-scroll');root.append(head,this.nav,this.list);this.time=0;this.frameAt=0;
    const renderer=this.m.painter;
    this.oldSize=renderer.getSize(new T.Vector2());this.clearColor=renderer.getClearColor(new T.Color());this.clearAlpha=renderer.getClearAlpha();
    this.oldRatio=renderer.getPixelRatio();this.oldAutoClear=renderer.autoClear;
    this.oldScissor=renderer.getScissor(new T.Vector4());this.oldViewport=renderer.getViewport(new T.Vector4());
    this.oldScissorTest=renderer.getScissorTest();
    this.canvas=renderer.domElement;root.append(this.canvas);renderer.setPixelRatio(1);renderer.setClearColor(0,0);renderer.autoClear=false;
    this.scene=new T.Scene();this.scene.add(new T.HemisphereLight(0xfff2df,0xa0adc2,1.55));const key=new T.DirectionalLight(0xfff0dc,1.85);
    key.position.set(-2,3,4);this.scene.add(key);
    const rim=new T.DirectionalLight(0xffdbad,.85);rim.position.set(2,1,-1);this.scene.add(rim);
    this.lens=new T.OrthographicCamera(-.28,.28,.25,-.25,.01,4);this.lens.position.set(0,.055,1);this.lens.lookAt(0,.055,0);
    this.refresh();this.tick(0,true);close.focus({preventScroll:true});
  }
  clearRows(){for(const row of this.rows){this.scene.remove(row.model.root);row.model.dispose()}this.rows=[]}
  refresh(){
    this.clearRows();this.list.replaceChildren();this.frameAt=0;
    for(const b of this.nav.children)b.setAttribute('aria-pressed',String(this.filter===b.dataset.group));
    for(const [group,label] of Object.entries(categories)){
      if(this.filter!=='all'&&this.filter!==group)continue;
      const section=node('section','atelier-shelf'),title=node('h2','',label),grid=node('div','atelier-grid');
      const entries=Object.entries(catalog).filter(([,s])=>s.category===group);
      title.append(node('span','',String(entries.length).padStart(2,'0')));section.append(title,grid);this.list.append(section);
      for(const [id,data] of entries){
        const card=node('article','atelier-card'),view=node('div','atelier-view'),info=node('div','atelier-info');
        view.setAttribute('role','img');view.setAttribute('aria-label',data.name+' rotating mask');
        const spec={...baseDesign(id),...this.selections.get(id)},row={view,spec,model:makeMask(spec,true)};
        row.model.root.visible=false;this.scene.add(row.model.root);this.rows.push(row);
        const swatches=node('div','atelier-swatches');
        for(const color of data.variants){
          const b=node('button','');b.title=color;b.setAttribute('aria-label',data.name+' in '+color);b.style.setProperty('--paint',palette[color]);b.setAttribute('aria-pressed',String(color===spec.color));
          b.onclick=()=>{
            this.selections.set(id,{color});this.scene.remove(row.model.root);row.model.dispose();row.spec={...spec,color};row.model=makeMask(row.spec,true);
            row.model.root.visible=false;this.scene.add(row.model.root);for(const item of swatches.children)item.setAttribute('aria-pressed',String(item===b));this.frameAt=0;
          };swatches.append(b);
        }
        info.append(node('h3','',data.name),node('p','',data.description),swatches);card.append(view,info);grid.append(card);
      }
    }
  }
  tick(dt,force=false){
    const now=performance.now();this.time+=dt;
    if(!force&&now<this.frameAt)return;this.frameAt=now+50;
    const r=this.m.painter,w=this.root.clientWidth,h=this.root.clientHeight;
    if(this.canvas.width!==w||this.canvas.height!==h)r.setSize(w,h,false);
    r.setScissorTest(false);r.clear();r.setScissorTest(true);
    const clip=this.list.getBoundingClientRect();
    for(const {view,model} of this.rows){
      const b=view.getBoundingClientRect(),top=Math.max(clip.top,b.top),bottom=Math.min(clip.bottom,b.bottom);
      if(bottom<=top||!b.width)continue;
      const a=b.width/b.height,half=.27;this.lens.left=-half*a;this.lens.right=half*a;this.lens.top=half;this.lens.bottom=-half;this.lens.updateProjectionMatrix();
      r.setViewport(b.left,h-b.bottom,b.width,b.height);r.setScissor(b.left,h-bottom,b.width,bottom-top);
      model.root.rotation.y=this.time*.42;model.tick(.05,.42);model.root.visible=true;r.render(this.scene,this.lens);model.root.visible=false;
    }
  }
  close(){
    this.clearRows();const r=this.m.painter;this.canvas.remove();r.setPixelRatio(this.oldRatio);r.setSize(this.oldSize.x,this.oldSize.y,false);
    r.setViewport(this.oldViewport);r.setScissor(this.oldScissor);r.setScissorTest(this.oldScissorTest);r.autoClear=this.oldAutoClear;r.setClearColor(this.clearColor,this.clearAlpha);
  }
}
