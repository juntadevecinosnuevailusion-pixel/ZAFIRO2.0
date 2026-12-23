/**
 * ZAFIRO GESTIÓN DE FRÍO — ELEMENTOS DE PREPARACIÓN DEL CONTENEDOR REEFER
 * Definiciones de tipos para Cartón de Piso y Termógrafos
 */

export interface ElementInstallationRecord {
  installed: boolean;
  status: 'PENDIENTE' | 'INSTALADO' | 'OBSERVADO' | 'NO_REQUERIDO';
  responsibleUser: string;
  timestamp: string;
  locationDescription: string;
  observation?: string;
}

export type FloorCardboardStatus = 'NO_REQUERIDO' | 'PENDIENTE' | 'INSTALADO' | 'OBSERVADO';
export type FloorCardboardCoverage = 'COMPLETA' | 'PARCIAL' | 'SECTORES';

export interface FloorCardboardSector {
  id: string;
  name: string; // e.g. "Frente / Motor Reefer", "Sector Central", "Puertas Traseras / Remate"
  startY: number; // meters from front
  endY: number; // meters from front
  covered: boolean;
}

export interface FloorCardboard {
  required: boolean;
  coverage: FloorCardboardCoverage; // 'COMPLETA' | 'PARCIAL' | 'SECTORES'
  coveragePercent: number; // e.g. 100%, 75%, 50%
  startY: number; // in meters (e.g. 0.00)
  endY: number; // in meters (e.g. 12.03)
  width: number; // in meters (e.g. 2.35)
  sectors: FloorCardboardSector[];
  status: FloorCardboardStatus;
  materialType?: string; // e.g. "Cartón Corrugado Doble Onda T-Floor", "Cartón Kraft Aislante"
  notes?: string;
  installationRecord?: ElementInstallationRecord;
}

export type ThermographKind = 'SENSITECH' | 'CONVENCIONAL';
export type ThermographLocationZone = 'PUNTA_MOTOR' | 'ESPEJO_CENTRO' | 'PUERTAS_TRASERA' | 'PERSONALIZADA';
export type ThermographStatus = 'PENDIENTE' | 'INSTALADO' | 'OBSERVADO';

export interface ThermographItem {
  id: string;
  code: string; // e.g. "SENSITECH-01", "TG-CONV-01" or serial e.g. "ST-883921"
  kind: ThermographKind; // 'SENSITECH' | 'CONVENCIONAL'
  label: string; // e.g. "SENSITECH DIGITAL — PUNTA / MOTOR" or "CONVENCIONAL — ESPEJO / CENTRO / PUERTAS"
  locationZone: ThermographLocationZone;
  x: number; // in meters
  y: number; // in meters
  serialNumber?: string;
  status: ThermographStatus;
  associatedPalletFolio?: string;
  associatedPositionCode?: string;
  notes?: string;
  installationRecord?: ElementInstallationRecord;
}

export interface StowageLayerVisibility {
  container: boolean;      // CAPA 1: Contenedor (Paredes, suelo T-Floor, motor reefer frontal, puertas traseras)
  floorCardboard: boolean; // CAPA 2: Cartón de piso (Debajo de los pallets)
  pallets: boolean;        // CAPA 3: Pallets (Cajas de fruta, numeración, Punta/Espejo)
  thermographs: boolean;   // CAPA 4: Termógrafos (Sensitech Digital y Convencional)
  referenceGuides: boolean;// CAPA 5: Elementos de referencia (Regla métrica lateral, snap, zonas restringidas)
}

export interface ContainerPreparationSummary {
  pallets: {
    planned: number;
    placed: number;
    installed: number;
    pending: number;
  };
  floorCardboard: {
    required: boolean;
    coveragePercent: number;
    status: FloorCardboardStatus;
  };
  thermographs: {
    sensitechPlanned: number;
    sensitechInstalled: number;
    convencionalPlanned: number;
    convencionalInstalled: number;
    pending: number;
    observed: number;
  };
  isReadyForDispatch: boolean;
  missingMandatoryElements: string[];
}

export interface ContainerPreparationAdminConfig {
  defaultCardboardRequired: boolean;
  defaultCardboardCoverage: FloorCardboardCoverage;
  thermographConfigs: {
    sensitechDefaultLocation: { zone: ThermographLocationZone; x: number; y: number };
    convencionalDefaultLocation: { zone: ThermographLocationZone; x: number; y: number };
    sensitechMandatory: boolean;
    convencionalMandatory: boolean;
    cardboardMandatory: boolean;
  };
}
