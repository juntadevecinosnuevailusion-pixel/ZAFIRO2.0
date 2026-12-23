// ============================================================================
// ZAFIRO LOGISTIC & CARGO - GPS INTEGRATION CONTRACTS (PREPARADO PARA FASE 3+)
// “Torre de control logística para fruta fresca”
// ============================================================================

import { TrackingEvent } from '../../types';

export interface GpsCoordinates {
  latitude: number;
  longitude: number;
  altitude?: number;
  speed?: number; // km/h
  heading?: number; // 0-360 degrees
  accuracy?: number; // meters
}

export interface GeofenceZone {
  id: string;
  name: string;
  type: 'PACKING' | 'RUTA' | 'PUERTO' | 'DEPOSITO';
  polygonCoordinates?: [number, number][];
  center?: [number, number];
  radiusMeters?: number;
}

export interface GpsDevice {
  id: string;
  imei: string;
  provider: 'TELTONIKA' | 'QUECLINK' | 'SENSITECH_TRACKER' | 'CUSTOM_API';
  assignedDispatchId?: string;
  batteryLevel?: number;
  lastPingAt?: string;
  status: 'ONLINE' | 'OFFLINE' | 'NO_SIGNAL';
}

export interface IGpsTrackingProvider {
  getLatestPosition(dispatchId: string): Promise<TrackingEvent | null>;
  getHistoricalRoute(dispatchId: string, fromDate?: string, toDate?: string): Promise<TrackingEvent[]>;
  isInsideGeofence(coords: GpsCoordinates, zone: GeofenceZone): boolean;
}
