export interface PalletType {
  id: string;
  name: string;
  code: string;
  length: number; // in meters (e.g. 1.20)
  width: number;  // in meters (e.g. 1.00)
  description?: string;
  active: boolean;

  clientId?: string;
  exporterId?: string;
  plantId?: string;

  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}
