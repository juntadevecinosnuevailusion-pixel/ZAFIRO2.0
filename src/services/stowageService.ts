// ============================================================================
// ZAFIRO LOGISTIC & CARGO - STOWAGE PLAN SERVICE (FASE 7)
// “Plano de Estiba Interactivo, Modelado Físico y Trazabilidad en Contenedor”
// ============================================================================

import {
  Dispatch,
  PalletRecord,
  StowagePlan,
  StowagePosition,
  StowageOrientation,
  StowageOrientationMode,
  StowagePlanStatus,
  StowagePositionStatus,
  StowageThermograph,
  AuditLogEntry
} from '../types';
import { auditService } from './auditService';

let stowageIdCounter = 100;

export const stowageService = {
  /**
   * Generates or retrieves the Stowage Plan for a dispatch.
   * Standard 40' High Cube Reefer container:
   * Length: ~12.03 m, Width: ~2.35 m
   * Standard pallet: ~1.00 m (width) x ~1.20 m (length)
   * Capacity: 20 to 21 pallets depending on PUNTA/ESPEJO configuration.
   */
  createDefaultStowagePlan(dispatch: Dispatch): StowagePlan {
    const totalSlots = Math.max(dispatch.palletsCount || 20, (dispatch.pallets || []).length, 20);
    const containerNumber = dispatch.numeroContenedor || 'SIN-CTN';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const positions: StowagePosition[] = [];
    const pallets = dispatch.pallets || [];

    // Distribute positions in 2 columns (left = col 1, right = col 2)
    // Rows from 1 to 10/11
    let currentY = 0.06;
    const rowLengths: Record<number, number> = {};

    // First pass: resolve orientations and dimensions for each slot
    const slotsConfig: Array<{
      slotNum: number;
      code: string;
      row: number;
      col: number;
      existingPallet: any;
      orientation: StowageOrientation;
      width: number;
      length: number;
      status: StowagePositionStatus;
    }> = [];

    for (let i = 0; i < totalSlots; i++) {
      const slotNum = i + 1;
      const code = `P${slotNum < 10 ? '0' : ''}${slotNum}`;
      const row = Math.floor(i / 2) + 1;
      const col = (i % 2) + 1;

      // Check if pallet already exists at this slot
      const existingPallet = pallets.find(p => p.slotNumber === slotNum || p.folio === pallets[i]?.folio);
      
      const orientation: StowageOrientation = (existingPallet?.posicion as StowageOrientation) || 
        (row >= 8 ? 'ESPEJO' : 'PUNTA');

      const width = orientation === 'PUNTA' ? 1.00 : 1.20;
      const length = orientation === 'PUNTA' ? 1.20 : 1.00;

      let status: StowagePositionStatus = 'VACIA';
      if (existingPallet) {
        if (dispatch.finalValidationCompleted) {
          status = 'VALIDADA';
        } else if (existingPallet.physicallyScanned) {
          status = 'CARGADA';
        } else {
          status = 'ASIGNADA';
        }
      }

      rowLengths[row] = Math.max(rowLengths[row] || 0, length);

      slotsConfig.push({
        slotNum,
        code,
        row,
        col,
        existingPallet,
        orientation,
        width,
        length,
        status
      });
    }

    // Second pass: compute exact physical coordinates with wall snap and zero overlap
    const containerWidth = 2.35;
    const rowYCoords: Record<number, number> = {};
    let runningY = 0.06;
    const maxRow = Math.max(...Object.keys(rowLengths).map(Number));
    for (let r = 1; r <= maxRow; r++) {
      rowYCoords[r] = Number(runningY.toFixed(3));
      runningY += rowLengths[r] || 1.20;
    }

    slotsConfig.forEach(s => {
      const xPos = s.col === 1 ? 0.00 : Number(Math.max(0, containerWidth - s.width).toFixed(3));
      const yPos = rowYCoords[s.row] ?? Number((0.06 + (s.row - 1) * 1.20).toFixed(3));

      positions.push({
        id: `pos-${dispatch.id}-${s.code}`,
        stowagePlanId: `stowage-${dispatch.id}`,
        positionCode: s.code,
        row: s.row,
        column: s.col,
        x: xPos,
        y: yPos,
        width: s.width,
        length: s.length,
        orientation: s.orientation,
        palletId: s.existingPallet?.id,
        palletFolio: s.existingPallet?.folio,
        status: s.status,
        createdAt: now,
        updatedAt: now
      });
    });

    // Thermographs association
    const thermographs: StowageThermograph[] = [];
    
    // Sensitech / Front thermograph near motor (usually P01 or P02)
    if (dispatch.termografo1 && dispatch.termografo1.numero) {
      thermographs.push({
        id: `tg-${dispatch.id}-1`,
        type: 'SENSITECH',
        code: dispatch.termografo1.numero,
        positionCode: 'P01',
        notes: dispatch.termografo1.tipoSensor || 'Sensor de Punta (Próximo a Motor Evaporador)'
      });
      // Tag position P01
      const p01 = positions.find(p => p.positionCode === 'P01');
      if (p01) {
        p01.thermographId = `tg-${dispatch.id}-1`;
        p01.thermographType = 'SENSITECH';
        p01.thermographCode = dispatch.termografo1.numero;
      }
    } else {
      thermographs.push({
        id: `tg-${dispatch.id}-1`,
        type: 'SENSITECH',
        code: 'NO REGISTRADO',
        positionCode: 'P01',
        notes: 'Sensor de Punta pendiente de fijación'
      });
    }

    // Conventional / Rear thermograph (usually P12 or P14 or P20 near mirror/door)
    if (dispatch.termografo2 && dispatch.termografo2.numero) {
      const targetPos = totalSlots >= 14 ? 'P14' : 'P12';
      thermographs.push({
        id: `tg-${dispatch.id}-2`,
        type: 'CONVENCIONAL',
        code: dispatch.termografo2.numero,
        positionCode: targetPos,
        notes: dispatch.termografo2.tipoSensor || 'Sensor Espejo (Centro / Puerta)'
      });
      const pTarget = positions.find(p => p.positionCode === targetPos);
      if (pTarget) {
        pTarget.thermographId = `tg-${dispatch.id}-2`;
        pTarget.thermographType = 'CONVENCIONAL';
        pTarget.thermographCode = dispatch.termografo2.numero;
      }
    } else {
      thermographs.push({
        id: `tg-${dispatch.id}-2`,
        type: 'CONVENCIONAL',
        code: 'NO REGISTRADO',
        positionCode: totalSlots >= 14 ? 'P14' : 'P12',
        notes: 'Sensor convencional pendiente de fijación'
      });
    }

    // Determine overall orientation mode
    const hasPunta = positions.some(p => p.orientation === 'PUNTA');
    const hasEspejo = positions.some(p => p.orientation === 'ESPEJO');
    const orientationMode: StowageOrientationMode = hasPunta && hasEspejo ? 'MIXTO' : hasEspejo ? 'SOLO_ESPEJO' : 'SOLO_PUNTA';

    // Status of plan
    let planStatus: StowagePlanStatus = 'CONFIGURADO';
    if (dispatch.finalValidationCompleted) {
      planStatus = 'VALIDADO';
    } else if (positions.some(p => p.status === 'CARGADA')) {
      planStatus = 'EN_CARGA';
    } else if (positions.every(p => p.status === 'VACIA')) {
      planStatus = 'BORRADOR';
    }

    stowageIdCounter += 1;

    return {
      id: `stowage-${dispatch.id}`,
      dispatchId: dispatch.id,
      containerId: dispatch.revisionContenedor ? `ctn-${dispatch.id}` : undefined,
      containerNumber,
      name: `Plano Estiba ${dispatch.correlativo} (${containerNumber})`,
      containerType: '40 HR Reefer',
      length: 12.03,
      width: 2.35,
      palletWidth: 1.00,
      palletLength: 1.20,
      orientationMode,
      status: planStatus,
      positions,
      thermographs,
      cartonPisoPresente: true,
      cartonPisoVerificado: true,
      cartonPisoObservacion: 'Cartón de piso instalado y verificado sobre rejilla T-floor',
      createdAt: now,
      updatedAt: now,
      createdBy: dispatch.responsable || 'Supervisor Zafiro'
    };
  },

  /**
   * Assigns or moves a pallet to a specific position in the stowage plan.
   * If the pallet was previously in another position, moves it with full audit log.
   */
  assignPalletToPosition(
    plan: StowagePlan,
    targetPositionCode: string,
    pallet: PalletRecord,
    currentUser: string = 'Operador Terreno',
    reason?: string
  ): { updatedPlan: StowagePlan; auditLog: AuditLogEntry } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const targetPos = plan.positions.find(p => p.positionCode === targetPositionCode);

    if (!targetPos) {
      throw new Error(`Posición ${targetPositionCode} no encontrada en el plano de estiba.`);
    }

    // Check if pallet was previously placed elsewhere
    const prevPos = plan.positions.find(
      p => p.positionCode !== targetPositionCode && (p.palletId === pallet.id || (p.palletFolio && p.palletFolio === pallet.folio))
    );

    let previousLocationDesc = 'Ninguna (Nueva asignación)';
    if (prevPos) {
      previousLocationDesc = `Posición ${prevPos.positionCode}`;
      // Vacate previous position
      prevPos.palletId = undefined;
      prevPos.palletFolio = undefined;
      prevPos.status = 'VACIA';
      prevPos.alertReason = undefined;
      prevPos.updatedAt = now;
      prevPos.updatedBy = currentUser;
    }

    // Update target position
    const oldTargetFolio = targetPos.palletFolio;
    targetPos.palletId = pallet.id;
    targetPos.palletFolio = pallet.folio;
    targetPos.status = pallet.physicallyScanned ? 'CARGADA' : 'ASIGNADA';
    targetPos.alertReason = undefined;
    targetPos.updatedAt = now;
    targetPos.updatedBy = currentUser;

    // Recalculate plan status
    const allLoaded = plan.positions.filter(p => p.palletId).length >= plan.positions.length;
    if (plan.status !== 'VALIDADO') {
      plan.status = allLoaded ? 'FINALIZADO' : 'EN_CARGA';
    }
    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    const actionText = prevPos
      ? `Reubicación de Pallet en Estiba (${prevPos.positionCode} ➔ ${targetPositionCode})`
      : `Asignación de Pallet a Posición ${targetPositionCode}`;

    const detailsText = `Pallet #${pallet.slotNumber} (Folio ${pallet.folio}) asignado a ${targetPositionCode} con orientación ${targetPos.orientation}. Anterior: ${previousLocationDesc}. ${reason ? `Motivo: ${reason}` : ''}`;

    const audit = auditService.createAuditLog(
      currentUser,
      'PRESTADOR',
      actionText,
      detailsText,
      {
        entity: 'StowagePosition',
        entityId: targetPos.id,
        previousValue: prevPos ? prevPos.positionCode : (oldTargetFolio ? `Folio ${oldTargetFolio}` : 'VACIA'),
        newValue: `Pallet Folio ${pallet.folio}`,
        reason: reason || 'Ajuste de distribución física en contenedor'
      }
    );

    return { updatedPlan: { ...plan }, auditLog: audit };
  },

  /**
   * Frees a position in the stowage plan.
   */
  removePalletFromPosition(
    plan: StowagePlan,
    positionCode: string,
    currentUser: string = 'Operador Terreno',
    reason?: string
  ): { updatedPlan: StowagePlan; auditLog: AuditLogEntry } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const pos = plan.positions.find(p => p.positionCode === positionCode);

    if (!pos) {
      throw new Error(`Posición ${positionCode} no encontrada.`);
    }

    const previousFolio = pos.palletFolio || pos.palletId || 'Desconocido';
    pos.palletId = undefined;
    pos.palletFolio = undefined;
    pos.status = 'VACIA';
    pos.alertReason = undefined;
    pos.updatedAt = now;
    pos.updatedBy = currentUser;

    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    const audit = auditService.createAuditLog(
      currentUser,
      'PRESTADOR',
      `Liberación de Posición ${positionCode}`,
      `Se desvinculó el pallet Folio ${previousFolio} de la posición ${positionCode}. ${reason ? `Motivo: ${reason}` : ''}`,
      {
        entity: 'StowagePosition',
        entityId: pos.id,
        previousValue: `Pallet Folio ${previousFolio}`,
        newValue: 'VACIA',
        reason
      }
    );

    return { updatedPlan: { ...plan }, auditLog: audit };
  },

  /**
   * Toggles or changes orientation of a position (PUNTA <-> ESPEJO).
   * PUNTA: longitudinal (~1.00m width x ~1.20m length)
   * ESPEJO: transverse (~1.20m width x ~1.00m length)
   */
  updatePositionOrientation(
    plan: StowagePlan,
    positionCode: string,
    orientation: StowageOrientation,
    currentUser: string = 'Operador Terreno'
  ): { updatedPlan: StowagePlan; auditLog: AuditLogEntry } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const pos = plan.positions.find(p => p.positionCode === positionCode);

    if (!pos) {
      throw new Error(`Posición ${positionCode} no encontrada.`);
    }

    const prevOrientation = pos.orientation;
    pos.orientation = orientation;
    pos.width = orientation === 'PUNTA' ? 1.00 : 1.20;
    pos.length = orientation === 'PUNTA' ? 1.20 : 1.00;
    pos.updatedAt = now;
    pos.updatedBy = currentUser;

    // Recalculate orientationMode
    const hasPunta = plan.positions.some(p => p.orientation === 'PUNTA');
    const hasEspejo = plan.positions.some(p => p.orientation === 'ESPEJO');
    plan.orientationMode = hasPunta && hasEspejo ? 'MIXTO' : hasEspejo ? 'SOLO_ESPEJO' : 'SOLO_PUNTA';
    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    const audit = auditService.createAuditLog(
      currentUser,
      'PRESTADOR',
      `Cambio de Orientación en Posición ${positionCode}`,
      `Posición ${positionCode} modificada de ${prevOrientation} a ${orientation}. Medidas: ${pos.width}m x ${pos.length}m`,
      {
        entity: 'StowagePosition',
        entityId: pos.id,
        previousValue: prevOrientation,
        newValue: orientation,
        reason: 'Ajuste de distribución física en contenedor'
      }
    );

    return { updatedPlan: { ...plan }, auditLog: audit };
  },

  /**
   * Adds a new physical position to the container (e.g. 21st position).
   */
  addCustomPosition(
    plan: StowagePlan,
    orientation: StowageOrientation = 'ESPEJO',
    currentUser: string = 'Operador Terreno'
  ): { updatedPlan: StowagePlan; newPosition: StowagePosition } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const nextSlot = plan.positions.length + 1;
    const code = `P${nextSlot < 10 ? '0' : ''}${nextSlot}`;
    const row = Math.floor((nextSlot - 1) / 2) + 1;
    const col = ((nextSlot - 1) % 2) + 1;

    const newPos: StowagePosition = {
      id: `pos-${plan.dispatchId}-${code}-${Date.now()}`,
      stowagePlanId: plan.id,
      positionCode: code,
      row,
      column: col,
      x: col === 1 ? 0.2 : 1.25,
      y: (row - 1) * 1.15,
      width: orientation === 'PUNTA' ? 1.00 : 1.20,
      length: orientation === 'PUNTA' ? 1.20 : 1.00,
      orientation,
      status: 'VACIA',
      createdAt: now,
      updatedAt: now,
      createdBy: currentUser
    };

    plan.positions.push(newPos);
    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    // Recalculate mode
    const hasPunta = plan.positions.some(p => p.orientation === 'PUNTA');
    const hasEspejo = plan.positions.some(p => p.orientation === 'ESPEJO');
    plan.orientationMode = hasPunta && hasEspejo ? 'MIXTO' : hasEspejo ? 'SOLO_ESPEJO' : 'SOLO_PUNTA';

    return { updatedPlan: { ...plan }, newPosition: newPos };
  },

  /**
   * Removes an empty position from the plan.
   */
  removePosition(
    plan: StowagePlan,
    positionCode: string,
    currentUser: string = 'Operador Terreno'
  ): StowagePlan {
    const pos = plan.positions.find(p => p.positionCode === positionCode);
    if (!pos) return plan;

    if (pos.palletId || pos.palletFolio) {
      throw new Error(`No se puede eliminar la posición ${positionCode} porque tiene un pallet asignado.`);
    }

    plan.positions = plan.positions.filter(p => p.positionCode !== positionCode);
    plan.updatedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
    plan.updatedBy = currentUser;

    return { ...plan };
  },

  /**
   * Updates floor cardboard (Cartón de piso) status and notes.
   */
  updateCartonPiso(
    plan: StowagePlan,
    presente: boolean,
    verificado: boolean,
    observacion?: string,
    currentUser: string = 'Operador Terreno'
  ): { updatedPlan: StowagePlan; auditLog: AuditLogEntry } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    plan.cartonPisoPresente = presente;
    plan.cartonPisoVerificado = verificado;
    if (observacion !== undefined) plan.cartonPisoObservacion = observacion;
    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    const audit = auditService.createAuditLog(
      currentUser,
      'PRESTADOR',
      'Actualización Cartón de Piso',
      `Cartón de piso: ${presente ? 'PRESENTE' : 'NO PRESENTE'}, Verificado: ${verificado ? 'SÍ' : 'NO'}. Obs: ${observacion || 'Sin observaciones'}`,
      {
        entity: 'StowagePlan',
        entityId: plan.id,
        reason: 'Verificación de estándar fitosanitario y térmico'
      }
    );

    return { updatedPlan: { ...plan }, auditLog: audit };
  },

  /**
   * Links or updates a thermograph on the stowage plan.
   */
  updateThermograph(
    plan: StowagePlan,
    thermograph: StowageThermograph,
    currentUser: string = 'Operador Terreno'
  ): { updatedPlan: StowagePlan; auditLog: AuditLogEntry } {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const existingIndex = plan.thermographs.findIndex(t => t.id === thermograph.id || t.type === thermograph.type);

    if (existingIndex >= 0) {
      plan.thermographs[existingIndex] = { ...thermograph };
    } else {
      plan.thermographs.push({ ...thermograph });
    }

    // Also update position link if positionCode given
    if (thermograph.positionCode) {
      // Clear previous assignment for this thermograph
      plan.positions.forEach(p => {
        if (p.thermographId === thermograph.id) {
          p.thermographId = undefined;
          p.thermographType = undefined;
          p.thermographCode = undefined;
        }
      });

      const pos = plan.positions.find(p => p.positionCode === thermograph.positionCode);
      if (pos) {
        pos.thermographId = thermograph.id;
        pos.thermographType = thermograph.type;
        pos.thermographCode = thermograph.code;
      }
    }

    plan.updatedAt = now;
    plan.updatedBy = currentUser;

    const audit = auditService.createAuditLog(
      currentUser,
      'PRESTADOR',
      `Asignación de Termógrafo ${thermograph.type}`,
      `Termógrafo ${thermograph.type} (N° ${thermograph.code}) vinculado a posición ${thermograph.positionCode || 'Sin posición'}`,
      {
        entity: 'StowageThermograph',
        entityId: thermograph.id,
        newValue: `${thermograph.code} en ${thermograph.positionCode}`
      }
    );

    return { updatedPlan: { ...plan }, auditLog: audit };
  },

  /**
   * Performs real-time operational validation of the stowage plan against the dispatch:
   * - Unassigned positions
   * - Pallets missing from plan
   * - Duplicate assignments
   * - Species/Variety consistency
   * - Thermograph coverage
   */
  validateStowagePlan(plan: StowagePlan, dispatch: Dispatch): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    alertsCount: number;
    summary: {
      totalPositions: number;
      occupiedPositions: number;
      loadedPositions: number;
      validatedPositions: number;
      puntaCount: number;
      espejoCount: number;
      thermographsAssigned: number;
    };
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    const pallets = dispatch.pallets || [];
    const targetCount = dispatch.palletsCount || 20;

    const occupied = plan.positions.filter(p => p.palletId || p.palletFolio);
    const loaded = plan.positions.filter(p => p.status === 'CARGADA' || p.status === 'VALIDADA');
    const validated = plan.positions.filter(p => p.status === 'VALIDADA');

    const puntaCount = plan.positions.filter(p => p.orientation === 'PUNTA').length;
    const espejoCount = plan.positions.filter(p => p.orientation === 'ESPEJO').length;

    // Check duplicate folios in positions
    const foliosSeen = new Set<string>();
    plan.positions.forEach(p => {
      if (p.palletFolio) {
        const clean = p.palletFolio.trim().toUpperCase();
        if (foliosSeen.has(clean)) {
          errors.push(`Folio ${clean} duplicado en plano (asignado a más de una posición física).`);
          p.status = 'CON_ALERTA';
          p.alertReason = 'Folio duplicado en plano de estiba';
        } else {
          foliosSeen.add(clean);
        }
      }
    });

    // Check if pallets from dispatch are missing from plan
    pallets.forEach(plt => {
      if (plt.folio) {
        const inPlan = plan.positions.some(
          p => p.palletId === plt.id || (p.palletFolio && p.palletFolio.trim() === plt.folio.trim())
        );
        if (!inPlan) {
          warnings.push(`Pallet Folio ${plt.folio} (#${plt.slotNumber}) del despacho no ha sido posicionado en el plano.`);
        }
      }
    });

    // Check expected count vs occupied
    if (occupied.length < targetCount) {
      warnings.push(`Capacidad declarada (${targetCount} pallets) supera las posiciones ocupadas (${occupied.length}).`);
    }

    // Check thermographs
    const validTgs = plan.thermographs.filter(t => t.code && t.code !== 'NO REGISTRADO');
    if (validTgs.length === 0) {
      warnings.push('No hay termógrafos registrados en el plano de estiba.');
    }

    // Check carton de piso
    if (!plan.cartonPisoPresente) {
      warnings.push('El cartón de piso está marcado como NO PRESENTE.');
    }

    const summary = {
      totalPositions: plan.positions.length,
      occupiedPositions: occupied.length,
      loadedPositions: loaded.length,
      validatedPositions: validated.length,
      puntaCount,
      espejoCount,
      thermographsAssigned: validTgs.length
    };

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      alertsCount: errors.length + warnings.length,
      summary
    };
  },

  /**
   * Fast statistics retrieval.
   */
  getStowageStats(plan?: StowagePlan, dispatch?: Dispatch) {
    if (!plan) return null;
    const occupied = plan.positions.filter(p => p.palletId || p.palletFolio).length;
    const loaded = plan.positions.filter(p => p.status === 'CARGADA' || p.status === 'VALIDADA').length;
    const validated = plan.positions.filter(p => p.status === 'VALIDADA').length;
    const alerts = plan.positions.filter(p => p.status === 'CON_ALERTA').length;
    const target = dispatch?.palletsCount || plan.positions.length;

    return {
      total: plan.positions.length,
      occupied,
      loaded,
      validated,
      alerts,
      target,
      percentage: plan.positions.length > 0 ? Math.round((occupied / plan.positions.length) * 100) : 0,
      punta: plan.positions.filter(p => p.orientation === 'PUNTA').length,
      espejo: plan.positions.filter(p => p.orientation === 'ESPEJO').length,
      status: plan.status
    };
  }
};
