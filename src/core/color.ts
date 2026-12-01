export type RGB = [number, number, number];

export const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (c: RGB): string =>
  '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** WCAG relative luminance. */
export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio, 1 to 21. */
export const contrast = (a: string, b: string): number => {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
export const mix = (a: string, b: string, t: number): string => {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};
/** Nudge fg toward black or white until it reaches the contrast ratio against bg. */
export const ensureContrast = (fg: string, bg: string, min = 4.5): string => {
  const target = luminance(bg) > 0.4 ? '#000000' : '#ffffff';
  let c = fg;
  for (let i = 0; i < 24 && contrast(c, bg) < min; i++) c = mix(c, target, 0.06);
  return c;
};
export const bestOn = (bg: string): string => (contrast(bg, '#03121b') >= contrast(bg, '#ffffff') ? '#03121b' : '#ffffff');
