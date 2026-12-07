import {itemIcon} from './itemIcons.js';
import {items,shops} from '../systems/Trading.js';
export function shopMenu(card,menu){
  const g=menu.game,shop=menu.speaker.userData.def.shop,trade=g.trading;
  const make=(tag,text,parent=card)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el};
  const balance=make('p','');for(const selling of [false,true]){const b=make('button',selling?'Sell':'Buy');b.classList.toggle('primary',!!menu.sell===selling);b.onclick=()=>{menu.sell=selling;menu.show('shop')}}
  const list=make('div',''),message=make('p','');message.setAttribute('role','status');
  function refresh(){
    balance.replaceChildren(itemIcon('Crowns',24),' '+g.inventory.crowns+' Crowns');list.replaceChildren();
    const names=menu.sell?Object.keys(items).filter(n=>trade.count(n)>0&&!items[n].quest&&!items[n].upgrade):shops[shop];
    if(!names.length)make('p','Your pack has nothing to sell.',list);
    for(const name of names){
      const item=items[name],row=make('div','',list);row.className='recipe';
      make('strong',name,row).prepend(itemIcon(name,40));make('small',item.description+(item.attack?' · '+Math.round(item.attack*100)+'% base attack':''),row);
      const max=menu.sell?trade.count(name):trade.available(shop,name),price=trade.price(shop,name,menu.sell);
      make('small',price+' Crowns each · Own '+trade.count(name)+(menu.sell?'':' · Stock '+max),row);
      const range=make('input','',row);range.type='range';range.min=1;range.max=Math.max(1,max);range.value=1;range.setAttribute('aria-label',name+' quantity');
      const confirm=make('button','',row),error=make('small','',row);error.className='trade-error';
      const update=()=>{const total=price*Number(range.value);confirm.replaceChildren('Confirm '+range.value+' · ',itemIcon('Crowns',18),' '+total);error.textContent=!menu.sell&&total>g.inventory.crowns?'Not enough Crowns':'';confirm.disabled=!max||!!error.textContent};
      range.oninput=update;update();confirm.onclick=()=>{message.textContent=trade.trade(shop,name,Number(range.value),!!menu.sell);refresh()};
    }
  }refresh();
}
