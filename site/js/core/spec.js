// Every dimension of the device in millimeters, worked out from the study's chosen design.
export function spec({ z = 0.73, r = 0.14, H = 0.3, L = 0.01 } = {}) {
  const stoveR = 150, stoveH = 420, potTop = 560, duct = 75, wall = 20;
  const ri = r * 1000 - L * 500, ro = r * 1000 + L * 500, shell = ro + 16, X = stoveR + 22 + shell;
  const y0 = 60, drumH = H * 1000, y1 = y0 + drumH, rim = potTop + z * 1000, hoodR = 225, hoodH = 180;
  return { stoveR, stoveH, potTop, duct, wall, ri, ro, shell, X, y0, drumH, y1, rim, hoodR, hoodH, neck: rim + 40 + hoodH, bend: X / 2, boxY: Math.max(y1 + 24, 384), boxH: 116, boxW: 180, bar: [100, 36] };
}
