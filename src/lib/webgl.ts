/** MapLibre draws only with WebGL. Browsers without it (Brave or Chrome with "Use graphics acceleration" off,
 * some locked-down setups) would show an empty map with no explanation. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
