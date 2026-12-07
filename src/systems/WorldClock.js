export const DAY_LENGTH_MINUTES=24;
export class WorldClock{
  constructor(hours){this.hours=Number.isFinite(hours)?hours:9}
  get day(){return Math.floor(this.hours/24)}
  get hour(){return this.hours%24}
  get morning(){return Math.floor((this.hours-6)/24)}
  get open(){return this.hour>=6&&this.hour<21}
  advance(dt){this.hours+=dt*24/(60*DAY_LENGTH_MINUTES)}
  sleep(){this.hours=(this.day+(this.hour>=7?1:0))*24+7}
  get label(){return (this.open?'☀ ':'☾ ')+String(Math.floor(this.hour)).padStart(2,'0')+':'+String(Math.floor(this.hour*60)%60).padStart(2,'0')}
}
