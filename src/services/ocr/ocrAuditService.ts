// ============================================================================
// ZAFIRO LOGISTIC & CARGO - OCR AUDIT & TRACEABILITY SERVICE (FASE 5)
// “Registro auditable e inmutable de operaciones de captura y corrección OCR”
// ============================================================================

import { AuditLogEntry, Dispatch } from '../../types';
import { auditService } from '../auditService';
import { OcrType, OcrAuditRecord } from './ocrTypes';

export const ocrAuditService = {
  /**
   * Records an audit log when OCR completes execution.
   */
  logOcrExecuted(
    dispatch: Dispatch,
    userName: string,
    ocrType: OcrType,
    detectedData: Record<string, any>,
    imageEvidenceUrl?: string
  ): AuditLogEntry {
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const details = `Lectura OCR [${ocrType}] ejecutada para ${dispatch?.correlativo || 'despacho'}. Campos detectados: ${Object.keys(
      detectedData
    ).filter(k => detectedData[k]).join(', ')}.`;

    return auditService.log(
      userName || 'Operador Terreno',
      `OCR_${ocrType}_EJECUTADO`,
      details,
      'DISPATCH',
      dispatch?.id || '',
      dispatch?.clientId,
      dispatch?.exporterId,
      dispatch?.plantId,
      undefined,
      JSON.stringify(detectedData)
    );
  },

  /**
   * Records confirmation of OCR data by operator.
   */
  logOcrConfirmed(
    dispatch: Dispatch,
    userName: string,
    ocrType: OcrType,
    confirmedData: Record<string, any>
  ): AuditLogEntry {
    const details = `Datos de OCR [${ocrType}] confirmados y validados por el operador en despacho ${dispatch?.correlativo || 'despacho'}.`;
    return auditService.log(
      userName || 'Operador Terreno',
      `OCR_${ocrType}_CONFIRMADO`,
      details,
      'DISPATCH',
      dispatch?.id || '',
      dispatch?.clientId,
      dispatch?.exporterId,
      dispatch?.plantId,
      undefined,
      JSON.stringify(confirmedData)
    );
  },

  /**
   * Records manual correction by operator (OCR detected X, operator corrected to Y).
   */
  logOcrCorrected(
    dispatch: Dispatch,
    userName: string,
    ocrType: OcrType,
    fieldName: string,
    ocrDetectedValue: any,
    operatorCorrectedValue: any
  ): AuditLogEntry {
    const details = `Corrección manual en campo "${fieldName}": OCR detectó "${ocrDetectedValue ?? 'vacío'}" y el usuario corrigió a "${operatorCorrectedValue}".`;

    return auditService.log(
      userName || 'Operador Terreno',
      `OCR_${ocrType}_CORREGIDO`,
      details,
      'DISPATCH',
      dispatch?.id || '',
      dispatch?.clientId,
      dispatch?.exporterId,
      dispatch?.plantId,
      String(ocrDetectedValue ?? ''),
      String(operatorCorrectedValue ?? '')
    );
  },

  /**
   * Records rejection of OCR scan by operator.
   */
  logOcrRejected(
    dispatch: Dispatch,
    userName: string,
    ocrType: OcrType,
    reason: string
  ): AuditLogEntry {
    const details = `Lectura OCR [${ocrType}] descartada o rechazada por el operador. Motivo: ${reason}`;
    return auditService.log(
      userName || 'Operador Terreno',
      `OCR_${ocrType}_RECHAZADO`,
      details,
      'DISPATCH',
      dispatch?.id || '',
      dispatch?.clientId,
      dispatch?.exporterId,
      dispatch?.plantId,
      undefined,
      reason
    );
  },

  /**
   * Records a Re-inspection of an existing folio.
   */
  logReinspection(
    dispatch: Dispatch,
    userName: string,
    folio: string,
    previousDispatchInfo: string,
    slotNumber: number
  ): AuditLogEntry {
    const details = `REINSPECCIÓN registrada para Folio ${folio} en slot ${slotNumber} (registrado anteriormente en ${previousDispatchInfo}).`;
    return auditService.log(
      userName || 'Operador Terreno',
      'PALLET_REINSPECCION_REGISTRADA',
      details,
      'DISPATCH',
      dispatch?.id || '',
      dispatch?.clientId,
      dispatch?.exporterId,
      dispatch?.plantId,
      previousDispatchInfo,
      `Slot ${slotNumber} - ${dispatch?.correlativo || ''}`
    );
  }
};
