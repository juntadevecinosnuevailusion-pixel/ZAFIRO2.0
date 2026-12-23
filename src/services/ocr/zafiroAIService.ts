// ============================================================================
// ZAFIRO LOGISTIC & CARGO - IA OPERACIONAL ZAFIRO (FASE 5)
// “Capa inteligente de asistencia, explicabilidad de errores y conciliación documental”
// ============================================================================

import { Dispatch, PalletRecord } from '../../types';
import {
  PackingListOcrData,
  PackingListComparisonResult,
  PalletComparisonRow,
  ComparisonResultStatus
} from './ocrTypes';

export interface AIAssistantMessage {
  type: 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS';
  title: string;
  message: string;
  actionRecommendation?: string;
  field?: string;
}

export const zafiroAIService = {
  /**
   * Compares document (Packing List) against physical dispatches (Step 03 / Pallets).
   * Generates structured comparison: COINCIDE, DIFERENCIA, PENDIENTE_REVISION.
   * Does NOT alter physical load data automatically.
   */
  comparePackingListWithDispatch(
    packingListData: PackingListOcrData,
    dispatch: Dispatch
  ): PackingListComparisonResult {
    const physicalPallets = (dispatch.pallets || []).filter(p => p.folio && p.folio.trim() !== '');
    const documentItems = packingListData.items || [];

    const totalDoc = documentItems.length;
    const totalPhysical = physicalPallets.length;

    const rows: PalletComparisonRow[] = [];
    const docFoliosMap = new Map<string, typeof documentItems[0]>();
    documentItems.forEach(item => {
      docFoliosMap.set(item.folio.trim().toUpperCase(), item);
    });

    const physicalFoliosMap = new Map<string, PalletRecord>();
    physicalPallets.forEach(p => {
      physicalFoliosMap.set(p.folio.trim().toUpperCase(), p);
    });

    let matchedCount = 0;
    let missingInPhysicalCount = 0;
    let extraInPhysicalCount = 0;
    let totalDocBoxes = 0;
    let totalPhysicalBoxes = 0;

    // 1. Check all document items against physical
    documentItems.forEach(docItem => {
      const cleanFolio = docItem.folio.trim().toUpperCase();
      totalDocBoxes += Number(docItem.cajas) || 0;
      const physicalMatch = physicalFoliosMap.get(cleanFolio);

      if (physicalMatch) {
        matchedCount++;
        totalPhysicalBoxes += Number(physicalMatch.cajas) || 0;
        const boxDiff = (Number(docItem.cajas) || 0) !== (Number(physicalMatch.cajas) || 0);

        if (boxDiff) {
          rows.push({
            folio: cleanFolio,
            documentStatus: 'PRESENTE',
            physicalStatus: 'ESCANEADO',
            cajasDocumento: Number(docItem.cajas) || 0,
            cajasFisicas: Number(physicalMatch.cajas) || 0,
            especieDocumento: docItem.especie,
            especieFisica: physicalMatch.especie,
            variedadDocumento: docItem.variedad,
            variedadFisica: physicalMatch.variedad,
            status: 'DISCREPANCIA_CAJAS',
            message: `Discrepancia en cajas: PL declara ${docItem.cajas} y físico tiene ${physicalMatch.cajas}`
          });
        } else {
          rows.push({
            folio: cleanFolio,
            documentStatus: 'PRESENTE',
            physicalStatus: 'ESCANEADO',
            cajasDocumento: Number(docItem.cajas) || 0,
            cajasFisicas: Number(physicalMatch.cajas) || 0,
            especieDocumento: docItem.especie,
            especieFisica: physicalMatch.especie,
            variedadDocumento: docItem.variedad,
            variedadFisica: physicalMatch.variedad,
            status: 'COINCIDE',
            message: 'Pallet coincide exactamente con el documento'
          });
        }
      } else {
        missingInPhysicalCount++;
        rows.push({
          folio: cleanFolio,
          documentStatus: 'PRESENTE',
          physicalStatus: 'NO_ESCANEADO',
          cajasDocumento: Number(docItem.cajas) || 0,
          cajasFisicas: 0,
          especieDocumento: docItem.especie,
          variedadDocumento: docItem.variedad,
          status: 'FALTANTE_EN_CARGA',
          message: 'Folio figura en Packing List pero NO ha sido escaneado en el contenedor'
        });
      }
    });

    // 2. Check for extra physical pallets not in document
    physicalPallets.forEach(physPallet => {
      const cleanFolio = physPallet.folio.trim().toUpperCase();
      if (!docFoliosMap.has(cleanFolio)) {
        extraInPhysicalCount++;
        rows.push({
          folio: cleanFolio,
          documentStatus: 'NO_FIGURA',
          physicalStatus: 'ESCANEADO',
          cajasDocumento: 0,
          cajasFisicas: Number(physPallet.cajas) || 0,
          especieFisica: physPallet.especie,
          variedadFisica: physPallet.variedad,
          status: 'EXTRA_NO_LISTADO',
          message: 'Folio fue escaneado en la carga pero NO figura en el Packing List oficial'
        });
      }
    });

    // Determine status
    let status: ComparisonResultStatus = 'COINCIDE';
    let summaryMessage = 'El Packing List concilia 100% con los pallets escaneados en terreno.';

    if (totalDoc === 0 || totalPhysical === 0) {
      status = 'PENDIENTE_REVISION';
      summaryMessage = 'Comparación incompleta: faltan datos de Packing List o carga física.';
    } else if (missingInPhysicalCount > 0 || extraInPhysicalCount > 0 || rows.some(r => r.status === 'DISCREPANCIA_CAJAS')) {
      status = 'DIFERENCIA';
      const parts = [];
      if (missingInPhysicalCount > 0) parts.push(`${missingInPhysicalCount} pallet(s) faltante(s) en carga física`);
      if (extraInPhysicalCount > 0) parts.push(`${extraInPhysicalCount} pallet(s) adicional(es) no listado(s)`);
      summaryMessage = `Diferencias detectadas: ${parts.join(', ')}.`;
    }

    const aiDiagnostic = this.generateDiagnosticMessage({
      status,
      totalDocumentPallets: totalDoc,
      totalPhysicalPallets: totalPhysical,
      matchedCount,
      missingInPhysicalCount,
      extraInPhysicalCount,
      boxDifference: totalPhysicalBoxes - totalDocBoxes,
      rows,
      summaryMessage
    });

    return {
      status,
      totalDocumentPallets: totalDoc,
      totalPhysicalPallets: totalPhysical,
      matchedCount,
      missingInPhysicalCount,
      extraInPhysicalCount,
      boxDifference: totalPhysicalBoxes - totalDocBoxes,
      rows,
      summaryMessage,
      aiDiagnostic
    };
  },

  /**
   * Generates factual, helpful AI assistant messages based on dispatch state.
   */
  evaluateDispatchOperationalHealth(dispatch: Dispatch): AIAssistantMessage[] {
    const messages: AIAssistantMessage[] = [];

    // 1. Check Pallet Count
    const expected = dispatch.palletsCount || 20;
    const scanned = (dispatch.pallets || []).filter(p => p.folio && p.folio.trim() !== '').length;
    if (scanned < expected) {
      const diff = expected - scanned;
      messages.push({
        type: 'INFO',
        title: 'Carga en proceso',
        message: `Detecté una diferencia de ${diff} pallet${diff > 1 ? 's' : ''} pendiente(s) de escaneo para completar la capacidad (${scanned}/${expected}).`,
        actionRecommendation: 'Continúe escaneando las ventanas jumbo o ingrese los folios restantes.',
        field: 'pallets'
      });
    }

    // 2. Check Species & Variety coherence
    const expectedSpecies = (dispatch.speciesName || 'CEREZA').toUpperCase();
    const speciesMismatches = (dispatch.pallets || []).filter(
      p => p.folio && p.especie && !p.especie.toUpperCase().includes(expectedSpecies) && !expectedSpecies.includes(p.especie.toUpperCase())
    );

    if (speciesMismatches.length > 0) {
      messages.push({
        type: 'WARNING',
        title: 'Discrepancia de Especie',
        message: `Detecté ${speciesMismatches.length} pallet(s) con especie distinta a la programada ("${expectedSpecies}").`,
        actionRecommendation: 'Revise las etiquetas de los pallets marcados en advertencia antes del cierre de puertas.',
        field: 'especie'
      });
    }

    // 3. Check Instructivo Arribo
    if (!dispatch.puertoArribo || !dispatch.puertoArribo.trim()) {
      messages.push({
        type: 'WARNING',
        title: 'Instructivo Incompleto',
        message: 'El instructivo no contiene puerto de arribo registrado.',
        actionRecommendation: 'Complete el puerto de destino para permitir la emisión del reporte final.',
        field: 'puertoArribo'
      });
    }

    // 4. Check Container Format
    if (dispatch.numeroContenedor) {
      const ctn = dispatch.numeroContenedor.trim().toUpperCase();
      const isValid = /^[A-Z]{4}[0-9]{6,7}(-?[0-9])?$/.test(ctn);
      if (!isValid) {
        messages.push({
          type: 'INFO',
          title: 'Formato de Contenedor',
          message: `El N° de contenedor "${ctn}" no cumple con el formato estándar ISO (4 letras + 7 dígitos).`,
          actionRecommendation: 'Verifique si corresponde a una sigla de transporte local o corrija el dígito verificador.',
          field: 'numeroContenedor'
        });
      }
    }

    return messages;
  },

  /**
   * Diagnostic summary generator for Packing List comparison.
   */
  generateDiagnosticMessage(result: PackingListComparisonResult): string {
    if (result.status === 'COINCIDE') {
      return `Conciliación perfecta: Se verificaron ${result.matchedCount} folios exactos entre el documento emitido y la estiba física en el contenedor. No se observan discrepancias en cantidad de cajas ni variedades.`;
    }

    if (result.status === 'DIFERENCIA') {
      const parts: string[] = [];
      const missingCount = result.missingInPhysicalCount ?? 0;
      const extraCount = result.extraInPhysicalCount ?? 0;
      const boxDiff = result.boxDifference ?? 0;
      if (missingCount > 0) {
        parts.push(`Faltan ${missingCount} pallet(s) que figuran en el documento pero no fueron cargados físicamente`);
      }
      if (extraCount > 0) {
        parts.push(`Existen ${extraCount} pallet(s) cargados que no están incluidos en el Packing List`);
      }
      if (boxDiff !== 0) {
        parts.push(`Diferencia neta de ${Math.abs(boxDiff)} caja(s)`);
      }
      return `Se detectaron inconsistencias entre la documentación y la carga física: ${parts.join('. ')}. Se requiere confirmación del supervisor antes de proceder a la validación final.`;
    }

    return 'Pendiente de revisión: Ingrese el archivo de Packing List o finalice el escaneo de pallets para ejecutar el análisis comparativo.';
  }
};
