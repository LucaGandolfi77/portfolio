import { describe, expect, it } from 'vitest';
import { FrameTimingWindow } from '../src/rendering/FrameTimingWindow';

describe('frame timing window',()=>{
  it('reports the upper frame-time percentile and expires old samples',()=>{
    const w=new FrameTimingWindow();
    for(let t=0;t<=1000;t+=10)w.record(t);
    expect(w.percentile95(1000)).toBe(10);
    w.record(1050);
    expect(w.percentile95(1050)).toBe(10);
    expect(w.percentile95(12000)).toBeNull();
    w.reset();
    expect(w.percentile95(12000)).toBeNull();
  });
  it('ignores tab suspension gaps',()=>{
    const w=new FrameTimingWindow();
    w.record(0);w.record(20);w.record(5000);w.record(5020);
    expect(w.percentile95(5020)).toBe(20);
  });
});
