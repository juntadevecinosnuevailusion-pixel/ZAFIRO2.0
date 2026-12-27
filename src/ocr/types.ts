// ============================================================================
// ZAFIRO 2.0 — OCR MODULAR TYPES & CONTRACTS
// Strict typing for local browser OCR extraction, field status, and traceability.
// ============================================================================

export type FieldStatus = 'FOUND' | 'REVIEW' | 'NOT_FOUND';

export interface OcrToken {
  text: string;
  score: number;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  page?: number;
}

export interface OcrPage {
  pageNumber: number;
  tokens: OcrToken[];
  width: number;
  height: number;
  nativeText?: string;
}

export interface FieldReading<T = any> {
  value: T | null;
  confidence: number;
  status: FieldStatus;
  sourceText?: string;
  page?: number;
  bbox?: { x: number; y: number; width: number; height: number };
}

export interface BlossomInstructivoDocument {
  templateDetected: string;
  numeroInstructivo: FieldReading<string>;
  fechaCarga: FieldReading<string>;
  plantaDespacho: FieldReading<string>;
  naviera: FieldReading<string>;
  nave: FieldReading<string>;
  viaje: FieldReading<string>;
  transportista: FieldReading<string>;
  booking: FieldReading<string>;
  contenedor: FieldReading<string>;
  selloNaviera: FieldReading<string>;
  taraKg: FieldReading<number>;
  puertoEmbarque: FieldReading<string>;
  puertoDescarga: FieldReading<string>;
  puertoDestino: FieldReading<string>;
  paisDestino: FieldReading<string>;
  mercadoPaisDestino: FieldReading<string>;
  etd: FieldReading<string>;
  eta: FieldReading<string>;
  especie: FieldReading<string>;
  variedad: FieldReading<string>;
  embalaje: FieldReading<string>;
  etiqueta: FieldReading<string>;
  calibre: FieldReading<string>;
  color: FieldReading<string>;
  cantidadPallets: FieldReading<number>;
  cantidadCajas: FieldReading<number>;
  pesoNetoKg: FieldReading<number>;
  pesoBrutoKg: FieldReading<number>;
  setPointTemp: FieldReading<string>;
  ventilacion: FieldReading<string>;
  termografos: FieldReading<number>;
  recibidor: FieldReading<string>;
  consignatario: FieldReading<string>;
  notify: FieldReading<string>;
  alsoNotify1: FieldReading<string>;
  alsoNotify2: FieldReading<string>;
  stacking: FieldReading<string>;
  inspeccion: FieldReading<string>;
  observaciones: FieldReading<string>;
  rawText: string;
  warnings: string[];
}

export interface StowageAssignedPositionRecord {
  positionCode: string;
  folio: string;
  variety: string;
  caliber: string;
  boxes: number;
  orientation: 'PUNTA' | 'ESPEJO';
  status: string;
}

export interface StageEvidencePhoto {
  stage: 'PATIO' | 'ANDEN' | 'ESTIBA' | 'CIERRE';
  title: string;
  url: string;
  timestamp: string;
  operator: string;
}

export interface ExpedienteDigitalDocumento {
  idDespacho: string;
  clientId: string;
  plantId: string;
  instructivo: BlossomInstructivoDocument;
  recepcionPatio: {
    camionPatente: string;
    choferNombre: string;
    horaRecepcion: string;
    estado: 'PROVISIONAL' | 'CONFIRMADO';
  };
  andeningAndPallets: {
    foliosEscaneados: Array<{
      folio: string;
      cajas: number;
      variedad: string;
      calibre: string;
      timestamp: string;
      operador: string;
      sourceText?: string;
      page?: number;
    }>;
  };
  gestionFrio: {
    setPoint: FieldReading<string>;
    temperaturaRegistrada: number;
    instrumento: string;
    operadorFrio: string;
    horaRegistro: string;
  };
  estibaYPlanimetria: {
    contenedor: FieldReading<string>;
    sello: FieldReading<string>;
    posicionesAsignadas: StowageAssignedPositionRecord[];
  };
  evidencias: StageEvidencePhoto[];
  auditoriaCambios: Array<{
    campo: string;
    valorAnterior: any;
    valorNuevo: any;
    usuario: string;
    timestamp: string;
  }>;
}
