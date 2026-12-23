// ============================================================================
// ZAFIRO LOGISTIC & CARGO - OCR VALIDATION SERVICE (FASE 5)
// “Validación de formatos, reglas de negocio, duplicados y consistencia de despacho”
// ============================================================================

import { Dispatch, PalletRecord, AlertItem } from '../../types';
import {
  OcrFieldResult,
  OcrResult,
  DuplicateFolioCheckResult,
  PalletOcrData,
  InstructivoOcrData,
  TransporteOcrData
} from './ocrTypes';
import { ocrCatalogService } from './ocrCatalogService';

export const ocrValidationService = {
  // --------------------------------------------------------------------------
  // FORMAT VALIDATORS (Chilean Logistical Standards)
  // --------------------------------------------------------------------------

  /**
   * Container format: 4 uppercase letters + 6 or 7 digits (e.g. HLBU953573-3 or MSCU1234567)
   */
  validateContainerNumber(ctn: string): { isValid: boolean; formatted: string; error?: string } {
    if (!ctn) return { isValid: false, formatted: '', error: 'N° Contenedor requerido' };
    const clean = ctn.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const regex = /^[A-Z]{4}[0-9]{6,7}(-?[0-9])?$/;
    if (!regex.test(clean)) {
      return {
        isValid: false,
        formatted: clean,
        error: 'Formato ISO estándar sugerido: 4 letras + 6-7 dígitos (ej: HLBU953573-3)'
      };
    }
    return { isValid: true, formatted: clean };
  },

  /**
   * Chilean RUT: XX.XXX.XXX-X
   */
  validateRut(rut: string): { isValid: boolean; formatted: string; error?: string } {
    if (!rut) return { isValid: true, formatted: '' }; // optional
    const clean = rut.trim().toUpperCase().replace(/[^0-9K-]/g, '');
    const regex = /^[0-9]{1,2}\.?[0-9]{3}\.?[0-9]{3}-[0-9K]$/;
    if (!regex.test(clean)) {
      return {
        isValid: false,
        formatted: clean,
        error: 'Formato RUT esperado: 12.345.678-K'
      };
    }
    return { isValid: true, formatted: clean };
  },

  /**
   * Chilean License Plate: ABCD-12 or AB-1234
   */
  validatePatente(plate: string): { isValid: boolean; formatted: string; error?: string } {
    if (!plate) return { isValid: true, formatted: '' };
    const clean = plate.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const regex = /^([A-Z]{4}-?[0-9]{2}|[A-Z]{2}-?[0-9]{4})$/;
    if (!regex.test(clean)) {
      return {
        isValid: false,
        formatted: clean,
        error: 'Formato de patente chilena: 4 letras + 2 dígitos (ABCD-12) o 2 letras + 4 dígitos (AB-1234)'
      };
    }
    return { isValid: true, formatted: clean };
  },

  // --------------------------------------------------------------------------
  // DUPLICATE FOLIO VERIFICATION
  // --------------------------------------------------------------------------

  /**
   * Scans all dispatches to see if a folio is already registered.
   * If found, provides dispatch info, date, user and enables 'REINSPECCIÓN' flag.
   */
  checkFolioDuplicate(
    folio: string,
    allDispatches: Dispatch[],
    currentDispatchId: string,
    currentSlotNumber?: number
  ): DuplicateFolioCheckResult {
    if (!folio || !folio.trim()) {
      return { isDuplicate: false, canReinspect: false };
    }

    const cleanFolio = folio.trim().toUpperCase();

    for (const d of allDispatches) {
      if (!Array.isArray(d.pallets)) continue;
      for (const p of d.pallets) {
        if (!p.folio || p.folio.trim().toUpperCase() !== cleanFolio) continue;

        // If it's the exact same slot in the exact same dispatch, not a cross-duplicate
        if (d.id === currentDispatchId && p.slotNumber === currentSlotNumber) {
          continue;
        }

        return {
          isDuplicate: true,
          previousDispatchId: d.id,
          previousDispatchCorrelativo: d.correlativo,
          date: p.scannedAt || d.scheduledDate || d.fechaProgramada || 'Previamente registrado',
          user: d.responsable || 'Operador de Planta',
          status: d.status,
          slotNumber: p.slotNumber,
          canReinspect: true
        };
      }
    }

    return { isDuplicate: false, canReinspect: false };
  },

  // --------------------------------------------------------------------------
  // VALIDATE PALLET AGAINST DISPATCH SPECIFICATIONS
  // --------------------------------------------------------------------------

  validatePalletAgainstDispatch(
    palletData: PalletOcrData,
    dispatch: Dispatch,
    allDispatches: Dispatch[],
    slotNumber?: number
  ): {
    fields: Record<string, OcrFieldResult>;
    warnings: string[];
    errors: string[];
    needsManualReview: boolean;
    duplicateCheck: DuplicateFolioCheckResult;
  } {
    const fields: Record<string, OcrFieldResult> = {};
    const warnings: string[] = [];
    const errors: string[] = [];

    // 1. Folio validation & duplicates
    const duplicateCheck = this.checkFolioDuplicate(palletData.folio || '', allDispatches, dispatch.id, slotNumber);
    const folioHasValue = Boolean(palletData.folio && palletData.folio.trim());

    if (!folioHasValue) {
      errors.push('Folio no detectado en la imagen. Se requiere ingreso manual.');
      fields.folio = {
        value: '',
        confidence: null,
        source: 'ocr',
        status: 'NO_DETECTADO',
        label: 'N° Folio Pallet',
        validationError: 'Campo obligatorio no detectado'
      };
    } else if (duplicateCheck.isDuplicate) {
      warnings.push(
        `FOLIO YA REGISTRADO en despacho ${duplicateCheck.previousDispatchCorrelativo} (${duplicateCheck.date}). Puede guardarse como REINSPECCIÓN si corresponde.`
      );
      fields.folio = {
        value: palletData.folio,
        confidence: null,
        source: 'ocr',
        status: 'REVISION_REQUERIDA',
        label: 'N° Folio Pallet',
        warning: `Folio duplicado en ${duplicateCheck.previousDispatchCorrelativo}`
      };
    } else {
      fields.folio = {
        value: palletData.folio,
        confidence: null,
        source: 'ocr',
        status: 'DETECTADO',
        label: 'N° Folio Pallet'
      };
    }

    // 2. Especie validation & Dispatch comparison
    const detectedEspecie = palletData.especie ? palletData.especie.trim().toUpperCase() : null;
    const expectedEspecie = (dispatch.speciesName || 'CEREZA').toUpperCase();

    if (detectedEspecie) {
      const speciesSuggestion = ocrCatalogService.matchSpecies(detectedEspecie);
      const isMismatch = !detectedEspecie.includes(expectedEspecie) && !expectedEspecie.includes(detectedEspecie);

      if (isMismatch) {
        warnings.push(
          `Especie detectada "${detectedEspecie}" no coincide con la especie programada del despacho "${expectedEspecie}".`
        );
      }

      fields.especie = {
        value: detectedEspecie,
        confidence: null,
        source: 'ocr',
        status: isMismatch ? 'REVISION_REQUERIDA' : 'DETECTADO',
        label: 'Especie',
        suggestedCatalogMatch: speciesSuggestion ? {
          value: speciesSuggestion.matchedValue,
          label: speciesSuggestion.label,
          similarityScore: speciesSuggestion.similarityScore,
          catalogType: 'ESPECIE'
        } : undefined,
        warning: isMismatch ? `Difiere de ${expectedEspecie}` : undefined
      };
    } else {
      fields.especie = {
        value: expectedEspecie,
        confidence: null,
        source: 'catalog',
        status: 'REVISION_REQUERIDA',
        label: 'Especie',
        warning: 'No visible en ventana; pre-asignada desde despacho'
      };
    }

    // 3. Variedad validation
    const detectedVariedad = palletData.variedad ? palletData.variedad.trim().toUpperCase() : null;
    const expectedVariedad = (dispatch.varietyName || '').toUpperCase();

    if (detectedVariedad) {
      const varietySuggestion = ocrCatalogService.matchVariety(detectedVariedad, detectedEspecie || expectedEspecie);
      const isMismatch = expectedVariedad && !detectedVariedad.includes(expectedVariedad) && !expectedVariedad.includes(detectedVariedad);

      if (isMismatch) {
        warnings.push(`Variedad detectada "${detectedVariedad}" difiere de la variedad esperada "${expectedVariedad}".`);
      }

      fields.variedad = {
        value: detectedVariedad,
        confidence: null,
        source: 'ocr',
        status: isMismatch ? 'REVISION_REQUERIDA' : 'DETECTADO',
        label: 'Variedad',
        suggestedCatalogMatch: varietySuggestion ? {
          value: varietySuggestion.matchedValue,
          label: varietySuggestion.label,
          similarityScore: varietySuggestion.similarityScore,
          catalogType: 'VARIEDAD'
        } : undefined,
        warning: isMismatch ? `Difiere de ${expectedVariedad}` : undefined
      };
    } else {
      fields.variedad = {
        value: expectedVariedad || null,
        confidence: null,
        source: expectedVariedad ? 'catalog' : 'ocr',
        status: expectedVariedad ? 'REVISION_REQUERIDA' : 'NO_DETECTADO',
        label: 'Variedad',
        warning: 'Variedad no detectada en etiqueta'
      };
    }

    // 4. Calibre & Categoria
    fields.calibre = {
      value: palletData.calibre || null,
      confidence: null,
      source: 'ocr',
      status: palletData.calibre ? 'DETECTADO' : 'NO_DETECTADO',
      label: 'Calibre'
    };

    fields.categoria = {
      value: palletData.categoria || 'CAT 1',
      confidence: null,
      source: palletData.categoria ? 'ocr' : 'catalog',
      status: palletData.categoria ? 'DETECTADO' : 'REVISION_REQUERIDA',
      label: 'Categoría'
    };

    // 5. Cajas
    const cajasVal = palletData.cajas && Number(palletData.cajas) > 0 ? Number(palletData.cajas) : 160;
    fields.cajas = {
      value: cajasVal,
      confidence: null,
      source: palletData.cajas ? 'ocr' : 'catalog',
      status: palletData.cajas ? 'DETECTADO' : 'REVISION_REQUERIDA',
      label: 'Cantidad de Cajas'
    };

    // 6. Código de embalaje
    fields.codigoEmbalaje = {
      value: palletData.codigoEmbalaje || null,
      confidence: null,
      source: 'ocr',
      status: palletData.codigoEmbalaje ? 'DETECTADO' : 'NO_DETECTADO',
      label: 'Código de Embalaje'
    };

    const needsManualReview = errors.length > 0 || warnings.length > 0 || !folioHasValue;

    return {
      fields,
      warnings,
      errors,
      needsManualReview,
      duplicateCheck
    };
  },

  // --------------------------------------------------------------------------
  // CREATE SYSTEM ALERT FOR CRITICAL MISMATCHES
  // --------------------------------------------------------------------------

  createOperationalAlert(
    dispatch: Dispatch,
    tipo: 'FOLIO_DUPLICADO' | 'ESPECIE_DIFERENTE' | 'DOCUMENTO_INCONSISTENTE' | 'FORMATO_INVALIDO',
    description: string,
    priority: AlertItem['priority'] = 'IMPORTANTE'
  ): Omit<AlertItem, 'id' | 'createdAt'> {
    return {
      dispatchId: dispatch?.id || '',
      correlativo: dispatch?.correlativo,
      clientId: dispatch?.clientId,
      exporterId: dispatch?.exporterId,
      plantId: dispatch?.plantId,
      type: 'ALERTA',
      severity: 'WARNING',
      priority,
      description,
      status: 'Pendiente',
      fecha: new Date().toISOString().substring(0, 10),
      hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
    };
  }
};
