// ============================================================================
// ZAFIRO LOGISTIC & CARGO - SENSITECH / TELEMETRY CONTRACTS (PREPARADO PARA FASE 3+)
// “Cadena de frío y termógrafos para fruta fresca”
// ============================================================================

import { TemperatureRecord } from '../../types';

export interface ColdChainThresholds {
  minAllowedTemp: number; // e.g. -0.5 °C for cherries
  maxAllowedTemp: number; // e.g. 2.0 °C
  criticalHighTemp: number; // e.g. 4.0 °C
  maxContinuousExcursionMinutes: number;
}

export interface SensitechDeviceConfig {
  serialNumber: string;
  model: 'TEMP_TALE_GEO' | 'TEMP_TALE_ULTRA' | 'STANDARD_USB';
  samplingIntervalMinutes: number;
  startDelayMinutes?: number;
  thresholds: ColdChainThresholds;
}

export interface ColdChainExcursionEvent {
  id: string;
  dispatchId: string;
  deviceId: string;
  startTime: string;
  endTime?: string;
  peakTemperature: number;
  durationMinutes: number;
  severity: 'WARNING' | 'CRITICAL';
  notified: boolean;
}

export interface ITemperatureProvider {
  getLatestTelemetry(dispatchId: string, deviceId: string): Promise<TemperatureRecord | null>;
  getTelemetryHistory(dispatchId: string, deviceId: string): Promise<TemperatureRecord[]>;
  checkColdChainExcursions(records: TemperatureRecord[], thresholds: ColdChainThresholds): ColdChainExcursionEvent[];
}
