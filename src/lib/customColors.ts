import { DEFAULT_CUSTOM_COLORS, type CustomColors } from "@/lib/chessArt";

// Colors of the Custom style, remembered in the browser. Shaped for useSyncExternalStore.

const STORAGE_KEY = "plotted-custom-colors";
const HEX = /^#[0-9a-f]{6}$/i;

const listeners = new Set<() => void>();
let current: CustomColors | null = null;

function load(): CustomColors {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (HEX.test(saved?.background) && HEX.test(saved?.white) && HEX.test(saved?.black)) {
      return { background: saved.background, white: saved.white, black: saved.black };
    }
  } catch {
    // Storage is blocked or holds something unexpected
  }
  return DEFAULT_CUSTOM_COLORS;
}

export const getCustomColors = () => (current ??= load());
export const getServerCustomColors = () => DEFAULT_CUSTOM_COLORS;

export function subscribeToCustomColors(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function setCustomColors(colors: CustomColors) {
  current = colors;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch {
    // Still works for this visit
  }
  listeners.forEach((notify) => notify());
}
