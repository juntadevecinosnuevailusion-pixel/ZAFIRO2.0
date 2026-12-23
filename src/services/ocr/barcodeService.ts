/**
 * ZAFIRO GESTIÓN DE FRÍO - BARCODE READER & CROSS-VALIDATION SERVICE
 * Lectura 100% local e independiente de código de barras 1D (Code 128, Code 39, ITF, EAN)
 * Permite validación cruzada entre folio OCR y folio decodificado en código de barras.
 */

import {
  MultiFormatReader,
  BarcodeFormat,
  DecodeHintType,
  RGBLuminanceSource,
  BinaryBitmap,
  HybridBinarizer
} from '@zxing/library';

export interface BarcodeReadResult {
  code: string | null;
  format: string | null;
  folioExtracted: string | null;
  matchesOcrFolio: boolean;
  durationMs: number;
}

export class BarcodeService {
  private static instance: BarcodeService;
  private reader: MultiFormatReader;

  private constructor() {
    this.reader = new MultiFormatReader();
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.ITF,
      BarcodeFormat.EAN_13,
      BarcodeFormat.UPC_A
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    this.reader.setHints(hints);
  }

  public static getInstance(): BarcodeService {
    if (!BarcodeService.instance) {
      BarcodeService.instance = new BarcodeService();
    }
    return BarcodeService.instance;
  }

  /**
   * Extrae el número de folio de 5 dígitos (60000 - 69999) desde un string de código de barras
   */
  public extractFolioFromBarcode(barcodeText: string): string | null {
    if (!barcodeText) return null;
    const clean = barcodeText.trim();

    // 1. Coincidencia exacta de 5 dígitos comenzando en 6
    if (/^6\d{4}$/.test(clean)) {
      return clean;
    }

    // 2. Extraer subsecuencia de 5 dígitos comenzando en 6
    const match = clean.match(/\b(6\d{4})\b/);
    if (match && match[1]) {
      return match[1];
    }

    // 3. Buscar en secuencias GS1-128 con ceros a la izquierda (ej. 0000060047 o AI 00)
    const zeroPaddedMatch = clean.match(/0*(6\d{4})/);
    if (zeroPaddedMatch && zeroPaddedMatch[1]) {
      return zeroPaddedMatch[1];
    }

    return null;
  }

  /**
   * Decodifica un código de barras a partir de un ImageData o un buffer RGBA
   */
  public decodeFromRgba(
    rgbaData: Uint8ClampedArray | Uint8Array,
    width: number,
    height: number,
    expectedOcrFolio?: string | null
  ): BarcodeReadResult {
    const startTime = performance.now();
    try {
      // Convertir RGBA a arreglo plano
      const len = width * height;
      const luminances = new Uint8ClampedArray(len);
      for (let i = 0; i < len; i++) {
        const offset = i * 4;
        const r = rgbaData[offset];
        const g = rgbaData[offset + 1];
        const b = rgbaData[offset + 2];
        // Luminancia estándar
        luminances[i] = (r * 306 + g * 601 + b * 117) >> 10;
      }

      const source = new RGBLuminanceSource(luminances, width, height);
      const bitmap = new BinaryBitmap(new HybridBinarizer(source));
      const result = this.reader.decode(bitmap);

      const codeText = result.getText();
      const formatName = BarcodeFormat[result.getBarcodeFormat()] || 'CODE_128';
      const extractedFolio = this.extractFolioFromBarcode(codeText);

      const matchesOcrFolio = Boolean(
        expectedOcrFolio &&
        extractedFolio &&
        expectedOcrFolio.trim() === extractedFolio.trim()
      );

      const durationMs = Math.round(performance.now() - startTime);

      return {
        code: codeText,
        format: formatName,
        folioExtracted: extractedFolio,
        matchesOcrFolio,
        durationMs
      };
    } catch {
      // Fallo de detección esperado cuando la región no contiene barras legibles
      return {
        code: null,
        format: null,
        folioExtracted: null,
        matchesOcrFolio: false,
        durationMs: Math.round(performance.now() - startTime)
      };
    }
  }

  /**
   * Decodifica código de barras desde un elemento Canvas HTML
   */
  public async decodeFromCanvas(
    canvas: HTMLCanvasElement,
    expectedOcrFolio?: string | null
  ): Promise<BarcodeReadResult> {
    const startTime = performance.now();

    // 1. Intentar con BarcodeDetector nativo si está disponible en el navegador
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({
          formats: ['code_128', 'code_39', 'itf', 'ean_13']
        });
        const barcodes = await detector.detect(canvas);
        if (barcodes && barcodes.length > 0) {
          const rawValue = barcodes[0].rawValue || '';
          const format = barcodes[0].format || 'code_128';
          const extractedFolio = this.extractFolioFromBarcode(rawValue);
          const matches = Boolean(
            expectedOcrFolio &&
            extractedFolio &&
            expectedOcrFolio.trim() === extractedFolio.trim()
          );
          return {
            code: rawValue,
            format,
            folioExtracted: extractedFolio,
            matchesOcrFolio: matches,
            durationMs: Math.round(performance.now() - startTime)
          };
        }
      } catch {
        // Continuar con ZXing fallback
      }
    }

    // 2. Fallback a @zxing/library
    try {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('No 2D context');
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return this.decodeFromRgba(imageData.data, canvas.width, canvas.height, expectedOcrFolio);
    } catch {
      return {
        code: null,
        format: null,
        folioExtracted: null,
        matchesOcrFolio: false,
        durationMs: Math.round(performance.now() - startTime)
      };
    }
  }
}

export const barcodeService = BarcodeService.getInstance();
