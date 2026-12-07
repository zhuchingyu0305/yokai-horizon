// Entity names refer to the live scene, so moving targets never need saved coordinates.
export const archiveObjectives=[
  {entity:'npc',name:'Warden Elowen',area:'westmere',action:'Speak with Elowen'},
  {position:[-22,-28],name:'Drowned Archive',area:'archive',travel:true},
  {entity:'lever',name:'Archive lever',area:'archive',action:'Pull the archive lever', sequence:{collection:'runeStones',name:'Veil rune',action:'Activate Veil rune'}},
  {entity:'npc',name:'Warden Elowen',area:'westmere',action:'Claim your reward'}
];
export const lookoutQuest={id:'outlook',category:'side',region:'Westmere · Crownvale',level:1,illustration:'outlook',hideFuture:false,
  description:['Beyond the last field, a shelf of stone rises above the grass. A traveler once left a chest there, where the whole valley opens beneath your feet.','The climb ends in a patch of open sky. An old chest rests on the rock, its latch still bright beneath the dust.','The chest is empty now. The long view across Westmere was worth the climb.'],
  hints:['Find a walkable approach to the rocks and climb to the lookout.','Open the chest at the summit.'],reward:{crowns:18},title:'Westmere Lookout',steps:['Reach the lookout chest','Open the lookout chest']};
export const lookoutObjective={entity:'lookoutChest',name:'Lookout chest',area:'westmere',elevated:true,action:'Open the lookout chest'};
export const guideConfig={duration:10,arrival:5,interval:.5,particles:160,searchBudgetMs:2.5};
