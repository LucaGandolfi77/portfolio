import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calcSunAzAlt, getSunTimes, getEventDates, nextEvent, phaseOf
} from '../js/sun.js';
import { generateTimeline } from '../js/tracker.js';
import { compassPoint, formatCoord, normalizeHeading } from '../js/compass.js';

const MILAN = { lat: 45.4642, lon: 9.19 };
const TROMSO = { lat: 69.6492, lon: 18.9553 };

test('NOAA solar position matches known Milan values', () => {
  const noon = calcSunAzAlt(MILAN.lat, MILAN.lon, new Date('2026-06-21T11:00:00Z'));
  assert.ok(Math.abs(noon.altitude - 67.39) < 0.6, `altitude ${noon.altitude}`);
  assert.ok(Math.abs(noon.azimuth - 171.59) < 1.2, `azimuth ${noon.azimuth}`);

  const golden = calcSunAzAlt(MILAN.lat, MILAN.lon, new Date('2026-06-21T18:35:00Z'));
  assert.ok(Math.abs(golden.altitude - 5.18) < 0.5, `golden altitude ${golden.altitude}`);
  assert.ok(Math.abs(golden.azimuth - 290.93) < 1.2, `golden azimuth ${golden.azimuth}`);
  assert.ok(golden.azimuth >= 0 && golden.azimuth < 360);
});

test('solar events use real UTC timestamps and nextEvent is chronological', () => {
  const date = new Date('2026-06-21T10:00:00Z');
  const events = getEventDates(MILAN.lat, MILAN.lon, date);
  assert.ok(Math.abs(events.today.sunrise - Date.parse('2026-06-21T03:35:00Z')) < 90000);
  assert.ok(Math.abs(events.today.sunset - Date.parse('2026-06-21T19:15:00Z')) < 90000);
  assert.ok(Math.abs(events.today.goldenSet - Date.parse('2026-06-21T19:45:00Z')) < 90000);
  assert.ok(Math.abs(events.today.blueSet - Date.parse('2026-06-21T19:55:00Z')) < 90000);

  const next = nextEvent(events, 'sunset', date.getTime());
  assert.ok(next && next.time > date.getTime());
  assert.equal(next.time, events.today.sunset);

  const times = getSunTimes(MILAN.lat, MILAN.lon, date);
  const localSunset = new Date(events.today.sunset);
  const hh = String(localSunset.getHours()).padStart(2, '0');
  const mm = String(localSunset.getMinutes()).padStart(2, '0');
  assert.equal(times.sunset.string, `${hh}:${mm}`);
  assert.ok(Math.abs(times.declination - 23.44) < 0.2);
  assert.equal(times.polarDay, false);
  assert.equal(times.polarNight, false);
});

test('phase thresholds split day, golden, blue and night', () => {
  assert.equal(phaseOf(20), 'day');
  assert.equal(phaseOf(15.1), 'day');
  assert.equal(phaseOf(10), 'golden');
  assert.equal(phaseOf(0.1), 'golden');
  assert.equal(phaseOf(-3), 'blue');
  assert.equal(phaseOf(-6.1), 'night');
});

test('polar day and polar night are flagged without fake events', () => {
  const summer = getSunTimes(TROMSO.lat, TROMSO.lon, new Date('2026-06-21T12:00:00Z'));
  assert.equal(summer.polarDay, true);
  assert.equal(summer.polarNight, false);
  assert.equal(summer.sunrise.string, '—');
  assert.equal(summer.sunset.string, '—');
  const summerEvents = getEventDates(TROMSO.lat, TROMSO.lon, new Date('2026-06-21T12:00:00Z'));
  assert.equal(summerEvents.today.sunrise, null);
  assert.equal(summerEvents.today.sunset, null);
  assert.equal(summerEvents.all.length, 0);

  const winter = getSunTimes(TROMSO.lat, TROMSO.lon, new Date('2026-12-21T12:00:00Z'));
  assert.equal(winter.polarNight, true);
  assert.equal(winter.polarDay, false);
  assert.equal(winter.sunset.string, '—');
  const winterEvents = getEventDates(TROMSO.lat, TROMSO.lon, new Date('2026-12-21T12:00:00Z'));
  assert.equal(winterEvents.today.sunrise, null);
  assert.equal(winterEvents.all.length, 0);
});

test('timeline builds 12 rows, events and obstacle occlusion', () => {
  const date = new Date('2026-06-21T12:00:00Z');
  const sun = calcSunAzAlt(MILAN.lat, MILAN.lon, date);
  const obstacles = [{ id: 1, azimuth: sun.azimuth, altitude: sun.altitude + 15 }];
  const data = generateTimeline(MILAN.lat, MILAN.lon, date, obstacles);
  assert.equal(data.timeline.length, 12);
  assert.equal(data.timeline[0].isNow, true);
  assert.equal(data.timeline[1].isNow, false);
  assert.equal(data.timeline[0].belowObstacle, true);
  for (const row of data.timeline) {
    assert.ok(row.azimuth >= 0 && row.azimuth < 360);
    assert.ok(Number.isFinite(row.altitude));
    assert.match(row.time, /^\d{2}:\d{2}$/);
  }
  const sunsetRow = data.timeline.find((row) => row.eventClass === 'sunset');
  assert.ok(sunsetRow, '12h window includes the sunset event');
  assert.ok(sunsetRow.event);
  const totalHours = data.times.sunset.hours + data.times.sunset.minutes / 60;
  const rowHour = Number(sunsetRow.time.split(':')[0]);
  assert.ok(Math.abs(rowHour - totalHours) < 1);
});

test('compass helpers normalize headings and cardinal points', () => {
  assert.equal(compassPoint(0), 'N');
  assert.equal(compassPoint(90), 'E');
  assert.equal(compassPoint(225), 'SW');
  assert.equal(compassPoint(359), 'N');
  assert.equal(normalizeHeading(-10), 350);
  assert.equal(normalizeHeading(725), 5);
  assert.equal(formatCoord(45.4642, 9.19), '45.4642°N 9.1900°E');
  assert.equal(formatCoord(-33.8688, -70.6693), '33.8688°S 70.6693°W');
});
