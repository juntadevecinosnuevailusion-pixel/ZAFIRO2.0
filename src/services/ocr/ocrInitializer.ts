/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - PADDLEOCR INITIALIZER
 * Gestión del ciclo de vida del motor PaddleOCR.js, descarga controlada y caché en IndexedDB
 */

import { OcrEngineStatus } from './ocrTypes';

export interface OcrInitProgress {
  status: OcrEngineStatus;
  progressPercent: number; // 0 - 100
  statusMessage: string;
  error?: string;
}

export type InitProgressCallback = (progress: OcrInitProgress) => void;

const DB_NAME = 'zafiro_paddle_ocr_db';
const STORE_NAME = 'ocr_models_store';
const DB_VERSION = 1;

export class OcrInitializer {
  private static instance: OcrInitializer;
  private status: OcrEngineStatus = 'NOT_INITIALIZED';
  private currentProgress: OcrInitProgress = {
    status: 'NOT_INITIALIZED',
    progressPercent: 0,
    statusMessage: 'Motor OCR no inicializado'
  };
  private listeners: Set<InitProgressCallback> = new Set();
  private dbPromise: Promise<IDBDatabase> | null = null;

  private constructor() {
    this.initIndexedDb();
  }

  public static getInstance(): OcrInitializer {
    if (!OcrInitializer.instance) {
      OcrInitializer.instance = new OcrInitializer();
    }
    return OcrInitializer.instance;
  }

  public getStatus(): OcrEngineStatus {
    return this.status;
  }

  public getProgress(): OcrInitProgress {
    return { ...this.currentProgress };
  }

  public subscribe(cb: InitProgressCallback): () => void {
    this.listeners.add(cb);
    cb(this.currentProgress);
    return () => this.listeners.delete(cb);
  }

  private updateState(status: OcrEngineStatus, percent: number, msg: string, error?: string) {
    this.status = status;
    this.currentProgress = {
      status,
      progressPercent: Math.min(100, Math.max(0, percent)),
      statusMessage: msg,
      error
    };
    for (const listener of this.listeners) {
      try {
        listener(this.currentProgress);
      } catch (e) {
        console.warn('Error in OCR progress listener:', e);
      }
    }
  }

  /**
   * Abre o inicializa la base de datos IndexedDB para caché local de modelos
   */
  private initIndexedDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        return reject(new Error('IndexedDB no soportado en este entorno'));
      }

      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Error al abrir IndexedDB'));
    });

    return this.dbPromise;
  }

  /**
   * Recupera un modelo cacheado desde IndexedDB
   */
  public async getCachedModel(key: string): Promise<ArrayBuffer | null> {
    try {
      const db = await this.initIndexedDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Guarda un modelo en IndexedDB para funcionamiento sin re-descarga
   */
  public async setCachedModel(key: string, data: ArrayBuffer): Promise<void> {
    try {
      const db = await this.initIndexedDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(data, key);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      });
    } catch {
      // Ignorar fallos de cuota silenciosamente
    }
  }

  /**
   * Descarga controlada con reporte de porcentaje y caché local
   */
  public async fetchWithProgress(url: string, cacheKey: string, label: string): Promise<ArrayBuffer> {
    // 1. Revisar caché en IndexedDB
    const cached = await this.getCachedModel(cacheKey);
    if (cached) {
      this.updateState('DOWNLOADING_MODELS', 100, `${label} cargado desde caché local.`);
      return cached;
    }

    this.updateState('DOWNLOADING_MODELS', 10, `Iniciando descarga de ${label}...`);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status} al descargar ${label} desde ${url}`);
    }

    const contentLength = response.headers.get('content-length');
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

    if (!response.body || totalBytes === 0) {
      const buffer = await response.arrayBuffer();
      await this.setCachedModel(cacheKey, buffer);
      return buffer;
    }

    const reader = response.body.getReader();
    let receivedBytes = 0;
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        receivedBytes += value.length;
        const percent = Math.round((receivedBytes / totalBytes) * 90) + 10;
        const mb = (receivedBytes / (1024 * 1024)).toFixed(1);
        const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
        this.updateState('DOWNLOADING_MODELS', percent, `Descargando ${label}: ${mb}MB / ${totalMb}MB (${percent}%)`);
      }
    }

    const allBytes = new Uint8Array(receivedBytes);
    let position = 0;
    for (const chunk of chunks) {
      allBytes.set(chunk, position);
      position += chunk.length;
    }

    const arrayBuffer = allBytes.buffer;
    await this.setCachedModel(cacheKey, arrayBuffer);
    return arrayBuffer;
  }

  public notifyInitializing(msg: string) {
    this.updateState('INITIALIZING', 95, msg);
  }

  public notifyReady(msg: string = 'Motor PaddleOCR listo para reconocimiento local.') {
    this.updateState('READY', 100, msg);
  }

  public notifyError(errorMsg: string) {
    this.updateState('ERROR', 0, `Error en motor OCR: ${errorMsg}`, errorMsg);
  }

  public notifyProcessing(msg: string = 'Reconociendo texto con PaddleOCR...') {
    this.updateState('PROCESSING', 100, msg);
  }
}

export const ocrInitializer = OcrInitializer.getInstance();
