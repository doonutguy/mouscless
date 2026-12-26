import type { HealthStatus } from './health-connect';

// Health Connect is part of Android. The browser version is only for checking screens.
export const getHealthStatus = async (): Promise<HealthStatus> => 'missing';
export const connectHealth = async (): Promise<HealthStatus> => 'missing';
export const openHealthSettings = () => {};
export const syncHealth = async () => {};
