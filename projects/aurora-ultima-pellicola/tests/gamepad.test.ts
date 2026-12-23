import { describe, expect, it } from "vitest";
import { GamepadController } from "../src/game/gamepad";

function pad(axes: [number, number], pressed: number[] = [], connected = true): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, index) => ({
    pressed: pressed.includes(index),
    value: pressed.includes(index) ? 1 : 0
  }));
  return { connected, axes, buttons } as unknown as Gamepad;
}

describe("gamepad", () => {
  it("mappa stick e d-pad con zona morta", () => {
    const controller = new GamepadController();
    const idle = controller.poll([pad([0.1, -0.1])]);
    expect(idle?.moveX).toBe(0);
    expect(idle?.moveZ).toBe(0);
    const forward = controller.poll([pad([0, -1])]);
    expect(forward?.moveX).toBe(0);
    expect(forward?.moveZ).toBeCloseTo(1);
    const diagonal = controller.poll([pad([1, 0], [12])]);
    expect(diagonal?.moveX).toBeGreaterThan(0.5);
    expect(diagonal?.moveZ).toBeGreaterThan(0.5);
  });

  it("restituisce i pulsanti solo al fronte di salita", () => {
    const controller = new GamepadController();
    expect(controller.poll([])).toBeNull();
    const first = controller.poll([pad([0, 0], [0, 9])]);
    expect(first?.confirm).toBe(true);
    expect(first?.menu).toBe(true);
    expect(first?.back).toBe(false);
    const held = controller.poll([pad([0, 0], [0, 9])]);
    expect(held?.confirm).toBe(false);
    expect(held?.menu).toBe(false);
    const released = controller.poll([pad([0, 0])]);
    expect(released?.confirm).toBe(false);
    const again = controller.poll([pad([0, 0], [0, 1, 2])]);
    expect(again?.confirm).toBe(true);
    expect(again?.back).toBe(true);
    expect(again?.rewind).toBe(true);
  });

  it("ignora i gamepad disconnessi", () => {
    const controller = new GamepadController();
    expect(controller.poll([pad([0, 0], [0], false)])).toBeNull();
    expect(controller.poll([null])).toBeNull();
  });
});
