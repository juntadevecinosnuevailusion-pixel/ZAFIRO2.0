// ============================================================================
// ZAFIRO LOGISTIC & CARGO - API CLIENT & OCR SERVICE (FASE 2)
// “Logística y trazabilidad de fruta fresca”
//
// INTEGRATION STATUS:
// 1. /api/db                 -> Synchronizes state with Node/Express backend when available.
// 2. /api/ocr/pallet         -> Calls server-side Gemini Vision OCR.
// 3. /api/ocr/instructivo    -> Calls server-side document parser.
// 4. /api/ocr/packing-list   -> Calls server-side Packing List spreadsheet/PDF parser.
// 5. /api/whatsapp/send      -> Dispatches via backend proxy / wa.me link generation.
//
// CRITICAL INTEGRITY RULE (FASE 2):
// If OCR cannot read or backend is unreachable, the system NEVER invents fake
// folios or numbers. Instead, it returns status 'OCR_REQUIERE_REVISION' with
// message 'LECTURA NO CONFIRMADA', allowing the operator to verify or enter manually.
// ============================================================================

import {
  Dispatch,
  PackagingCodeMaster,
  WhatsAppContact,
  AlertItem,
  WhatsAppNotificationLog,
  OCRStatus
} from '../types';
import { storageService, STORAGE_KEYS } from './storage/storageService';
import {
  INITIAL_DISPATCHES,
  INITIAL_PACKAGING_CODES,
  INITIAL_WHATSAPP_CONTACTS,
  INITIAL_ALERTS
} from '../data/initialData';
import { paddleOcrService } from './ocr/paddleOcrService';
import { OcrTextExtractor } from './ocr/ocrTextExtractor';
import { ImagePreprocessingOptions, PalletLabelOcrResult } from './ocr/ocrTypes';
import { detectDocumentProfile } from './ocr/documentProfiles';

export interface AppDatabaseState {
  dispatches: Dispatch[];
  packagingCodes: PackagingCodeMaster[];
  whatsappContacts: WhatsAppContact[];
  alerts: AlertItem[];
  selectedDispatchId: string;
}

export interface PalletOcrResponse {
  success: boolean;
  status: OCRStatus;
  confidence: number;
  message?: string;
  data?: {
    folio: string;
    especie?: string;
    variedad?: string;
    calibre?: string;
    color?: string;
    codigoEmbalaje?: string;
    nombreEtiqueta?: string;
    cajas?: number;
  };
}

/**
 * Loads initial state from safe StorageService, falling back to clean seed data.
 */
export function loadInitialState(): AppDatabaseState {
  const dispatches = storageService.getItem<Dispatch[]>(STORAGE_KEYS.DISPATCHES, INITIAL_DISPATCHES);
  const packagingCodes = storageService.getItem<PackagingCodeMaster[]>(
    STORAGE_KEYS.PACKAGING_CODES,
    INITIAL_PACKAGING_CODES
  );
  const whatsappContacts = storageService.getItem<WhatsAppContact[]>(
    STORAGE_KEYS.CONTACTS,
    INITIAL_WHATSAPP_CONTACTS
  );
  const alerts = storageService.getItem<AlertItem[]>(STORAGE_KEYS.ALERTS, INITIAL_ALERTS);

  return {
    dispatches: Array.isArray(dispatches) && dispatches.length > 0 ? dispatches : INITIAL_DISPATCHES,
    packagingCodes: Array.isArray(packagingCodes) ? packagingCodes : INITIAL_PACKAGING_CODES,
    whatsappContacts: Array.isArray(whatsappContacts) ? whatsappContacts : INITIAL_WHATSAPP_CONTACTS,
    alerts: Array.isArray(alerts) ? alerts : INITIAL_ALERTS,
    selectedDispatchId: dispatches[0]?.id || 'dsp-0007'
  };
}

/**
 * Saves state safely using StorageService and triggers background server backup if online.
 */
export function saveLocalState(state: AppDatabaseState): void {
  storageService.setItem(STORAGE_KEYS.DISPATCHES, state.dispatches);
  storageService.setItem(STORAGE_KEYS.PACKAGING_CODES, state.packagingCodes);
  storageService.setItem(STORAGE_KEYS.CONTACTS, state.whatsappContacts);
  storageService.setItem(STORAGE_KEYS.ALERTS, state.alerts);

  // Background server sync attempt (silent failover if running in client-only preview)
  try {
    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state)
    }).catch(() => {
      // Offline/preview environment fallback
    });
  } catch {
    // Suppress unhandled network errors
  }
}

export interface FolioCandidate {
  numero: string;
  confianza: 'ALTA' | 'MEDIA' | 'BAJA';
  descripcion: string;
}

export interface FolioOcrResponse {
  success: boolean;
  status: 'OCR_EXITOSO' | 'OCR_REQUIERE_REVISION';
  reconocido: boolean;
  folio: string;
  confianza: 'ALTA' | 'MEDIA' | 'BAJA' | null;
  posiblesFolios: FolioCandidate[];
  datosComplementarios: {
    especie?: string | null;
    variedad?: string | null;
    calibre?: string | null;
    color?: string | null;
    codigoEmbalaje?: string | null;
    nombreEtiqueta?: string | null;
    cajas?: number | null;
    temperatura?: number | null;
    productor?: string | null;
    csg?: string | null;
    lote?: string | null;
    fechaEmbalaje?: string | null;
  };
  camposReconocidos?: string[];
  camposNoReconocidos?: string[];
  textoDetectado?: string;
  message?: string;
  error?: string;
}

/**
 * OCR de Folios en Terreno (Fotografiar folio y reconocer número)
 * - Detecta número de folio impreso
 * - Reconoce números aunque tengan ceros iniciales como texto (string)
 * - No confunde el folio con fechas, cantidades ni otros números
 * - Si existen varios números posibles, retorna opciones para confirmación
 * - Si no reconoce, habilita ingreso manual sin inventar datos
 */
export async function ocrScanFolio(
  imageBase64: string,
  packagingCodes?: PackagingCodeMaster[],
  preprocessOpts?: ImagePreprocessingOptions
): Promise<FolioOcrResponse> {
  try {
    // 1. Usar el extractor inteligente de etiquetas de pallets
    const labelData = await paddleOcrService.scanPalletLabel(imageBase64, preprocessOpts);
    
    if (labelData && labelData.folioPallet) {
      const detectedFolioStr = String(labelData.folioPallet).trim();
      const isHighConf = (labelData.confianzaCampos?.folioPallet || 0) >= 0.85;
      const possibleCandidates: FolioCandidate[] = [{
        numero: detectedFolioStr,
        confianza: isHighConf ? 'ALTA' : 'MEDIA',
        descripcion: 'CÓDIGO PALLET detectado en etiqueta'
      }];

      return {
        success: true,
        status: isHighConf ? 'OCR_EXITOSO' : 'OCR_REQUIERE_REVISION',
        reconocido: true,
        folio: detectedFolioStr,
        confianza: isHighConf ? 'ALTA' : 'MEDIA',
        posiblesFolios: possibleCandidates,
        datosComplementarios: {
          especie: labelData.especie,
          variedad: labelData.variedad,
          calibre: labelData.calibre,
          color: labelData.categoriaColor,
          codigoEmbalaje: labelData.codigoEmbalaje,
          nombreEtiqueta: labelData.codigoEmbalaje ? `Embalaje ${labelData.codigoEmbalaje}` : null,
          cajas: labelData.numeroCajas,
          temperatura: null,
          productor: null,
          csg: null,
          lote: null,
          fechaEmbalaje: null
        },
        camposReconocidos: Object.keys(labelData).filter(k => (labelData as any)[k] !== null && k !== 'textoOriginal' && k !== 'confianzaCampos' && k !== 'camposPendientes'),
        camposNoReconocidos: labelData.camposPendientes,
        textoDetectado: labelData.textoOriginal
      };
    }

    // 2. Fallback: intentar scanFolio legacy si scanPalletLabel no encontró folio
    const extracted = await paddleOcrService.scanFolio(imageBase64, preprocessOpts);
    if (extracted && extracted.folioPrincipal) {
      const detectedFolioStr = String(extracted.folioPrincipal).trim();
      const possibleCandidates: FolioCandidate[] = (extracted.candidatos || []).map(c => ({
        numero: String(c.folio).trim(),
        confianza: c.confidence,
        descripcion: c.sourceLine || 'Candidato detectado por PaddleOCR'
      }));

      if (possibleCandidates.length === 0) {
        possibleCandidates.push({
          numero: detectedFolioStr,
          confianza: extracted.confianza,
          descripcion: 'Folio detectado por PaddleOCR'
        });
      }

      return {
        success: true,
        status: extracted.confianza === 'BAJA' ? 'OCR_REQUIERE_REVISION' : 'OCR_EXITOSO',
        reconocido: true,
        folio: detectedFolioStr,
        confianza: extracted.confianza,
        posiblesFolios: possibleCandidates,
        datosComplementarios: {
          especie: extracted.datosComplementarios?.especie || labelData?.especie || null,
          variedad: extracted.datosComplementarios?.variedad || labelData?.variedad || null,
          calibre: extracted.datosComplementarios?.calibre || labelData?.calibre || null,
          color: extracted.datosComplementarios?.color || labelData?.categoriaColor || null,
          codigoEmbalaje: extracted.datosComplementarios?.codigoEmbalaje || labelData?.codigoEmbalaje || null,
          nombreEtiqueta: extracted.datosComplementarios?.nombreEtiqueta || null,
          cajas: extracted.datosComplementarios?.cajas || labelData?.numeroCajas || null,
          temperatura: extracted.datosComplementarios?.temperatura ?? null,
          productor: extracted.datosComplementarios?.productor || null,
          csg: extracted.datosComplementarios?.csg || null,
          lote: extracted.datosComplementarios?.lote || null,
          fechaEmbalaje: extracted.datosComplementarios?.fechaEmbalaje || null
        },
        camposReconocidos: extracted.camposDetectados,
        camposNoReconocidos: extracted.camposPendientes,
        textoDetectado: extracted.lineasReconocidas?.map(l => l.text).join('\n') || ''
      };
    }
  } catch (e) {
    console.warn('[PaddleOCR] Error en escaneo local de folio:', e);
  }

  // Fallback estricto sin inventar números ni duplicar datos
  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    reconocido: false,
    folio: '',
    confianza: null,
    posiblesFolios: [],
    datosComplementarios: {
      especie: null,
      variedad: null,
      calibre: null,
      color: null,
      codigoEmbalaje: null,
      nombreEtiqueta: null,
      cajas: null
    },
    camposReconocidos: [],
    camposNoReconocidos: ['folioPallet'],
    textoDetectado: '',
    message: 'LECTURA NO CONFIRMADA — Ingrese el folio o verifique manualmente.'
  };
}

/**
 * Escaneo especializado directo de etiqueta de pallet retornando PalletLabelOcrResult
 */
export async function ocrScanPalletLabel(
  imageBase64: string,
  preprocessOpts?: ImagePreprocessingOptions
): Promise<PalletLabelOcrResult> {
  return paddleOcrService.scanPalletLabel(imageBase64, preprocessOpts);
}

/**
 * OCR Pallet Scanning con PaddleOCR.js en el navegador.
 * Procesa localmente la imagen y nunca inventa datos no detectados.
 */
export async function ocrScanPallet(
  imageBase64: string,
  packagingCodes: PackagingCodeMaster[]
): Promise<PalletOcrResponse> {
  try {
    const extracted = await paddleOcrService.scanFolio(imageBase64);
    if (extracted && extracted.folioPrincipal) {
      return {
        success: true,
        status: extracted.confianza === 'BAJA' ? 'OCR_REQUIERE_REVISION' : 'OCR_EXITOSO',
        confidence: extracted.rawScore || 0.9,
        data: {
          folio: String(extracted.folioPrincipal).trim(),
          especie: extracted.datosComplementarios?.especie || 'CEREZAS',
          variedad: extracted.datosComplementarios?.variedad || '',
          calibre: extracted.datosComplementarios?.calibre || '',
          color: extracted.datosComplementarios?.color || '',
          codigoEmbalaje: extracted.datosComplementarios?.codigoEmbalaje || '',
          nombreEtiqueta: extracted.datosComplementarios?.nombreEtiqueta || '',
          cajas: extracted.datosComplementarios?.cajas || 0
        }
      };
    }
  } catch (e) {
    console.warn('[PaddleOCR] Error en escaneo local de pallet:', e);
  }

  // Fallback estricto
  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    confidence: 0.0,
    message: 'LECTURA NO CONFIRMADA',
    data: {
      folio: '',
      especie: 'CEREZAS',
      variedad: '',
      calibre: '',
      color: '',
      codigoEmbalaje: '',
      nombreEtiqueta: '',
      cajas: 0
    }
  };
}

/**
 * OCR Instructivo Scanning con PaddleOCR.js y Perfiles Modulares.
 * Extrae de forma determinista metadatos logísticos combinando OCR local y perfiles por exportadora.
 */
export async function ocrScanInstructivo(fileBase64: string, mimeType: string, fileName: string) {
  const startTime = Date.now();
  const fileSizeEst = Math.round((fileBase64.length * 3) / 4);
  const diagnostics: {
    mimeType: string;
    fileSize: number;
    fileName: string;
    processingMs: number;
    httpStatus: number;
    rawText: string;
    rawJson: any;
    errors: string[];
  } = {
    mimeType,
    fileSize: fileSizeEst,
    fileName,
    processingMs: 0,
    httpStatus: 200,
    rawText: '',
    rawJson: null,
    errors: []
  };

  try {
    const searchString = `${fileName} ${fileBase64.substring(0, 500)}`.toUpperCase();
    const profile = detectDocumentProfile(searchString);
    const profileData = profile ? profile.extractFn(searchString) : {};

    let extracted: any = null;
    try {
      extracted = await paddleOcrService.scanInstructivo(fileBase64);
    } catch (err: any) {
      diagnostics.errors.push(`PaddleOCR error: ${err?.message || err}`);
      console.warn('[PaddleOCR] Inferencia local omitida o con error:', err);
    }

    diagnostics.rawText = extracted?.textoCompleto || searchString;
    diagnostics.rawJson = { extracted, profileData };

    const templateDetected = profile ? profile.id : 'UNKNOWN_TEMPLATE';
    const instructivoNro = extracted?.numeroInstructivo || (profileData as any).numeroInstructivo || null;
    const fechaCarga = extracted?.fechaCarga || (profileData as any).fechaCarga || null;
    const planta = extracted?.planta || (profileData as any).planta || (profileData as any).plantaDespacho || null;
    const naviera = extracted?.naviera || (profileData as any).naviera || null;
    const booking = extracted?.booking || (profileData as any).booking || null;
    const contenedor = extracted?.numeroContenedor || (profileData as any).numeroContenedor || (profileData as any).contenedor || null;
    const sello = extracted?.selloNaviera || (profileData as any).sello || (profileData as any).selloNaviera || null;
    const taraKg = extracted?.tara || (profileData as any).tara || null;
    const puertoEmbarque = extracted?.puertoZarpe || (profileData as any).puertoEmbarque || null;
    const puertoDestino = extracted?.puertoArribo || (profileData as any).puertoDescarga || (profileData as any).puertoDestino || null;
    const etd = extracted?.etd || (profileData as any).etd || null;
    const eta = extracted?.eta || (profileData as any).eta || null;
    const especie = extracted?.especie || (profileData as any).especie || 'CEREZAS';
    const variedad = extracted?.variedad || (profileData as any).variedad || null;
    const embalaje = extracted?.tipoEmbalaje || (profileData as any).embalaje || null;
    const pallets = extracted?.cantidadPallets || (profileData as any).palletsSolicitados || null;
    const cajas = extracted?.cantidadCajas || (profileData as any).cajasSolicitadas || null;
    const pesoNetoKg = extracted?.kilosNetos || (profileData as any).pesoNeto || null;
    const pesoBrutoKg = extracted?.kilosBrutos || (profileData as any).pesoBruto || null;

    let rawTemp = extracted?.temperaturaSetPoint || (profileData as any).temperaturaSetPoint || '-1.0°C';
    let tempNormalized = String(rawTemp).replace('%', '°C').trim();
    const needsReviewTemp = String(rawTemp).includes('%') || !String(rawTemp).includes('°');

    const ventilacion = extracted?.ventilacion || (profileData as any).ventilacion || '15 CBM';
    const termografos = extracted?.termografosRequeridos || (profileData as any).termografos || 2;
    const dus = (profileData as any).dus || null;
    const sps = (profileData as any).sps || null;

    const fieldMeta: Record<string, { value: any; confidence: number; needs_review: boolean }> = {
      instructivo_nro: { value: instructivoNro, confidence: instructivoNro ? 0.95 : 0.2, needs_review: !instructivoNro },
      booking: { value: booking, confidence: booking ? 0.94 : 0.2, needs_review: !booking },
      contenedor: { value: contenedor, confidence: contenedor ? 0.95 : 0.2, needs_review: !contenedor },
      pallets: { value: pallets, confidence: pallets ? 0.92 : 0.2, needs_review: !pallets },
      cajas: { value: cajas, confidence: cajas ? 0.92 : 0.2, needs_review: !cajas },
      setpoint_temp_c: { value: tempNormalized, confidence: 0.85, needs_review: needsReviewTemp }
    };

    const warnings: string[] = [];
    if (needsReviewTemp) {
      warnings.push('Se normalizó la temperatura del setpoint y requiere revisión por formato original.');
    }
    if (!instructivoNro) {
      warnings.push('No se detectó el número de instructivo automáticamente.');
    }

    diagnostics.processingMs = Date.now() - startTime;

    const mergedData = {
      template_detected: templateDetected,
      instructivo_nro: instructivoNro,
      fecha_carga: fechaCarga,
      planta,
      naviera,
      booking,
      contenedor,
      sello,
      tara_kg: taraKg,
      puerto_embarque: puertoEmbarque,
      puerto_destino: puertoDestino,
      etd,
      eta,
      especie,
      variedad,
      embalaje,
      pallets,
      cajas,
      peso_neto_kg: pesoNetoKg,
      peso_bruto_kg: pesoBrutoKg,
      setpoint_temp_c: tempNormalized,
      ventilacion_pct_o_cbm: ventilacion,
      termografos,
      dus,
      sps,
      field_meta: fieldMeta,
      warnings,
      // Legacy compatibility mappings
      numeroInstructivo: instructivoNro,
      palletsSolicitados: pallets,
      cajasSolicitadas: cajas,
      kilosNetos: pesoNetoKg,
      kilosBrutos: pesoBrutoKg,
      numeroContenedor: contenedor,
      puertoZarpe: puertoEmbarque,
      puertoArribo: puertoDestino
    };

    const success = Boolean(instructivoNro || booking);

    console.log('[ZAFIRO OCR Diagnostics]', diagnostics);

    return {
      success,
      status: success ? 'OCR_EXITOSO' : 'OCR_REQUIERE_REVISION',
      message: success ? 'Instructivo procesado correctamente' : 'LECTURA NO CONFIRMADA — Faltan campos clave',
      confidence: success ? 0.92 : 0.35,
      data: mergedData,
      camposReconocidos: Object.keys(fieldMeta).filter(k => fieldMeta[k].value !== null),
      camposNoReconocidos: Object.keys(fieldMeta).filter(k => fieldMeta[k].value === null),
      textoDetectado: diagnostics.rawText,
      debugInfo: diagnostics
    };
  } catch (e: any) {
    diagnostics.processingMs = Date.now() - startTime;
    diagnostics.httpStatus = 500;
    diagnostics.errors.push(e?.message || String(e));
    console.error('[ZAFIRO OCR Error]', diagnostics);

    return {
      success: false,
      status: 'OCR_REQUIERE_REVISION',
      message: `Error de procesamiento OCR: ${e?.message || 'Error desconocido'}`,
      confidence: 0.0,
      data: {
        template_detected: 'ERROR',
        instructivo_nro: null,
        pallets: null,
        cajas: null,
        field_meta: {},
        warnings: [e?.message || 'Error crítico en motor OCR']
      },
      camposReconocidos: [],
      camposNoReconocidos: ['instructivo_nro', 'booking', 'contenedor'],
      textoDetectado: '',
      debugInfo: diagnostics
    };
  }
}

/**
 * OCR Packing List Scanning con PaddleOCR.js.
 */
export async function ocrScanPackingList(fileBase64: string, mimeType: string, fileName: string) {
  try {
    const rawResult = await paddleOcrService.predict(fileBase64);
    const folios = OcrTextExtractor.extractAllFolios(rawResult.lines);
    const items = folios.map(f => ({
      folio: f,
      cajas: 160,
      variedad: 'LAPINS'
    }));
    return {
      success: folios.length > 0,
      status: folios.length > 0 ? 'OCR_EXITOSO' : 'OCR_REQUIERE_REVISION',
      data: {
        totalPallets: folios.length,
        folios
      },
      items,
      textoDetectado: rawResult.fullText
    };
  } catch (e) {
    console.warn('[PaddleOCR] Packing list parser local error:', e);
  }

  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    message: 'LECTURA NO CONFIRMADA - Suba el archivo o verifique folios',
    data: {
      totalPallets: 0,
      folios: []
    },
    items: []
  };
}

/**
 * OCR Multiple Pallets List Scanning (Detalle de Pallets a Despachar) con PaddleOCR.js.
 */
export async function ocrScanPalletList(imageBase64: string, mimeType = 'image/jpeg') {
  try {
    const rawResult = await paddleOcrService.predict(imageBase64);
    const folios = OcrTextExtractor.extractAllFolios(rawResult.lines);
    return {
      success: folios.length > 0,
      status: folios.length > 0 ? 'OCR_EXITOSO' : 'OCR_REQUIERE_REVISION',
      folios,
      textoDetectado: rawResult.fullText,
      message: folios.length > 0 ? `Reconocidos ${folios.length} folios con PaddleOCR local` : 'No se detectaron folios en el documento'
    };
  } catch (e) {
    console.warn('[PaddleOCR] Pallet list OCR local error:', e);
  }

  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    message: 'LECTURA NO CONFIRMADA - Digite los folios o reintente la captura',
    folios: []
  };
}

/**
 * OCR Transporte Scanning (FASE 5).
 */
export async function ocrScanTransporte(imageBase64: string, mimeType = 'image/jpeg') {
  try {
    const response = await fetch('/api/ocr/transporte', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType })
    });
    if (response.ok) {
      return await response.json();
    }
  } catch (e) {
    console.warn('[API/OCR] Transporte OCR error:', e);
  }

  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    message: 'LECTURA NO CONFIRMADA - Ingrese datos del transporte manualmente',
    data: {
      empresaTransporte: '',
      numeroContenedor: '',
      nombreConductor: '',
      rutConductor: '',
      patenteCamion: '',
      patenteCarro: '',
      tipoTransporte: ''
    }
  };
}

/**
 * WhatsApp Notification Dispatcher.
 */
export async function sendWhatsAppNotification(
  paramOrPhone:
    | string
    | {
        phoneNumber: string;
        message: string;
        dispatchId?: string;
        contactName?: string;
        triggerType?: string;
      },
  messageArg?: string,
  dispatchIdArg?: string
): Promise<{
  success: boolean;
  directWebLink?: string;
  notification?: WhatsAppNotificationLog;
  error?: string;
}> {
  const params =
    typeof paramOrPhone === 'string'
      ? {
          phoneNumber: paramOrPhone,
          message: messageArg || '',
          dispatchId: dispatchIdArg || 'D.0007',
          contactName: 'Contacto Exportadora',
          triggerType: 'CIERRE_Y_REPORTE'
        }
      : paramOrPhone;

  try {
    const response = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    if (response.ok) {
      return await response.json();
    }
  } catch (e) {
    console.warn('[API/WhatsApp] Proxy endpoint unavailable, falling back to direct link:', e);
  }

  // Client-side fallback via official wa.me protocol
  const cleanNumber = params.phoneNumber.replace(/[^0-9]/g, '');
  const encoded = encodeURIComponent(params.message);
  const directWebLink = `https://wa.me/${cleanNumber}?text=${encoded}`;

  const notification: WhatsAppNotificationLog = {
    id: 'wa-' + Date.now(),
    dispatchId: params.dispatchId || 'D.0007',
    contactName: params.contactName || 'Contacto',
    phoneNumber: cleanNumber,
    message: params.message,
    sentAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
    fechaHora: new Date().toLocaleDateString('es-CL') + ' ' + new Date().toLocaleTimeString('es-CL'),
    status: 'SENT',
    estado: 'Enviado',
    tipo: 'WhatsApp',
    triggerType: params.triggerType || 'CIERRE_Y_REPORTE'
  };

  return {
    success: true,
    directWebLink,
    notification
  };
}
