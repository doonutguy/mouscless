import type { HeartState } from './heart-rate';

// Bluetooth works in the phone app only. The browser version is for checking screens.
const state: HeartState = { status: 'off', bpm: null, found: [], problem: 'Bluetooth sensors work in the phone app only.' };

export const useHeart = () => state;
export const askForBluetooth = async () => false;
export const findSensors = async () => {};
export const stopFinding = async () => {};
export const listenToSensor = (): (() => void) => () => {};
