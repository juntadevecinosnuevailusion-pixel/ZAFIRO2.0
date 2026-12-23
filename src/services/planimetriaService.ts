// ============================================================================
// ZAFIRO — PLANIMETRY & COLD ROOM BUSINESS RULES & SERVICE LAYER
// ============================================================================

import { CameraElement, CameraMovement, PositionStatus } from '../types/planimetria';
import { ProductivePallet } from '../types/GestionFrio';

export interface ValidationResult {
  success: boolean;
  message?: string;
}

export class PlanimetriaService {
  /**
   * Checks globally if a pallet is already assigned to any position in the system.
   */
  public static findPalletCurrentPosition(palletId: string, elements: CameraElement[]): CameraElement | undefined {
    return elements.find(el => el.assignedPalletIds.includes(palletId));
  }

  /**
   * Validates global uniqueness of a pallet before assignment.
   */
  public static validatePalletAssignment(
    palletId: string,
    targetPositionId: string,
    elements: CameraElement[]
  ): ValidationResult {
    const targetPos = elements.find(el => el.id === targetPositionId);
    if (!targetPos) {
      return { success: false, message: 'La posición de destino no existe.' };
    }

    if (targetPos.status === 'BLOQUEADA' || targetPos.status === 'MANTENIMIENTO') {
      return { success: false, message: 'No se pueden asignar pallets a posiciones bloqueadas o en mantenimiento.' };
    }

    if (targetPos.assignedPalletIds.length >= targetPos.maxCapacity) {
      return { success: false, message: 'La posición ha alcanzado su capacidad máxima de pallets.' };
    }

    const currentPos = this.findPalletCurrentPosition(palletId, elements);
    if (currentPos) {
      if (currentPos.id === targetPositionId) {
        return { success: false, message: 'El pallet ya se encuentra asignado a esta misma posición.' };
      }
      return { 
        success: false, 
        message: `El pallet ya tiene una ubicación activa en la posición "${currentPos.code || currentPos.name}". Debe realizar un traslado controlado.` 
      };
    }

    return { success: true };
  }

  /**
   * Validates capacity reduction rule: maxCapacity cannot be less than currently assigned pallets.
   */
  public static validateCapacityChange(position: CameraElement, newCapacity: number): ValidationResult {
    if (!Number.isInteger(newCapacity) || newCapacity <= 0) {
      return { success: false, message: 'La capacidad debe ser un número entero positivo superior a cero.' };
    }

    const assignedCount = position.assignedPalletIds.length;
    if (newCapacity < assignedCount) {
      return {
        success: false,
        message: `No es posible reducir la capacidad a ${newCapacity} pallets porque actualmente existen ${assignedCount} pallets asignados a esta posición. Retire o traslade los pallets excedentes antes de continuar.`
      };
    }

    return { success: true };
  }

  /**
   * Executes a controlled transfer of a pallet from source to destination position.
   */
  public static executeTransfer(
    palletId: string,
    sourcePositionId: string,
    destPositionId: string,
    elements: CameraElement[],
    user: string
  ): { success: boolean; updatedElements: CameraElement[]; movement?: CameraMovement; message?: string } {
    const destPos = elements.find(el => el.id === destPositionId);
    if (!destPos) {
      return { success: false, updatedElements: elements, message: 'La posición de destino no existe.' };
    }

    const validation = this.validatePalletAssignment(palletId, destPositionId, elements);
    if (!validation.success) {
      // If already in source, allow transfer check
      const sourcePos = elements.find(el => el.id === sourcePositionId);
      if (!sourcePos || !sourcePos.assignedPalletIds.includes(palletId)) {
        return { success: false, updatedElements: elements, message: validation.message };
      }
    }

    // Execute atomic-like update on elements list
    const nextElements = elements.map(el => {
      if (el.id === sourcePositionId) {
        const updatedPallets = el.assignedPalletIds.filter(id => id !== palletId);
        const newStatus: PositionStatus = updatedPallets.length === 0 ? 'LIBRE' : 'PARCIAL';
        return { ...el, assignedPalletIds: updatedPallets, status: newStatus, updatedAt: new Date().toISOString() };
      }
      if (el.id === destPositionId) {
        const updatedPallets = [...el.assignedPalletIds, palletId];
        const newStatus: PositionStatus = updatedPallets.length >= el.maxCapacity ? 'COMPLETA' : 'PARCIAL';
        return { ...el, assignedPalletIds: updatedPallets, status: newStatus, updatedAt: new Date().toISOString() };
      }
      return el;
    });

    const movement: CameraMovement = {
      id: `mov-${Date.now()}-${Math.floor(Math.random()*1000)}`,
      clientId: 'cli-01',
      plantId: 'plt-curico',
      folio: 'PLT-FOLIO',
      palletId,
      sourcePositionId,
      destPositionId,
      timestamp: new Date().toISOString(),
      user,
      movementType: 'TRASLADO_POSICION',
      status: 'SUCCESS'
    };

    return { success: true, updatedElements: nextElements, movement };
  }
}
