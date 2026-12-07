import { crownvale } from '../data/crownvale.js';
export class QuestSystem {
  constructor(saved,ui){this.ui=ui;this.stage=saved?.questStage??0;this.completed=!!saved?.completed;this.refresh();}
  start(){if(this.stage===0&&!this.completed){this.stage=1;this.ui.toast('Elowen: The old seal has gone dark. Find the Archive and wake it.');this.refresh();}}
  reachedRuin(){if(this.stage===1){this.stage=2;this.ui.toast('The Drowned Archive. Find a way inside.');this.refresh();}}
  sealRestored(){if(this.stage===2){this.stage=3;this.ui.toast('The Veil answers. Return to Elowen in Westmere.');this.refresh();}}
  claim(){if(this.stage===3&&!this.completed){this.completed=true;this.stage=4;this.ui.toast('Quest complete · Westmere Ironblade, 30 crowns, 2 iron.');this.ui.reward({crowns:30,iron:2,weapon:'Westmere Ironblade'});this.refresh();}}
  refresh(){const step=this.completed?'Quest complete · Return to Westmere':crownvale.quest.steps[Math.min(this.stage,crownvale.quest.steps.length-1)];this.ui.quest(crownvale.quest.title,step);}
}
