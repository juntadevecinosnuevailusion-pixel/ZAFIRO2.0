// ============================================================================
// ZAFIRO LOGISTIC & CARGO - AUDIT & EVENT SERVICE (FASE 2 & FASE 5)
// Standardizes audit logging and event tracking across operational steps
// ============================================================================

import { AuditLogEntry, DispatchEvent, DispatchEventType } from '../types';

let logCounter = 1000;

export class AuditService {
  private static instance: AuditService;

  private constructor() {}

  public static getInstance(): AuditService {
    if (!AuditService.instance) {
      AuditService.instance = new AuditService();
    }
    return AuditService.instance;
  }

  /**
   * Creates a standardized AuditLogEntry for operational records.
   */
  public createAuditLog(
    user: string,
    role: string,
    action: string,
    details?: string,
    metadata?: {
      entity?: string;
      entityId?: string;
      previousValue?: string;
      newValue?: string;
      reason?: string;
    }
  ): AuditLogEntry {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    logCounter += 1;
    return {
      id: `audit-${Date.now()}-${logCounter}`,
      timestamp: now,
      user: user || 'Operador en Terreno',
      role: role || 'PRESTADOR',
      action,
      details: details || action,
      entity: metadata?.entity || 'Dispatch',
      entityId: metadata?.entityId,
      previousValue: metadata?.previousValue,
      newValue: metadata?.newValue,
      reason: metadata?.reason
    };
  }

  /**
   * Universal log method for recording operational and OCR audit events.
   */
  public log(
    user: string,
    action: string,
    details: string,
    entity: string = 'Dispatch',
    entityId?: string,
    clientId?: string,
    exporterId?: string,
    plantId?: string,
    previousValue?: string,
    newValue?: string
  ): AuditLogEntry {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    logCounter += 1;
    return {
      id: `audit-${Date.now()}-${logCounter}`,
      timestamp: now,
      user: user || 'Operador en Terreno',
      role: 'OPERADOR',
      action,
      details,
      entity,
      entityId,
      clientId,
      exporterId,
      plantId,
      previousValue,
      newValue
    };
  }

  /**
   * Creates a formal DispatchEvent for timeline tracking.
   */
  public createDispatchEvent(
    dispatchId: string,
    type: DispatchEventType,
    description: string,
    user?: { id?: string; name?: string },
    metadata?: Record<string, any>
  ): DispatchEvent {
    logCounter += 1;
    return {
      id: `evt-${Date.now()}-${logCounter}`,
      dispatchId,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      type,
      userId: user?.id,
      userName: user?.name,
      description,
      metadata
    };
  }
}

export const auditService = AuditService.getInstance();
