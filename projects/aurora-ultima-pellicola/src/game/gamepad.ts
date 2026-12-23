/**
 * Gamepad standard (Gamepad API) mappato sui comandi del gioco.
 *
 * Stick sinistro e d-pad per muoversi (x a destra, z in avanti, in [-1, 1]);
 * A conferma/interagisci, B indietro/riavvolgi, X riavvolgi, Start menu.
 * I pulsanti sono a fronte di salita: `poll()` restituisce true solo nel frame
 * in cui vengono premuti.
 */
export interface GamepadInput {
  moveX: number;
  moveZ: number;
  confirm: boolean;
  back: boolean;
  rewind: boolean;
  menu: boolean;
}

const DEADZONE = 0.22;

function pressed(pad: Gamepad, index: number): boolean {
  return Boolean(pad.buttons[index]?.pressed);
}

export class GamepadController {
  private previous = new Set<number>();

  poll(pads?: readonly (Gamepad | null)[]): GamepadInput | null {
    const list =
      pads ??
      (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
        ? navigator.getGamepads()
        : []);
    const pad = Array.from(list ?? []).find((entry): entry is Gamepad => Boolean(entry?.connected));
    if (!pad) {
      this.previous.clear();
      return null;
    }

    const axes = pad.axes ?? [];
    let moveX = axes[0] ?? 0;
    let moveZ = -(axes[1] ?? 0);
    if (pressed(pad, 14)) moveX -= 1;
    if (pressed(pad, 15)) moveX += 1;
    if (pressed(pad, 12)) moveZ += 1;
    if (pressed(pad, 13)) moveZ -= 1;
    const length = Math.hypot(moveX, moveZ);
    if (length <= DEADZONE) {
      moveX = 0;
      moveZ = 0;
    } else {
      const scaled = Math.min(1, (length - DEADZONE) / (1 - DEADZONE)) / length;
      moveX *= scaled;
      moveZ *= scaled;
    }

    const now = new Set<number>();
    [0, 1, 2, 9].forEach((index) => {
      if (pressed(pad, index)) now.add(index);
    });
    const edge = (index: number): boolean => now.has(index) && !this.previous.has(index);
    const input: GamepadInput = {
      moveX,
      moveZ,
      confirm: edge(0),
      back: edge(1),
      rewind: edge(2),
      menu: edge(9)
    };
    this.previous = now;
    return input;
  }
}
