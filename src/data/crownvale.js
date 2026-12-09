import {archiveObjectives} from './questGuidance.js';
export const crownvale = {
  id: 'crownvale-westmere-slice', name: 'Crownvale · Westmere Reach',
  bounds: { minX: -750, maxX: 750, minZ: -750, maxZ: 750 }, playerStart: { x: 8, z: 26 },
  landmarks: [
    { id: 'westmere', name: 'Westmere Village', kind: 'settlement', x: 0, z: 0 },
    { id: 'greenwake', name: 'Greenwake Fields', kind: 'field', x: 18, z: 5 },
    { id: 'hollowroot', name: 'Hollowroot Clearing', kind: 'forest', x: 5, z: -22 },
    { id: 'archive', name: 'Drowned Archive', kind: 'ruin', x: -22, z: -28 },
  ],
  encounters: [
    {id:'moon-wolf',kind:'wolf',night:true,name:'Moonlit Briar Wolf',x:3,z:-23,health:78,damage:13,speed:3,aggro:13},
    { id:'berry-slime',kind:'slime',name:'Forest Slime',x:16,z:31,health:32,damage:4,speed:1.1,aggro:6 },
    { id:'forest-boar',kind:'boar',name:'Wild Boar',x:-10,z:32,health:54,damage:7,speed:2,aggro:8 },
    { id:'thicket-boar',kind:'boar',name:'Wild Boar',x:-22,z:24,health:54,damage:7,speed:2,aggro:8 },
    { id:'hollow-wolf',kind:'wolf',name:'Briar Wolf',x:14,z:-30,health:42,damage:7,speed:2.7,aggro:10 },
    { id: 'road-bandit', kind: 'bandit', name: 'Roadside Bandit', x: 18, z: 9, health: 55, damage: 8, speed: 1.5, aggro: 11, reward: 8 },
    { id: 'briar-wolf', kind: 'wolf', name: 'Briar Wolf', x: 6, z: -19, health: 42, damage: 7, speed: 2.7, aggro: 13, reward: 6 },
    { id: 'archive-guard', kind: 'guardian', name: 'Hollow Husk', x: -20, z: -25, health: 80, damage: 12, speed: 1.15, aggro: 10, reward: 14 },
    // Yokai (src/actors/yokai.js). Kodama are passive: their id marks the gift as given, not a kill.
    {id:'kodama-roots',kind:'kodama',passive:true,name:'Kodama',x:-2,z:-22,health:1,damage:0,speed:0,aggro:0},
    {id:'kodama-hollow',kind:'kodama',passive:true,name:'Kodama',x:11,z:-25,health:1,damage:0,speed:0,aggro:0},
    {id:'kodama-stones',kind:'kodama',passive:true,name:'Kodama',x:5,z:-32,health:1,damage:0,speed:0,aggro:0},
    {id:'lantern-archive-road',kind:'lantern',night:true,name:'Lantern Ghost',x:-6,z:-27,health:36,damage:6,speed:2.2,aggro:9},
    {id:'lantern-old-stones',kind:'lantern',night:true,name:'Lantern Ghost',x:-15,z:-19,health:36,damage:6,speed:2.2,aggro:9},
    {id:'lantern-greenwake',kind:'lantern',night:true,name:'Lantern Ghost',x:25,z:0,health:36,damage:6,speed:2.2,aggro:9},
    {id:'kappa-ford',kind:'kappa',name:'Kappa',x:30,z:10,health:70,damage:10,speed:1.6,aggro:9},
    {id:'kappa-reeds',kind:'kappa',name:'Kappa',x:40,z:18,health:70,damage:10,speed:1.6,aggro:9},
    {id:'tanuki-greenwake',kind:'tanuki',name:'Tanuki',x:24,z:-4,health:60,damage:9,speed:2.4,aggro:12},
    {id:'tanuki-archive',kind:'tanuki',name:'Tanuki',x:-24,z:-36,health:60,damage:9,speed:2.4,aggro:12},
  ],
  quest: {
    category:'story', chapter:'Chapter I', region:'Westmere · Crownvale', level:1,
    giver:'Warden Elowen', portrait:'portrait', illustration:'archive', hideFuture:true,
    description:[
      'The lanterns of Westmere burn a little lower each evening. From her post beside the old road, Elowen keeps watch for a traveler willing to go beneath the hill.',
      'Three runes lie sleeping in the Drowned Archive. Elowen remembers their song, and the road through Hollowroot still leads to the stones that held it.',
      'Water has worn the names from the stones, but the seal remembers its pattern. Somewhere beyond the gate, three quiet lights wait to be woken.',
      'The seal sings again. Carry word along the lantern road to the warden who first entrusted you with its secret.',
      'Light has returned to the Archive. At her post in Westmere, Elowen keeps watch over a quieter road.'
    ],
    hints:['Find Elowen at her post in Westmere.','Take the lane behind the inn north-west and follow the old stones.','Open the archive gate, then align the runes from left to right.','Speak to Elowen in Westmere to receive your reward.'],
    id: 'road-to-the-archive', title: 'The Road Beneath the Hill', objectives:archiveObjectives, steps: ['Speak with Warden Elowen', 'Reach the Drowned Archive', 'Restore the Veil seal', 'Return to Elowen'], reward: { crowns: 30, materials: 2, weapon: 'Westmere Ironblade' } },
};
