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
import { ImagePreprocessingOptions, ValidatedOcrField } from './ocr/ocrTypes';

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
    tipoEmbalaje?: string | null;
    codigoEmbalaje?: string | null;
    nombreEtiqueta?: string | null;
    cajas?: number | null;
    temperatura?: number | null;
    productor?: string | null;
    csg?: string | null;
    lote?: string | null;
    fechaEmbalaje?: string | null;
  };
  profileUsed?: string;
  validatedFields?: Record<string, ValidatedOcrField<any>>;
  camposReconocidos?: string[];
  camposNoReconocidos?: string[];
  textoDetectado?: string;
  message?: string;
  error?: string;
}

/**
 * OCR Ventana Jumbo en Terreno (Fotografiar etiqueta y reconocer folio y atributos)
 * - Detecta número de folio impreso preservando ceros iniciales como texto (string)
 * - Diferencia letras y números similares generando alternativas
 * - Nunca inventa datos no reconocidos
 */
export async function ocrScanFolio(
  imageBase64: string,
  packagingCodes?: PackagingCodeMaster[],
  preprocessOpts?: ImagePreprocessingOptions,
  profileId?: string
): Promise<FolioOcrResponse> {
  try {
    const extracted = await paddleOcrService.scanFolio(imageBase64, preprocessOpts, profileId);
    if (extracted && (extracted.folioPrincipal || extracted.camposDetectados.length > 0)) {
      const detectedFolioStr = String(extracted.folioPrincipal || '').trim();
      const possibleCandidates: FolioCandidate[] = (extracted.candidatos || []).map(c => ({
        numero: String(c.folio).trim(),
        confianza: c.confidence,
        descripcion: c.sourceLine || 'Candidato detectado por PaddleOCR'
      }));

      // Enriquecer nombreEtiqueta desde tabla maestra SOLO si el código fue realmente detectado
      const detectedCode = extracted.datosComplementarios?.codigoEmbalaje;
      const masterMatch = detectedCode && packagingCodes
        ? packagingCodes.find(pc => pc.codigo.toUpperCase() === detectedCode.toUpperCase())
        : undefined;

      return {
        success: Boolean(detectedFolioStr),
        status: !detectedFolioStr || extracted.confianza === 'BAJA' ? 'OCR_REQUIERE_REVISION' : 'OCR_EXITOSO',
        reconocido: Boolean(detectedFolioStr),
        folio: detectedFolioStr,
        confianza: extracted.confianza,
        posiblesFolios: possibleCandidates,
        datosComplementarios: {
          especie: extracted.datosComplementarios?.especie || null,
          variedad: extracted.datosComplementarios?.variedad || null,
          calibre: extracted.datosComplementarios?.calibre || null,
          color: extracted.datosComplementarios?.color || null,
          tipoEmbalaje: extracted.datosComplementarios?.tipoEmbalaje || masterMatch?.nombreEtiqueta || null,
          codigoEmbalaje: detectedCode || null,
          nombreEtiqueta: extracted.datosComplementarios?.nombreEtiqueta || masterMatch?.nombreEtiqueta || null,
          cajas: extracted.datosComplementarios?.cajas ?? null,
          temperatura: extracted.datosComplementarios?.temperatura ?? null,
          productor: extracted.datosComplementarios?.productor || null,
          csg: extracted.datosComplementarios?.csg || null,
          lote: extracted.datosComplementarios?.lote || null,
          fechaEmbalaje: extracted.datosComplementarios?.fechaEmbalaje || null
        },
        profileUsed: extracted.profileUsed,
        validatedFields: extracted.validatedFields,
        camposReconocidos: extracted.camposDetectados,
        camposNoReconocidos: extracted.camposPendientes,
        textoDetectado: extracted.lineasReconocidas?.map(l => l.text).join('\n') || ''
      };
    }
  } catch (e) {
    console.warn('[PaddleOCR] Error en escaneo local de folio:', e);
  }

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
      tipoEmbalaje: null,
      codigoEmbalaje: null,
      nombreEtiqueta: null,
      cajas: null
    },
    camposReconocidos: [],
    camposNoReconocidos: ['folio', 'especie', 'variedad', 'calibre', 'color', 'tipoEmbalaje', 'codigoEmbalaje', 'cajas'],
    message: 'REVISIÓN MANUAL REQUERIDA - No se detectaron campos legibles, corrija o reintente la captura'
  };
}

/**
 * OCR Pallet Scanning con PaddleOCR.js en el navegador (cero invención).
 */
export async function ocrScanPallet(
  imageBase64: string,
  packagingCodes: PackagingCodeMaster[]
): Promise<PalletOcrResponse> {
  const res = await ocrScanFolio(imageBase64, packagingCodes);
  if (res.success && res.folio) {
    return {
      success: true,
      status: res.status,
      confidence: res.confianza === 'ALTA' ? 0.93 : res.confianza === 'MEDIA' ? 0.74 : 0.5,
      data: {
        folio: res.folio,
        especie: res.datosComplementarios.especie || undefined,
        variedad: res.datosComplementarios.variedad || undefined,
        calibre: res.datosComplementarios.calibre || undefined,
        color: res.datosComplementarios.color || undefined,
        codigoEmbalaje: res.datosComplementarios.codigoEmbalaje || undefined,
        nombreEtiqueta: res.datosComplementarios.nombreEtiqueta || undefined,
        cajas: res.datosComplementarios.cajas ?? undefined
      }
    };
  }

  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    confidence: 0.0,
    message: 'LECTURA NO CONFIRMADA',
    data: {
      folio: ''
    }
  };
}

/**
 * OCR Instructivo Scanning con PaddleOCR.js y perfiles adaptables (PDF digital, PDF escaneado, fotos).
 * Sin datos de cadena de frío y sin inventar campos no reconocidos.
 */
export async function ocrScanInstructivo(
  fileBase64: string,
  mimeType: string,
  fileName: string,
  profileId?: string
) {
  try {
    const extracted = await paddleOcrService.scanInstructivo(fileBase64, undefined, profileId);
    if (extracted && extracted.totalLineas > 0) {
      return {
        success: extracted.camposDetectados.length > 0,
        status:
          extracted.camposDetectados.length === 0 || extracted.confianzaGlobal === 'BAJA'
            ? 'OCR_REQUIERE_REVISION'
            : 'OCR_EXITOSO',
        message: `Instructivo analizado con perfil "${extracted.profileUsed || 'Adaptable'}" (${extracted.camposDetectados.length} campos detectados)`,
        confidence:
          extracted.confianzaGlobal === 'ALTA' ? 0.94 : extracted.confianzaGlobal === 'MEDIA' ? 0.75 : 0.45,
        profileUsed: extracted.profileUsed,
        validatedFields: extracted.validatedFields,
        data: {
          numeroInstructivo: extracted.numeroInstructivo || '',
          booking: extracted.booking || '',
          numeroContenedor: extracted.numeroContenedor || '',
          tipoDespacho: extracted.tipoTransporte || '',
          exportadora: extracted.exportadora || '',
          cliente: extracted.cliente || '',
          consignatario: extracted.consignatario || '',
          mercado: extracted.destino || '',
          nave: extracted.nave || '',
          naviera: extracted.naviera || '',
          puertoZarpe: extracted.puertoZarpe || '',
          puertoArribo: extracted.puertoArribo || '',
          planta: extracted.planta || '',
          codigoPlanta: '',
          especie: extracted.especie || '',
          variedad: extracted.variedad || '',
          calibre: extracted.calibre || '',
          color: extracted.color || '',
          tipoEmbalaje: extracted.tipoEmbalaje || '',
          codigoEmbalaje: extracted.codigoEmbalaje || '',
          fecha: extracted.fechaEmision || '',
          palletsSolicitados: extracted.cantidadPallets ?? undefined,
          cajasSolicitadas: extracted.cantidadCajas ?? undefined,
          foliosList: extracted.foliosSolicitados.map(f => f.folio),
          foliosDetalle: extracted.foliosSolicitados,
          profileUsed: extracted.profileUsed,
          validatedFields: extracted.validatedFields,
          observaciones: ''
        },
        camposReconocidos: extracted.camposDetectados,
        camposNoReconocidos: extracted.camposNoDetectados,
        textoDetectado: extracted.textoCompleto
      };
    }
  } catch (e) {
    console.warn('[PaddleOCR] Instructivo parser local error:', e);
  }

  return {
    success: false,
    status: 'OCR_REQUIERE_REVISION',
    message: 'LECTURA NO CONFIRMADA - Complete o verifique manualmente los campos no reconocidos',
    data: {
      numeroInstructivo: '',
      tipoDespacho: '',
      exportadora: '',
      consignatario: '',
      nave: '',
      naviera: '',
      puertoZarpe: '',
      puertoArribo: '',
      foliosDetalle: []
    },
    camposReconocidos: [],
    camposNoReconocidos: [
      'numeroInstructivo',
      'exportadora',
      'cliente',
      'planta',
      'consignatario',
      'booking',
      'especie',
      'variedad',
      'cantidadPallets',
      'cantidadCajas'
    ]
  };
}

/**
 * OCR Packing List Scanning con PaddleOCR.js (cero invención de cajas/variedad).
 */
export async function ocrScanPackingList(fileBase64: string, mimeType: string, fileName: string) {
  try {
    const extracted = await paddleOcrService.scanInstructivo(fileBase64);
    const items = (extracted.foliosSolicitados || []).map(f => ({
      folio: f.folio,
      cajas: f.cajas ?? 0,
      variedad: f.variedad || '',
      calibre: f.calibre || '',
      embalaje: f.embalaje || ''
    }));
    return {
      success: items.length > 0,
      status: items.length > 0 ? 'OCR_EXITOSO' : 'OCR_REQUIERE_REVISION',
      data: {
        totalPallets: items.length,
        folios: items.map(i => i.folio)
      },
      items,
      textoDetectado: extracted.textoCompleto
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
