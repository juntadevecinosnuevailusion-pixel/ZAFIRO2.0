// ============================================================================
// ZAFIRO LOGISTIC & CARGO - DISPATCH DOMAIN SERVICE (FASE 2)
// Handles business logic for dispatches, pallets, validation and reconciliation
// ============================================================================

import {
  Dispatch,
  DispatchStatus,
  DispatchType,
  PalletRecord,
  ReconciliationResult,
  UserAccount
} from '../types';
import { dispatchRepository } from '../repositories';
import { auditService } from './auditService';

export class DispatchService {
  private static instance: DispatchService;

  private constructor() {}

  public static getInstance(): DispatchService {
    if (!DispatchService.instance) {
      DispatchService.instance = new DispatchService();
    }
    return DispatchService.instance;
  }

  /**
   * Generates the next sequential visible dispatch number (e.g. "D.0008").
   */
  public generateNextCorrelativo(existingDispatches: Dispatch[]): string {
    let maxNum = 0;
    for (const d of existingDispatches) {
      if (d.correlativo && d.correlativo.startsWith('D.')) {
        const numPart = parseInt(d.correlativo.replace('D.', ''), 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }
    const nextNum = maxNum + 1;
    return `D.${String(nextNum).padStart(4, '0')}`;
  }

  /**
   * Generates the initial empty pallet slots for a container (default 20 slots).
   */
  public createInitialPalletSlots(count = 20, defaultEspecie = 'CEREZAS'): PalletRecord[] {
    return Array.from({ length: count }, (_, i) => {
      const slotNum = i + 1;
      const posicion: 'PUNTA' | 'ESPEJO' = slotNum <= count / 2 ? 'PUNTA' : 'ESPEJO';
      return {
        id: `plt-new-${slotNum}-${Date.now()}`,
        slotNumber: slotNum,
        folio: '',
        especie: defaultEspecie,
        variedad: '',
        calibre: '',
        color: '',
        codigoEmbalaje: '',
        nombreEtiqueta: '',
        cajas: 0,
        temperatura: 0,
        posicion,
        physicallyScanned: false,
        clientAssigned: false
      };
    });
  }

  /**
   * Factory method to build a complete new Dispatch domain object.
   */
  public buildNewDispatch(
    params: {
      numeroInstructivo: string;
      exportadora: string;
      consignatario?: string;
      nave?: string;
      naviera?: string;
      puertoZarpe?: string;
      puertoArribo?: string;
      tipoDespacho?: DispatchType;
      palletsCount?: number;
      temporada?: string;
      scheduledDate?: string;
      scheduledTime?: string;
    },
    existingDispatches: Dispatch[],
    creator?: UserAccount | null
  ): Dispatch {
    const correlativo = this.generateNextCorrelativo(existingDispatches);
    const id = `dsp-${Date.now()}`;
    const instructivo = params.numeroInstructivo || `HE-${Math.floor(330 + Math.random() * 50)}`;
    const containerPlaceholder = `HLBU${Math.floor(100000 + Math.random() * 899999)}-${Math.floor(Math.random() * 9)}`;
    const palletsCount = params.palletsCount || 20;
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const initialAudit = auditService.createAuditLog(
      creator ? `${creator.nombreCompleto} (${creator.empresa})` : 'Operador de Despacho',
      creator ? creator.role : 'PRESTADOR',
      'Creación de Despacho',
      `Despacho ${correlativo} creado con instructivo ${instructivo}`,
      { entity: 'Dispatch', entityId: id, newValue: correlativo }
    );

    return {
      id,
      correlativo,
      registrationName: `${correlativo}-${instructivo}-${containerPlaceholder}`,
      status: 'Programado' as DispatchStatus,
      scheduledDate: params.scheduledDate || new Date().toISOString().split('T')[0],
      scheduledTime: params.scheduledTime || '09:00',
      palletsCount,
      totalBoxes: 0,
      responsable: creator?.nombreCompleto || 'Cristian Araya (HE Servicios)',
      empresaControl: 'HE SERVICIOS',
      temporada: params.temporada || 'TEMPORADA DE CEREZAS 2025-2026',
      observaciones: '',

      numeroInstructivo: instructivo,
      tipoDespacho: params.tipoDespacho || 'MARÍTIMO',
      exportadora: params.exportadora || 'Exportadora San Francisco S.A.',
      consignatario: params.consignatario || 'IMPORTADOR INTERNACIONAL',
      nave: params.nave || '',
      naviera: params.naviera || '',
      puertoZarpe: params.puertoZarpe || 'SAN ANTONIO, CHILE',
      puertoArribo: params.puertoArribo || 'SHANGHAI, CHINA',

      pallets: this.createInitialPalletSlots(palletsCount),
      auditLogs: [initialAudit],
      auditTrail: [initialAudit]
    };
  }

  /**
   * Updates an existing dispatch and attaches an automatic audit trail entry.
   */
  public async updateDispatchWithAudit(
    dispatchId: string,
    updates: Partial<Dispatch>,
    currentUser?: UserAccount | null,
    auditAction?: string,
    auditDetails?: string
  ): Promise<Dispatch> {
    const existing = await dispatchRepository.getById(dispatchId);
    if (!existing) {
      throw new Error(`[DispatchService] Dispatch "${dispatchId}" not found`);
    }

    const updatedLogs = [...(existing.auditLogs || [])];
    if (auditAction) {
      const newAudit = auditService.createAuditLog(
        currentUser ? `${currentUser.nombreCompleto} (${currentUser.empresa})` : 'Operador de Despacho',
        currentUser ? currentUser.role : 'PRESTADOR',
        auditAction,
        auditDetails || 'Modificación registrada',
        { entity: 'Dispatch', entityId: dispatchId }
      );
      updatedLogs.push(newAudit);
    }

    return dispatchRepository.update(dispatchId, {
      ...updates,
      auditLogs: updatedLogs,
      auditTrail: updatedLogs
    });
  }

  /**
   * Computes temperature and box statistics for loaded pallets.
   */
  public computePalletStatistics(pallets: PalletRecord[] = []): {
    totalBoxes: number;
    avgTemp: number;
    minTemp: number;
    maxTemp: number;
    scannedCount: number;
  } {
    let totalBoxes = 0;
    const validTemps: number[] = [];
    let scannedCount = 0;

    for (const p of pallets) {
      if (p.cajas) totalBoxes += p.cajas;
      if (typeof p.temperatura === 'number' && p.temperatura > 0) {
        validTemps.push(p.temperatura);
      }
      if (p.folio && p.folio.trim() !== '') {
        scannedCount++;
      }
    }

    const avgTemp = validTemps.length > 0
      ? Number((validTemps.reduce((a, b) => a + b, 0) / validTemps.length).toFixed(1))
      : 0;
    const minTemp = validTemps.length > 0 ? Math.min(...validTemps) : 0;
    const maxTemp = validTemps.length > 0 ? Math.max(...validTemps) : 0;

    return { totalBoxes, avgTemp, minTemp, maxTemp, scannedCount };
  }

  /**
   * Reconciles physically registered pallets with expected Packing List folios.
   */
  public reconcilePackingList(
    registeredPallets: PalletRecord[],
    packingListFolios: { folio: string; cajas: number }[]
  ): ReconciliationResult {
    const registeredFolios = registeredPallets
      .map(p => (p.folio || '').trim())
      .filter(f => f.length > 0);

    const expectedFolios = packingListFolios
      .map(p => (p.folio || '').trim())
      .filter(f => f.length > 0);

    const matchingFolios: string[] = [];
    const missingInZafiro: string[] = [];
    const extraInZafiro: string[] = [];

    // Check which expected folios are present in registered pallets
    for (const exp of expectedFolios) {
      if (registeredFolios.includes(exp)) {
        if (!matchingFolios.includes(exp)) matchingFolios.push(exp);
      } else {
        if (!missingInZafiro.includes(exp)) missingInZafiro.push(exp);
      }
    }

    // Check which registered folios were not expected in packing list
    for (const reg of registeredFolios) {
      if (!expectedFolios.includes(reg)) {
        if (!extraInZafiro.includes(reg)) extraInZafiro.push(reg);
      }
    }

    const isReconciled = missingInZafiro.length === 0 && extraInZafiro.length === 0 && expectedFolios.length > 0;

    return {
      totalPackingList: expectedFolios.length,
      totalZafiro: registeredFolios.length,
      matchingFolios,
      missingInZafiro,
      extraInZafiro,
      isReconciled
    };
  }
}

export const dispatchService = DispatchService.getInstance();
