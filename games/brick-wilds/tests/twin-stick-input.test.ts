import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { GameState, SAVE_KEY } from '../src/game/GameState';
import { InputManager } from '../src/input/InputManager';

function createMockElement() {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  return {
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (...args: unknown[]) => void) {
      listeners.get(type)?.delete(fn);
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 400, height: 800 };
    },
  };
}

describe('Twin-Stick Mobile Controls & Settings', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('polls left move stick and right aim/fire stick simultaneously with normalized aim', () => {
    const win = createMockElement();
    const el = createMockElement();
    (globalThis as { window?: unknown }).window = win;

    const input = new InputManager(el as unknown as HTMLElement);
    input.mouseClient.moved = true;

    // Preview aiming before fire threshold activates 3D ground aim arc without firing
    input.touchState.aimActive = true;
    input.touchState.aimX = 0.14;
    input.touchState.aimZ = 0;
    input.touchState.attackHeld = false;
    const preview = input.pollPlayer(0, new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0));
    expect(preview.hasExplicitAim).toBe(true);
    expect(preview.aimArcActive).toBe(true);
    expect(preview.aimArcFiring).toBe(false);
    expect(preview.aimX).toBeCloseTo(1, 3);
    expect(preview.aimZ).toBeCloseTo(0, 3);
    expect(preview.attackHeld).toBe(false);

    // Simulate simultaneous left thumb moving left-up and right thumb aiming down-right & firing
    input.touchState.moveX = -0.7;
    input.touchState.moveZ = -0.3;
    input.touchState.aimX = 0.6;
    input.touchState.aimZ = 0.8;
    input.touchState.attackHeld = true;
    input.touchState.attackPulse = true;

    const polled = input.pollPlayer(0, new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0));
    expect(polled.moveX).toBeCloseTo(-0.7, 3);
    expect(polled.moveZ).toBeCloseTo(-0.3, 3);
    expect(polled.hasExplicitAim).toBe(true);
    expect(polled.aimArcActive).toBe(true);
    expect(polled.aimArcFiring).toBe(true);
    expect(polled.aimX).toBeCloseTo(0.6, 3);
    expect(polled.aimZ).toBeCloseTo(0.8, 3);
    expect(polled.attackHeld).toBe(true);
    expect(polled.attackJustPressed).toBe(true);
    // Touch sticks clear stale synthetic mouse aim
    expect(input.mouseClient.moved).toBe(false);

    // Resetting sticks zeroes movement, aim, aim arc, and stops firing cleanly
    input.endFrame();
    input.resetTouchSticks();
    const afterReset = input.pollPlayer(0, new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0));
    expect(afterReset.moveX).toBe(0);
    expect(afterReset.moveZ).toBe(0);
    expect(afterReset.hasExplicitAim).toBe(false);
    expect(afterReset.aimArcActive).toBe(false);
    expect(afterReset.attackHeld).toBe(false);

    input.dispose();
  });

  it('persists touchControls, floatingJoysticks, leftHanded, and hudScale across reloads', () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };

    // Legacy save without mobile UX settings
    store.setItem(SAVE_KEY, JSON.stringify({ version: 1, settings: { autoFire: true } }));
    const gs = new GameState(store);
    expect(gs.data.settings.touchControls).toBe('auto');
    expect(gs.data.settings.floatingJoysticks).toBe(true);
    expect(gs.data.settings.leftHanded).toBe(false);
    expect(gs.data.settings.hudScale).toBe(1);
    expect(gs.data.settings.autoFire).toBe(true);

    gs.updateSettings({
      touchControls: 'on',
      floatingJoysticks: false,
      leftHanded: true,
      hudScale: 1.15,
    });
    const reloaded = new GameState(store);
    expect(reloaded.data.settings.touchControls).toBe('on');
    expect(reloaded.data.settings.floatingJoysticks).toBe(false);
    expect(reloaded.data.settings.leftHanded).toBe(true);
    expect(reloaded.data.settings.hudScale).toBe(1.15);
  });
});
