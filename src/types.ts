// ============================================================================
// ZAFIRO LOGISTIC & CARGO - DOMAIN TYPES & DATA ARCHITECTURE (FASE 2)
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

// ----------------------------------------------------------------------------
// 1. CORE DOMAIN ENUMS & STATUSES
// ----------------------------------------------------------------------------

export type DispatchStatus =
  | 'Solicitud recibida'
  | 'Pendiente de coordinación'
  | 'Programado'
  | 'En preparación'
  | 'En proceso'
  | 'En validación'
  | 'En carga'
  | 'Recibido sin instructivo'
  | 'Borrador'
  | 'Con observaciones'
  | 'Con alerta'
  | 'Validado'
  | 'Cerrado'
  | 'Cancelado';

export type DispatchType = 'MARÍTIMO' | 'AÉREO' | 'TERRESTRE';

export type UserRole = 'CLIENTE' | 'PRESTADOR' | 'ADMIN' | 'OPERADOR' | 'SUPERVISOR';

export type AlertType = 'ERROR' | 'ALERTA' | 'DISCREPANCIA_PACKING_LIST' | string;

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';

export type AlertPriority = 'INFORMACIÓN' | 'ADVERTENCIA' | 'IMPORTANTE' | 'CRÍTICA';

export type AlertStatus =
  | 'Pendiente'
  | 'En revisión'
  | 'Resuelto'
  | 'Resuelta'
  | 'Cerrada'
  | 'NUEVA'
  | 'EN_REVISION'
  | 'RESUELTA';

export type OCRStatus =
  | 'OCR_REALIZANDO'
  | 'OCR_EXITOSO'
  | 'OCR_REQUIERE_REVISION'
  | 'OCR_FALLIDO'
  | 'INGRESO_MANUAL'
  | 'CONFIRMADO';

// ----------------------------------------------------------------------------
// 2. MULTI-TENANT & ORGANIZATIONAL ENTITIES (Client -> Exporter -> Plant)
// ----------------------------------------------------------------------------

export type OrganizationStatus = 'ACTIVE' | 'INACTIVE';

// ----------------------------------------------------------------------------
// 2.1 SEASON CYCLES & MULTI-SPECIES ARCHITECTURE (FASE 4.1)
// ----------------------------------------------------------------------------

export type SeasonCycleStatus = 'PLANIFICADA' | 'ACTIVA' | 'CERRADA' | 'ARCHIVADA';

export interface SeasonCycle {
  id: string;
  name: string; // e.g. "Temporada Fruta Fresca 2026-2027"
  seasonCode: string; // e.g. "2026-2027"
  startDate: string;
  endDate: string;
  status: SeasonCycleStatus;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Species {
  id: string;
  name: string; // e.g. "Cereza", "Arándano", "Uva"
  commonName: string;
  scientificName?: string;
  code: string; // "CER", "ARA", "UVA", etc.
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Variety {
  id: string;
  speciesId: string;
  name: string; // e.g. "Lapins", "Santina", "Ventura"
  code: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SeasonSpecies {
  id: string;
  seasonCycleId: string;
  speciesId: string;
  active: boolean;
  startDate?: string;
  endDate?: string;
}

export interface Client {
  id: string;
  name: string;
  businessName: string;
  rut: string;
  email: string;
  phone: string;
  address: string;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
  // Backwards-compatibility aliases
  razonSocial?: string;
  nombreFantasia?: string;
  contactoPrincipal?: string;
  telefono?: string;
  activo?: boolean;
}

export interface Exporter {
  id: string;
  clientId: string;
  name: string;
  businessName: string;
  rut: string;
  email: string;
  phone: string;
  address: string;
  logo?: string;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
  // Backwards-compatibility aliases
  nombre?: string;
  codigoOperativo?: string;
  codigoSAG?: string;
  direccion?: string;
  telefono?: string;
  activo?: boolean;
}

export interface Plant {
  id: string;
  exporterId: string;
  clientId?: string;
  serviceConfigurationId?: string;
  name: string;
  code: string; // Código de planta (ej: PLT-1102)
  address: string;
  commune: string;
  city: string;
  contactName: string;
  contactPhone: string;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
  // Backwards-compatibility aliases
  nombre?: string;
  codigoCSG?: string;
  codigoPlanta?: string;
  region?: string;
  comuna?: string;
  direccion?: string;
  encargado?: string;
  telefono?: string;
  activo?: boolean;
}

export interface BrandingSettings {
  loginImageUrl: string;
  loginImageMode: 'contain' | 'cover' | 'banner';
  loginImageScale: 'small' | 'medium' | 'large';
  brandTitle: string;
  brandTagline: string;
  applyToAppNavbar: boolean;
  lastUpdated: string;
  updatedBy: string;
}

export interface ServiceConfiguration {
  id: string;
  plantId: string;
  exporterId?: string;
  clientId?: string;
  seasonCycleId?: string;
  speciesId?: string;
  serviceName: string;
  name?: string;
  serviceType: string;
  active: boolean;
  allowedDispatchTypes: DispatchType[];
  requiresLoadReservation: boolean;
  requiresContainer: boolean;
  requiresThermograph: boolean;
  requiresContainerInspection: boolean;
  requiresPalletOCR: boolean;
  requiresInstructionOCR: boolean;
  requiresTransportAssignment: boolean;
  requiresValidation: boolean;
  requiresReport: boolean;
  requiresClientNotification: boolean;
  allowLoadReservationWithoutContainer?: boolean;
  requireContainerInspectionBeforeStart?: boolean;
  defaultPalletCapacity?: number;
  gpsEnabled?: boolean;
  temperatureMonitoringEnabled?: boolean;
  whatsappEnabled?: boolean;

  // Backwards-compatibility aliases
  tipoDespachoDefault?: DispatchType;
  requiereInspeccionContenedor?: boolean;
  requiereTermografos?: boolean;
  requiereSellosSAG?: boolean;
  toleranciaDiferenciaCajas?: number;
  ocrMinConfidence?: number;
  notificarWhatsApp?: boolean;
  notificarEmail?: boolean;
  branding?: Partial<BrandingSettings>;

  // Extended Dispatch Request & Folio Selection Config (Detalle de Pallets a Despachar)
  requireFolioSelection?: boolean; // El cliente informa folios a despachar
  allowPartialDispatch?: boolean;
  allowFolioFileImport?: boolean;
  allowFolioCameraCapture?: boolean;
  allowManualFolioEntry?: boolean;
  blockAlreadyDispatchedFolio?: boolean;
  warnAlreadyRequestedFolio?: boolean;
  warnInProcessFolio?: boolean;
  allowDuplicateReview?: boolean;
  requireFolioConfirmation?: boolean;
  allowOperatorFreeFolioSelection?: boolean; // Modalidad Carga Libre
}

export type OcrTargetField =
  | 'CONSIGNEE'
  | 'SHIPPER'
  | 'VESSEL'
  | 'PORT_OF_LOADING'
  | 'PORT_OF_DISCHARGE'
  | 'CONTAINER_NUMBER'
  | 'SEAL_NUMBER'
  | 'BOX_COUNT'
  | 'VARIETY'
  | 'CALIBER'
  | 'PACKAGING_CODE';

export interface OcrFieldAlias {
  id: string;
  plantId: string;
  seasonCycleId?: string;
  speciesId?: string;
  field: OcrTargetField | string;
  canonicalField?: string;
  alias: string;
  confidence?: number;
  aliasPatterns?: string[];
  active: boolean;
}

export interface OrganizationFilter {
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  seasonCycleId?: string;
  speciesId?: string;
  tipoDespacho?: DispatchType | 'TODOS';
  status?: DispatchStatus | 'TODOS';
  dateFrom?: string;
  dateTo?: string;
}

export interface UserAccount {
  id: string;
  nombreCompleto: string;
  email: string;
  rut?: string;
  telefono?: string;
  empresa: string;
  role: UserRole;
  cargo: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  authorizedPlantIds?: string[];
  password?: string;
  avatarUrl?: string;
  status?: 'APROBADO' | 'PENDIENTE' | 'RECHAZADO';
  createdAt: string;
  lastLogin?: string;
}

export type User = UserAccount;

// ----------------------------------------------------------------------------
// 3. OPERATIONAL STEPS & SUB-ENTITIES (01 to 12)
// ----------------------------------------------------------------------------

export interface InstructionData {
  id?: string;
  dispatchId?: string;
  numeroInstructivo: string;
  tipoDespacho: DispatchType;
  exportadora: string;
  consignatario: string;
  nave: string;
  naviera: string;
  puertoZarpe: string;
  puertoArribo: string;
  palletsEstimados?: number;
  documentoInstructivo?: {
    nombre: string;
    subidoEl: string;
    tamano?: string;
    dataBase64?: string;
  };
}

export interface TransportData {
  id?: string;
  dispatchId?: string;
  empresaTransporte?: string;
  numeroContenedor?: string;
  nombreConductor?: string;
  rutConductor?: string;
  patenteCamion?: string;
  patenteCarro?: string;
  guiaSII?: string;
  observacionesTransporte?: string;
}

export interface ContainerData {
  id?: string;
  numeroContenedor: string;
  tipoContenedor?: string; // '40 HR', '20 RF', etc.
  tara?: string;
  capacidadPallets?: number;
  anoFabricacion?: string;
  naviera?: string;
}

export interface PalletRecord {
  id: string;
  dispatchId?: string;
  slotNumber: number; // 1 to 20 or 21
  folio: string;
  speciesId?: string;
  varietyId?: string;
  especie: string;
  variedad: string;
  calibre: string;
  color: string;
  codigoEmbalaje: string;
  nombreEtiqueta: string;
  cajas: number;
  temperatura: number;
  fotoTemperaturaUrl?: string;
  fotoPalletUrl?: string | any;
  isReinspeccion?: boolean;
  posicion?: 'PUNTA' | 'ESPEJO';
  palletTypeId?: string;
  palletTypeName?: string;
  palletLength?: number;
  palletWidth?: number;
  stowagePositionCode?: string;
  clientAssigned?: boolean;
  physicallyScanned?: boolean;
  ocrConfidence?: number;
  ocrStatus?: OCRStatus;
  scannedAt?: string;
  needsReview?: boolean;
  temperaturaEstado?: 'CONFORME' | 'FUERA_DE_RANGO' | 'PENDIENTE_MEDICION' | 'PENDIENTE_REVISION';
  operadorTemperatura?: string;
  instrumentoTemperatura?: string;
  historialTemperaturas?: Array<{
    id: string;
    temperatura: number;
    tipoMedicion: 'PULPA' | 'AMBIENTE' | 'SUPERFICIE';
    fechaHora: string;
    operador: string;
    instrumento?: string;
    estado: 'CONFORME' | 'FUERA_DE_RANGO' | 'PENDIENTE_MEDICION' | 'PENDIENTE_REVISION';
    observacion?: string;
  }>;
}

// ----------------------------------------------------------------------------
// 3.1 DETALLE DE PALLETS A DESPACHAR (Informado por Cliente / Exportadora)
// “El cliente informa los folios que desea despachar. ZAFIRO validará estos folios
// contra su propio historial de solicitudes y despachos.”
// ----------------------------------------------------------------------------

export type RequestedPalletOrigin = 'MANUAL' | 'OCR' | 'EXCEL' | 'CSV' | 'IMPORTADO' | 'CAMARA';

export type RequestedPalletStatus =
  | 'NUEVO'
  | 'YA_SOLICITADO'
  | 'EN_PROCESO'
  | 'YA_DESPACHADO'
  | 'DUPLICADO_CARGA_ACTUAL'
  | 'OBSERVADO'
  | 'CONFIRMADO'
  | 'DESPACHADO'
  | 'CARGADO';

export interface RequestedPallet {
  id: string;
  dispatchRequestId?: string;
  dispatchId?: string;
  folio: string;
  speciesId?: string;
  speciesName?: string;
  varietyId?: string;
  varietyName?: string;
  category?: string;
  caliber?: string;
  boxes?: number;
  codigoEmbalaje?: string;
  nombreEtiqueta?: string;
  temperatura?: number;
  clientId: string;
  exporterId: string;
  plantId: string;
  seasonCycleId?: string;
  origin: RequestedPalletOrigin;
  status: RequestedPalletStatus;
  validationNotes?: string;
  matchedPreviousDispatch?: {
    dispatchId: string;
    correlativo: string;
    numeroInstructivo?: string;
    numeroContenedor?: string;
    date: string;
    status: DispatchStatus | string;
    exporterName?: string;
    plantName?: string;
  };
  // Operational reconciliation tracking
  physicallyScanned?: boolean;
  scannedAt?: string;
  slotNumber?: number;
  reconciliationStatus?: 'PENDIENTE' | 'ESCANEADO' | 'CARGADO' | 'VALIDADO' | 'DESPACHADO' | 'NO_SOLICITADO' | 'FALTANTE';
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export type FolioEventType =
  | 'INFORMADO'
  | 'SOLICITADO'
  | 'ASIGNADO'
  | 'ESCANEADO'
  | 'CARGADO'
  | 'VALIDADO'
  | 'DESPACHADO'
  | 'CORRECCION_DUPLICADO'
  | 'AUDITORIA';

export type FolioBlockingPolicy = 'ADVERTIR_Y_PERMITIR' | 'BLOQUEO_ESTRICTO_DESPACHADOS';

export interface FolioHistoryEntry {
  id: string;
  folio: string;
  clientId: string;
  exporterId?: string;
  plantId?: string;
  eventType: FolioEventType;
  dispatchId?: string;
  dispatchCorrelativo?: string;
  timestamp: string;
  user?: string;
  details?: string;
}

export type FolioValidationSeverity = 'OK' | 'WARNING' | 'ERROR' | 'CRITICAL';

export interface FolioValidationItemResult {
  folio: string;
  status: RequestedPalletStatus;
  severity: FolioValidationSeverity;
  message: string;
  badgeLabel?: string;
  categoryName?: string;
  canProceed: boolean;
  details?: {
    existingDispatchId?: string;
    existingCorrelativo?: string;
    existingDate?: string;
    existingStatus?: DispatchStatus | string;
    exporterName?: string;
    plantName?: string;
    duplicateCount?: number;
  };
  suggestedAction?: string;
}

export interface FolioTraceabilityRecord {
  folio: string;
  statusActual: RequestedPalletStatus;
  badgeLabel: string;
  categoryName: string;
  
  // 1. ¿Cuándo fue informado?
  informado: {
    informado: boolean;
    fecha?: string;
    origen?: RequestedPalletOrigin;
    solicitudCorrelativo?: string;
    solicitudId?: string;
    cliente?: string;
    exportadora?: string;
    variedad?: string;
    calibre?: string;
    cajas?: number;
  };

  // 2. ¿En qué solicitud?
  solicitud: {
    encontrado: boolean;
    solicitudCorrelativo?: string;
    solicitudId?: string;
    fecha?: string;
    estado?: string;
    cliente?: string;
  };

  // 3. ¿Cuándo fue escaneado?
  escaneado: {
    escaneado: boolean;
    fecha?: string;
    hora?: string;
    confianzaOcr?: number;
    fotoUrl?: string;
  };

  // 4. ¿En qué despacho?
  despacho: {
    encontrado: boolean;
    despachoCorrelativo?: string;
    despachoId?: string;
    fecha?: string;
    estado?: string;
    exportadora?: string;
    planta?: string;
    contenedor?: string;
    chofer?: string;
    patente?: string;
  };

  // 5. ¿Si fue cargado?
  cargado: {
    cargado: boolean;
    posicion?: number;
    lado?: 'IZQUIERDA' | 'DERECHA';
    fila?: number;
    orientacion?: 'PUNTA' | 'ESPEJO';
    temperatura?: number;
    termografo?: string;
  };

  // 6. ¿Si fue validado?
  validado: {
    validado: boolean;
    fecha?: string;
    observaciones?: string;
  };

  // 7. ¿Si fue despachado?
  despachado: {
    despachado: boolean;
    fecha?: string;
    selloSeguridad?: string;
    selloSAG?: string;
    selloNaviera?: string;
    horaTermino?: string;
  };

  // Audit Events & Linked Dispatches
  auditEvents: FolioHistoryEntry[];
  despachosAsociados: Array<{
    dispatchId: string;
    correlativo: string;
    fecha: string;
    status: string;
    rol: string;
  }>;
}

export interface FolioBatchValidationSummary {
  total: number;
  nuevos: number;
  yaSolicitados: number;
  enProceso: number;
  yaDespachados: number;
  duplicadosEnCarga: number;
  hasErrors: boolean;
  hasWarnings: boolean;
  items: FolioValidationItemResult[];
}

export interface ThermographData {
  id?: string;
  numero: string;
  folioAsociado: string;
  fotoUrl?: string;
  fechaHora?: string;
  tipoSensor?: 'PUNTA' | 'ESPEJO' | 'OTRO';
}

export interface ContainerInspection {
  horaIngreso: string;
  fotoFrenteCamionUrl?: string;
  numeroSelloTapon: string;
  fotoSelloTaponUrl?: string;
  fotoSeteoUrl?: string;
  fotoPlacaAnoUrl?: string;
  fotoTraseraCtnUrl?: string;
  unidadPresentaDanos: boolean;
  danosDescripcion?: string;
  tara: string;
  fecha: string;
}

export interface DispatchStart {
  horaInicio: string;
  preEnfriado: boolean;
  ctnPresentaMalOlor: boolean;
  unidadSeEncuentraLimpia: boolean; // default true
  fotoContenedorAbiertoUrl?: string;
}

export type LoadingData = DispatchStart;

export interface PalletLocation {
  slotNumber: number; // 1..20
  fila: number; // 1..10
  lado: 'IZQUIERDA' | 'DERECHA';
  posicion: 'PUNTA' | 'ESPEJO';
  palletId?: string;
  folio?: string;
}

export interface DoorClosure {
  fotoCargaTerminadaUrl?: string;
  selloSeguridad?: string;
  selloSAG?: string;
  fotoSelloSeguridadUrl?: string;
  fotoSelloSAGUrl?: string;
  selloNaviera?: string;
  fotoSelloNavieraUrl?: string;
  selloAdicional?: string;
  fotoSelloAdicionalUrl?: string;
  guiaDespacho?: string;
  fotoGuiaDespachoUrl?: string;
  horaTermino: string;
  cerradoPor?: string;
  observaciones?: string;
}

export type DoorClosing = DoorClosure;

export interface PackingListFolio {
  folio: string;
  cajas: number;
  variedad?: string;
  calibre?: string;
}

export interface DuplicateAlert {
  folio: string;
  previousDispatch: string;
  date: string;
  user: string;
  justified: boolean;
  justificationReason?: string;
}

export interface ReconciliationResult {
  totalPackingList: number;
  totalZafiro: number;
  matchingFolios: string[];
  missingInZafiro: string[];
  extraInZafiro: string[];
  unassignedFolios?: string[];
  duplicates?: DuplicateAlert[];
  isReconciled: boolean;
  justifiedBy?: string;
  justificationNote?: string;
}

export interface PackingListComparison {
  packingListFileName?: string;
  uploadedAt?: string;
  status?: string;
  totalBoxesInstructivo?: number;
  totalBoxesScanned?: number;
  discrepancias?: any[];
  totalPackingListPallets?: number;
  totalPhysicalPallets?: number;
  matchedCount?: number;
  missingInPhysicalCount?: number;
  extraInPhysicalCount?: number;
  missingFolios?: string[];
  extraFolios?: string[];
  matchedFolios?: string[];
  isFullyReconciled?: boolean;
  discrepancyNotes?: string;
}

export interface ValidationData {
  isCompleted: boolean;
  validatedAt?: string;
  validatedBy?: string;
  checklist: Record<string, boolean>;
  summary: {
    totalPallets: number;
    totalBoxes: number;
    avgTemp: number;
    hasAlerts: boolean;
  };
}

export interface PhotoEvidence {
  id: string;
  dispatchId: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  key: string;
  category: string;
  title: string;
  url?: string;
  dataBase64?: string;
  timestamp: string;
  userId?: string;
  description?: string;
  status: 'PENDIENTE' | 'REGISTRADA' | 'VALIDADA';
}

export interface ReportRecord {
  id: string;
  dispatchId: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  generatedAt: string;
  generatedBy?: string;
  verificationCode: string;
  title: string;
  url?: string;
  pdfBase64?: string;
}

// ----------------------------------------------------------------------------
// 4. CENTRAL DISPATCH ENTITY
// ----------------------------------------------------------------------------

export interface Dispatch {
  id: string;
  correlativo: string; // e.g. "D.0007"
  registrationName: string; // e.g. "D.0007-HE-329-HLBU953573-3"
  status: DispatchStatus;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  serviceConfigurationId?: string;
  clientName?: string;
  exporterName?: string;
  plantName?: string;
  plantCode?: string;
  fechaProgramada?: string;
  scheduledDate?: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  palletsCount: number;
  totalBoxes: number;
  responsable?: string;
  empresaControl?: string; // e.g. "HE SERVICIOS"
  temporada?: string; // e.g. "TEMPORADA 2026-2027"
  seasonCycleId?: string;
  speciesId?: string;
  varietyId?: string;
  speciesName?: string;
  varietyName?: string;
  isMixedLoad?: boolean;
  observaciones?: string;
  transportInPlant?: boolean;
  transportInPlantAt?: string;
  cargaSteps?: any;
  booking?: string;
  contenedor?: string;
  stackingLimit?: string;
  alertFlag?: boolean;

  // 01 Instructivo
  numeroInstructivo: string;
  tipoDespacho: DispatchType;
  exportadora: string;
  consignatario: string;
  nave: string;
  naviera: string;
  puertoZarpe: string;
  puertoArribo: string;
  documentoInstructivo?: {
    nombre: string;
    subidoEl: string;
    tamano?: string;
  };

  // 02 Transporte
  empresaTransporte?: string;
  numeroContenedor?: string;
  nombreConductor?: string;
  rutConductor?: string;
  patenteCamion?: string;
  patenteCarro?: string;
  guiaSII?: string;
  observacionesTransporte?: string;
  transporteConfirmadoTerreno?: boolean;
  recepcionPorteria?: {
    recibidoEl: string;
    reeferEncendido: boolean;
    temperaturaLlegada: number | null;
    fotosContenedor: string[];
    fotosSellos: string[];
  };

  // 03 Carga
  pallets: PalletRecord[];

  // 04 Termógrafos
  termografo1?: ThermographData;
  termografo2?: ThermographData;
  fotoEtiquetaUrl?: string;
  fotoEstibaUrl?: string;

  // 05 Revisión Contenedor
  revisionContenedor?: ContainerInspection;
  seteoReefer?: {
    temperatura: number;
    ventilacion: string;
    humedad: string;
  };

  // 06 Inicio Despacho
  inicioDespacho?: DispatchStart;

  // 08 Cierre Puertas
  cierrePuertas?: DoorClosure;
  guiaDespacho?: string;

  // 09 Packing List & Conciliación
  packingListDocument?: {
    nombre: string;
    subidoEl: string;
    folios: PackingListFolio[];
  };
  packingListComparison?: PackingListComparison;
  reconciliation?: ReconciliationResult;

  // Validation
  finalValidationCompleted?: boolean;
  validationChecklist?: Record<string, boolean>;

  // 10 Reporte
  reportGeneratedAt?: string;
  reportVerificationCode?: string;

  // 11 Envíos
  notificationsSent?: WhatsAppNotificationLog[];

  // 12 Trazabilidad & Auditoría
  auditTrail?: AuditLogEntry[];
  auditLogs?: AuditLogEntry[];

  // Archivos adicionales vinculados a la carpeta del despacho
  archivosCarpeta?: DossierFile[];

  // Plano de Estiba Interactivo
  stowagePlan?: StowagePlan;
  stowageTemplateId?: string;

  // Detalle de Pallets a Despachar (Informado por Cliente / Exportadora)
  requestedPallets?: RequestedPallet[];
  allowPartialDispatch?: boolean;
  folioBlockingPolicy?: FolioBlockingPolicy;
  isCargaLibre?: boolean; // "CARGA LIBRE — IDENTIFICACIÓN EN OPERACIÓN"
  cargaLibreJustificacion?: string;
  requestedPalletsSummary?: {
    totalSolicitados: number;
    totalEscaneados: number;
    totalCargados: number;
    totalValidados: number;
    totalDespachados: number;
    pendientes: number;
    isPartialDispatch?: boolean;
    partialDispatchJustified?: boolean;
    partialDispatchNotes?: string;
  };
}

// ----------------------------------------------------------------------------
// 5. AUDIT LOGS, EVENTS & SYSTEM NOTIFICATIONS
// ----------------------------------------------------------------------------

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role?: string;
  action: string;
  details?: string;
  entity?: string;
  entityId?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
}

export type DispatchEventType =
  | 'DISPATCH_CREATED'
  | 'INSTRUCTION_CREATED'
  | 'TRANSPORT_ASSIGNED'
  | 'PALLET_REGISTERED'
  | 'PALLET_DUPLICATE'
  | 'LOADING_STARTED'
  | 'LOADING_COMPLETED'
  | 'CONTAINER_INSPECTED'
  | 'CONTAINER_CLOSED'
  | 'DISPATCH_VALIDATED'
  | 'REPORT_GENERATED'
  | 'REPORT_SENT'
  | 'DOCUMENT_ADDED'
  | 'GPS_POSITION_RECEIVED'
  | 'PORT_ARRIVAL'
  | 'PORT_DEPARTURE'
  | 'TEMPERATURE_ALERT';

export interface DispatchEvent {
  id: string;
  dispatchId: string;
  timestamp: string;
  type: DispatchEventType;
  userId?: string;
  userName?: string;
  description: string;
  metadata?: Record<string, any>;
}

export interface AlertItem {
  id: string;
  title?: string;
  type?: AlertType;
  severity?: AlertSeverity;
  priority?: AlertPriority;
  dispatchId: string;
  correlativo: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
  palletId?: string;
  containerId?: string;
  transportId?: string;
  numeroInstructivo?: string;
  instructivoNumber?: string;
  numeroContenedor?: string;
  containerNumber?: string;
  folio?: string;
  createdAt?: string;
  fecha?: string;
  hora?: string;
  user?: string;
  description: string;
  responsible?: string;
  status: AlertStatus;
  resolutionNotes?: string;
  resolutionReason?: string;
  whatsappSent?: boolean;
}

export interface WhatsAppNotificationLog {
  id: string;
  dispatchId?: string;
  destinatario?: string;
  contactName?: string;
  phoneNumber?: string;
  message?: string;
  sentAt?: string;
  fechaHora?: string;
  status?: 'DELIVERED' | 'SENT' | 'FAILED';
  estado?: 'Enviado' | 'Pendiente' | 'Fallido';
  tipo?: 'WhatsApp' | 'Correo';
  triggerType?: string;
}

export type NotificationChannel = 'EMAIL' | 'WHATSAPP' | 'SYSTEM';

export interface NotificationRecord {
  id: string;
  dispatchId?: string;
  recipient: string;
  channel: NotificationChannel;
  subject?: string;
  message: string;
  status: 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';
  createdAt: string;
  sentAt?: string;
}

export interface WhatsAppContact {
  id: string;
  nombre: string;
  cargo: string;
  empresa: string;
  telefono?: string;
  numeroWhatsApp?: string;
  tipoAlerta?: 'TODAS' | 'CRÍTICAS' | 'ERRORES' | 'DIFERENCIAS' | 'CIERRE_Y_REPORTE';
  prioridadMinima?: AlertPriority;
  activo?: boolean;
  notificarAutomatico?: boolean;
}

export interface PackagingCodeMaster {
  id?: string;
  codigo: string;
  nombreEtiqueta: string;
  kilosNeto?: number;
  especieRecomendada?: string;
  descripcion?: string;
}

// ----------------------------------------------------------------------------
// 6. DOSSIER, DOCUMENTS & FOLDERS
// ----------------------------------------------------------------------------

export type DossierFileCategory =
  | 'INSTRUCTIVO'
  | 'PACKING_LIST'
  | 'REPORTE'
  | 'FOTO'
  | 'CONTROL_CALIDAD'
  | 'SAG_FITOSANITARIO'
  | 'TRANSPORTE'
  | 'AUDITORIA'
  | 'OTRO';

export interface DossierFile {
  id: string;
  nombre: string;
  categoria: DossierFileCategory;
  tamano: string;
  fechaSubida: string;
  subidoPor?: string;
  tipo: 'pdf' | 'excel' | 'image' | 'text' | 'zip';
  url?: string;
  dataBase64?: string;
  exportadora: string;
  numeroDespacho: string; // e.g. "D.0007" or "PENDIENTE"
  numeroInstructivo?: string;
  descripcion?: string;
  dispatchId?: string;
  clientId?: string;
  exporterId?: string;
  plantId?: string;
}

export type DocumentRecord = DossierFile;

export interface ExportadoraFolder {
  exportadora: string;
  carpetasDespacho: {
    numeroDespacho: string; // e.g. "D.0007" or "SIN_DESPACHO_HE-335"
    displayTitle: string;
    dispatchId?: string;
    status: DispatchStatus | 'Programado';
    archivos: DossierFile[];
  }[];
  archivosGenerales: DossierFile[];
}

// ----------------------------------------------------------------------------
// 7. PREPARED FOR FUTURE INTEGRATIONS (GPS & SENSITECH - FASE 3+)
// ----------------------------------------------------------------------------

export type TrackingSource = 'MANUAL' | 'GPS_PROVIDER' | 'API';

export interface TrackingEvent {
  id: string;
  dispatchId: string;
  transportId?: string;
  containerId?: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  locationName?: string;
  status: 'EN_ORIGEN' | 'EN_TRANSITO' | 'EN_PUERTO' | 'EMBARCADO' | 'DETENIDO';
  source: TrackingSource;
  metadata?: Record<string, any>;
}

export type TemperatureSource = 'MANUAL' | 'THERMOGRAPH' | 'SENSITECH' | 'API';

export interface TemperatureRecord {
  id: string;
  dispatchId: string;
  containerId?: string;
  deviceId: string;
  timestamp: string;
  temperature: number;
  setPoint?: number;
  location?: 'PUNTA' | 'ESPEJO' | 'CENTRO' | 'AMBIENTE';
  source: TemperatureSource;
  status: 'NORMAL' | 'ALERTA' | 'CRITICA';
  batteryLevel?: number;
}

// ----------------------------------------------------------------------------
// 6. PLANO DE ESTIBA INTERACTIVO & DISTRIBUCIÓN REEFER (FASE 7 + ACTUALIZACIÓN)
// “Representación gráfica y trazabilidad real de estiba en contenedor”
// ----------------------------------------------------------------------------

export type { PalletType } from './types/PalletType';
export type {
  StowageTemplate,
  StowageTemplatePalletType,
  ThermographPosition,
  FloorBoardConfiguration
} from './types/StowageTemplate';

export type StowageOrientation = 'PUNTA' | 'ESPEJO';
export type StowageOrientationMode = 'MIXTO' | 'SOLO_PUNTA' | 'SOLO_ESPEJO';
export type StowagePlanStatus = 'BORRADOR' | 'CONFIGURADO' | 'EN_CARGA' | 'FINALIZADO' | 'VALIDADO';
export type StowagePositionStatus = 'VACIA' | 'RESERVADA' | 'ASIGNADA' | 'CARGADA' | 'VALIDADA' | 'CON_ALERTA';
export type StowageThermographType = 'SENSITECH' | 'CONVENCIONAL';

export interface StowageThermograph {
  id: string;
  type: StowageThermographType;
  code: string; // e.g. ST-40918 or TG-00213. If not known: 'NO REGISTRADO'
  positionCode?: string; // e.g. 'P01' or 'P12'
  positionId?: string;
  serialNumber?: string;
  calibrated?: boolean;
  notes?: string;
}

export interface StowagePosition {
  id: string;
  stowagePlanId?: string;
  stowageTemplateId?: string;
  positionCode: string; // P01, P02, P03...
  palletTypeId?: string;
  row?: number; // 1 to 11
  column?: number; // 1 (left) or 2 (right)
  x: number; // relative x position in meters / coordinate
  y: number; // relative y position in meters / coordinate
  width: number; // physical meters: e.g. 1.00 or 1.20
  length: number; // physical meters: e.g. 1.20 or 1.00
  orientation: StowageOrientation; // PUNTA (vertical 1.0x1.2) or ESPEJO (horizontal 1.2x1.0)
  palletId?: string; // Physical Position -> Pallet (distinct entities!)
  palletFolio?: string;
  status: StowagePositionStatus;
  alertReason?: string;
  thermographId?: string;
  thermographType?: StowageThermographType;
  thermographCode?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export type { ContainerType, ContainerRestrictedZone } from './types/ContainerType';

export interface StowagePlan {
  id: string;
  dispatchId: string;
  containerId?: string;
  containerNumber?: string;
  name: string;
  version?: number;
  templateId?: string;
  templateVersion?: number;
  templateName?: string;
  containerTypeId?: string;
  containerType: string; // e.g. '40 HR' (12.03m x 2.35m) or '20 RF'
  length: number; // container length in meters (default 12.03)
  width: number; // container width in meters (default 2.35)
  usableLength?: number;
  usableWidth?: number;
  stowageTolerance?: number;
  palletWidth?: number; // 1.00 m
  palletLength?: number; // 1.20 m
  palletTypes?: import('./types/StowageTemplate').StowageTemplatePalletType[];
  orientationMode: StowageOrientationMode;
  status: StowagePlanStatus;
  positions: StowagePosition[];
  thermographs: StowageThermograph[];
  thermographPositions?: import('./types/StowageTemplate').ThermographPosition[];
  floorBoardConfiguration?: import('./types/StowageTemplate').FloorBoardConfiguration;
  restrictedZones?: import('./types/ContainerType').ContainerRestrictedZone[];
  cartonPisoPresente: boolean; // Amarillo visual de cartón de piso
  cartonPisoVerificado: boolean;
  cartonPisoObservacion?: string;
  // Elementos de Preparación del Contenedor (Cartón de Piso, Termógrafos)
  floorCardboard?: import('./types/ContainerPreparation').FloorCardboard;
  thermographItems?: import('./types/ContainerPreparation').ThermographItem[];
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
  validationNotes?: string;
}

export type {
  FloorCardboard,
  FloorCardboardStatus,
  FloorCardboardCoverage,
  FloorCardboardSector,
  ThermographItem,
  ThermographKind,
  ThermographLocationZone,
  ThermographStatus,
  ElementInstallationRecord,
  StowageLayerVisibility,
  ContainerPreparationSummary,
  ContainerPreparationAdminConfig
} from './types/ContainerPreparation';

export * from './types/GestionFrio';



