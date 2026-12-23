/**
 * ZAFIRO GESTIÓN DE FRÍO - PADDLEOCR TYPE DEFINITIONS & OPERATIONAL CONTRACTS
 * Definición completa de tipos para el motor PaddleOCR.js y la compatibilidad con módulos existentes.
 */

// ============================================================================
// TIPOS DEL MOTOR PADDLEOCR.JS
// ============================================================================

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
    codigoEmbalaje?: string;
    nombreEtiqueta?: string;
    temperatura?: number;
    productor?: string;
    csg?: string;
    lote?: string;
    fechaEmbalaje?: string;
  };
  camposDetectados: string[];
  camposPendientes: string[];
  lineasReconocidas: OcrRecognizedLine[];
}

export interface PalletLabelRoiRegions {
  superior?: { especie: string | null; variedad: string | null; score?: number };
  calibreIzquierda?: { calibre: string | null; score?: number };
  cajasCentro?: { cajas: number | null; score?: number };
  derechaEmbalajePeso?: { embalaje: string | null; peso: number | null; unidad: string | null; score?: number };
  inferiorIzquierdaColor?: { color: string | null; score?: number };
  inferiorCentroFolio?: { folio: string | null; esValido60000: boolean; score?: number };
  inferiorDerechaBarcode?: { codigoBarras: string | null; coincideConFolio: boolean; formato?: string };
}

export interface PalletLabelTimings {
  preprocesamientoMs: number;
  inferenciaMs: number;
  roiMs: number;
  codigoBarrasMs: number;
  totalMs: number;
}

/**
 * Contrato estricto para extracción inteligente de etiquetas de pallets de cerezas
 * 100% tipado con campos normalizados, confianza por campo, ROI, regla 60000 y código de barras.
 */
export interface PalletLabelOcrResult {
  especie: string | null;
  variedad: string | null;
  calibre: string | null;
  numeroCajas: number | null;
  codigoEmbalaje: string | null;
  pesoNeto: number | null;
  unidadPeso: string | null;
  categoriaColor: string | null;
  folioPallet: string | null;
  codigoBarras: string | null;
  textoOriginal: string;
  confianzaCampos: Record<string, number | null>;
  camposPendientes: string[];
  
  // Optimizaciones Fase 2 OCR Avanzado:
  folioValidoReglaCincoDigitos?: boolean;
  coincideConCodigoBarras?: boolean;
  folioCodigoBarras?: string | null;
  formatoCodigoBarras?: string | null;
  ambiguedadFolio?: {
    original: string;
    corregido: string;
    advertencia: string;
  } | null;
  regionesDetectadas?: PalletLabelRoiRegions;
  tiemposProcesamiento?: PalletLabelTimings;
}

export interface ExtractedInstructivoData {
  numeroInstructivo?: string;
  fechaEmision?: string;
  fechaTentativaDespacho?: string;

  exportadora?: string;
  consignatario?: string;
  cliente?: string;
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
  tipoEmbalaje?: string;
  codigoEmbalaje?: string;
  cantidadPallets?: number;
  cantidadCajas?: number;
  temperaturaSetPoint?: number;

  foliosSolicitados: Array<{
    folio: string;
    score: number;
    confidence: OcrConfidenceLevel;
    cajas?: number;
    variedad?: string;
    calibre?: string;
  }>;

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
  sharpen?: boolean;
  threshold?: number;
  rotateAngle?: number;
  cropBox?: BoundingBox;
  noiseReduction?: boolean;
  scaleSmallRegions?: boolean;
  autoDeskew?: boolean;
}

// ============================================================================
// CONTRATOS Y TIPOS HISTÓRICOS ZAFIRO (COMPATIBILIDAD CON MÓDULOS EXISTENTES)
// ============================================================================

export type OcrType = 'PALLET' | 'INSTRUCTIVO' | 'TRANSPORTE' | 'PACKING_LIST' | 'FOLIO' | 'CARGA';

export interface OcrFieldResult<T = any> {
  value: T;
  label?: string;
  confidence?: number | null;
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
  folio?: string | null;
  especie?: string | null;
  variedad?: string | null;
  categoria?: string | null;
  calibre?: string | null;
  color?: string | null;
  codigoEmbalaje?: string | null;
  nombreEtiqueta?: string | null;
  cajas?: number | null;
  pesoNeto?: number | null;
  temperatura?: number | null;
  productor?: string | null;
  csg?: string | null;
  lote?: string | null;
  fechaEmbalaje?: string | null;
  informacionAdicional?: string | null;
  [key: string]: any;
}

export interface InstructivoOcrData {
  numeroInstructivo?: string | null;
  fechaEmision?: string | null;
  fechaTentativaDespacho?: string | null;
  exportadora?: string | null;
  plantaDespacho?: string | null;
  cantidadPallets?: number | null;
  cantidadCajas?: number | null;
  pesoNeto?: number | null;
  pesoBruto?: number | null;
  especie?: string | null;
  variedad?: string | null;
  embalaje?: string | null;
  etiqueta?: string | null;
  calibre?: string | null;
  color?: string | null;
  agenteAduana?: string | null;
  transportista?: string | null;
  naviera?: string | null;
  booking?: string | null;
  nave?: string | null;
  contenedor?: string | null;
  selloNaviera?: string | null;
  puertoEmbarque?: string | null;
  tara?: number | null;
  puertoDescarga?: string | null;
  puertoDestino?: string | null;
  paisDestino?: string | null;
  stacking?: string | null;
  inspeccion?: string | null;
  viaje?: string | null;
  etd?: string | null;
  eta?: string | null;
  tipoDespacho?: string | null;
  temperaturaSetPoint?: string | number | null;
  ventilacion?: string | null;
  atmosferaControlada?: string | null;
  termografosRequeridos?: number | null;
  recibidor?: string | null;
  consignatario?: string | null;
  notify?: string | null;
  alsoNotify1?: string | null;
  alsoNotify2?: string | null;
  observaciones?: string | null;
  // Legacy aliases for compatibility
  numeroContenedor?: string | null;
  nombreRegistro?: string | null;
  cliente?: string | null;
  mercado?: string | null;
  puertoZarpe?: string | null;
  puertoArribo?: string | null;
  planta?: string | null;
  codigoPlanta?: string | null;
  fecha?: string | null;
  palletsSolicitados?: number | null;
  cajasSolicitadas?: number | null;
  kilosNetos?: number | null;
  kilosBrutos?: number | null;
  sello?: string | null;
  destino?: string | null;
  foliosList?: string[] | null;
  fieldDetails?: Record<string, {
    value: any;
    confidence: number;
    status: 'FOUND' | 'REVIEW' | 'NOT_FOUND';
    sourceText?: string;
    page?: number;
  }>;
  [key: string]: any;
}

export interface TransporteOcrData {
  transportCompany?: string | null;
  empresaTransporte?: string | null;
  driverName?: string | null;
  nombreConductor?: string | null;
  driverRut?: string | null;
  rutConductor?: string | null;
  truckPlate?: string | null;
  patenteCamion?: string | null;
  trailerPlate?: string | null;
  patenteCarro?: string | null;
  containerNumber?: string | null;
  numeroContenedor?: string | null;
  tipoTransporte?: string | null;
  sealNumber?: string | null;
  tareWeight?: number | null;
  grossWeight?: number | null;
  netWeight?: number | null;
  fecha?: string | null;
  hora?: string | null;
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
