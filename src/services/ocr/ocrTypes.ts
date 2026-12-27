/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - PADDLEOCR TYPE DEFINITIONS & OPERATIONAL CONTRACTS
 * Definición completa de tipos para el motor PaddleOCR.js, validación en 3 estados y perfiles configurables.
 */

// ============================================================================
// TIPOS DEL MOTOR PADDLEOCR.JS
// ============================================================================

export type OcrFieldValidationStatus = 'RECONOCIDO' | 'REQUIERE_REVISION' | 'NO_RECONOCIDO';

export interface ValidatedOcrField<T = string | number> {
  label: string;
  value: T | null;
  confidence: number; // 0 to 1
  status: OcrFieldValidationStatus;
  sourceLine?: string;
  alternatives?: string[];
  verified?: boolean;
}

export type OcrEngineStatus = 
  | 'NOT_INITIALIZED'
  | 'DOWNLOADING_MODELS'
  | 'INITIALIZING'
  | 'READY'
  | 'PROCESSING'
  | 'ERROR';

export type OcrConfidenceLevel = 'ALTA' | 'MEDIA' | 'BAJA';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrRecognizedLine {
  id: string;
  text: string;
  score: number; // 0 to 1
  confidenceLevel: OcrConfidenceLevel;
  poly?: [number, number][]; // Polygon coordinates [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]
  boundingBox?: BoundingBox;
  lineNumber?: number;
}

export interface OcrRawResult {
  lines: OcrRecognizedLine[];
  fullText: string;
  metrics: {
    detMs: number;
    recMs: number;
    totalMs: number;
    detectedBoxes: number;
    recognizedCount: number;
  };
  engineInfo: {
    sdkVersion: string;
    modelDet: string;
    modelRec: string;
    backend: string;
    timestamp: string;
  };
}

export interface FolioCandidateItem {
  id: string;
  folio: string;
  confidence: OcrConfidenceLevel;
  rawScore: number;
  sourceLine: string;
  sourceText: string;
  ambiguities?: {
    original: string;
    alternatives: string[];
  };
}

export interface ExtractedFolioData {
  profileUsed?: string;
  folioPrincipal: string;
  confianza: OcrConfidenceLevel;
  rawScore: number;
  candidatos: FolioCandidateItem[];
  datosComplementarios: {
    especie?: string;
    variedad?: string;
    calibre?: string;
    color?: string;
    cajas?: number;
    tipoEmbalaje?: string;
    codigoEmbalaje?: string;
    nombreEtiqueta?: string;
    temperatura?: number;
    productor?: string;
    csg?: string;
    lote?: string;
    fechaEmbalaje?: string;
  };
  validatedFields?: Record<string, ValidatedOcrField<any>>;
  camposDetectados: string[];
  camposPendientes: string[];
  lineasReconocidas: OcrRecognizedLine[];
}

export interface ExtractedInstructivoData {
  profileUsed?: string;
  numeroInstructivo?: string;
  fechaEmision?: string;
  fechaTentativaDespacho?: string;

  exportadora?: string;
  consignatario?: string;
  cliente?: string;
  planta?: string;
  destino?: string;

  tipoTransporte?: 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE';
  nave?: string;
  naviera?: string;
  numeroContenedor?: string;
  booking?: string;
  empresaTransporte?: string;
  conductor?: string;
  patente?: string;

  puertoZarpe?: string;
  puertoArribo?: string;

  especie?: string;
  variedad?: string;
  calibre?: string;
  color?: string;
  tipoEmbalaje?: string;
  codigoEmbalaje?: string;
  cantidadPallets?: number;
  cantidadCajas?: number;

  foliosSolicitados: Array<{
    folio: string;
    score: number;
    confidence: OcrConfidenceLevel;
    cajas?: number;
    variedad?: string;
    calibre?: string;
    color?: string;
    embalaje?: string;
  }>;

  validatedFields?: Record<string, ValidatedOcrField<any>>;
  confianzaGlobal: OcrConfidenceLevel;
  camposDetectados: string[];
  camposNoDetectados: string[];
  textoCompleto: string;
  totalLineas: number;
}

export interface OcrAuditLog {
  id: string;
  timestamp: string;
  usuario: string;
  modulo: 'FOLIO' | 'INSTRUCTIVO' | 'CARGA' | 'INSPECCION';
  tipoDocumento: string;
  textoOriginal: string;
  datosExtraidos: any;
  datosCorregidos: any;
  estadoConfirmacion: 'CONFIRMADO' | 'DESCARTADO' | 'CORREGIDO';
  registroAsociadoId?: string;
}

export interface ImagePreprocessingOptions {
  grayscale?: boolean;
  contrast?: number;
  brightness?: number;
  adaptiveContrast?: boolean;
  sharpen?: boolean;
  threshold?: number;
  rotateAngle?: number;
  autoOrient?: boolean;
  autoDetectLabelRegion?: boolean;
  cropBox?: BoundingBox;
}

// ============================================================================
// CONTRATOS Y TIPOS HISTÓRICOS ZAFIRO (COMPATIBILIDAD CON MÓDULOS EXISTENTES)
// ============================================================================

export type OcrType = 'PALLET' | 'INSTRUCTIVO' | 'TRANSPORTE' | 'PACKING_LIST' | 'FOLIO' | 'CARGA';

export interface OcrFieldResult<T = any> {
  value: T;
  label?: string;
  confidence?: number;
  rawText?: string;
  source?: string;
  status?: string;
  isManualOverride?: boolean;
  isAmbiguous?: boolean;
  alternatives?: string[];
  isValidated?: boolean;
  validationError?: string;
  warning?: string;
  suggestedCatalogMatch?: any;
  normalizedValue?: T;
}

export interface OcrResult<T = any> {
  success: boolean;
  data: T;
  confidence?: number | null;
  rawText?: string;
  needsManualReview?: boolean;
  error?: string;
  errors?: string[];
  status?: string;
  type?: string;
  timestamp?: string;
  fields?: Record<string, OcrFieldResult<any>>;
  warnings?: string[];
  recognizedFields?: string[];
  missingFields?: string[];
  rawResponse?: any;
}

export interface DuplicateFolioCheckResult {
  isDuplicate: boolean;
  previousDispatchId?: string;
  previousDispatchCorrelativo?: string;
  date?: string;
  user?: string;
  status?: string;
  slotNumber?: number;
  canReinspect?: boolean;
}

export interface PalletOcrData {
  folio?: string;
  especie?: string;
  variedad?: string;
  categoria?: string;
  calibre?: string;
  color?: string;
  codigoEmbalaje?: string;
  nombreEtiqueta?: string;
  cajas?: number;
  pesoNeto?: number;
  temperatura?: number;
  productor?: string;
  csg?: string;
  lote?: string;
  fechaEmbalaje?: string;
  informacionAdicional?: string;
  [key: string]: any;
}

export interface InstructivoOcrData {
  numeroInstructivo?: string;
  numeroContenedor?: string;
  booking?: string;
  nombreRegistro?: string;
  tipoDespacho?: 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE' | string;
  exportadora?: string;
  cliente?: string;
  consignatario?: string;
  mercado?: string;
  nave?: string;
  naviera?: string;
  puertoZarpe?: string;
  puertoArribo?: string;
  planta?: string;
  codigoPlanta?: string;
  especie?: string;
  variedad?: string;
  calibre?: string;
  color?: string;
  tipoEmbalaje?: string;
  codigoEmbalaje?: string;
  fecha?: string;
  cantidadSolicitada?: number;
  palletsSolicitados?: number;
  cajasSolicitadas?: number;
  kilosNetos?: number;
  kilosBrutos?: number;
  observaciones?: string;
  foliosList?: string[];
  foliosDetalle?: Array<{
    folio: string;
    cajas?: number;
    variedad?: string;
    calibre?: string;
    color?: string;
    embalaje?: string;
  }>;
  profileUsed?: string;
  validatedFields?: Record<string, ValidatedOcrField<any>>;
  [key: string]: any;
}

export interface TransporteOcrData {
  transportCompany?: string;
  empresaTransporte?: string;
  driverName?: string;
  nombreConductor?: string;
  driverRut?: string;
  rutConductor?: string;
  truckPlate?: string;
  patenteCamion?: string;
  trailerPlate?: string;
  patenteCarro?: string;
  containerNumber?: string;
  numeroContenedor?: string;
  tipoTransporte?: string;
  sealNumber?: string;
  tareWeight?: number;
  grossWeight?: number;
  netWeight?: number;
  fecha?: string;
  hora?: string;
  [key: string]: any;
}

export interface PackingListOcrItem {
  id?: string;
  folio: string;
  calibre?: string;
  cajas?: number;
  peso?: number;
  lote?: string;
  variedad?: string;
  especie?: string;
  codigoEmbalaje?: string;
}

export interface PackingListOcrData {
  numeroInstructivo?: string;
  cliente?: string;
  exportadora?: string;
  consignatario?: string;
  mercado?: string;
  fecha?: string;
  items: PackingListOcrItem[];
  totalPallets?: number;
  totalCajas?: number;
}

export type ComparisonResultStatus = 
  | 'COINCIDE' 
  | 'DIFERENCIA' 
  | 'PENDIENTE_REVISION'
  | 'DISCREPANCIA_CAJAS'
  | 'FALTANTE_EN_CARGA'
  | 'EXTRA_NO_LISTADO';

export interface PalletComparisonRow {
  folio: string;
  status: ComparisonResultStatus;
  documentCajas?: number;
  cajasDocumento?: number;
  physicalCajas?: number;
  cajasFisicas?: number;
  documentCalibre?: string;
  physicalCalibre?: string;
  documentVariedad?: string;
  physicalVariedad?: string;
  variedadDocumento?: string;
  variedadFisica?: string;
  especieDocumento?: string;
  especieFisica?: string;
  discrepancies?: string[];
  documentStatus?: string;
  physicalStatus?: string;
  message?: string;
}

export interface PackingListComparisonResult {
  status: ComparisonResultStatus;
  summary?: {
    totalDocumentPallets: number;
    totalPhysicalPallets: number;
    matchedCount: number;
    discrepancyCount: number;
    missingInPhysicalCount: number;
    extraInPhysicalCount: number;
  };
  totalDocumentPallets?: number;
  totalPhysicalPallets?: number;
  matchedCount?: number;
  discrepancyCount?: number;
  missingInPhysicalCount?: number;
  extraInPhysicalCount?: number;
  boxDifference?: number;
  summaryMessage?: string;
  aiDiagnostic?: string;
  rows: PalletComparisonRow[];
}

export interface OcrAuditRecord {
  id: string;
  timestamp: string;
  user: string;
  ocrType: OcrType;
  dispatchId: string;
  details: string;
  detectedDataJson: string;
  correctedDataJson?: string;
  imageEvidenceUrl?: string;
}
