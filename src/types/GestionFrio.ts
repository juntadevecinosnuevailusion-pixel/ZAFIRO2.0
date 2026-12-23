/**
 * ZAFIRO — GESTIÓN DE FRÍO (FASE 1)
 * Tipos de datos centrales y contratos para el ciclo productivo en frigorífico frutícola.
 * Comparte usuarios, organizaciones, exportadoras, plantas, temporadas y folios con el módulo de Despacho.
 */

export type PalletColdStatus =
  | 'RECEPCIONADO'
  | 'EN_PREFRIO'
  | 'PREFRIO_COMPLETO'
  | 'EN_CAMARA'
  | 'EN_VALIDACION'
  | 'VALIDADO'
  | 'REPALETIZADO'
  | 'RESERVADO_DESPACHO'
  | 'DESPACHADO'
  | 'BLOQUEADO';

export type PalletValidationResult = 'APROBADO' | 'RECHAZADO' | 'CONDICIONAL' | 'PENDIENTE';

export type PalletClassification = 'COMPLETO_ESTANDAR' | 'PITUFO' | 'SALDO';

export type PhysicalCheckStatus = 'CONFORME' | 'NO_CONFORME' | 'PENDIENTE';

export type PhysicalCheckId =
  | 'zunchado'
  | 'cajas'
  | 'etiquetas'
  | 'ventana'
  | 'estructura'
  | 'presentacion';

export interface PhysicalCheckItem {
  id: PhysicalCheckId;
  titulo: string;
  descripcion: string;
  estado: PhysicalCheckStatus;
  motivoObservacion?: string;
  comentario?: string;
  fotografiaUrl?: string;
}

export interface PalletPhysicalChecks {
  zunchado: PhysicalCheckItem;
  cajas: PhysicalCheckItem;
  etiquetas: PhysicalCheckItem;
  ventana: PhysicalCheckItem;
  estructura: PhysicalCheckItem;
  presentacion: PhysicalCheckItem;
}

export interface ProductivePallet {
  id: string;
  folio: string; // Inmutable, único como string (preserva ceros a la izquierda)
  clientId: string;
  exporterId: string;
  plantId: string;
  seasonId?: string;
  speciesId?: string;
  speciesName: string;
  varietyId?: string;
  varietyName: string;
  producerCode?: string; // Código interno del productor (opcional)
  producerName: string;
  lote: string;
  fechaRecepcion: string;
  fechaProceso?: string;
  diaFruta?: number; // Días de fruta desde proceso o cosecha
  cajas: number; // total_cajas
  kilosNeto: number;
  kilosBruto?: number;
  codigoEmbalaje: string; // enva_codigo
  nombreEtiqueta: string;
  calibre: string;
  categoria: string; // e.g. "CAT 1", "PREMIUM"
  colorFruta?: string; // cate_nombre e.g. "DARK", "LIGHT"
  tipoPallet?: PalletClassification;
  temperaturaActual: number;
  status: PalletColdStatus;
  camaraId?: string;
  camaraNombre?: string;
  posicionCamara?: string; // e.g. "RACK-A-03-P2"
  sesionPrefrioId?: string;
  ultimaValidacionId?: string;
  estadoValidacion?: PalletValidationResult;
  motivoObservacionActual?: string;
  esObservado?: boolean;
  repaletizajeOrigenId?: string;
  repaletizajeDestinoId?: string;
  dispatchId?: string;
  dispatchCorrelativo?: string;
  observaciones?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PalletValidation {
  id: string;
  identificadorOperacion: string; // e.g. "VAL-2026-0012"
  folio: string;
  palletId: string;
  clientId: string;
  plantId: string;
  inspectorName: string;
  timestamp: string;
  controlesFisicos: PalletPhysicalChecks;
  temperaturaMedida: number; // Ingresada obligatoriamente por operador (sin valores ficticios)
  calibreVerificado: string;
  pesoMuestra?: number;
  cajasInspeccionadas: number;
  condicionFruta: 'OPTIMA' | 'BUENA' | 'REGULAR' | 'DEFICIENTE';
  etiquetadoCorrecto: boolean;
  conformidadCalidad?: boolean;
  aprobadoSAG?: boolean;
  verificacionSAG?: 'APROBADO_SAG' | 'OBSERVADO_SAG' | 'NO_APLICA';
  resultado: PalletValidationResult;
  justificacionCondicional?: string;
  autorizadoPor?: string;
  correccionRealizada?: string;
  esReinspeccion?: boolean;
  validacionPreviaId?: string;
  fotografias?: string[];
  observaciones?: string;
}

export type RepalletizationType = 'FUSION' | 'DIVISION' | 'REEMBALAJE' | 'CORRECCION_CALIDAD';

export interface RepalletizationRecord {
  id: string;
  codigoOperacion: string; // e.g. "REP-2026-001"
  clientId: string;
  plantId: string;
  fecha: string;
  responsable: string;
  tipo: RepalletizationType;
  foliosOrigen: string[];
  foliosGenerados: string[];
  cajasTotalesInvolucradas: number;
  motivo: string;
  observaciones?: string;
  createdAt: string;
}

export interface PrecoolMeasurement {
  hora: string;
  temperaturaPared: number;
  temperaturaPulpaPromedio: number;
  deltaT: number;
}

export type PrecoolTunnelState = 'CERRADO' | 'ABIERTO' | 'EN_PROCESO' | 'DETENIDO' | 'FINALIZADO';

export interface PrecoolPalletEntry {
  folio: string;
  palletId: string;
  exportadora: string;
  tipo: string; // 'Completo' | 'Saldo' | 'Pitufo'
  variedad: string;
  calibre: string;
  colorCategoria: string;
  codigoEmbalaje: string;
  nombreEmbalaje: string;
  cajas: number;
  csgProductor: string;
  productorNombre: string;
  fechaEmbalaje: string;
  temperaturaIngreso: number;
  temperaturaFinal?: number;
  horaIngreso: string;
  usuarioIngreso: string;
  dispositivoIngreso: string;
  esRetirado?: boolean;
  horaRetiro?: string;
  usuarioRetiro?: string;
  motivoRetiro?: string;
}

export type PrecoolMovementType =
  | 'APERTURA'
  | 'INCORPORACION'
  | 'RETIRO'
  | 'INICIO'
  | 'DETENCION'
  | 'REANUDACION'
  | 'TERMINO'
  | 'REAPERTURA_AUTORIZADA'
  | 'CAMBIO_TUNEL'
  | 'CORRECCION'
  | 'INCIDENCIA';

export interface PrecoolEventLogItem {
  id: string;
  tunelNumero: number;
  tunelNombre: string;
  codigoSesion: string;
  tipoMovimiento: PrecoolMovementType;
  folio?: string;
  clientId: string;
  plantId: string;
  seasonId?: string;
  usuario: string;
  fechaHoraServidor: string;
  dispositivo: string;
  motivo?: string;
  valorAnterior?: string;
  valorNuevo?: string;
  detalles: string;
}

export interface PrecoolClosingReportData {
  codigoSesion: string;
  tunelNombre: string;
  tunelNumero: number;
  planta: string;
  empresa: string;
  temporada: string;
  fechaApertura: string;
  fechaInicio: string;
  fechaTermino: string;
  duracionEnfriamientoFormateada: string;
  duracionDetenidoFormateada: string;
  duracionTotalCiclo: string;
  usuarioResponsable: string;
  cantidadPalletsProcesados: number;
  totalCajas: number;
  setpointObjetivo: number;
  temperaturaInicialPromedio: number;
  temperaturaFinalPromedio: number;
  resultadoCiclo: 'CONFORME' | 'CON_OBSERVACIONES';
  observaciones: string;
  mediciones: PrecoolMeasurement[];
  pallets: PrecoolPalletEntry[];
  generadoEn: string;
}

export interface PrecoolTunnelSession {
  id: string;
  codigoSesion: string; // e.g. "TUNEL-01-S23"
  tunelNumero: number; // 1, 2, 3, 4, 5
  tunelNombre: string; // "Túnel 1", "Túnel 2", ...
  capacidadMaxima: number; // 24 para Túneles 1-4, 20 para Túnel 5
  clientId: string;
  plantId: string;
  seasonId?: string;
  estado: PrecoolTunnelState;
  horaApertura?: string;
  usuarioApertura?: string;
  dispositivoApertura?: string;
  horaInicio?: string;
  usuarioInicio?: string;
  setpoint?: number; // SetPoint e.g. 0.0 °C
  tiempoObjetivoMinutos?: number; // e.g. 360 min
  temperaturaInicialPromedio: number;
  temperaturaActualPromedio: number;
  temperaturaObjetivo: number;
  horaDetencion?: string;
  motivoDetencion?: string;
  usuarioDetencion?: string;
  tiempoAcumuladoSegundos: number; // tiempo activo de enfriamiento
  tiempoDetenidoSegundos: number; // tiempo en pausa
  horaTerminoEstimada?: string;
  horaTerminoReal?: string;
  usuarioTermino?: string;
  observacionesTermino?: string;
  resultadoCiclo?: 'CONFORME' | 'CON_OBSERVACIONES';
  foliosCargados: string[];
  pallets: PrecoolPalletEntry[];
  cantidadPallets: number;
  operadorResponsable: string;
  mediciones: PrecoolMeasurement[];
  actaPdfData?: PrecoolClosingReportData;
  bitacora?: PrecoolEventLogItem[];
  createdAt: string;
}

export type PalletColdEventType =
  | 'RECEPCION'
  | 'INGRESO_PREFRIO'
  | 'SALIDA_PREFRIO'
  | 'TRASLADO_CAMARA'
  | 'VALIDACION_CALIDAD'
  | 'REPALETIZAJE'
  | 'RESERVA_DESPACHO'
  | 'LIBERACION_DESPACHO'
  | 'DESPACHO_CONFIRMADO'
  | 'BLOQUEO_OPERACIONAL'
  | 'BLOQUEO_SAG'
  | 'DESBLOQUEO'
  | 'AUDITORIA';

export interface PalletColdEvent {
  id: string;
  folio: string;
  palletId?: string;
  clientId: string;
  plantId: string;
  tipoEvento: PalletColdEventType;
  detalles: string;
  usuario: string;
  timestamp: string;
  referenciaId?: string;
}

export interface GestionFrioSummary {
  totalPalletsEnPlanta: number;
  palletsEnCamara: number;
  palletsEnPrefrio: number;
  palletsPendientesValidacion: number;
  palletsValidadosDisponibles: number;
  palletsReservadosDespacho: number;
  tunelesActivos: number;
  capacidadCamarasPct: number;
}

export interface TunnelConfig {
  id: string;
  nombre: string;
  capacidadPallets: number;
  tipo: 'CALIFORNIANO' | 'AIRE_FORZADO' | 'CONVENCIONAL';
}

export interface PlantPrecoolConfig {
  plantId: string;
  tuneles: TunnelConfig[];
}

export interface BlossomCascadeSelection {
  tipoSaldo: 'SALDO' | 'PITUFO' | 'COMPLETO';
  exportadora: string;
  codigoEmbalaje: string;
  protocoloDestino: 'CHINA' | 'USA' | 'EUROPA' | 'COREA' | 'GENERICO';
}

export interface BlossomValidationResult {
  admissible: boolean;
  reason: string;
  details: {
    ruleSaldo: { ok: boolean; message: string };
    ruleExportadora: { ok: boolean; message: string };
    ruleEmbalaje: { ok: boolean; message: string };
    ruleProtocolo: { ok: boolean; message: string };
  };
}

export type GestionFrioSubTab =
  | 'panel'
  | 'validacion'
  | 'objetados'
  | 'repaletizaje'
  | 'precool'
  | 'existencia'
  | 'historial';

