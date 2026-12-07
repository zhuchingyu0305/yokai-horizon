import catalog from '../data/items.json' with {type:'json'};
export const iconUrl=name=>catalog[name]?'assets/'+catalog[name].icon:null;
let tip;
function hide(){tip?.remove();tip=null}
export function itemIcon(name,size=32){
  const item=catalog[name],tile=document.createElement('span');if(!item)return tile;
  tile.className='item-icon '+item.rarity;tile.style.setProperty('--size',size+'px');
  const image=document.createElement('img');image.src=iconUrl(name);image.alt=name;tile.append(image);
  tile.tabIndex=0;tile.setAttribute('aria-label',[name,item.rarity,item.description,item.effects].filter(Boolean).join('. '));
  function show(){
    hide();const panel=document.createElement('aside');panel.className='item-tip '+item.rarity;panel.role='tooltip';
    const large=image.cloneNode();large.width=large.height=80;panel.append(large);
    for(const [tag,text] of [['strong',name],['small',item.rarity],['p',item.description],['p',item.effects]]){
      if(!text)continue;const el=document.createElement(tag);el.textContent=text;panel.append(el);
    }
    (document.fullscreenElement||document.body).append(panel);tip=panel;const box=tile.getBoundingClientRect();
    panel.style.left=Math.max(5,Math.min(innerWidth-panel.offsetWidth-6,box.left))+'px';
    panel.style.top=(box.top>panel.offsetHeight+8?box.top-panel.offsetHeight-6:Math.min(innerHeight-panel.offsetHeight-5,box.bottom+6))+'px';
  }
  tile.onpointerenter=tile.onfocus=show;tile.onpointerleave=tile.onblur=hide;return tile;
}
export function clearItemTip(){hide()}
