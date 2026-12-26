/** Lowest and highest reading that can be a real heartbeat. Outside it, the sensor slipped. */
const LOW = 30;
const HIGH = 240;

/**
 * Reads one message from a Bluetooth heart rate sensor (characteristic 2A37 of
 * the standard Heart Rate Service). Null when there is no usable heartbeat in it.
 */
export function parseHeartRate(bytes: number[]): number | null {
  if (bytes.length < 2) return null;
  const flags = bytes[0];
  // Bit 2: the sensor can tell if it touches skin. Bit 1: it does right now.
  if (flags & 0b100 && !(flags & 0b010)) return null;
  const wide = (flags & 1) === 1;
  if (wide && bytes.length < 3) return null;
  const bpm = wide ? bytes[1] + bytes[2] * 256 : bytes[1];
  return bpm >= LOW && bpm <= HIGH ? bpm : null;
}

/** Likely highest heart rate for an age (Tanaka 2001). Off by 10 or more for many people. */
export function likelyMaxHeart(age: number): number {
  return 208 - 0.7 * age;
}
