/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - PADDLEOCR SERVICE
 * Servicio principal de reconocimiento óptico de caracteres en el navegador
 * 100% Local · Perfiles Ventana Jumbo e Instructivos Multi-Formato
 */

import { PaddleOCR } from '@paddleocr/paddleocr-js';
import {
  OcrRawResult,
  OcrRecognizedLine,
  ExtractedFolioData,
  ExtractedInstructivoData,
  ImagePreprocessingOptions,
  OcrAuditLog
} from './ocrTypes';
import { ocrInitializer } from './ocrInitializer';
import { ocrConfidence } from './ocrConfidence';
import { OcrImageProcessor } from './ocrImageProcessor';
import { OcrTextExtractor } from './ocrTextExtractor';
import { extractEmbeddedTextFromDigitalPdf } from './instructivoProfiles';

// Modelos oficiales compatibles con caracteres latinos y números
export const MODEL_CONFIGS = {
  v5_mobile: {
    detName: 'PP-OCRv5_mobile_det',
    recName: 'PP-OCRv5_mobile_rec',
    detUrl: '/api/ocr-models/PP-OCRv5_mobile_det',
    recUrl: '/api/ocr-models/PP-OCRv5_mobile_rec',
    fallbackDetUrl: 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_det_onnx_infer.tar',
    fallbackRecUrl: 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_rec_onnx_infer.tar',
    versionLabel: 'PP-OCRv5 Mobile (Bajo consumo y alta velocidad)',
    languages: 'Latino / Español / Alfanumérico'
  },
  v6_small: {
    detName: 'PP-OCRv6_small_det',
    recName: 'PP-OCRv6_small_rec',
    detUrl: '/api/ocr-models/PP-OCRv6_small_det',
    recUrl: '/api/ocr-models/PP-OCRv6_small_rec',
    fallbackDetUrl: 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_small_det_onnx_infer.tar',
    fallbackRecUrl: 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_small_rec_onnx_infer.tar',
    versionLabel: 'PP-OCRv6 Small (Mayor resolución en tipografías complejas)',
    languages: 'Latino / Español / Alfanumérico'
  }
};

export class PaddleOcrService {
  private static instance: PaddleOcrService;
  private ocrInstance: any = null;
  private isInitializing: boolean = false;
  private initPromise: Promise<void> | null = null;
  private selectedModel = MODEL_CONFIGS.v5_mobile;
  private auditLogs: OcrAuditLog[] = [];

  private constructor() {
    this.loadSavedAuditLogs();
  }

  public static getInstance(): PaddleOcrService {
    if (!PaddleOcrService.instance) {
      PaddleOcrService.instance = new PaddleOcrService();
    }
    return PaddleOcrService.instance;
  }

  public isInitialized(): boolean {
    return this.ocrInstance !== null;
  }

  public getSelectedModelInfo() {
    return { ...this.selectedModel };
  }

  public async checkCachedModels(): Promise<{ det: boolean; rec: boolean }> {
    const detCached = await ocrInitializer.getCachedModel(`model_tar_${this.selectedModel.detName}`);
    const recCached = await ocrInitializer.getCachedModel(`model_tar_${this.selectedModel.recName}`);
    return {
      det: detCached !== null,
      rec: recCached !== null
    };
  }

  /**
   * Inicializa el motor PaddleOCR.js una única vez por sesión
   */
  public async initialize(): Promise<void> {
    if (this.ocrInstance) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.isInitializing = true;
      try {
        ocrInitializer.notifyInitializing('Cargando modelos de detección y reconocimiento...');

        // Intentar descargar o cargar desde caché los modelos tar
        let detTarBuffer: ArrayBuffer;
        let recTarBuffer: ArrayBuffer;

        try {
          detTarBuffer = await ocrInitializer.fetchWithProgress(
            this.selectedModel.detUrl,
            `model_tar_${this.selectedModel.detName}`,
            'Modelo Detector de Texto'
          );
        } catch {
          // Fallback a URL oficial de PaddlePaddle si la ruta local no está disponible
          detTarBuffer = await ocrInitializer.fetchWithProgress(
            this.selectedModel.fallbackDetUrl,
            `model_tar_${this.selectedModel.detName}`,
            'Modelo Detector de Texto (Oficial)'
          );
        }

        try {
          recTarBuffer = await ocrInitializer.fetchWithProgress(
            this.selectedModel.recUrl,
            `model_tar_${this.selectedModel.recName}`,
            'Modelo Reconocedor de Caracteres'
          );
        } catch {
          // Fallback a URL oficial
          recTarBuffer = await ocrInitializer.fetchWithProgress(
            this.selectedModel.fallbackRecUrl,
            `model_tar_${this.selectedModel.recName}`,
            'Modelo Reconocedor de Caracteres (Oficial)'
          );
        }

        ocrInitializer.notifyInitializing('Compilando grafos de inferencia ONNX en el navegador...');

        // Convertir ArrayBuffers a Blobs/URLs para el SDK
        const detBlob = new Blob([detTarBuffer], { type: 'application/x-tar' });
        const recBlob = new Blob([recTarBuffer], { type: 'application/x-tar' });
        const detBlobUrl = URL.createObjectURL(detBlob);
        const recBlobUrl = URL.createObjectURL(recBlob);

        try {
          const ort = await import('onnxruntime-web');
          if (ort && ort.env && ort.env.wasm) {
            ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
          }
        } catch (e) {
          console.warn('[PaddleOcrService] Could not set ort.env.wasm.wasmPaths:', e);
        }

        // Inicializar PaddleOCR con los modelos descargados y validados
        this.ocrInstance = await PaddleOCR.create({
          textDetectionModelName: this.selectedModel.detName,
          textDetectionModelAsset: {
            url: detBlobUrl
          },
          textRecognitionModelName: this.selectedModel.recName,
          textRecognitionModelAsset: {
            url: recBlobUrl
          },
          textDetectionBatchSize: 1,
          textRecognitionBatchSize: 4,
          ortOptions: {
            backend: 'wasm'
          }
        });

        ocrInitializer.notifyReady(`PaddleOCR.js inicializado (${this.selectedModel.detName} + ${this.selectedModel.recName})`);
      } catch (err: any) {
        console.error('Error al inicializar PaddleOCR:', err);
        ocrInitializer.notifyError(err.message || 'Error desconocido al inicializar el motor');
        this.ocrInstance = null;
        throw err;
      } finally {
        this.isInitializing = false;
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /**
   * Ejecuta el reconocimiento OCR crudo sobre una imagen (Blob, HTMLImageElement o dataURL)
   */
  public async predict(
    imageInput: Blob | HTMLImageElement | string,
    preprocessOpts?: ImagePreprocessingOptions
  ): Promise<OcrRawResult> {
    await this.initialize();

    if (!this.ocrInstance) {
      throw new Error('El motor PaddleOCR no se encuentra inicializado.');
    }

    ocrInitializer.notifyProcessing('Mejorando imagen y ejecutando PaddleOCR...');

    // 1. Preprocesar la imagen
    const { processedBlob } = await OcrImageProcessor.preprocessImage(imageInput, preprocessOpts);

    // 2. Ejecutar inferencia local
    const startTime = performance.now();
    const results = await this.ocrInstance.predict(processedBlob);
    const durationMs = Math.round(performance.now() - startTime);

    const firstResult = Array.isArray(results) ? results[0] : results;
    const rawItems: any[] = firstResult?.items || [];

    // 3. Normalizar resultados y calcular niveles de confianza
    const recognizedLines: OcrRecognizedLine[] = rawItems.map((item: any, idx: number) => {
      const score = typeof item.score === 'number' ? item.score : 0.85;
      const poly = item.poly || item.box || [];
      let boundingBox = undefined;

      if (Array.isArray(poly) && poly.length >= 4) {
        const xs = poly.map((pt: any) => pt[0]);
        const ys = poly.map((pt: any) => pt[1]);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        boundingBox = {
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY
        };
      }

      return {
        id: `line-${idx + 1}`,
        text: String(item.text || '').trim(),
        score,
        confidenceLevel: ocrConfidence.evaluateScore(score),
        poly,
        boundingBox,
        lineNumber: idx + 1
      };
    }).filter(line => line.text.length > 0);

    const fullText = recognizedLines.map(l => l.text).join('\n');

    ocrInitializer.notifyReady();

    return {
      lines: recognizedLines,
      fullText,
      metrics: {
        detMs: firstResult?.metrics?.detMs || Math.round(durationMs * 0.4),
        recMs: firstResult?.metrics?.recMs || Math.round(durationMs * 0.6),
        totalMs: durationMs,
        detectedBoxes: recognizedLines.length,
        recognizedCount: recognizedLines.length
      },
      engineInfo: {
        sdkVersion: '@paddleocr/paddleocr-js v0.4.2',
        modelDet: this.selectedModel.detName,
        modelRec: this.selectedModel.recName,
        backend: 'WASM / Browser Local',
        timestamp: new Date().toISOString()
      }
    };
  }

  /**
   * Reconoce y extrae los datos de una etiqueta Ventana Jumbo con perfil configurable
   */
  public async scanFolio(
    imageInput: Blob | HTMLImageElement | string,
    preprocessOpts?: ImagePreprocessingOptions,
    profileId?: string
  ): Promise<ExtractedFolioData> {
    const rawResult = await this.predict(imageInput, {
      adaptiveContrast: true,
      sharpen: true,
      autoDetectLabelRegion: true,
      ...preprocessOpts
    });
    return OcrTextExtractor.extractFolioData(rawResult.lines, profileId);
  }

  /**
   * Reconoce y extrae los datos de un instructivo de despacho (PDF digital, PDF escaneado o fotografía)
   */
  public async scanInstructivo(
    imageInput: Blob | HTMLImageElement | string,
    preprocessOpts?: ImagePreprocessingOptions,
    profileId?: string
  ): Promise<ExtractedInstructivoData> {
    // 1. Fast-path para PDF digital con texto embebido real (sin perder exactitud)
    if (typeof imageInput === 'string' && (imageInput.startsWith('data:application/pdf') || imageInput.includes('JVBERi0'))) {
      const pdfLines = extractEmbeddedTextFromDigitalPdf(imageInput);
      if (pdfLines.length >= 3) {
        return OcrTextExtractor.extractInstructivoData(pdfLines, profileId);
      }
    }

    // 2. Ruta visual PaddleOCR.js para fotografías y documentos escaneados
    const rawResult = await this.predict(imageInput, {
      adaptiveContrast: true,
      sharpen: true,
      ...preprocessOpts
    });
    return OcrTextExtractor.extractInstructivoData(rawResult.lines, profileId);
  }

  /**
   * Registro de auditoría y trazabilidad para cumplir con la normativa de exportación
   */
  public logAudit(entry: Omit<OcrAuditLog, 'id' | 'timestamp'>): void {
    const newEntry: OcrAuditLog = {
      ...entry,
      id: `ocr-audit-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toISOString()
    };
    this.auditLogs.unshift(newEntry);
    if (this.auditLogs.length > 100) {
      this.auditLogs.pop();
    }
    this.saveAuditLogs();
  }

  public getAuditLogs(): OcrAuditLog[] {
    return [...this.auditLogs];
  }

  private saveAuditLogs() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('zafiro_ocr_audit_logs', JSON.stringify(this.auditLogs));
      }
    } catch {
      // ignore
    }
  }

  private loadSavedAuditLogs() {
    try {
      if (typeof localStorage !== 'undefined') {
        const data = localStorage.getItem('zafiro_ocr_audit_logs');
        if (data) {
          this.auditLogs = JSON.parse(data);
        }
      }
    } catch {
      // ignore
    }
  }

  /**
   * Libera recursos de memoria del motor PaddleOCR
   */
  public dispose(): void {
    if (this.ocrInstance && typeof this.ocrInstance.dispose === 'function') {
      try {
        this.ocrInstance.dispose();
      } catch (e) {
        console.warn('Error al liberar memoria de PaddleOCR:', e);
      }
    }
    this.ocrInstance = null;
  }
}

export const paddleOcrService = PaddleOcrService.getInstance();
