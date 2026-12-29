/* Sunset Compass — GPS + device orientation */

import { CARDINALS } from './config.js';

export function compassPoint(deg) {
  return CARDINALS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

export function normalizeHeading(deg) {
  return ((deg % 360) + 360) % 360;
}

export function formatCoord(lat, lon) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${ns} ${Math.abs(lon).toFixed(4)}°${ew}`;
}

export class Compass {
  constructor() {
    this.heading = 0;
    this.position = null;
    this.watchId = null;
    this.listener = null;
    this.lastEmit = 0;
    this.onHeading = null;
  }

  async startOrientation(callback) {
    this.onHeading = callback;
    this.bind(callback);
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        await DeviceOrientationEvent.requestPermission();
      } catch (e) { /* permission denied: keep the listener for browsers that still emit events */ }
    }
  }

  bind(callback) {
    this.stopOrientation();
    this.listener = (event) => {
      let h = null;
      if (typeof event.webkitCompassHeading === 'number') h = event.webkitCompassHeading;
      else if (typeof event.alpha === 'number') h = (360 - event.alpha) % 360;
      if (h === null || Number.isNaN(h)) return;
      const now = Date.now();
      if (now - this.lastEmit < 50) return;
      this.lastEmit = now;
      this.heading = normalizeHeading(h);
      callback(this.heading);
    };
    window.addEventListener('deviceorientationabsolute', this.listener, true);
    window.addEventListener('deviceorientation', this.listener, true);
  }

  stopOrientation() {
    if (!this.listener) return;
    window.removeEventListener('deviceorientationabsolute', this.listener, true);
    window.removeEventListener('deviceorientation', this.listener, true);
    this.listener = null;
  }

  startGPS(callback) {
    if (!navigator.geolocation) return false;
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        this.position = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        };
        callback(this.position);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
    return true;
  }

  stopGPS() {
    if (this.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  stop() { this.stopOrientation(); this.stopGPS(); }

  getPosition() { return this.position; }
  getHeading() { return this.heading; }
}
