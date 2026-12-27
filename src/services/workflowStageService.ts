// ============================================================================
// ZAFIRO 2.0 — MOTOR DE FLUJO OPERACIONAL EN 8 ETAPAS CONSECUTIVAS
// Consolidación de carga en terreno (patios, andenes y contenedores)
// ============================================================================

import {
  Dispatch,
  OperationStageId,
  StageExceptionRecord,
  StageMetadataRecord,
  StageProgressStatus,
  UserRole
} from '../types';

export interface StageDefinition {
  id: OperationStageId;
  order: number;
  code: string; // '01' .. '08'
  title: string;
  shortTitle: string;
  area: 'PATIO' | 'OFICINA_ANDEN' | 'ANDEN' | 'CONTENEDOR' | 'CIERRE';
  description: string;
}

export const OPERATION_STAGES: StageDefinition[] = [
  {
    id: '01-crear-operacion',
    order: 1,
    code: '01',
    title: 'Crear Operación',
    shortTitle: 'Crear Operación',
    area: 'OFICINA_ANDEN',
    description: 'Exportadora, planta de embalaje, tipo de consolidación y responsable.'
  },
  {
    id: '02-recepcion-contenedor',
    order: 2,
    code: '02',
    title: 'Recepción de Contenedor en Patio',
    shortTitle: 'Recepción Contenedor',
    area: 'PATIO',
    description: 'Transporte, inspección estructural en patio, limpieza, sello tapón y evidencias.'
  },
  {
    id: '03-instructivo',
    order: 3,
    code: '03',
    title: 'Asignación de Instructivo de Despacho',
    shortTitle: 'Instructivo',
    area: 'OFICINA_ANDEN',
    description: 'OCR adaptable de instructivo, folios solicitados y plantilla de estiba.'
  },
  {
    id: '04-recepcion-pallets',
    order: 4,
    code: '04',
    title: 'Recepción de Pallets en Andén',
    shortTitle: 'Recepción Pallets',
    area: 'ANDEN',
    description: 'OCR ventana Jumbo, validación vs instructivo, temperatura de pulpa y estado físico.'
  },
  {
    id: '05-carga-estiba',
    order: 5,
    code: '05',
    title: 'Carga y Posicionamiento en Contenedor',
    shortTitle: 'Carga y Estiba',
    area: 'CONTENEDOR',
    description: 'Asignación táctil de folios al interior del contenedor con trazabilidad.'
  },
  {
    id: '06-cierre-contenedor',
    order: 6,
    code: '06',
    title: 'Cierre del Contenedor',
    shortTitle: 'Cierre Contenedor',
    area: 'CIERRE',
    description: 'Sellos SAG y naviera, guía SII, evidencias fotográficas y hora de término.'
  },
  {
    id: '07-validacion-documental',
    order: 7,
    code: '07',
    title: 'Validación Documental',
    shortTitle: 'Validación',
    area: 'CIERRE',
    description: 'Checklist operacional y conciliación instructivo vs físico vs packing list.'
  },
  {
    id: '08-reporte-final',
    order: 8,
    code: '08',
    title: 'Reporte Final',
    shortTitle: 'Reporte Final',
    area: 'CIERRE',
    description: 'Comparativo integral pre-salida, PDF oficial, envío y expediente digital.'
  }
];

export const STAGE_SEQUENCE: OperationStageId[] = OPERATION_STAGES.map(s => s.id);

export interface StageValidationResult {
  stageId: OperationStageId;
  isComplete: boolean;
  status: StageProgressStatus;
  missingRequirements: string[];
  warnings: string[];
  progressPercent: number;
  hasAuthorizedException: boolean;
  exception?: StageExceptionRecord;
}

/**
 * Mapea IDs legados (del flujo anterior de 12 pasos) a las 8 etapas oficiales.
 */
export function normalizeLegacyStageId(rawStep?: string): OperationStageId {
  switch (rawStep) {
    case '01-crear-operacion':
      return '01-crear-operacion';
    case '02-recepcion-contenedor':
    case '02-transporte':
    case '05-contenedor':
    case '06-inicio':
      return '02-recepcion-contenedor';
    case '03-instructivo':
    case '01-instructivo':
      return '03-instructivo';
    case '04-recepcion-pallets':
    case '03-carga':
      return '04-recepcion-pallets';
    case '05-carga-estiba':
    case '07-ubicacion':
      return '05-carga-estiba';
    case '06-cierre-contenedor':
    case '08-cierre':
      return '06-cierre-contenedor';
    case '07-validacion-documental':
    case '09-validacion':
      return '07-validacion-documental';
    case '08-reporte-final':
    case '10-reporte':
    case '11-envio':
    case '12-archivo':
      return '08-reporte-final';
    default:
      return '01-crear-operacion';
  }
}

export function evaluateStage(dispatch: Dispatch, stageId: OperationStageId): StageValidationResult {
  const missing: string[] = [];
  const warnings: string[] = [];
  const existingException = dispatch.stageExceptions?.find(ex => ex.stageId === stageId)
    || dispatch.stageMetadata?.[stageId]?.exception;

  const palletsWithFolio = (dispatch.pallets || []).filter(p => p && p.folio && p.folio.trim() !== '');
  const requestedCount = (dispatch.requestedPallets || []).length;
  const targetPallets = dispatch.palletsCount || 20;

  let totalChecks = 1;
  let passedChecks = 0;

  switch (stageId) {
    case '01-crear-operacion': {
      totalChecks = 4;
      if (dispatch.exportadora?.trim()) passedChecks++; else missing.push('Exportadora asignada');
      if (dispatch.plantName?.trim() || dispatch.plantId) passedChecks++; else missing.push('Planta de embalaje seleccionada');
      if (dispatch.tipoDespacho?.trim()) passedChecks++; else missing.push('Tipo de operación (Marítimo/Terrestre/Aéreo)');
      if (dispatch.fechaProgramada || dispatch.scheduledDate) passedChecks++; else missing.push('Fecha programada de operación');
      if (!dispatch.responsable?.trim()) warnings.push('Se recomienda asignar un responsable titular de la operación.');
      break;
    }

    case '02-recepcion-contenedor': {
      totalChecks = 5;
      if (dispatch.numeroContenedor?.trim()) passedChecks++; else missing.push('Número de contenedor');
      if (dispatch.empresaTransporte?.trim()) passedChecks++; else missing.push('Empresa de transporte');
      if (dispatch.nombreConductor?.trim() && dispatch.patenteCamion?.trim()) passedChecks++; else missing.push('Conductor y patente del camión');
      if (dispatch.revisionContenedor?.numeroSelloTapon?.trim()) passedChecks++; else missing.push('N° de sello tapón en recepción de patio');
      if (dispatch.revisionContenedor?.horaIngreso?.trim() || dispatch.inicioDespacho?.horaInicio?.trim()) passedChecks++; else missing.push('Hora de ingreso / apertura en patio');
      if (dispatch.revisionContenedor?.unidadPresentaDanos) warnings.push('El contenedor presenta observaciones de daños estructurales.');
      if (dispatch.revisionContenedor?.ctnPresentaMalOlor || dispatch.inicioDespacho?.ctnPresentaMalOlor) warnings.push('Se reportó mal olor en el interior del contenedor.');
      if (!dispatch.revisionContenedor?.fotoFrenteCamionUrl || !dispatch.revisionContenedor?.fotoSelloTaponUrl) {
        warnings.push('Faltan fotografías recomendadas de recepción en patio (frente camión / sello tapón).');
      }
      break;
    }

    case '03-instructivo': {
      totalChecks = 4;
      if (dispatch.numeroInstructivo?.trim()) passedChecks++; else missing.push('Número de instructivo de despacho');
      if (dispatch.exportadora?.trim()) passedChecks++; else missing.push('Exportadora del instructivo');
      if (dispatch.puertoArribo?.trim() || dispatch.consignatario?.trim()) passedChecks++; else missing.push('Consignatario o puerto de destino');
      if ((dispatch.palletsCount || 0) > 0) passedChecks++; else missing.push('Cantidad estimada de pallets');
      if (!dispatch.documentoInstructivo?.nombre) warnings.push('Aún no se adjunta respaldo PDF/imagen del instructivo.');
      if (requestedCount === 0 && !dispatch.isCargaLibre) warnings.push('No hay folios solicitados cargados en el instructivo (modalidad abierta).');
      break;
    }

    case '04-recepcion-pallets': {
      totalChecks = 3;
      if (palletsWithFolio.length > 0) passedChecks++; else missing.push('Al menos 1 pallet recibido físicamente con folio confirmado');
      const duplicateCheck = new Set<string>();
      let hasDup = false;
      palletsWithFolio.forEach(p => {
        const key = p.folio.trim().toUpperCase();
        if (duplicateCheck.has(key)) hasDup = true;
        duplicateCheck.add(key);
      });
      if (!hasDup) passedChecks++; else missing.push('Existen folios duplicados en la recepción de andén');

      const pendingReview = palletsWithFolio.filter(p => p.needsReview);
      if (pendingReview.length === 0) passedChecks++; else missing.push(`${pendingReview.length} pallet(s) con datos OCR pendientes de confirmación`);

      if (palletsWithFolio.length < targetPallets) {
        warnings.push(`Recepción parcial: ${palletsWithFolio.length} de ${targetPallets} pallets declarados.`);
      }
      const damaged = palletsWithFolio.filter(p => p.estadoFisicoPallet === 'DANADO' || p.estadoFisicoPallet === 'RECHAZADO');
      if (damaged.length > 0) {
        warnings.push(`${damaged.length} pallet(s) con estado físico DAÑADO o RECHAZADO.`);
      }
      break;
    }

    case '05-carga-estiba': {
      totalChecks = 3;
      const planPositions = dispatch.stowagePlan?.positions || [];
      const positionedInPlan = planPositions.filter(p => p.palletFolio && p.palletFolio.trim() !== '');
      const positionedInPallets = palletsWithFolio.filter(p => p.posicion || p.stowagePositionCode);
      const effectivePositioned = Math.max(positionedInPlan.length, positionedInPallets.length);

      if (effectivePositioned > 0) passedChecks++; else missing.push('Asignar pallets a posiciones dentro del contenedor');

      // Verificar duplicados en el plano
      const posFolios = new Set<string>();
      let hasPlanDup = false;
      positionedInPlan.forEach(pos => {
        const f = pos.palletFolio!.trim().toUpperCase();
        if (posFolios.has(f)) hasPlanDup = true;
        posFolios.add(f);
      });
      if (!hasPlanDup) passedChecks++; else missing.push('Folio duplicado en el plano de estiba del contenedor');

      if (palletsWithFolio.length === 0 || effectivePositioned >= palletsWithFolio.length) {
        passedChecks++;
      } else {
        missing.push(`Faltan ${palletsWithFolio.length - effectivePositioned} pallet(s) recibidos por ubicar en el contenedor`);
      }

      if (!dispatch.stowagePlan) {
        warnings.push('Se recomienda confirmar la plantilla de estiba física del contenedor.');
      }
      break;
    }

    case '06-cierre-contenedor': {
      totalChecks = 3;
      if (dispatch.cierrePuertas?.selloSAG?.trim()) passedChecks++; else missing.push('N° de Sello SAG obligatorio');
      if (dispatch.cierrePuertas?.selloNaviera?.trim()) passedChecks++; else missing.push('N° de Sello Naviera obligatorio');
      if (dispatch.cierrePuertas?.horaTermino?.trim()) passedChecks++; else missing.push('Hora de término / cierre de puertas');
      if (!dispatch.cierrePuertas?.fotoSelloSAGUrl) warnings.push('Falta fotografía de respaldo del Sello SAG.');
      if (!dispatch.cierrePuertas?.guiaDespacho && !dispatch.guiaSII && !dispatch.guiaDespacho) {
        warnings.push('Guía de despacho SII aún no ingresada.');
      }
      break;
    }

    case '07-validacion-documental': {
      totalChecks = 2;
      if (dispatch.finalValidationCompleted || dispatch.status === 'Validado' || dispatch.status === 'Cerrado') {
        passedChecks += 2;
      } else {
        if (dispatch.packingListComparison || dispatch.reconciliation) passedChecks++;
        missing.push('Confirmación formal de validación documental pre-salida');
      }
      if (dispatch.packingListComparison?.discrepancias && dispatch.packingListComparison.discrepancias.length > 0) {
        warnings.push(`Existen ${dispatch.packingListComparison.discrepancias.length} discrepancia(s) contra Packing List.`);
      }
      break;
    }

    case '08-reporte-final': {
      totalChecks = 1;
      if (dispatch.reportGeneratedAt || dispatch.status === 'Cerrado') {
        passedChecks = 1;
      } else {
        missing.push('Generar o emitir Reporte Final de consolidación');
      }
      break;
    }
  }

  const isComplete = missing.length === 0;
  const hasAuthorizedException = Boolean(existingException);
  const progressPercent = Math.round((passedChecks / Math.max(1, totalChecks)) * 100);

  let status: StageProgressStatus = 'PENDIENTE';
  if (isComplete) {
    status = 'COMPLETADA';
  } else if (hasAuthorizedException) {
    status = 'EXCEPCION_AUTORIZADA';
  } else if (passedChecks > 0) {
    status = 'EN_PROGRESO';
  }

  return {
    stageId,
    isComplete,
    status,
    missingRequirements: missing,
    warnings,
    progressPercent,
    hasAuthorizedException,
    exception: existingException
  };
}

export function evaluateAllStages(dispatch: Dispatch): Record<OperationStageId, StageValidationResult> {
  const result = {} as Record<OperationStageId, StageValidationResult>;
  for (const stage of OPERATION_STAGES) {
    result[stage.id] = evaluateStage(dispatch, stage.id);
  }
  return result;
}

/**
 * Determina si el operador puede acceder/avanzar a targetStageId.
 * No permite avanzar si alguna etapa anterior tiene requisitos obligatorios pendientes,
 * salvo que dicha etapa cuente con una excepción autorizada y auditada.
 */
export function canAccessStage(
  dispatch: Dispatch,
  targetStageId: OperationStageId
): {
  allowed: boolean;
  blockingStage?: StageDefinition;
  blockingRequirements: string[];
} {
  const targetIndex = STAGE_SEQUENCE.indexOf(targetStageId);
  if (targetIndex <= 0) {
    return { allowed: true, blockingRequirements: [] };
  }

  for (let i = 0; i < targetIndex; i++) {
    const prevStageId = STAGE_SEQUENCE[i];
    const evalPrev = evaluateStage(dispatch, prevStageId);
    if (!evalPrev.isComplete && !evalPrev.hasAuthorizedException) {
      return {
        allowed: false,
        blockingStage: OPERATION_STAGES[i],
        blockingRequirements: evalPrev.missingRequirements
      };
    }
  }

  return { allowed: true, blockingRequirements: [] };
}

/**
 * Construye una actualización de metadatos de etapa (responsable, fecha/hora, estado)
 * para ser fusionada automáticamente en cada guardado.
 */
export function buildStageMetadataUpdate(
  dispatch: Dispatch,
  stageId: OperationStageId,
  userName: string,
  exception?: StageExceptionRecord
): Partial<Dispatch> {
  const now = new Date().toISOString();
  const evalResult = evaluateStage(dispatch, stageId);
  const existingMeta = dispatch.stageMetadata?.[stageId];

  const nextStatus: StageProgressStatus = exception
    ? 'EXCEPCION_AUTORIZADA'
    : evalResult.status;

  const updatedRecord: StageMetadataRecord = {
    stageId,
    status: nextStatus,
    updatedAt: now,
    updatedBy: userName,
    completedAt: nextStatus === 'COMPLETADA' ? (existingMeta?.completedAt || now) : existingMeta?.completedAt,
    completedBy: nextStatus === 'COMPLETADA' ? (existingMeta?.completedBy || userName) : existingMeta?.completedBy,
    exception: exception || existingMeta?.exception
  };

  const nextExceptions = exception
    ? [
        ...(dispatch.stageExceptions || []).filter(e => e.stageId !== stageId),
        exception
      ]
    : dispatch.stageExceptions;

  return {
    currentStageId: stageId,
    updatedAt: now,
    stageMetadata: {
      ...(dispatch.stageMetadata || {}),
      [stageId]: updatedRecord
    },
    ...(nextExceptions ? { stageExceptions: nextExceptions } : {})
  };
}

export function createAuthorizedStageException(
  stageId: OperationStageId,
  reason: string,
  authorizedBy: string,
  authorizedRole: UserRole,
  bypassedRequirements: string[]
): StageExceptionRecord {
  return {
    stageId,
    reason: reason.trim(),
    authorizedBy,
    authorizedRole,
    authorizedAt: new Date().toISOString(),
    bypassedRequirements
  };
}
