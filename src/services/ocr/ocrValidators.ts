/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - PADDLEOCR VALIDATORS
 * Validaciones operacionales, reglas de negocio y detección de anomalías
 */

import { Dispatch, PalletRecord, RequestedPallet } from '../../types';

export interface ValidationIssue {
  type: 'ERROR' | 'WARNING' | 'INFO';
  field: string;
  message: string;
  code: string;
}

export interface FolioValidationResult {
  isValid: boolean;
  folio: string;
  issues: ValidationIssue[];
  statusInDispatch?: 'NUEVO' | 'SOLICITADO' | 'CARGADO' | 'YA_DESPACHADO' | 'DUPLICADO';
  matchedRequestedPallet?: RequestedPallet;
  matchedLoadedPallet?: PalletRecord;
}

export class OcrValidators {
  /**
   * Valida sintácticamente y operacionalmente un folio reconocido por PaddleOCR
   */
  public static validateFolio(
    rawFolio: string,
    currentDispatch?: Dispatch,
    allDispatches: Dispatch[] = []
  ): FolioValidationResult {
    const issues: ValidationIssue[] = [];
    const folio = (rawFolio || '').trim();

    if (!folio) {
      return {
        isValid: false,
        folio: '',
        issues: [
          {
            type: 'ERROR',
            field: 'folio',
            message: 'El número de folio no puede estar vacío.',
            code: 'FOLIO_EMPTY'
          }
        ]
      };
    }

    // Regla de longitud: comúnmente entre 3 y 14 caracteres en packing
    if (folio.length < 3) {
      issues.push({
        type: 'WARNING',
        field: 'folio',
        message: 'El folio parece demasiado corto (menos de 3 dígitos). Verifique la etiqueta.',
        code: 'FOLIO_TOO_SHORT'
      });
    } else if (folio.length > 16) {
      issues.push({
        type: 'WARNING',
        field: 'folio',
        message: 'El folio excede la longitud habitual (más de 16 caracteres). Puede haber leído texto adyacente.',
        code: 'FOLIO_TOO_LONG'
      });
    }

    // Caracteres permitidos: números y letras (sin caracteres especiales extraños)
    if (!/^[a-zA-Z0-9\-_]+$/.test(folio)) {
      issues.push({
        type: 'WARNING',
        field: 'folio',
        message: 'El folio contiene caracteres no habituales (puntuación o símbolos).',
        code: 'FOLIO_INVALID_CHARS'
      });
    }

    // Preservación de ceros iniciales
    if (folio.startsWith('0') && folio.length > 1) {
      issues.push({
        type: 'INFO',
        field: 'folio',
        message: 'El folio contiene ceros iniciales que han sido preservados como texto.',
        code: 'LEADING_ZEROS_PRESERVED'
      });
    }

    const cleanFolio = folio.toUpperCase();

    // 1. Validar duplicidad dentro del despacho actual
    if (currentDispatch?.pallets) {
      const alreadyInContainer = currentDispatch.pallets.find(
        p => p && p.folio && p.folio.trim().toUpperCase() === cleanFolio
      );
      if (alreadyInContainer) {
        issues.push({
          type: 'ERROR',
          field: 'folio',
          message: `¡Folio Duplicado! Ya se encuentra cargado en este contenedor (Slot #${alreadyInContainer.slotNumber}).`,
          code: 'DUPLICATE_IN_CURRENT_DISPATCH'
        });
        return {
          isValid: false,
          folio,
          issues,
          statusInDispatch: 'DUPLICADO',
          matchedLoadedPallet: alreadyInContainer
        };
      }
    }

    // 2. Validar si ya fue despachado en otro embarque histórico
    const pastDispatch = allDispatches.find(d => {
      if (!d || d.id === currentDispatch?.id) return false;
      return d.pallets?.some(p => p && p.folio && p.folio.trim().toUpperCase() === cleanFolio);
    });

    if (pastDispatch) {
      issues.push({
        type: 'ERROR',
        field: 'folio',
        message: `¡Alerta de Trazabilidad! El folio ya figura despachado en el embarque ${pastDispatch.correlativo || pastDispatch.id}.`,
        code: 'ALREADY_DISPATCHED'
      });
      return {
        isValid: false,
        folio,
        issues,
        statusInDispatch: 'YA_DESPACHADO'
      };
    }

    // 3. Verificar si está en la lista de solicitados del instructivo
    let matchedReq: RequestedPallet | undefined;
    if (currentDispatch?.requestedPallets) {
      matchedReq = currentDispatch.requestedPallets.find(
        rp => rp && rp.folio && rp.folio.trim().toUpperCase() === cleanFolio
      );
    }

    const statusInDispatch = matchedReq ? 'SOLICITADO' : 'NUEVO';
    if (!matchedReq) {
      issues.push({
        type: 'INFO',
        field: 'folio',
        message: 'Folio no figuraba en la lista previa del instructivo. Se auto-incorporará como nuevo pallet en terreno.',
        code: 'NEW_UNREGISTERED_FOLIO'
      });
    }

    return {
      isValid: true,
      folio,
      issues,
      statusInDispatch,
      matchedRequestedPallet: matchedReq
    };
  }

  /**
   * Valida estructura de contenedor marítimo (código ISO 6346: 4 letras + 7 números)
   */
  public static validateContainerNumber(containerNumber?: string): boolean {
    if (!containerNumber) return false;
    const clean = containerNumber.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return /^[A-Z]{4}\d{7}$/.test(clean);
  }
}
