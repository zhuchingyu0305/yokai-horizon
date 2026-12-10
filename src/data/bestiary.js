// Yokai notes for the journal's Yokai page. An entry stays hidden until the player has met that kind.
export const bestiary=[
  {kind:'kodama',name:'Kodama',japanese:'木霊',where:'Hollowroot Wood, among the old roots',temper:'Shy · never fights',
    lore:'Tree spirits that live in the oldest trunks of Hollowroot. Their heads rattle like hollow wood, and the forest is said to answer when they do.',
    tip:'Sheathe your sword and walk up slowly. A kodama that trusts you leaves a gift every couple of days. Strike one and it sinks into the roots.'},
  {kind:'lantern',name:'Lantern Ghost',japanese:'提灯お化け',where:'Roads near the Archive and Greenwake, after dark',temper:'Night only · quick, frail',
    lore:'A paper lantern left burning too long, now with an eye, a grin and a long tongue. It drifts over the roads at night looking for travellers.',
    tip:'Fragile but fast. Listen for the paper flutter, step aside from its tongue and cut it down before it circles back.'},
  {kind:'kappa',name:'Kappa',japanese:'河童',where:'River fords and reed beds east of Westmere',temper:'Sturdy · hits hard',
    lore:'River imps with a dish of water on their heads. The water is their strength: spill it and they are helpless until they find more.',
    tip:'A heavy attack spills its dish. While it reels, every blow does half again as much damage.'},
  {kind:'tanuki',name:'Tanuki',japanese:'狸',where:'Roadsides in Greenwake and near the Archive',temper:'Trickster · rich pickings',
    lore:'Shape-shifting raccoon dogs. A tanuki likes to sit by the road disguised as a kettle and see who stops to look.',
    tip:'A kettle in the grass where no one camps is worth a second look. Defeated tanuki drop plenty of crowns and a rare Trickster Leaf.'},
];
export const yokaiKindsInBestiary=bestiary.map(e=>e.kind);
