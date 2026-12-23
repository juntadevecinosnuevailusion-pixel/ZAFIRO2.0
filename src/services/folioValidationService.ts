// ============================================================================
// ZAFIRO LOGISTIC & CARGO - FOLIO VALIDATION SERVICE
// “Logística y trazabilidad de fruta fresca”
//
// PRINCIPIO FUNDAMENTAL DEL DOMINIO:
// “ZAFIRO NO TIENE ACCESO AL INVENTARIO DE LA PLANTA”.
// ZAFIRO NO DEBE CONSULTAR NI SIMULAR el inventario físico de la planta.
// ZAFIRO no muestra "Pallets disponibles", "Stock disponible" ni "Folios en planta".
// ZAFIRO valida los folios informados por el cliente contra:
// 1. Su propio historial de solicitudes de despacho registradas en ZAFIRO.
// 2. Sus propios despachos anteriores ejecutados en ZAFIRO.
// 3. Los despachos actualmente en curso en ZAFIRO.
// 4. Duplicados dentro del mismo lote o carga actual.
// ============================================================================

import {
  Dispatch,
  RequestedPallet,
  RequestedPalletStatus,
  FolioHistoryEntry,
  FolioValidationItemResult,
  FolioBatchValidationSummary,
  FolioValidationSeverity,
  ServiceConfiguration,
  PalletRecord,
  FolioTraceabilityRecord
} from '../types';
import { storageService, STORAGE_KEYS } from './storage/storageService';

export interface FolioValidationContext {
  currentDispatchId?: string;
  clientId: string;
  exporterId?: string;
  plantId?: string;
  seasonCycleId?: string;
  allDispatches?: Dispatch[];
  config?: ServiceConfiguration | null;
  currentBatchFolios?: string[];
}

export class FolioValidationService {
  private static instance: FolioValidationService;

  private constructor() {}

  public static getInstance(): FolioValidationService {
    if (!FolioValidationService.instance) {
      FolioValidationService.instance = new FolioValidationService();
    }
    return FolioValidationService.instance;
  }

  /**
   * Normalizes a folio string: removes whitespace, invisible chars, and uppercase.
   */
  public normalizeFolio(folio: string | null | undefined): string {
    if (!folio) return '';
    return folio.trim().toUpperCase().replace(/[\s\t\r\n]+/g, '');
  }

  /**
   * Validates a single folio against ZAFIRO's historical database.
   */
  public async validateFolio(
    rawFolio: string,
    context: FolioValidationContext
  ): Promise<FolioValidationItemResult> {
    const folio = this.normalizeFolio(rawFolio);

    if (!folio) {
      return {
        folio: '',
        status: 'OBSERVADO',
        severity: 'ERROR',
        badgeLabel: '⚪ NO VÁLIDO',
        categoryName: 'FOLIO VACÍO O FORMATO INVÁLIDO',
        message: 'Folio vacío o formato no válido',
        canProceed: false,
        suggestedAction: 'Ingrese un número o código de folio válido'
      };
    }

    const {
      currentDispatchId,
      clientId,
      allDispatches = [],
      config,
      currentBatchFolios = []
    } = context;

    // 1. Check for duplicates in current batch (ESTADO 5: DUPLICADO DENTRO DEL ARCHIVO/CAPTURA ACTUAL)
    if (currentBatchFolios.length > 0) {
      const occurrences = currentBatchFolios.filter(f => this.normalizeFolio(f) === folio).length;
      if (occurrences > 1) {
        return {
          folio,
          status: 'DUPLICADO_CARGA_ACTUAL',
          severity: 'CRITICAL',
          badgeLabel: `🟣 ${folio} — DUPLICADO EN ESTA SOLICITUD`,
          categoryName: 'FOLIO DUPLICADO DENTRO DE ESTA SOLICITUD',
          message: `${folio} — DUPLICADO EN ESTA SOLICITUD (${occurrences} repeticiones detectadas)`,
          canProceed: false,
          details: { duplicateCount: occurrences },
          suggestedAction: 'Conserve una sola ocurrencia de este folio para evitar conflicto operacional'
        };
      }
    }

    // Load dispatches from storage if not provided
    const dispatchesToSearch: Dispatch[] =
      allDispatches.length > 0
        ? allDispatches
        : storageService.getItem<Dispatch[]>(STORAGE_KEYS.DISPATCHES, []);

    // Filter dispatches by multi-tenant client scope if configured
    const relevantDispatches = clientId
      ? dispatchesToSearch.filter(d => d && (!d.clientId || d.clientId === clientId))
      : dispatchesToSearch.filter(Boolean);

    // 2. Check if already dispatched in a closed/validated dispatch (ESTADO 4: FOLIO YA DESPACHADO)
    for (const d of relevantDispatches) {
      if (d.id === currentDispatchId) continue;

      const isDispatchedOrClosed =
        d.status === 'Cerrado' || d.status === 'Validado';

      // Check in physical pallets loaded
      const matchedPhysical = (d.pallets || []).find(
        p => p.folio && this.normalizeFolio(p.folio) === folio
      );

      // Check in requested pallets of that dispatch
      const matchedRequested = (d.requestedPallets || []).find(
        rp => rp.folio && this.normalizeFolio(rp.folio) === folio && (rp.status === 'DESPACHADO' || rp.status === 'CONFIRMADO')
      );

      if ((matchedPhysical || matchedRequested) && isDispatchedOrClosed) {
        const block = config?.blockAlreadyDispatchedFolio ?? false;
        const dispDate = d.fechaProgramada || d.reportGeneratedAt || d.scheduledDate || 'Fecha no informada';
        return {
          folio,
          status: 'YA_DESPACHADO',
          severity: block ? 'CRITICAL' : 'ERROR',
          badgeLabel: `🔴 YA DESPACHADO — ${d.correlativo || 'D.CERRADO'}`,
          categoryName: 'FOLIO YA DESPACHADO',
          message: `FOLIO YA DESPACHADO (Despacho: ${d.correlativo} • Fecha: ${dispDate} • Estado: ${d.status})`,
          canProceed: !block,
          details: {
            existingDispatchId: d.id,
            existingCorrelativo: d.correlativo,
            existingDate: dispDate,
            existingStatus: d.status,
            exporterName: d.exportadora,
            plantName: d.plantName || d.plantCode
          },
          suggestedAction: 'Verifique si se trata de un re-despacho legítimo o un error en la lista informada'
        };
      }
    }

    // 3. Check if currently in process in another active dispatch (ESTADO 3: FOLIO EN PROCESO DE DESPACHO)
    for (const d of relevantDispatches) {
      if (d.id === currentDispatchId) continue;

      const isInProcess =
        d.status === 'En proceso' ||
        d.status === 'Programado' ||
        d.status === 'En preparación' ||
        d.status === 'Con observaciones' ||
        d.status === 'Con alerta';

      const matchedPhysical = (d.pallets || []).find(
        p => p.folio && this.normalizeFolio(p.folio) === folio
      );

      const matchedRequested = (d.requestedPallets || []).find(
        rp => rp.folio && this.normalizeFolio(rp.folio) === folio && rp.status === 'EN_PROCESO'
      );

      if ((matchedPhysical || matchedRequested) && isInProcess) {
        const procDate = d.fechaProgramada || d.scheduledDate || 'En curso';
        return {
          folio,
          status: 'EN_PROCESO',
          severity: 'WARNING',
          badgeLabel: `🔵 EN PROCESO — ${d.correlativo || 'D.ACTIVO'}`,
          categoryName: 'FOLIO EN PROCESO DE DESPACHO',
          message: `FOLIO EN PROCESO DE DESPACHO (Despacho: ${d.correlativo} • Estado: ${d.status})`,
          canProceed: false,
          details: {
            existingDispatchId: d.id,
            existingCorrelativo: d.correlativo,
            existingDate: procDate,
            existingStatus: d.status,
            exporterName: d.exportadora,
            plantName: d.plantName
          },
          suggestedAction: 'Verifique con operaciones si el folio debe trasladarse a este despacho'
        };
      }
    }

    // 4. Check if registered in another request not yet in process (ESTADO 2: FOLIO YA SOLICITADO)
    for (const d of relevantDispatches) {
      if (d.id === currentDispatchId) continue;

      const matchedRequested = (d.requestedPallets || []).find(
        rp =>
          rp.folio &&
          this.normalizeFolio(rp.folio) === folio &&
          (rp.status === 'YA_SOLICITADO' || rp.status === 'NUEVO' || rp.status === 'CONFIRMADO')
      );

      if (matchedRequested) {
        const reqDate = d.fechaProgramada || d.scheduledDate || 'Pendiente';
        return {
          folio,
          status: 'YA_SOLICITADO',
          severity: 'WARNING',
          badgeLabel: `🟡 YA SOLICITADO — ${d.correlativo || 'S.PENDIENTE'}`,
          categoryName: 'FOLIO YA SOLICITADO',
          message: `FOLIO YA SOLICITADO (Solicitud: ${d.correlativo} • Estado: ${d.status})`,
          canProceed: true,
          details: {
            existingDispatchId: d.id,
            existingCorrelativo: d.correlativo,
            existingDate: reqDate,
            existingStatus: d.status,
            exporterName: d.exportadora,
            plantName: d.plantName
          },
          suggestedAction: 'Verifique si este folio reemplaza la solicitud anterior o si fue informado por error'
        };
      }
    }

    // 5. ESTADO 1: FOLIO NUEVO PARA ZAFIRO (Sin antecedentes en ZAFIRO)
    return {
      folio,
      status: 'NUEVO',
      severity: 'OK',
      badgeLabel: '🟢 NUEVO',
      categoryName: 'FOLIO NUEVO — SIN ANTECEDENTES EN ZAFIRO',
      message: 'FOLIO NUEVO — SIN ANTECEDENTES EN ZAFIRO',
      canProceed: true,
      suggestedAction: 'Listo para ser incorporado y solicitado'
    };
  }

  /**
   * Validates a batch of requested pallets.
   */
  public async validateBatch(
    items: Array<{ folio: string }>,
    context: FolioValidationContext
  ): Promise<FolioBatchValidationSummary> {
    const foliosList = items.map(i => this.normalizeFolio(i.folio)).filter(Boolean);
    const enrichedContext: FolioValidationContext = {
      ...context,
      currentBatchFolios: foliosList
    };

    const results: FolioValidationItemResult[] = [];

    for (const item of items) {
      const res = await this.validateFolio(item.folio, enrichedContext);
      results.push(res);
    }

    let nuevos = 0;
    let yaSolicitados = 0;
    let enProceso = 0;
    let yaDespachados = 0;
    let duplicadosEnCarga = 0;
    let hasErrors = false;
    let hasWarnings = false;

    for (const r of results) {
      if (r.status === 'NUEVO') nuevos++;
      else if (r.status === 'YA_SOLICITADO') yaSolicitados++;
      else if (r.status === 'EN_PROCESO') enProceso++;
      else if (r.status === 'YA_DESPACHADO') yaDespachados++;
      else if (r.status === 'DUPLICADO_CARGA_ACTUAL') duplicadosEnCarga++;

      if (r.severity === 'ERROR' || r.severity === 'CRITICAL') {
        hasErrors = true;
      }
      if (r.severity === 'WARNING') {
        hasWarnings = true;
      }
    }

    return {
      total: results.length,
      nuevos,
      yaSolicitados,
      enProceso,
      yaDespachados,
      duplicadosEnCarga,
      hasErrors,
      hasWarnings,
      items: results
    };
  }

  /**
   * Cleans duplicates preserving exactly ONE occurrence per folio,
   * and records an audit trail event.
   */
  public cleanupDuplicatesAndAudit<T extends string | Partial<RequestedPallet> | { folio: string; [key: string]: any }>(
    items: T[],
    optionsOrClientId?:
      | string
      | {
          clientId?: string;
          dispatchId?: string;
          dispatchCorrelativo?: string;
          reason?: string;
          user?: string;
        },
    legacyCorrelativo?: string,
    legacyUser?: string
  ): {
    cleanedList: T[];
    removedCount: number;
    affectedFolios: string[];
  } {
    const opts =
      typeof optionsOrClientId === 'object'
        ? optionsOrClientId
        : {
            clientId: optionsOrClientId,
            dispatchCorrelativo: legacyCorrelativo,
            user: legacyUser
          };

    const seen = new Set<string>();
    const cleanedList: T[] = [];
    const affectedFolios: string[] = [];
    let removedCount = 0;

    for (const item of items) {
      const rawFolio = typeof item === 'string' ? item : (item as any).folio;
      const norm = this.normalizeFolio(rawFolio);
      if (!norm) continue;

      if (seen.has(norm)) {
        removedCount++;
        if (!affectedFolios.includes(norm)) {
          affectedFolios.push(norm);
        }
      } else {
        seen.add(norm);
        cleanedList.push(item);
      }
    }

    if (removedCount > 0) {
      // Record in audit log in background
      this.recordFolioEvent({
        folio: affectedFolios.join(', '),
        clientId: opts.clientId || 'DEFAULT_CLIENT',
        eventType: 'CORRECCION_DUPLICADO',
        dispatchCorrelativo: opts.dispatchCorrelativo || 'SOLICITUD_ACTUAL',
        user: opts.user || 'Operador ZAFIRO',
        details:
          opts.reason ||
          `Depuración de duplicados: se eliminaron ${removedCount} repeticiones conservando 1 sola ocurrencia para los folios: ${affectedFolios.join(', ')}.`
      }).catch(e => console.warn('Error recording audit event:', e));
    }

    return {
      cleanedList,
      removedCount,
      affectedFolios
    };
  }

  /**
   * Retrieves full chronological traceability for any folio in ZAFIRO:
   * 1. Cuándo fue informado (fecha, origen, solicitud)
   * 2. En qué solicitud
   * 3. Cuándo fue escaneado (fecha/hora)
   * 4. En qué despacho
   * 5. Si fue cargado (posición, temperatura, termógrafo)
   * 6. Si fue validado
   * 7. Si fue despachado (fecha, sellos, hora término)
   */
  public async getCompleteFolioTraceability(
    rawFolio: string,
    allDispatches: Dispatch[] = [],
    clientId?: string
  ): Promise<FolioTraceabilityRecord> {
    const folio = this.normalizeFolio(rawFolio);
    const dispatches =
      allDispatches.length > 0
        ? allDispatches
        : storageService.getItem<Dispatch[]>(STORAGE_KEYS.DISPATCHES, []);

    const relevantDispatches = clientId
      ? dispatches.filter(d => d && (!d.clientId || d.clientId === clientId))
      : dispatches.filter(Boolean);

    const auditEvents = await this.getFolioHistory(folio, clientId);

    const record: FolioTraceabilityRecord = {
      folio,
      statusActual: 'NUEVO',
      badgeLabel: '🟢 NUEVO',
      categoryName: 'FOLIO NUEVO — SIN ANTECEDENTES EN ZAFIRO',
      informado: { informado: false },
      solicitud: { encontrado: false },
      escaneado: { escaneado: false },
      despacho: { encontrado: false },
      cargado: { cargado: false },
      validado: { validado: false },
      despachado: { despachado: false },
      auditEvents,
      despachosAsociados: []
    };

    if (!folio) return record;

    // Scan across all dispatches
    for (const d of relevantDispatches) {
      let isAssociatedWithDispatch = false;

      // Check requested pallets
      const req = (d.requestedPallets || []).find(
        r => r.folio && this.normalizeFolio(r.folio) === folio
      );

      if (req) {
        isAssociatedWithDispatch = true;
        if (!record.informado.informado) {
          record.informado = {
            informado: true,
            fecha: req.createdAt || d.fechaProgramada || d.scheduledDate || 'Fecha registrada',
            origen: req.origin,
            solicitudCorrelativo: d.correlativo,
            solicitudId: d.id,
            cliente: d.clientName,
            exportadora: d.exportadora,
            variedad: req.varietyName,
            calibre: req.caliber,
            cajas: req.boxes
          };
        }

        if (!record.solicitud.encontrado) {
          record.solicitud = {
            encontrado: true,
            solicitudCorrelativo: d.correlativo,
            solicitudId: d.id,
            fecha: d.fechaProgramada || d.scheduledDate,
            estado: d.status,
            cliente: d.clientName
          };
        }

        if (req.physicallyScanned) {
          record.escaneado = {
            escaneado: true,
            fecha: req.scannedAt || d.inicioDespacho?.horaInicio || 'Registrado en andén',
            hora: req.scannedAt ? new Date(req.scannedAt).toLocaleTimeString('es-CL') : undefined
          };
        }
      }

      // Check physical pallets loaded in container
      const phy = (d.pallets || []).find(
        p => p.folio && this.normalizeFolio(p.folio) === folio
      );

      if (phy) {
        isAssociatedWithDispatch = true;
        record.escaneado = {
          escaneado: true,
          fecha: d.inicioDespacho?.horaInicio || d.fechaProgramada || 'Escaneado en andén',
          confianzaOcr: 0.98,
          fotoUrl: phy.fotoPalletUrl
        };

        const slot = phy.slotNumber || 1;
        record.cargado = {
          cargado: true,
          posicion: slot,
          lado: slot % 2 === 1 ? 'IZQUIERDA' : 'DERECHA',
          fila: Math.ceil(slot / 2),
          orientacion: phy.posicion === 'ESPEJO' ? 'ESPEJO' : 'PUNTA',
          temperatura: phy.temperatura,
          termografo:
            d.termografo1?.folioAsociado === phy.folio
              ? d.termografo1.numero
              : d.termografo2?.folioAsociado === phy.folio
                ? d.termografo2.numero
                : undefined
        };
      }

      // If associated with this dispatch, record dispatch metadata
      if (isAssociatedWithDispatch) {
        record.despacho = {
          encontrado: true,
          despachoCorrelativo: d.correlativo,
          despachoId: d.id,
          fecha: d.fechaProgramada || d.scheduledDate || 'En curso',
          estado: d.status,
          exportadora: d.exportadora,
          planta: d.plantName || d.plantCode,
          contenedor: d.numeroContenedor || d.empresaTransporte || '',
          chofer: d.nombreConductor || '',
          patente: d.patenteCamion || ''
        };

        // Check if validated
        if (d.status === 'Validado' || d.status === 'Cerrado' || d.finalValidationCompleted) {
          record.validado = {
            validado: true,
            fecha: d.reportGeneratedAt || d.cierrePuertas?.horaTermino || 'Validado',
            observaciones: d.observaciones
          };
        }

        // Check if dispatched
        if (d.status === 'Cerrado' || d.cierrePuertas) {
          record.despachado = {
            despachado: true,
            fecha: d.cierrePuertas?.horaTermino || d.reportGeneratedAt || d.fechaProgramada,
            selloSAG: d.cierrePuertas?.selloSAG,
            selloNaviera: d.cierrePuertas?.selloNaviera,
            horaTermino: d.cierrePuertas?.horaTermino
          };
        }

        record.despachosAsociados.push({
          dispatchId: d.id,
          correlativo: d.correlativo,
          fecha: d.fechaProgramada || d.scheduledDate || 'Fecha no registrada',
          status: d.status,
          rol: phy ? 'Cargado en contenedor' : 'Informado en solicitud'
        });
      }
    }

    // Determine current status & badge
    if (record.despachado.despachado) {
      record.statusActual = 'YA_DESPACHADO';
      record.badgeLabel = `🔴 YA DESPACHADO — ${record.despacho.despachoCorrelativo || 'D.CERRADO'}`;
      record.categoryName = 'FOLIO YA DESPACHADO';
    } else if (record.despacho.estado === 'En proceso' || record.despacho.estado === 'Programado') {
      record.statusActual = 'EN_PROCESO';
      record.badgeLabel = `🔵 EN PROCESO — ${record.despacho.despachoCorrelativo || 'D.ACTIVO'}`;
      record.categoryName = 'FOLIO EN PROCESO DE DESPACHO';
    } else if (record.solicitud.encontrado) {
      record.statusActual = 'YA_SOLICITADO';
      record.badgeLabel = `🟡 YA SOLICITADO — ${record.solicitud.solicitudCorrelativo || 'S.PENDIENTE'}`;
      record.categoryName = 'FOLIO YA SOLICITADO';
    } else {
      record.statusActual = 'NUEVO';
      record.badgeLabel = '🟢 NUEVO';
      record.categoryName = 'FOLIO NUEVO — SIN ANTECEDENTES EN ZAFIRO';
    }

    return record;
  }

  /**
   * Reconciles the client-requested pallets against the physical pallets scanned/loaded during operations.
   */
  public reconcileRequestedVsPhysical(
    requested: RequestedPallet[] = [],
    physical: PalletRecord[] = []
  ) {
    const validPhysical = physical.filter(p => p.folio && p.folio.trim() !== '');
    const validRequested = requested.filter(r => r.folio && r.folio.trim() !== '');

    const requestedFolioMap = new Map<string, RequestedPallet>();
    validRequested.forEach(r => {
      requestedFolioMap.set(this.normalizeFolio(r.folio), r);
    });

    const physicalFolioMap = new Map<string, PalletRecord>();
    validPhysical.forEach(p => {
      physicalFolioMap.set(this.normalizeFolio(p.folio), p);
    });

    // 1. Check which requested pallets were scanned / loaded
    const matchedRequestedFolios: string[] = [];
    const missingRequestedFolios: string[] = [];

    validRequested.forEach(r => {
      const norm = this.normalizeFolio(r.folio);
      if (physicalFolioMap.has(norm)) {
        matchedRequestedFolios.push(norm);
      } else {
        missingRequestedFolios.push(norm);
      }
    });

    // 2. Check which physical pallets were NOT in the client's request (EXTRA / NO SOLICITADO)
    const extraPhysicalFolios: string[] = [];
    validPhysical.forEach(p => {
      const norm = this.normalizeFolio(p.folio);
      if (!requestedFolioMap.has(norm)) {
        extraPhysicalFolios.push(norm);
      }
    });

    const totalSolicitados = validRequested.length;
    const totalCargados = validPhysical.length;
    const totalMatched = matchedRequestedFolios.length;
    const pendientes = missingRequestedFolios.length;
    const extraCount = extraPhysicalFolios.length;

    const isFullyReconciled =
      totalSolicitados > 0 &&
      pendientes === 0 &&
      extraCount === 0 &&
      totalCargados === totalSolicitados;

    const isPartialDispatch = totalSolicitados > 0 && totalCargados < totalSolicitados;

    return {
      totalSolicitados,
      totalCargados,
      totalMatched,
      pendientes,
      extraCount,
      matchedRequestedFolios,
      missingRequestedFolios,
      extraPhysicalFolios,
      isFullyReconciled,
      isPartialDispatch
    };
  }

  /**
   * Records a history audit event for a folio in ZAFIRO.
   */
  public async recordFolioEvent(
    entry: Omit<FolioHistoryEntry, 'id' | 'timestamp'>
  ): Promise<FolioHistoryEntry> {
    const history = storageService.getItem<FolioHistoryEntry[]>(STORAGE_KEYS.FOLIO_HISTORY, []);
    const newEntry: FolioHistoryEntry = {
      ...entry,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString()
    };
    history.push(newEntry);
    storageService.setItem(STORAGE_KEYS.FOLIO_HISTORY, history);
    return newEntry;
  }

  /**
   * Retrieves the complete chronological audit history of a folio in ZAFIRO.
   */
  public async getFolioHistory(folio: string, clientId?: string): Promise<FolioHistoryEntry[]> {
    const history = storageService.getItem<FolioHistoryEntry[]>(STORAGE_KEYS.FOLIO_HISTORY, []);
    const normalized = this.normalizeFolio(folio);
    return history
      .filter(h => {
        const matchesFolio = this.normalizeFolio(h.folio) === normalized;
        const matchesClient = !clientId || h.clientId === clientId;
        return matchesFolio && matchesClient;
      })
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }
}

export const folioValidationService = FolioValidationService.getInstance();
