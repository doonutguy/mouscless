/** The browser has no bell. */
export const onBellSet = (_listener: () => void) => () => {};
export const bellAllowed = async () => false;
export const askForBell = async () => false;
export const setBell = async (_db: unknown, _workout: number, _at?: number) => {};
export const stopBell = async () => {};
