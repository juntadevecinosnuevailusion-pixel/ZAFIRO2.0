// ============================================================================
// ZAFIRO LOGISTIC & CARGO - ALERT BUSINESS SERVICE (FASE 2)
// Encapsulates all operational rules for detecting errors and alert resolution
// ============================================================================

import { AlertItem, AlertPriority, AlertType, Dispatch, PalletRecord } from '../types';
import { alertRepository } from '../repositories';

export class AlertService {
  private static instance: AlertService;

  private constructor() {}

  public static getInstance(): AlertService {
    if (!AlertService.instance) {
      AlertService.instance = new AlertService();
    }
    return AlertService.instance;
  }

  /**
   * Generates a standardized alert item.
   */
  public createAlertItem(params: {
    dispatchId: string;
    correlativo: string;
    description: string;
    type?: AlertType;
    priority?: AlertPriority;
    palletId?: string;
    folio?: string;
    numeroInstructivo?: string;
    numeroContenedor?: string;
    user?: string;
    clientId?: string;
    exporterId?: string;
    plantId?: string;
  }): AlertItem {
    const now = new Date();
    const fecha = now.toISOString().split('T')[0];
    const hora = now.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

    return {
      id: `alt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      dispatchId: params.dispatchId,
      correlativo: params.correlativo,
      description: params.description,
      type: params.type || 'ALERTA',
      priority: params.priority || 'ADVERTENCIA',
      palletId: params.palletId,
      folio: params.folio,
      numeroInstructivo: params.numeroInstructivo,
      numeroContenedor: params.numeroContenedor,
      user: params.user || 'Sistema ZAFIRO',
      clientId: params.clientId,
      exporterId: params.exporterId,
      plantId: params.plantId,
      fecha,
      hora,
      createdAt: now.toISOString(),
      status: 'Pendiente'
    };
  }

  /**
   * Checks if a folio is already registered in another dispatch or within the same dispatch.
   */
  public checkForDuplicateFolio(
    folio: string,
    currentDispatchId: string,
    allDispatches: Dispatch[],
    currentPallets: PalletRecord[]
  ): { isDuplicate: boolean; source?: string; dispatchCorrelativo?: string } {
    if (!folio || !folio.trim()) {
      return { isDuplicate: false };
    }

    const cleanFolio = folio.trim();

    // Check duplicate in the current dispatch (multiple slots with the same folio)
    const countInCurrent = currentPallets.filter(p => p.folio && p.folio.trim() === cleanFolio).length;
    if (countInCurrent > 1) {
      return {
        isDuplicate: true,
        source: 'MISMO_DESPACHO'
      };
    }

    // Check across previous dispatches
    for (const d of allDispatches) {
      if (d.id === currentDispatchId) continue;
      const match = (d.pallets || []).find(p => p.folio && p.folio.trim() === cleanFolio);
      if (match) {
        return {
          isDuplicate: true,
          source: 'OTRO_DESPACHO',
          dispatchCorrelativo: d.correlativo
        };
      }
    }

    return { isDuplicate: false };
  }

  /**
   * Resolves an alert with a reason and saves it via the repository.
   */
  public async resolveAlert(alertId: string, reason: string): Promise<AlertItem> {
    return alertRepository.resolve(alertId, reason);
  }
}

export const alertService = AlertService.getInstance();
