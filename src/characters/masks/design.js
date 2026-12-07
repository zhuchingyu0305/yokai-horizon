import catalog from '../../data/masks.json' with {type:'json'};
export {catalog};
export const palette={pink:'#F7C7D8',rose:'#F2A1B6',cream:'#FFF2DA',warm:'#E8C08A',mint:'#BEE7D9',frog:'#A7D4B8',leaf:'#7FBF8F',brown:'#8B6E5A',gold:'#D4B26A',blue:'#B7C7EE',teal:'#2F5D62',navy:'#2B3A55',burgundy:'#7A3B3B',wood:'#5A4636',ivory:'#F3EBDD',silver:'#C9CED6'};
export const categories={cute:'Festival',folk:'Folk & field',noble:'Noble houses',craft:'Watch & guild',veil:'Beyond the Veil'};
export function baseDesign(base){const data=catalog[base];return {...data,base,color:data.variants[0]}}
const occupations=[
 [/guard|watch|patrol/,['watchcat']], [/warden/,['deer']], [/smith|forge/,['bear']], [/herbal/,['owl']], [/woodcutter/,['squirrel']],
 [/fisher/,['fish','frog']], [/baker/,['wheat','sheep']], [/farmer/,['ox','boar','wheat']], [/alchemist/,['iris']], [/elder/,['hare']],
 [/innkeep/,['peacock','swan']], [/travel|shrine|stranger|husk/,['raven','moth','vixen']], [/merchant/,['fox']], [/child/,['bunny','cat','frog']]
];
export function npcDesign(def){
  let seed=2166136261;
  for(const c of String(def.id??def.dialogue??def.name))seed=Math.imul(seed^c.charCodeAt(0),16777619);
  function choose(list){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return list[Math.floor(seed/4294967296*list.length)]}
  const role=[def.role,def.behavior,def.work,def.encounterKind].join(' ').toLowerCase();
  const pool=occupations.find(([re])=>re.test(role))?.[1]??Object.keys(catalog).filter(k=>catalog[k].category==='folk');
  const override=def.mask??{},spec=baseDesign(Object.hasOwn(catalog,override.base)?override.base:choose(pool));
  if(!override.base){
    spec.color=spec.base==='watchcat'?spec.variants[0]:choose(spec.variants);
    if(spec.category==='cute')spec.face=choose(['happy','round','sleepy','wink']);
    if(spec.base!=='watchcat'&&!spec.slots.side)spec.slots={...spec.slots,side:choose(['leaves','clip','flower',null])};
  }
  return {...spec,rank:def.rank??1,...override,slots:{...spec.slots,...override.slots},offset:override.offset??[0,.122,.122],rotation:override.rotation??[0,0,0]};
}
