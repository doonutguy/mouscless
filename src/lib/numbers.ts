/** Reads a typed number. Accepts a comma or a point. Returns null when it is not a number. */
export function parseNumber(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(clean)) return null;
  return Number(clean);
}

export function parseInRange(text: string, min: number, max: number): number | null {
  const value = parseNumber(text);
  return value !== null && value >= min && value <= max ? value : null;
}

/** Up to `decimals` decimals, without trailing zeros: 80, 82.5. */
export function trim(value: number, decimals = 1): string {
  return String(Number(value.toFixed(decimals)));
}

export function formatPace(minutesPerUnit: number): string {
  const seconds = Math.round(minutesPerUnit * 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
