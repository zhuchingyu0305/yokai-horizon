import * as T from 'three';
import {palette as P} from './masks/design.js';

// Each immutable tile has a gutter so mipmaps never pull in the next face.
const tile=256,columns=4,gutter=4,pages=[],tiles=new Map();
export function faceTile(spec,mood){
  const face=mood||spec.face;
  const key=[spec.base,spec.color,face,spec.decoration,spec.mouth].join('/');
  if(tiles.has(key))return tiles.get(key);
  const index=tiles.size,slot=index%(columns*columns);
  if(!slot){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=tile*columns;
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=16;
    pages.push({texture,ctx:canvas.getContext('2d')});
  }
  const page=pages.at(-1),x=slot%columns*tile,y=Math.floor(slot/columns)*tile,c=page.ctx;
  c.save();c.beginPath();c.rect(x,y,tile,tile);c.clip();c.translate(x+tile/2,y+tile/2);c.scale((tile-2*gutter)/2,(tile-2*gutter)/2);
  paint(c,spec,face);c.restore();page.texture.needsUpdate=true;
  if(spec.category==='veil'){
    if(!page.glow){
      const mask=document.createElement('canvas');mask.width=mask.height=tile*columns;
      page.glow=new T.CanvasTexture(mask);page.glow.colorSpace=T.SRGBColorSpace;page.glowCtx=mask.getContext('2d');
      page.glowCtx.fillStyle='black';page.glowCtx.fillRect(0,0,mask.width,mask.height);
    }
    const g=page.glowCtx;g.save();g.translate(x+tile/2,y+tile/2);g.scale((tile-2*gutter)/2,(tile-2*gutter)/2);
    for(const sign of [-1,1]){
      g.save();g.scale(sign,1);g.strokeStyle=P.mint;g.lineWidth=.018;g.lineJoin=g.lineCap='round';
      g.stroke(new Path2D('M .82 .05 l -.06 .24 -.16 .04 .05 .13 -.19 .11 M .54 .34 l .15 .06'));
      if(face==='blank'){g.fillStyle=P.mint;g.fill(new Path2D('M .19 -.09 Q .41 -.23 .70 -.19 Q .44 -.05 .19 -.09'))}
      g.restore();
    }
    g.restore();page.glow.needsUpdate=true;
  }
  const size=tile*columns,result={key,glow:spec.category==='veil'?page.glow:null,texture:page.texture,u:(x+gutter)/size,v:1-(y+tile-gutter)/size,span:(tile-2*gutter)/size};
  tiles.set(key,result);return result;
}
function paint(c,s,eye){
  const base=P[s.color]??s.color,ink=s.category==='veil'?P.mint:['wood','brown','teal','navy'].includes(s.color)?P.navy:P.wood,accent=P.gold;
  const cute=s.category==='cute',rustic=s.category==='folk',metal=s.category==='craft',ghost=s.category==='veil';
  function path(d,color,width){const p=new Path2D(d);if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}else{c.fillStyle=color;c.fill(p)}}
  function oval(x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
  function star(x,y,r,n=4){c.save();c.translate(x,y);c.fillStyle=accent;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n-Math.PI/2,rr=i%2?r*.37:r;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}c.closePath();c.fill();c.restore()}
  const wash=c.createLinearGradient(0,-1,0,1);wash.addColorStop(0,P.ivory);wash.addColorStop(.16,base);wash.addColorStop(.8,base);wash.addColorStop(1,ghost?P.navy:metal?P.brown:P.warm);
  c.fillStyle=base;c.fillRect(-1.2,-1.2,2.4,2.4);c.fillStyle=wash;c.fillRect(-1,-1,2,2);c.lineCap=c.lineJoin='round';
  if(rustic||s.decoration==='soot')for(let i=0;i<40;i++){
    c.save();c.globalAlpha=.10;const y=-1+i*.053;
    if(rustic)path('M -1 '+y+' q .46 -.12 .9 -.025 t 1.15 -.018',P.wood,.008+(.004*(i%3)));
    else oval(Math.cos(i*43)*.85,Math.sin(i*31)*.8,.012+i%3*.008,.016,P.wood);
    c.restore();
  }
  if(['fox','badger','owl','moth','fish'].includes(s.shape))for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(s.shape==='owl'?'M .04 -.23 Q .30 -.82 .87 -.48 Q .81 .33 .22 .20 Q .07 .12 .04 -.23 Z':
      s.shape==='fox'?'M .96 -.32 Q .90 .60 .18 .72 Q .24 .25 .52 .27 L .46 .18 Q .72 .16 .96 -.32 Z':
      s.shape==='badger'?'M .21 -.85 Q .62 -.58 .74 .45 Q .40 .14 .23 -.1 Z':
      'M .9 -.42 Q .80 .2 .28 .30 Q .53 -.27 .9 -.42 Z',
      ghost?P.teal:s.shape==='fox'?P.warm:s.shape==='badger'?P.silver:P.frog);
    c.restore();
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    if(!metal&&!ghost){
      c.globalAlpha=cute?.88:rustic?.35:.19;oval(.59,.21,cute?.162:.13,.088,P.rose);c.globalAlpha=1;
      if(cute){path('M .52 .22 l .023 -.045 M .59 .24 l .023 -.045 M .66 .23 l .023 -.045',P.pink,.016)}
    }
    const shiny=eye==='round'||eye==='surprised'||(eye==='wink'&&side===1);
    if(shiny){oval(.39,-.09,eye==='surprised'?.105:.12,eye==='surprised'?.14:.16,ink);oval(.354,-.15,.043,.046,P.ivory);oval(.432,-.059,.017,.018,P.cream)}
    else if(eye==='stern'||eye==='angry'){path('M .12 -.17 L .73 -.31 .65 -.13 .19 -.055 Z',ink)}
    else if(eye==='blank'){path('M .19 -.09 Q .41 -.23 .70 -.19 Q .44 -.05 .19 -.09',ink)}
    else{
      const down=eye==='sad'||eye==='worried',quiet=['sleepy','serene','calm'].includes(eye);
      path(down?'M .20 -.065 Q .36 -.01 .59 -.16':quiet?'M .18 -.16 Q .40 -.005 .63 -.18':'M .18 -.02 Q .37 -.35 .61 -.085',ink,cute?.049:.03);
      if(!metal){path('M .58 -.10 q .065 -.008 .09 -.075',ink,.022);if(cute)path('M .55 -.145 l .049 -.077',ink,.019)}
      if(down)path('M .20 -.40 Q .37 -.26 .53 -.30',ink,.029);
    }
    const d=s.decoration;
    if(['lilies','filigree','vines'].includes(d)){
      path('M .87 .19 C .85 .44 .68 .47 .54 .50 S .35 .64 .43 .68 Q .53 .70 .52 .61',accent,.022);
      path('M .72 .43 Q .78 .28 .69 .29 Q .62 .34 .72 .43',accent);
    }
    if(d==='leaves'||d==='feathers')for(let i=0;i<3;i++)path('M '+(.34+i*.13)+' '+(.54-i*.10)+' q .11 -.02 .13 -.15 q -.14 .01 -.13 .15',accent);
    if(d==='spots'||d==='dots')for(let i=0;i<4;i++)oval(.75-.05*(i%2),-.48+i*.22,.04+(i%2)*.02,.034,d==='spots'?P.frog:P.warm);
    if(d==='coins'){oval(.65,.40,.094,.094,accent);oval(.65,.40,.071,.071,P.warm);c.fillStyle=base;c.fillRect(.626,.376,.048,.048)}
    if(['stars','moon','sun','lilies'].includes(d)){star(.53,.55,.055);star(.70,.38,.035);oval(.48,-.39,.03,.029,P.ivory)}
    if(d==='hearts')path('M .60 .52 Q .43 .40 .54 .38 Q .59 .37 .61 .43 Q .73 .32 .72 .43 Q .71 .48 .60 .52',P.rose);
    if(d==='waves'||d==='stripes'||d==='grain')for(let j=0;j<3;j++)path('M .39 '+(.36+j*.10)+' q .17 .06 .35 -.10',accent,.018);
    if(d==='rivets'||d==='soot'){for(let j=0;j<3;j++)oval(.76-j*.065,.24+j*.12,.021,.021,P.gold);path('M .92 -.40 Q .71 -.64 .35 -.72',accent,.027)}
    if(s.shape==='cat'||s.shape==='hamster')path('M .69 .10 l .15 -.035 M .70 .18 l .15 .015',ink,.018);
    if(ghost){c.shadowColor=P.mint;c.shadowBlur=3;path('M .82 .05 l -.06 .24 -.16 .04 .05 .13 -.19 .11 M .54 .34 l .15 .06',P.mint,.018);c.shadowBlur=0}
    c.restore();
  }
  if(s.decoration==='lilies')path('M 0 -.79 Q -.13 -.64 0 -.51 Q -.25 -.69 -.20 -.55 Q -.17 -.48 -.056 -.48 L 0 -.39 .056 -.48 Q .17 -.48 .20 -.55 Q .25 -.69 0 -.51 Q .13 -.64 0 -.79',accent);
  if(s.decoration==='stars'){star(0,-.58,.16,5);star(.21,-.63,.049);star(-.21,-.63,.049)}
  if(s.decoration==='moon'){oval(0,-.59,.14,.14,accent);oval(.056,-.64,.13,.13,base)}
  if(s.decoration==='sun'){oval(0,-.55,.102,.102,accent);for(let i=0;i<8;i++){c.save();c.translate(0,-.55);c.rotate(i*Math.PI/4);path('M 0 .14 v .05',accent,.018);c.restore()}}
  if(['bear','puppy','boar','hamster','ox','sheep'].includes(s.shape))oval(0,.27,.255,.15,s.color==='cream'?P.warm:P.cream);
  if(!ghost&&!['frog','fish','wheat'].includes(s.shape))path('M -.064 .17 Q 0 .145 .064 .17 Q .056 .225 0 .245 Q -.055 .225 -.064 .17',s.base==='bunny'?P.rose:ink);
  if(eye==='surprised')oval(0,.36,.055,.074,ink);
  else if(eye==='worried'||eye==='sad')path('M -.11 .40 Q 0 .30 .11 .40',ink,.025);
  else if(!metal)path((s.mouth==='w'||(!s.mouth&&cute&&s.base!=='frog'))?'M -.15 .31 Q -.075 .44 0 .29 Q .08 .43 .15 .31':ghost?'M -.11 .36 Q .04 .39 .17 .31':'M -.13 .31 Q 0 .43 .13 .31',ink,.027);
}
