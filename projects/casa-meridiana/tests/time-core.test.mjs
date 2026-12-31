import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../js/time-core.js');

test('leap years and Gregorian month lengths', () => {
  assert.equal(Core.isLeapYear(2000), true);
  assert.equal(Core.isLeapYear(2024), true);
  assert.equal(Core.isLeapYear(2100), false);
  assert.equal(Core.isLeapYear(2400), true);
  assert.equal(Core.daysInMonth(2024, 1), 29);
  assert.equal(Core.daysInMonth(2100, 1), 28);
  assert.equal(Core.daysInMonth(2026, 3), 30);
  const feb28 = new Date(2100, 1, 28, 12, 0, 0);
  assert.equal(Core.addDays(feb28, 1).getMonth(), 2);
  assert.equal(Core.addDays(feb28, 1).getDate(), 1);
  assert.equal(Core.addMonthsClamped(new Date(2026, 0, 31), 1).getMonth(), 1);
  assert.equal(Core.addMonthsClamped(new Date(2026, 0, 31), 1).getDate(), 28);
  assert.equal(Core.addYearsClamped(new Date(2024, 1, 29), 1).getDate(), 28);
});

test('moon phase is coherent with known dates and cycles', () => {
  const ref = new Date(Date.UTC(2000, 0, 6, 18, 14));
  const p0 = Core.moonPhase(ref);
  assert.ok(p0.illumination < 0.01);
  assert.equal(p0.key, 'new');
  const full = Core.nextMoonPhase(ref, 0.5);
  const pf = Core.moonPhase(full);
  assert.ok(pf.illumination > 0.99);
  assert.equal(pf.key, 'full');
  const nextNew = Core.nextMoonPhase(ref, 0);
  assert.ok(nextNew.getTime() - ref.getTime() > 29 * 86400000);
  assert.ok(Math.abs((nextNew.getTime() - ref.getTime()) - Core.SYNODIC_DAYS * 86400000) < 60000);
  const quarter = Core.nextMoonPhase(ref, 0.25);
  assert.ok(Math.abs(Core.moonPhase(quarter).illumination - 0.5) < 0.01);
});

test('blue moon detection finds months with two full moons', () => {
  let found = null;
  for (let y = 2020; y < 2035 && !found; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      if (Core.fullMoonsInMonth(y, m).length >= 2) { found = { y, m }; break; }
    }
  }
  assert.ok(found, 'expected at least one blue moon month');
  assert.equal(Core.isBlueMoon(found.y, found.m), true);
  assert.equal(Core.isBlueMoon(2026, 11), false);
});

test('time zones and formatting', () => {
  const d = new Date(Date.UTC(2026, 11, 29, 12, 0, 0));
  const tokyo = Core.timeInZone(d, 9);
  assert.equal(Core.formatHM(tokyo.hours, tokyo.minutes), '21:00');
  const ny = Core.timeInZone(d, -5);
  assert.equal(Core.formatHM(ny.hours, ny.minutes), '07:00');
  assert.equal(Core.formatOffset(5.5), 'UTC+5:30');
  assert.equal(Core.formatOffset(-5), 'UTC−5');
  assert.equal(Core.formatDate(new Date(2026, 11, 29)), '29.12.2026');
  assert.equal(Core.CITIES.length >= 12, true);
});

test('chronograph, tachymeter and slide rule math', () => {
  const parts = Core.chronoParts(3723456);
  assert.deepEqual({ h: parts.hours, m: parts.minutes, s: parts.seconds, c: parts.centis }, { h: 1, m: 2, s: 3, c: 45 });
  assert.equal(Core.formatChrono(3723456), '1:02:03.45');
  assert.equal(Core.formatChrono(61540), '01:01.54');
  assert.ok(Math.abs(Core.tachymeterSpeed(36) - 100) < 1e-9);
  assert.equal(Core.tachymeterSpeed(0), 0);
  assert.equal(Core.slideRule(120, 4, 'multiply'), 480);
  assert.equal(Core.slideRule(480, 4, 'divide'), 120);
  assert.ok(Number.isNaN(Core.slideRule(10, 0, 'divide')));
});

test('solar charge clamps and accumulates', () => {
  assert.equal(Core.solarCharge(50, 20, 1), 61);
  assert.equal(Core.solarCharge(95, 60, 1), 100);
  assert.equal(Core.solarCharge(10, 0, 1), 10);
});

test('sun bearing and sidereal time', () => {
  const noon = new Date(2026, 5, 21, 12, 0, 0);
  const sun = Core.sunBearing(noon);
  assert.ok(Math.abs(sun.bearing - 180) < 0.01);
  assert.ok(Math.abs(sun.southBisectorDeg - 180) < 0.01);
  const nine = Core.sunBearing(new Date(2026, 5, 21, 9, 0, 0));
  assert.ok(Math.abs(nine.bearing - 135) < 0.01);
  const sid = Core.siderealHours(new Date(Date.UTC(2026, 8, 22, 12, 0, 0)));
  assert.ok(sid >= 0 && sid < 24);
  assert.match(Core.formatSidereal(sid), /^\d{2}:\d{2}:\d{2}$/);
});
