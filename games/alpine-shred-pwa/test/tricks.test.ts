import test from 'node:test';
import assert from 'node:assert/strict';
import { TrickEngine } from '../src/engine/tricks.ts';

function collect(engine: TrickEngine): { texts: string[]; tones: string[]; chimes: number[] } {
  const texts: string[] = [];
  const tones: string[] = [];
  const chimes: number[] = [];
  engine.onPopup = (ev) => { texts.push(ev.text); tones.push(ev.tone); };
  engine.onComboChime = (m) => chimes.push(m);
  return { texts, tones, chimes };
}

test('spin, flip and cork detection build a combo and bank on stomp', () => {
  const engine = new TrickEngine();
  const log = collect(engine);
  engine.resetRun();
  engine.onEnterAir();

  // 360 spin in one update
  engine.onAirUpdate(0.1, Math.PI * 2, 0, 'none', 2);
  assert.ok(log.texts.some((t) => t.includes('360 SPIN')));
  assert.equal(engine.getComboReadout().status, 'active');
  const pendingBefore = engine.getComboReadout().pendingPoints;
  assert.ok(pendingBefore > 0);

  // A clean flip on its own (spin + flip together is detected as CORK/RODEO)
  engine.onEnterAir();
  engine.onAirUpdate(0.1, 0, Math.PI * 2, 'none', 2.5);
  assert.ok(log.texts.some((t) => t.includes('FRONTFLIP')));

  const readout = engine.getComboReadout();
  assert.ok(readout.multiplier >= 1);
  const banked = engine.stompLanding();
  assert.equal(banked, readout.totalPreview);
  assert.equal(engine.bankedScore, Math.round(readout.pendingPoints * readout.multiplier));
  assert.equal(engine.bestCombo, banked);
  assert.equal(engine.getComboReadout().status, 'stomp');
  assert.ok(log.texts.some((t) => t.includes('STOMPED')));
});

test('cork 540 recognises mixed spin and flip', () => {
  const engine = new TrickEngine();
  const log = collect(engine);
  engine.resetRun();
  engine.onEnterAir();
  engine.onAirUpdate(0.1, (300 * Math.PI) / 180, (300 * Math.PI) / 180, 'none', 3);
  assert.ok(log.texts.includes('CORK 540'));
  assert.ok(log.tones.includes('trick'));
  // Backflip direction labels RODEO when spin+flip negative together
  engine.resetRun();
  engine.onEnterAir();
  engine.onAirUpdate(0.1, (-300 * Math.PI) / 180, (-300 * Math.PI) / 180, 'none', 3);
  assert.ok(log.texts.includes('RODEO 540'));
});

test('grabs accumulate points over time and keep the combo alive', () => {
  const engine = new TrickEngine();
  const log = collect(engine);
  engine.resetRun();
  engine.onEnterAir();
  engine.onAirUpdate(0.05, 0, 0, 'indy', 1.5);
  assert.ok(!log.texts.includes('INDY GRAB'));
  engine.onAirUpdate(0.05, 0, 0, 'indy', 1.5);
  engine.onAirUpdate(0.05, 0, 0, 'indy', 1.5);
  assert.ok(log.texts.includes('INDY GRAB'));
  const before = engine.getComboReadout().pendingPoints;
  engine.onAirUpdate(0.2, 0, 0, 'indy', 1.5);
  assert.ok(engine.getComboReadout().pendingPoints > before);
  assert.ok(log.chimes.length >= 1);
});

test('big air triggers above 5.2m and slalom gates bank flat points', () => {
  const engine = new TrickEngine();
  const log = collect(engine);
  engine.resetRun();
  engine.onEnterAir();
  engine.onAirUpdate(0.05, 0, 0, 'none', 5.3);
  assert.ok(log.texts.includes('BIG AIR'));
  const bigAirBanked = engine.stompLanding();
  assert.equal(bigAirBanked, 350);
  assert.equal(engine.bankedScore, 350);

  engine.onSlalomGate();
  assert.equal(engine.bankedScore, 650);
  assert.ok(log.texts.includes('SLALOM GATE +300'));
});

test('rails award grind points and bail breaks the unbanked combo', () => {
  const engine = new TrickEngine();
  const log = collect(engine);
  engine.resetRun();
  engine.onRailEnter(false);
  engine.onRailUpdate(0.2, 20);
  const pending = engine.getComboReadout().pendingPoints;
  assert.ok(pending > 400);
  engine.breakCombo();
  assert.equal(engine.bankedScore, 0);
  assert.equal(engine.getComboReadout().status, 'wipeout');
  assert.equal(engine.getComboReadout().label, 'COMBO BROKEN');
  assert.ok(log.texts.includes('WIPEOUT!'));
  assert.ok(log.tones.includes('wipeout'));

  engine.onRailEnter(true);
  assert.ok(log.texts.includes('FUNBOX SLIDE'));
  engine.onRailUpdate(0.1, 25);
  const banked = engine.stompLanding();
  assert.ok(banked > 0);
  assert.equal(engine.bankedScore, banked);
});

test('tick tracks top speed and resetRun clears everything', () => {
  const engine = new TrickEngine();
  engine.resetRun();
  engine.tick(0.016, 64);
  engine.tick(0.016, 71.5);
  engine.tick(0.016, 50);
  assert.equal(engine.topSpeedKmh, 71.5);
  engine.onSlalomGate();
  engine.onEnterAir();
  engine.onAirUpdate(0.2, Math.PI * 2, 0, 'indy', 2);
  engine.stompLanding();
  engine.resetRun();
  assert.equal(engine.bankedScore, 0);
  assert.equal(engine.bestCombo, 0);
  assert.equal(engine.topSpeedKmh, 0);
  assert.equal(engine.getComboReadout().active, false);
});
