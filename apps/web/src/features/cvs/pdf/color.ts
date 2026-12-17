const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = channels(hex).map((value) => {
    const share = value / 255;
    return share <= 0.040_45 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(first: string, second: string): number {
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].toSorted((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Moves a colour towards another; 0 keeps it, 1 replaces it. */
export function mix(hex: string, towards: string, amount: number): string {
  const target = channels(towards);
  return `#${channels(hex)
    .map((value, index) => Math.round(value + ((target[index] ?? 0) - value) * amount))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Administrators choose the accent, so text on it picks whichever ink can be read. */
export const inkOn = (background: string) =>
  contrast('#ffffff', background) >= 4.5 ? '#ffffff' : '#111827';

/** The accent, darkened as far as needed to be readable as text on white. */
export function readableOnWhite(accent: string): string {
  let color = accent;
  for (let step = 0; step < 20 && contrast(color, '#ffffff') < 4.5; step += 1) {
    color = mix(color, '#000000', 0.1);
  }
  return color;
}
