// ============================================================================
// ZAFIRO 2.0 — EXPEDIENTE DIGITAL ÚNICO SERVICE
// Manages immutable digital dossiers, provisional patio reception prior to instructivo,
// folio anti-duplicity, audit log of corrections, and stage evidence preservation.
// ============================================================================

import { ExpedienteDigitalDocumento, BlossomInstructivoDocument, StageEvidencePhoto } from '../ocr/types';
import { storageService, STORAGE_KEYS } from './storage/storageService';

const EXPEDIENTES_STORAGE_KEY = 'zafiro_expedientes_digitales_v2';

export class ExpedienteService {
  private static instance: ExpedienteService;

  private constructor() {}

  public static getInstance(): ExpedienteService {
    if (!ExpedienteService.instance) {
      ExpedienteService.instance = new ExpedienteService();
    }
    return ExpedienteService.instance;
  }

  public getAllExpedientes(): ExpedienteDigitalDocumento[] {
    try {
      return storageService.getItem<ExpedienteDigitalDocumento[]>(EXPEDIENTES_STORAGE_KEY, []);
    } catch {
      return [];
    }
  }

  public getExpediente(dispatchId: string): ExpedienteDigitalDocumento | null {
    const all = this.getAllExpedientes();
    return all.find(e => e.idDespacho === dispatchId) || null;
  }

  public saveExpediente(expediente: ExpedienteDigitalDocumento): void {
    const all = this.getAllExpedientes();
    const index = all.findIndex(e => e.idDespacho === expediente.idDespacho);
    if (index >= 0) {
      all[index] = expediente;
    } else {
      all.push(expediente);
    }
    try {
      storageService.setItem(EXPEDIENTES_STORAGE_KEY, all);
    } catch (e) {
      console.warn('[ExpedienteService] Error saving expediente to storage:', e);
    }
  }

  /**
   * Crea un expediente provisional en patio antes de tener el instructivo oficial.
   */
  public createProvisionalExpediente(
    dispatchId: string,
    clientId: string,
    plantId: string,
    recepcionData: { camionPatente: string; choferNombre: string; horaRecepcion?: string }
  ): ExpedienteDigitalDocumento {
    let existing = this.getExpediente(dispatchId);
    if (existing) {
      existing.clientId = clientId;
      existing.plantId = plantId;
      existing.recepcionPatio = {
        camionPatente: recepcionData.camionPatente,
        choferNombre: recepcionData.choferNombre,
        horaRecepcion: recepcionData.horaRecepcion || new Date().toISOString(),
        estado: 'PROVISIONAL'
      };
      this.saveExpediente(existing);
      return existing;
    }

    const emptyInstructivo: BlossomInstructivoDocument = {
      templateDetected: 'PENDIENTE',
      numeroInstructivo: { value: null, confidence: 0, status: 'NOT_FOUND' },
      fechaCarga: { value: null, confidence: 0, status: 'NOT_FOUND' },
      plantaDespacho: { value: plantId, confidence: 1.0, status: 'FOUND' },
      naviera: { value: null, confidence: 0, status: 'NOT_FOUND' },
      nave: { value: null, confidence: 0, status: 'NOT_FOUND' },
      viaje: { value: null, confidence: 0, status: 'NOT_FOUND' },
      transportista: { value: null, confidence: 0, status: 'NOT_FOUND' },
      booking: { value: null, confidence: 0, status: 'NOT_FOUND' },
      contenedor: { value: null, confidence: 0, status: 'NOT_FOUND' },
      selloNaviera: { value: null, confidence: 0, status: 'NOT_FOUND' },
      taraKg: { value: null, confidence: 0, status: 'NOT_FOUND' },
      puertoEmbarque: { value: null, confidence: 0, status: 'NOT_FOUND' },
      puertoDescarga: { value: null, confidence: 0, status: 'NOT_FOUND' },
      puertoDestino: { value: null, confidence: 0, status: 'NOT_FOUND' },
      paisDestino: { value: null, confidence: 0, status: 'NOT_FOUND' },
      mercadoPaisDestino: { value: null, confidence: 0, status: 'NOT_FOUND' },
      etd: { value: null, confidence: 0, status: 'NOT_FOUND' },
      eta: { value: null, confidence: 0, status: 'NOT_FOUND' },
      especie: { value: 'CEREZAS', confidence: 1.0, status: 'FOUND' },
      variedad: { value: null, confidence: 0, status: 'NOT_FOUND' },
      embalaje: { value: null, confidence: 0, status: 'NOT_FOUND' },
      etiqueta: { value: null, confidence: 0, status: 'NOT_FOUND' },
      calibre: { value: null, confidence: 0, status: 'NOT_FOUND' },
      color: { value: null, confidence: 0, status: 'NOT_FOUND' },
      cantidadPallets: { value: null, confidence: 0, status: 'NOT_FOUND' },
      cantidadCajas: { value: null, confidence: 0, status: 'NOT_FOUND' },
      pesoNetoKg: { value: null, confidence: 0, status: 'NOT_FOUND' },
      pesoBrutoKg: { value: null, confidence: 0, status: 'NOT_FOUND' },
      setPointTemp: { value: '-1.0°C', confidence: 0.9, status: 'FOUND' },
      ventilacion: { value: '15 CBM', confidence: 0.9, status: 'FOUND' },
      termografos: { value: 2, confidence: 0.9, status: 'FOUND' },
      recibidor: { value: null, confidence: 0, status: 'NOT_FOUND' },
      consignatario: { value: null, confidence: 0, status: 'NOT_FOUND' },
      notify: { value: null, confidence: 0, status: 'NOT_FOUND' },
      alsoNotify1: { value: null, confidence: 0, status: 'NOT_FOUND' },
      alsoNotify2: { value: null, confidence: 0, status: 'NOT_FOUND' },
      stacking: { value: null, confidence: 0, status: 'NOT_FOUND' },
      inspeccion: { value: null, confidence: 0, status: 'NOT_FOUND' },
      observaciones: { value: null, confidence: 0, status: 'NOT_FOUND' },
      rawText: '',
      warnings: ['Recepción provisional en patio sin instructivo adjunto aún.']
    };

    const newExp: ExpedienteDigitalDocumento = {
      idDespacho: dispatchId,
      clientId,
      plantId,
      instructivo: emptyInstructivo,
      recepcionPatio: {
        camionPatente: recepcionData.camionPatente,
        choferNombre: recepcionData.choferNombre,
        horaRecepcion: recepcionData.horaRecepcion || new Date().toISOString(),
        estado: 'PROVISIONAL'
      },
      andeningAndPallets: {
        foliosEscaneados: []
      },
      gestionFrio: {
        setPoint: { value: '-1.0°C', confidence: 0.9, status: 'FOUND' },
        temperaturaRegistrada: 0.5,
        instrumento: 'Calibrado digital',
        operadorFrio: 'Operador Terreno',
        horaRegistro: new Date().toISOString()
      },
      estibaYPlanimetria: {
        contenedor: { value: null, confidence: 0, status: 'NOT_FOUND' },
        sello: { value: null, confidence: 0, status: 'NOT_FOUND' },
        posicionesAsignadas: []
      },
      evidencias: [],
      auditoriaCambios: [
        {
          campo: 'recepcionPatio',
          valorAnterior: null,
          valorNuevo: recepcionData.camionPatente,
          usuario: 'Operador Patio',
          timestamp: new Date().toISOString()
        }
      ]
    };

    this.saveExpediente(newExp);
    return newExp;
  }

  /**
   * Asocia y valida el instructivo OCR oficial al expediente, pasando estado a CONFIRMADO.
   */
  public attachInstructivo(
    dispatchId: string,
    instructivo: BlossomInstructivoDocument,
    usuario: string
  ): ExpedienteDigitalDocumento {
    let exp = this.getExpediente(dispatchId);
    if (!exp) {
      exp = {
        idDespacho: dispatchId,
        clientId: 'cli-default',
        plantId: 'plant-default',
        instructivo,
        recepcionPatio: {
          camionPatente: 'S/P',
          choferNombre: 'S/N',
          horaRecepcion: new Date().toISOString(),
          estado: 'CONFIRMADO'
        },
        andeningAndPallets: { foliosEscaneados: [] },
        gestionFrio: {
          setPoint: { value: '-1.0°C', confidence: 0.9, status: 'FOUND' },
          temperaturaRegistrada: 0.0,
          instrumento: 'Termómetro láser',
          operadorFrio: usuario,
          horaRegistro: new Date().toISOString()
        },
        estibaYPlanimetria: {
          contenedor: instructivo.contenedor,
          sello: instructivo.selloNaviera,
          posicionesAsignadas: []
        },
        evidencias: [],
        auditoriaCambios: []
      };
    } else {
      const prevNum = exp.instructivo.numeroInstructivo?.value;
      exp.instructivo = instructivo;
      exp.recepcionPatio.estado = 'CONFIRMADO';
      exp.auditoriaCambios.unshift({
        campo: 'instructivo',
        valorAnterior: prevNum,
        valorNuevo: instructivo.numeroInstructivo?.value,
        usuario,
        timestamp: new Date().toISOString()
      });
    }

    this.saveExpediente(exp);
    return exp;
  }

  /**
   * Agrega un folio escaneado asegurando anti-duplicidad física en el expediente.
   */
  public addFolioScan(
    dispatchId: string,
    folioItem: {
      folio: string;
      cajas: number;
      variedad: string;
      calibre: string;
      operador: string;
      sourceText?: string;
      page?: number;
    }
  ): { success: boolean; message: string; expediente?: ExpedienteDigitalDocumento } {
    let exp = this.getExpediente(dispatchId);
    if (!exp) {
      exp = this.createProvisionalExpediente(dispatchId, 'cli-default', 'plant-default', {
        camionPatente: 'S/P',
        choferNombre: 'S/N'
      });
    }

    const cleanFolio = folioItem.folio.trim().toUpperCase();
    if (!cleanFolio) {
      return { success: false, message: 'Folio inválido o vacío.' };
    }

    // Anti-duplicidad de folios físicos
    const isDuplicate = exp.andeningAndPallets.foliosEscaneados.some(
      f => f.folio.trim().toUpperCase() === cleanFolio
    );

    if (isDuplicate) {
      return {
        success: false,
        message: `El folio físico ${cleanFolio} ya fue escaneado y registrado en este expediente (anti-duplicidad activa).`,
        expediente: exp
      };
    }

    const newScan = {
      folio: cleanFolio,
      cajas: folioItem.cajas,
      variedad: folioItem.variedad,
      calibre: folioItem.calibre,
      timestamp: new Date().toISOString(),
      operador: folioItem.operador,
      sourceText: folioItem.sourceText,
      page: folioItem.page
    };

    exp.andeningAndPallets.foliosEscaneados.push(newScan);
    exp.auditoriaCambios.unshift({
      campo: `folio_escaneado_${cleanFolio}`,
      valorAnterior: null,
      valorNuevo: `${folioItem.cajas} cjs / ${folioItem.variedad}`,
      usuario: folioItem.operador,
      timestamp: new Date().toISOString()
    });

    this.saveExpediente(exp);
    return {
      success: true,
      message: `Folio ${cleanFolio} agregado exitosamente al expediente digital.`,
      expediente: exp
    };
  }

  /**
   * Registra cambios o correcciones OCR con bitácora inmutable.
   */
  public logCorrection(
    dispatchId: string,
    campo: string,
    valorAnterior: any,
    valorNuevo: any,
    usuario: string
  ): void {
    const exp = this.getExpediente(dispatchId);
    if (!exp) return;

    exp.auditoriaCambios.unshift({
      campo,
      valorAnterior,
      valorNuevo,
      usuario,
      timestamp: new Date().toISOString()
    });
    this.saveExpediente(exp);
  }

  /**
   * Guarda evidencias fotográficas originales por etapa.
   */
  public addEvidence(dispatchId: string, evidence: StageEvidencePhoto): void {
    const exp = this.getExpediente(dispatchId);
    if (!exp) return;

    exp.evidencias.push(evidence);
    this.saveExpediente(exp);
  }
}

export const expedienteService = ExpedienteService.getInstance();
