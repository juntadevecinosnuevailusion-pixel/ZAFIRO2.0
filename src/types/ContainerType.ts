export interface ContainerType {
  id: string;
  name: string;
  code: string;
  containerCategory: 'REEFER' | 'DRY' | 'HIGH_CUBE_REEFER' | 'STANDARD' | string;
  length: number; // exterior length in meters (e.g. 12.19)
  width: number;  // exterior width in meters (e.g. 2.44)
  height: number; // exterior height in meters (e.g. 2.89)
  usableLength: number; // interior usable length (e.g. 12.03)
  usableWidth: number;  // interior usable width (e.g. 2.35)
  usableHeight: number; // interior usable height (e.g. 2.50)
  doorWidth?: number;
  doorHeight?: number;
  stowageTolerance?: number; // in meters (default 0.00, i.e., 0 cm)
  active: boolean;
  maxPallets?: number;
  description?: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface ContainerRestrictedZone {
  id: string;
  containerTypeId: string;
  name: string;
  x: number; // transversal position across container width in meters
  y: number; // longitudinal position along container length in meters
  width: number; // width in meters
  length: number; // length in meters
  reason: string; // e.g. 'zona técnica', 'deflector estructural', 'espacio no utilizable', 'zona de seguridad'
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}
