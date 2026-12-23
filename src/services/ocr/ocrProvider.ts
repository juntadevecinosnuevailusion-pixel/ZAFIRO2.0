// ============================================================================
// ZAFIRO LOGISTIC & CARGO - OCR PROVIDER ARCHITECTURE (FASE 5)
// “Arquitectura extensible de proveedores OCR sin acoplamiento rígido”
// ============================================================================

import {
  OcrResult,
  PalletOcrData,
  InstructivoOcrData,
  TransporteOcrData,
  PackingListOcrData,
  OcrFieldResult
} from './ocrTypes';

export interface IOcrProvider {
  name: string;
  isAvailable(): Promise<boolean>;
  scanPallet(imageBase64: string, context?: any): Promise<OcrResult<PalletOcrData>>;
  scanInstructivo(fileBase64: string, mimeType: string, fileName: string, context?: any): Promise<OcrResult<InstructivoOcrData>>;
  scanTransporte(imageBase64: string, mimeType?: string, context?: any): Promise<OcrResult<TransporteOcrData>>;
  scanPackingList(fileBase64: string, mimeType: string, fileName: string, context?: any): Promise<OcrResult<PackingListOcrData>>;
}

/**
 * Server-backed Gemini OCR Provider
 * Proxies requests to secure backend /api/ocr/* routes where Gemini Vision is mounted.
 * If backend fails or cannot read, guarantees NO fake data is invented.
 */
export class GeminiOcrProvider implements IOcrProvider {
  name = 'Gemini Vision AI (Zafiro Operational)';

  async isAvailable(): Promise<boolean> {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        return Boolean(data.geminiConfigured);
      }
    } catch {
      // offline / client-only fallback
    }
    return false;
  }

  async scanPallet(imageBase64: string, context?: any): Promise<OcrResult<PalletOcrData>> {
    const timestamp = new Date().toISOString();
    try {
      const response = await fetch('/api/ocr/pallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          packagingCodes: context?.packagingCodes
        })
      });

      if (response.ok) {
        const res = await response.json();
        if (res && res.success && res.data) {
          const raw = res.data;
          const fields: Record<string, OcrFieldResult> = {
            folio: {
              value: raw.folio || '',
              confidence: typeof res.confidence === 'number' ? res.confidence : null,
              source: 'ocr',
              status: raw.folio ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'N° Folio'
            },
            especie: {
              value: raw.especie || null,
              confidence: null,
              source: 'ocr',
              status: raw.especie ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Especie'
            },
            variedad: {
              value: raw.variedad || null,
              confidence: null,
              source: 'ocr',
              status: raw.variedad ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Variedad'
            },
            calibre: {
              value: raw.calibre || null,
              confidence: null,
              source: 'ocr',
              status: raw.calibre ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Calibre'
            },
            color: {
              value: raw.color || null,
              confidence: null,
              source: 'ocr',
              status: raw.color ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Coloración'
            },
            cajas: {
              value: raw.cajas ? Number(raw.cajas) : null,
              confidence: null,
              source: 'ocr',
              status: raw.cajas ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Cajas'
            },
            codigoEmbalaje: {
              value: raw.codigoEmbalaje || null,
              confidence: null,
              source: 'ocr',
              status: raw.codigoEmbalaje ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Código de Embalaje'
            },
            nombreEtiqueta: {
              value: raw.nombreEtiqueta || null,
              confidence: null,
              source: 'ocr',
              status: raw.nombreEtiqueta ? 'DETECTADO' : 'NO_DETECTADO',
              label: 'Tipo de Embalaje'
            }
          };

          return {
            success: true,
            type: 'PALLET',
            rawText: res.rawText || JSON.stringify(res.data),
            fields,
            confidence: typeof res.confidence === 'number' ? res.confidence : null,
            needsManualReview: !raw.folio || res.needsManualReview === true,
            warnings: res.warnings || [],
            errors: [],
            timestamp,
            data: raw as PalletOcrData
          };
        }
      }
    } catch (e) {
      console.warn('[GeminiOcrProvider] Error calling /api/ocr/pallet:', e);
    }

    // Explicit manual review requirement if OCR fails or cannot process
    return {
      success: false,
      type: 'PALLET',
      fields: {
        folio: {
          value: '',
          confidence: null,
          source: 'manual',
          status: 'REVISION_REQUERIDA',
          label: 'N° Folio'
        }
      },
      confidence: null,
      needsManualReview: true,
      warnings: ['No fue posible interpretar automáticamente la imagen del pallet.'],
      errors: ['REVISIÓN MANUAL REQUERIDA'],
      timestamp,
      data: {
        folio: '',
        especie: null,
        variedad: null,
        categoria: null,
        calibre: null,
        color: null,
        codigoEmbalaje: null,
        nombreEtiqueta: null,
        cajas: null
      }
    };
  }

  async scanInstructivo(
    fileBase64: string,
    mimeType: string,
    fileName: string
  ): Promise<OcrResult<InstructivoOcrData>> {
    const timestamp = new Date().toISOString();
    try {
      const response = await fetch('/api/ocr/instructivo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileBase64, mimeType, fileName })
      });

      if (response.ok) {
        const res = await response.json();
        if (res && res.success && res.data) {
          const raw = res.data;
          const fields: Record<string, OcrFieldResult> = {};
          const fieldKeys: Array<keyof InstructivoOcrData> = [
            'numeroInstructivo',
            'nombreRegistro',
            'tipoDespacho',
            'exportadora',
            'cliente',
            'consignatario',
            'mercado',
            'nave',
            'naviera',
            'puertoZarpe',
            'puertoArribo',
            'especie',
            'variedad',
            'fecha',
            'cantidadSolicitada',
            'palletsSolicitados',
            'cajasSolicitadas'
          ];

          fieldKeys.forEach(key => {
            const val = raw[key] ?? null;
            fields[key as string] = {
              value: val,
              confidence: null,
              source: 'ocr',
              status: val ? 'DETECTADO' : 'NO_DETECTADO',
              label: key as string
            };
          });

          return {
            success: true,
            type: 'INSTRUCTIVO',
            rawText: res.rawText || JSON.stringify(res.data),
            fields,
            confidence: typeof res.confidence === 'number' ? res.confidence : null,
            needsManualReview: !raw.numeroInstructivo || !raw.exportadora,
            warnings: res.warnings || [],
            errors: [],
            timestamp,
            data: raw as InstructivoOcrData
          };
        }
      }
    } catch (e) {
      console.warn('[GeminiOcrProvider] Error in /api/ocr/instructivo:', e);
    }

    return {
      success: false,
      type: 'INSTRUCTIVO',
      fields: {},
      confidence: null,
      needsManualReview: true,
      warnings: ['No fue posible extraer los datos del documento instructivo.'],
      errors: ['REVISIÓN MANUAL REQUERIDA'],
      timestamp,
      data: {
        numeroInstructivo: null,
        nombreRegistro: null,
        tipoDespacho: null,
        exportadora: null,
        cliente: null,
        consignatario: null,
        mercado: null,
        nave: null,
        naviera: null,
        puertoZarpe: null,
        puertoArribo: null,
        especie: null,
        variedad: null,
        fecha: null,
        cantidadSolicitada: null,
        palletsSolicitados: null,
        cajasSolicitadas: null
      }
    };
  }

  async scanTransporte(imageBase64: string, mimeType = 'image/jpeg'): Promise<OcrResult<TransporteOcrData>> {
    const timestamp = new Date().toISOString();
    try {
      const response = await fetch('/api/ocr/transporte', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType })
      });

      if (response.ok) {
        const res = await response.json();
        if (res && res.success && res.data) {
          const raw = res.data;
          const fields: Record<string, OcrFieldResult> = {};
          const keys: Array<keyof TransporteOcrData> = [
            'empresaTransporte',
            'numeroContenedor',
            'nombreConductor',
            'rutConductor',
            'patenteCamion',
            'patenteCarro',
            'tipoTransporte',
            'fecha',
            'hora'
          ];

          keys.forEach(k => {
            const v = raw[k] ?? null;
            fields[k as string] = {
              value: v,
              confidence: null,
              source: 'ocr',
              status: v ? 'DETECTADO' : 'NO_DETECTADO',
              label: k as string
            };
          });

          return {
            success: true,
            type: 'TRANSPORTE',
            fields,
            confidence: typeof res.confidence === 'number' ? res.confidence : null,
            needsManualReview: !raw.numeroContenedor,
            warnings: res.warnings || [],
            errors: [],
            timestamp,
            data: raw as TransporteOcrData
          };
        }
      }
    } catch (e) {
      console.warn('[GeminiOcrProvider] Error in /api/ocr/transporte:', e);
    }

    return {
      success: false,
      type: 'TRANSPORTE',
      fields: {},
      confidence: null,
      needsManualReview: true,
      warnings: ['No fue posible extraer los datos del documento de transporte.'],
      errors: ['REVISIÓN MANUAL REQUERIDA'],
      timestamp,
      data: {
        empresaTransporte: null,
        numeroContenedor: null,
        nombreConductor: null,
        rutConductor: null,
        patenteCamion: null,
        patenteCarro: null,
        tipoTransporte: null,
        fecha: null,
        hora: null
      }
    };
  }

  async scanPackingList(
    fileBase64: string,
    mimeType: string,
    fileName: string
  ): Promise<OcrResult<PackingListOcrData>> {
    const timestamp = new Date().toISOString();
    try {
      const response = await fetch('/api/ocr/packing-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileBase64, mimeType, fileName })
      });

      if (response.ok) {
        const res = await response.json();
        if (res && res.success && res.data) {
          const raw = res.data;
          const items = Array.isArray(raw.items)
            ? raw.items
            : Array.isArray(raw.folios)
            ? raw.folios
            : [];

          return {
            success: true,
            type: 'PACKING_LIST',
            fields: {
              totalPallets: {
                value: raw.totalPallets || items.length,
                confidence: null,
                source: 'ocr',
                status: 'DETECTADO',
                label: 'Total Pallets'
              },
              totalCajas: {
                value: raw.totalCajas || items.reduce((sum: number, it: any) => sum + (Number(it.cajas) || 0), 0),
                confidence: null,
                source: 'ocr',
                status: 'DETECTADO',
                label: 'Total Cajas'
              }
            },
            confidence: typeof res.confidence === 'number' ? res.confidence : null,
            needsManualReview: items.length === 0,
            warnings: res.warnings || [],
            errors: [],
            timestamp,
            data: {
              totalPallets: raw.totalPallets || items.length,
              totalCajas: raw.totalCajas || null,
              exportadora: raw.exportadora || null,
              mercado: raw.mercado || null,
              consignatario: raw.consignatario || null,
              items
            }
          };
        }
      }
    } catch (e) {
      console.warn('[GeminiOcrProvider] Error in /api/ocr/packing-list:', e);
    }

    return {
      success: false,
      type: 'PACKING_LIST',
      fields: {},
      confidence: null,
      needsManualReview: true,
      warnings: ['No fue posible extraer la lista de folios del Packing List.'],
      errors: ['REVISIÓN MANUAL REQUERIDA'],
      timestamp,
      data: {
        totalPallets: 0,
        totalCajas: 0,
        exportadora: undefined,
        mercado: undefined,
        consignatario: undefined,
        items: []
      }
    };
  }
}

// ----------------------------------------------------------------------------
// PROVIDER FACTORY (Singleton)
// ----------------------------------------------------------------------------

class OcrProviderFactory {
  private activeProvider: IOcrProvider = new GeminiOcrProvider();

  getProvider(): IOcrProvider {
    return this.activeProvider;
  }

  setProvider(provider: IOcrProvider): void {
    this.activeProvider = provider;
  }
}

export const ocrProvider = new OcrProviderFactory().getProvider();
