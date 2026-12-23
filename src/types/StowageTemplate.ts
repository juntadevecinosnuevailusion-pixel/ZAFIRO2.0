import { StowagePosition } from '../types';

export interface StowageTemplatePalletType {
  id: string;
  stowageTemplateId: string;
  palletTypeId: string;
  quantity: number;
  defaultOrientation: 'PUNTA' | 'ESPEJO';
  sequence?: number;
}

export interface ThermographPosition {
  id: string;
  positionCode: string; // e.g. "P01"
  type: 'SENSITECH' | 'CONVENCIONAL';
  description?: string;
}

export interface FloorBoardConfiguration {
  presente: boolean;
  verificado: boolean;
  observacion?: string;
  tipoCarton?: string;
}

export interface StowageTemplate {
  id: string;
  name: string;
  code: string;
  version: number;
  description?: string;

  containerTypeId?: string;
  containerType: string;
  containerLength: number; // in meters (e.g. 12.03)
  containerWidth: number;  // in meters (e.g. 2.35)
  usableLength?: number;
  usableWidth?: number;
  stowageTolerance?: number; // in meters (e.g. 0.00)

  palletTypes: StowageTemplatePalletType[];

  positions: StowagePosition[];

  thermographPositions: ThermographPosition[];

  floorBoardConfiguration?: FloorBoardConfiguration;
  restrictedZones?: import('./ContainerType').ContainerRestrictedZone[];

  orientationMode: 'SOLO_PUNTA' | 'SOLO_ESPEJO' | 'MIXTO';

  status: 'BORRADOR' | 'ACTIVA' | 'INACTIVA';

  clientId?: string;
  exporterId?: string;
  plantId?: string;

  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}
