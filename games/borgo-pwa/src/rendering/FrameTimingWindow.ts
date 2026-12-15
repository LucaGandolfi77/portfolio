/** Rolling frame intervals measured at the simulation/render boundary. */
export class FrameTimingWindow {
  private readonly times=new Float64Array(600);
  private readonly intervals=new Float64Array(600);
  private count=0;
  private cursor=0;
  private previous: number | undefined;
  reset() {
    this.count=0;this.cursor=0;this.previous=undefined;
  }
  record(now:number) {
    if(!Number.isFinite(now))return;
    if(this.previous!==undefined) {
      const dt=now-this.previous;
      // A suspended tab is not a rendered frame.
      if(dt>0 && dt<=1000) {
        this.times[this.cursor]=now;
        this.intervals[this.cursor]=dt;
        this.cursor=(this.cursor+1)%this.times.length;
        this.count=Math.min(this.count+1,this.times.length);
      }
    }
    this.previous=now;
  }
  percentile95(now:number):number|null {
    const values:number[]=[];
    for(let i=0;i<this.count;i++)
      if(this.times[i]>=now-10000 && this.times[i]<=now) values.push(this.intervals[i]);
    if(!values.length)return null;
    values.sort((a,b)=>a-b);
    return values[Math.ceil(values.length*.95)-1];
  }
}
