import type { HealthStatus, ScaleWeight } from './health-connect';

// Health Connect is part of Android. The browser version is only for checking screens.
export const getHealthStatus = async (): Promise<HealthStatus> => 'missing';
export const connectHealth = async (): Promise<HealthStatus> => 'missing';
export const openHealthSettings = () => {};
export const latestWeight = async (): Promise<ScaleWeight> => null;
export const syncHealth = async () => false;
