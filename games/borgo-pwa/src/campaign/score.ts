/** Original four-note theme with three arrangements. Time is simulation time. */
export type ScoreNote = {midi:number;duration:number;level:number;delay:number;wave:OscillatorType};
export type ScoreMood = 'warm' | 'memory' | 'finale';
const melody=[60,64,67,64, 62,65,69,67, 60,64,67,71, 69,67,64,62];
const roots=[48,50,45,43];
export function scoreBeat(beat:number,mood:ScoreMood):ScoreNote[] {
  const b=((Math.floor(beat)%16)+16)%16;
  const root=roots[Math.floor(b/4)];
  const notes:ScoreNote[]=[{
    midi:melody[b]+(mood==='finale'?12:0),duration:mood==='memory'?.55:.32,
    level:mood==='finale'?.045:.035,delay:0,wave:mood==='memory'?'sine':'triangle'
  }];
  if(b%2===0)notes.push({midi:root+(b%4===2?7:0),duration:.65,level:.027,delay:0,wave:'sine'});
  if(mood==='finale' && b%2===1)notes.push({midi:root+12,duration:.19,level:.016,delay:.08,wave:'triangle'});
  return notes;
}
export class CinematicScore {
  private remaining=0;
  private beat=0;
  constructor(private play:(n:ScoreNote)=>void){}
  reset(){this.remaining=0;this.beat=0;}
  tick(dt:number,mood:ScoreMood) {
    this.remaining-=Math.max(0,Math.min(dt,.1));
    if(this.remaining>0)return;
    for(const n of scoreBeat(this.beat++,mood))this.play(n);
    this.remaining=mood==='memory'?.52:mood==='finale'?.34:.43;
  }
}
