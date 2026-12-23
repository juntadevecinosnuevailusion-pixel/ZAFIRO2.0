// ============================================================================
// ZAFIRO GESTIÓN DE FRÍO — PLANIMETRÍA Y GESTIÓN DE CÁMARAS (TYPES)
// ============================================================================

export type CameraType = 
  | 'FRIGORIFICA_POSITIVA' 
  | 'FRIGORIFICA_NEGATIVA' 
  | 'ATMOSFERA_CONTROLADA' 
  | 'PREFRIO' 
  | 'ANDEN';

export type CameraStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';

export type ElementType = 
  | 'POSITION' 
  | 'AISLE' 
  | 'OBSTACLE' 
  | 'BLOCKED_ZONE' 
  | 'SECTOR_LABEL'
  | 'DOOR'
  | 'FAN'
  | 'BAND'
  | string;

export type PositionStatus = 
  | 'LIBRE' 
  | 'PARCIAL' 
  | 'COMPLETA' 
  | 'BLOQUEADA' 
  | 'MANTENIMIENTO'
  | string;

export type MovementType = 
  | 'INGRESO' 
  | 'TRASLADO_POSICION' 
  | 'TRASLADO_CAMARA' 
  | 'RETIRO' 
  | 'BLOQUEO' 
  | 'LIBERACION';

export interface FrigoCamera {
  id: string;
  clientId: string;
  plantId: string;
  code: string;
  name: string;
  cameraType: CameraType;
  description?: string;
  lengthMeters?: number;
  widthMeters?: number;
  unitOfMeasure: 'METROS' | 'PIES';
  floorsCount: number;
  status: CameraStatus;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

export interface CameraFloor {
  id: string;
  cameraId: string;
  name: string;
  floorNumber: number;
  description?: string;
  active: boolean;
}

export interface CameraSector {
  id: string;
  cameraId: string;
  floorId: string;
  name: string;
  color: string;
}

export interface CameraElement {
  id: string;
  cameraId: string;
  floorId: string;
  sectorId?: string;
  type: ElementType;
  code?: string; // e.g. "CAM01-B01-P01-N01"
  name?: string;
  bandCode?: string; // e.g. "B01"
  positionNumber?: number;
  levelNumber?: number;
  x: number; 
  y: number;
  width: number;
  height: number;
  rotation: number;
  maxCapacity: number; // 1, 2, 3, 4 pallets
  positionsCount?: number;
  levelsCount?: number;
  status: PositionStatus;
  observation?: string;
  color?: string;
  assignedPalletIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CameraMovement {
  id: string;
  clientId: string;
  plantId: string;
  folio: string;
  palletId: string;
  sourcePositionId?: string;
  destPositionId?: string;
  sourceCameraId?: string;
  destCameraId?: string;
  timestamp: string;
  user: string;
  movementType: MovementType;
  observation?: string;
  status: 'SUCCESS' | 'FAILED';
}

// ============================================================================
// AUTOMATIC CAMERA BUILDER WIZARD TYPES (FASE 1.3)
// ============================================================================

export interface BandConfig {
  id: string;
  code: string; // e.g. "B01"
  name: string;
  positionsCount: number;
  levelsCount: number;
  capacityPerPosition: number; // 1, 2, 3, 4
  orientation: 'HORIZONTAL' | 'VERTICAL';
}

export interface PhysicalElementConfig {
  id: string;
  type: 'DOOR' | 'AISLE' | 'FAN' | 'OBSTACLE';
  name: string;
  wall?: 'NORTE' | 'SUR' | 'ESTE' | 'OESTE' | 'CENTRO';
  width: number;
  height: number;
  x: number;
  y: number;
}

export interface CameraBuilderConfig {
  name: string;
  code: string;
  clientId: string;
  plantId: string;
  cameraType: CameraType;
  lengthMeters: number;
  widthMeters: number;
  floorsCount: number;
  description: string;
  bands: BandConfig[];
  physicalElements: PhysicalElementConfig[];
}
