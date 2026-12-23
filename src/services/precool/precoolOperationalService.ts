/**
 * ZAFIRO GESTIÓN DE FRÍO — SERVICIO OPERACIONAL DE TÚNELES DE PRE-FRÍO
 * Motor autoritativo para la secuencia estricta de pre-frío:
 * 1. ABRIR TÚNEL
 * 2. AGREGAR PALLET MEDIANTE ESCÁNER (o entrada manual)
 * 3. INICIAR TÚNEL
 * 4. DETENER TÚNEL (con motivo obligatorio y preservación de tiempo)
 * 5. DAR TÉRMINO AL TÚNEL (con generación de acta/PDF de cierre y transición a disponible)
 */

import {
  PrecoolTunnelSession,
  PrecoolPalletEntry,
  PrecoolMeasurement,
  PrecoolEventLogItem,
  PrecoolMovementType,
  PrecoolClosingReportData,
  ProductivePallet
} from '../../types/GestionFrio';
import { precoolRepository, productivePalletRepository, palletEventRepository } from '../../repositories';

export interface TunnelDefinition {
  numero: number;
  nombre: string;
  capacidadMaxima: number;
  tipo: 'AIRE_FORZADO' | 'CALIFORNIANO';
  descripcion: string;
}

export const OFFICIAL_TUNNELS: TunnelDefinition[] = [
  {
    numero: 1,
    nombre: 'Túnel 1',
    capacidadMaxima: 24,
    tipo: 'AIRE_FORZADO',
    descripcion: 'Túnel de Aire Forzado Rápido (24 pallets)'
  },
  {
    numero: 2,
    nombre: 'Túnel 2',
    capacidadMaxima: 24,
    tipo: 'AIRE_FORZADO',
    descripcion: 'Túnel de Aire Forzado Rápido (24 pallets)'
  },
  {
    numero: 3,
    nombre: 'Túnel 3',
    capacidadMaxima: 24,
    tipo: 'AIRE_FORZADO',
    descripcion: 'Túnel de Aire Forzado Convencional (24 pallets)'
  },
  {
    numero: 4,
    nombre: 'Túnel 4',
    capacidadMaxima: 24,
    tipo: 'AIRE_FORZADO',
    descripcion: 'Túnel de Aire Forzado Convencional (24 pallets)'
  },
  {
    numero: 5,
    nombre: 'Túnel 5',
    capacidadMaxima: 20,
    tipo: 'CALIFORNIANO',
    descripcion: 'Túnel Californiano de Succión (20 pallets)'
  },
  {
    numero: 6,
    nombre: 'Túnel 6',
    capacidadMaxima: 24,
    tipo: 'AIRE_FORZADO',
    descripcion: 'Túnel de Aire Forzado Adicional (24 pallets)'
  }
];

export class PrecoolOperationalService {
  private static instance: PrecoolOperationalService;

  private constructor() {}

  public static getInstance(): PrecoolOperationalService {
    if (!PrecoolOperationalService.instance) {
      PrecoolOperationalService.instance = new PrecoolOperationalService();
    }
    return PrecoolOperationalService.instance;
  }

  public getTunnelDefinitions(): TunnelDefinition[] {
    return OFFICIAL_TUNNELS;
  }

  public getTunnelDefinition(numero: number): TunnelDefinition {
    const found = OFFICIAL_TUNNELS.find(t => t.numero === numero);
    if (!found) {
      throw new Error(`Túnel número ${numero} no existe. Los túneles válidos son del 1 al 6.`);
    }
    return found;
  }

  /**
   * Obtiene la sesión activa (ABIERTO, EN_PROCESO o DETENIDO) para un túnel específico
   */
  public async getActiveSessionForTunnel(
    tunelNumero: number,
    plantId?: string
  ): Promise<PrecoolTunnelSession | null> {
    const all = await precoolRepository.getAll({ plantId });
    const active = all.find(s => {
      const matchNum = s.tunelNumero === tunelNumero || s.tunelNombre === `Túnel ${tunelNumero}`;
      const isActiveState = s.estado === 'ABIERTO' || s.estado === 'EN_PROCESO' || s.estado === 'DETENIDO';
      return matchNum && isActiveState;
    });
    return active || null;
  }

  /**
   * Obtiene la última sesión (incluso FINALIZADA) de un túnel para mostrar historial inmediato
   */
  public async getLatestSessionForTunnel(
    tunelNumero: number,
    plantId?: string
  ): Promise<PrecoolTunnelSession | null> {
    const active = await this.getActiveSessionForTunnel(tunelNumero, plantId);
    if (active) return active;

    const all = await precoolRepository.getAll({ plantId });
    const matches = all.filter(s => s.tunelNumero === tunelNumero || s.tunelNombre === `Túnel ${tunelNumero}`);
    return matches.length > 0 ? matches[0] : null;
  }

  /**
   * PASO 1: ABRIR TÚNEL
   * Inicializa un nuevo ciclo en el túnel seleccionado.
   * Impide abrir un segundo ciclo si ya existe uno activo.
   */
  public async openTunnel(params: {
    tunelNumero: number;
    clientId?: string;
    plantId?: string;
    seasonId?: string;
    usuario: string;
    dispositivo?: string;
  }): Promise<PrecoolTunnelSession> {
    const def = this.getTunnelDefinition(params.tunelNumero);
    const existing = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);

    if (existing) {
      throw new Error(
        `El ${def.nombre} ya tiene un ciclo activo (${existing.codigoSesion} en estado ${existing.estado}). Debe finalizarse antes de abrir un nuevo ciclo.`
      );
    }

    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || (typeof navigator !== 'undefined' ? navigator.userAgent : 'Terminal Frigorífico');
    const correlativo = `${Date.now().toString().slice(-4)}`;
    const codigoSesion = `TUNEL-0${def.numero}-S${correlativo}`;

    const newSession: PrecoolTunnelSession = {
      id: `sess-pf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      codigoSesion,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      capacidadMaxima: def.capacidadMaxima,
      clientId: params.clientId || 'cli-01',
      plantId: params.plantId || 'plt-curico',
      seasonId: params.seasonId || 'season-2026-2027',
      estado: 'ABIERTO',
      horaApertura: nowIso,
      usuarioApertura: params.usuario,
      dispositivoApertura: deviceStr,
      temperaturaInicialPromedio: 0,
      temperaturaActualPromedio: 0,
      temperaturaObjetivo: 0.0,
      tiempoAcumuladoSegundos: 0,
      tiempoDetenidoSegundos: 0,
      foliosCargados: [],
      pallets: [],
      cantidadPallets: 0,
      operadorResponsable: params.usuario,
      mediciones: [],
      bitacora: [
        {
          id: `evt-pf-${Date.now()}-open`,
          tunelNumero: def.numero,
          tunelNombre: def.nombre,
          codigoSesion,
          tipoMovimiento: 'APERTURA',
          clientId: params.clientId || 'cli-01',
          plantId: params.plantId || 'plt-curico',
          seasonId: params.seasonId || 'season-2026-2027',
          usuario: params.usuario,
          fechaHoraServidor: nowIso,
          dispositivo: deviceStr,
          detalles: `Apertura formal de ${def.nombre} (Capacidad: ${def.capacidadMaxima} pallets) por ${params.usuario}.`
        }
      ],
      createdAt: nowIso
    };

    await precoolRepository.create(newSession);

    // Registro en auditoría general de frigorífico
    await palletEventRepository.create({
      id: `evt-gen-${Date.now()}`,
      folio: 'SISTEMA',
      clientId: newSession.clientId,
      plantId: newSession.plantId,
      tipoEvento: 'INGRESO_PREFRIO',
      detalles: `Apertura de ${def.nombre} (${codigoSesion}) por ${params.usuario}.`,
      usuario: params.usuario,
      timestamp: nowIso
    });

    return newSession;
  }

  /**
   * PASO 2.1: CONSULTAR FOLIO PARA INCORPORACIÓN
   * Recupera automáticamente todos los datos productivos (desde repo y SQL Server CAJAS_EMBALADAS).
   * Valida reglas de elegibilidad sin duplicados, rechazos ni sobrecupo.
   */
  public async lookupPalletForIncorporation(params: {
    folio: string;
    tunelNumero: number;
    plantId?: string;
  }): Promise<{
    eligible: boolean;
    error?: string;
    palletData?: PrecoolPalletEntry;
    productiveRecord?: ProductivePallet;
  }> {
    const cleanFolio = String(params.folio || '').trim();
    if (!cleanFolio) {
      return { eligible: false, error: 'Debe ingresar o escanear un número de folio.' };
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);

    if (!session) {
      return { eligible: false, error: `El ${def.nombre} no se encuentra abierto. Debe abrir el túnel antes de incorporar pallets.` };
    }

    if (session.estado !== 'ABIERTO') {
      return {
        eligible: false,
        error: `El ${def.nombre} se encuentra en estado ${session.estado}. Solo se pueden incorporar pallets mientras el túnel está ABIERTO.`
      };
    }

    // 1. Verificar si el folio ya está en este túnel
    const alreadyInTunnel = (session.pallets || []).some(
      p => !p.esRetirado && String(p.folio).trim().toUpperCase() === cleanFolio.toUpperCase()
    );
    if (alreadyInTunnel) {
      return { eligible: false, error: `El folio ${cleanFolio} ya fue incorporado en este túnel.` };
    }

    // 2. Verificar capacidad máxima
    const activeCount = (session.pallets || []).filter(p => !p.esRetirado).length;
    if (activeCount >= def.capacidadMaxima) {
      return {
        eligible: false,
        error: `Capacidad máxima del ${def.nombre} alcanzada (${def.capacidadMaxima} pallets). No es posible incorporar más unidades.`
      };
    }

    // 3. Verificar si el folio está en otro túnel activo en la planta
    const allSessions = await precoolRepository.getAll({ plantId: params.plantId });
    const inOtherActive = allSessions.find(s => {
      const isOther = s.id !== session.id;
      const isRunning = s.estado === 'ABIERTO' || s.estado === 'EN_PROCESO' || s.estado === 'DETENIDO';
      if (!isOther || !isRunning) return false;
      return (s.pallets || []).some(
        p => !p.esRetirado && String(p.folio).trim().toUpperCase() === cleanFolio.toUpperCase()
      );
    });

    if (inOtherActive) {
      return {
        eligible: false,
        error: `El folio ${cleanFolio} ya se encuentra cargado en el ${inOtherActive.tunelNombre} (${inOtherActive.codigoSesion}).`
      };
    }

    // 4. Consultar pallet en repositorio productivo central de ZAFIRO
    let prodPallet = await productivePalletRepository.getByFolio(cleanFolio, undefined, params.plantId);

    // Si no está en repositorio local, consultar endpoint backend de SQL Server 10.10.9.3 / contingencia
    if (!prodPallet) {
      try {
        const baseUrl = typeof window !== 'undefined' ? '' : (process.env.API_BASE_URL || 'http://127.0.0.1:3000');
        const res = await fetch(`${baseUrl}/api/sql-server/consulta-folio/${encodeURIComponent(cleanFolio)}`);
        if (res.ok) {
          const sqlRes = await res.json();
          if (sqlRes.found && sqlRes.data) {
            const s = sqlRes.data;
            prodPallet = {
              id: `prod-${Date.now()}-${cleanFolio}`,
              folio: s.folio,
              clientId: session.clientId,
              exporterId: 'exp-01',
              plantId: session.plantId,
              speciesName: 'CEREZAS',
              varietyName: s.variedad_timbrada || 'VARIEDAD',
              producerCode: s.prod_codigo || 'PRD',
              producerName: s.nom_reserba || 'Productor Asociado',
              lote: 'L-2026',
              fechaRecepcion: new Date().toISOString(),
              fechaProceso: s.Fecha_emb || new Date().toISOString(),
              cajas: s.total_cajas || 160,
              kilosNeto: (s.total_cajas || 160) * 5,
              codigoEmbalaje: s.enva_codigo || 'EMB-5KG',
              nombreEtiqueta: s.enva_nombre || 'Caja Estándar',
              calibre: s.calibre || '3J',
              categoria: s.cate_nombre || 'CAT 1',
              colorFruta: s.cate_nombre || 'DARK',
              temperaturaActual: 14.0,
              status: 'RECEPCIONADO',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            // Persistir en repositorio productivo
            await productivePalletRepository.create(prodPallet);
          }
        }
      } catch (err) {
        // En caso de que el backend no responda o estemos en test offline, continuar
      }
    }

    if (!prodPallet) {
      return {
        eligible: false,
        error: `El folio ${cleanFolio} no existe en el registro central de pallets ni en la base productiva CAJAS_EMBALADAS.`
      };
    }

    // 5. Validar reglas de exclusión: No rechazados, no objetados, no despachados
    if (prodPallet.status === 'DESPACHADO') {
      return {
        eligible: false,
        error: `El folio ${cleanFolio} figura como DESPACHADO. No puede ingresar a pre-frío.`
      };
    }

    if (
      prodPallet.status === 'BLOQUEADO' ||
      prodPallet.esObservado ||
      prodPallet.estadoValidacion === 'RECHAZADO'
    ) {
      return {
        eligible: false,
        error: `El folio ${cleanFolio} se encuentra OBJETADO o RECHAZADO (${prodPallet.motivoObservacionActual || 'Falla de calidad'}). Debe resolverse en Pallets Objetados antes de ingresar a pre-frío.`
      };
    }

    // 6. Construir entrada productiva completa para confirmar
    const palletEntry: PrecoolPalletEntry = {
      folio: prodPallet.folio,
      palletId: prodPallet.id,
      exportadora: prodPallet.exporterId || session.clientId,
      tipo: prodPallet.tipoPallet || 'Completo',
      variedad: prodPallet.varietyName,
      calibre: prodPallet.calibre,
      colorCategoria: prodPallet.colorFruta || prodPallet.categoria || 'DARK',
      codigoEmbalaje: prodPallet.codigoEmbalaje,
      nombreEmbalaje: prodPallet.nombreEtiqueta || 'Caja Estándar',
      cajas: prodPallet.cajas,
      csgProductor: prodPallet.producerCode || '',
      productorNombre: prodPallet.producerName,
      fechaEmbalaje: prodPallet.fechaProceso || prodPallet.fechaRecepcion,
      temperaturaIngreso: prodPallet.temperaturaActual || 14.0,
      horaIngreso: new Date().toISOString(),
      usuarioIngreso: session.operadorResponsable,
      dispositivoIngreso: session.dispositivoApertura || 'Móvil Escáner'
    };

    return {
      eligible: true,
      palletData: palletEntry,
      productiveRecord: prodPallet
    };
  }

  /**
   * PASO 2.2: AGREGAR PALLET CONFIRMADO
   * Incorpora el pallet a la sesión del túnel, actualiza su estado central a EN_PREFRIO
   * y registra el evento independiente en la bitácora inalterable.
   */
  public async addPalletToTunnel(params: {
    tunelNumero: number;
    palletData: PrecoolPalletEntry;
    usuario: string;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || session.dispositivoApertura || 'Móvil Escáner';

    const updatedPallets = [...(session.pallets || []), {
      ...params.palletData,
      horaIngreso: nowIso,
      usuarioIngreso: params.usuario,
      dispositivoIngreso: deviceStr
    }];

    const activePallets = updatedPallets.filter(p => !p.esRetirado);
    const activeFolios = activePallets.map(p => p.folio);

    // Calcular temperatura promedio inicial de pulpa
    const temps = activePallets.map(p => p.temperaturaIngreso).filter(t => t > 0);
    const avgTemp = temps.length > 0 ? Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)) : 14.0;

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-inc-${params.palletData.folio}`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'INCORPORACION',
      folio: params.palletData.folio,
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      detalles: `Incorporación escaneada: Folio ${params.palletData.folio} (${params.palletData.variedad} ${params.palletData.calibre}, ${params.palletData.cajas} cajas, Temp: ${params.palletData.temperaturaIngreso}°C). Posición ${activePallets.length} de ${def.capacidadMaxima}.`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      pallets: updatedPallets,
      foliosCargados: activeFolios,
      cantidadPallets: activePallets.length,
      temperaturaInicialPromedio: avgTemp,
      temperaturaActualPromedio: avgTemp,
      bitacora: updatedBitacora
    });

    // Actualizar estado del pallet a EN_PREFRIO en el registro central
    await productivePalletRepository.updateByFolio(params.palletData.folio, {
      status: 'EN_PREFRIO',
      sesionPrefrioId: session.id,
      camaraNombre: def.nombre
    });

    // Registrar en auditoría de trazabilidad inmutable
    await palletEventRepository.create({
      id: `evt-plt-${Date.now()}-${params.palletData.folio}`,
      folio: params.palletData.folio,
      palletId: params.palletData.palletId,
      clientId: session.clientId,
      plantId: session.plantId,
      tipoEvento: 'INGRESO_PREFRIO',
      detalles: `Ingresado a ${def.nombre} (${session.codigoSesion}). Bloqueado para despacho hasta finalización de prefrío.`,
      usuario: params.usuario,
      timestamp: nowIso
    });

    return updatedSession;
  }

  /**
   * RETIRO ANTICIPADO DE PALLET
   * Permite retirar un pallet antes del término con motivo obligatorio registrado
   */
  public async removePalletFromTunnel(params: {
    tunelNumero: number;
    folio: string;
    motivo: string;
    usuario: string;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const cleanMotivo = String(params.motivo || '').trim();
    if (!cleanMotivo) {
      throw new Error('El motivo de retiro es obligatorio.');
    }

    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || 'Terminal Andén';

    const updatedPallets = (session.pallets || []).map(p => {
      if (String(p.folio).trim().toUpperCase() === params.folio.trim().toUpperCase()) {
        return {
          ...p,
          esRetirado: true,
          horaRetiro: nowIso,
          usuarioRetiro: params.usuario,
          motivoRetiro: cleanMotivo
        };
      }
      return p;
    });

    const activePallets = updatedPallets.filter(p => !p.esRetirado);
    const activeFolios = activePallets.map(p => p.folio);

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-ret-${params.folio}`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'RETIRO',
      folio: params.folio,
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      motivo: cleanMotivo,
      detalles: `Retiro de pallet ${params.folio} de ${def.nombre}. Motivo: ${cleanMotivo}`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      pallets: updatedPallets,
      foliosCargados: activeFolios,
      cantidadPallets: activePallets.length,
      bitacora: updatedBitacora
    });

    // Desbloquear pallet en registro central regresándolo a EN_CAMARA
    await productivePalletRepository.updateByFolio(params.folio, {
      status: 'EN_CAMARA',
      sesionPrefrioId: undefined,
      observaciones: `Retirado de ${def.nombre}: ${cleanMotivo}`
    });

    await palletEventRepository.create({
      id: `evt-plt-${Date.now()}-${params.folio}`,
      folio: params.folio,
      clientId: session.clientId,
      plantId: session.plantId,
      tipoEvento: 'SALIDA_PREFRIO',
      detalles: `Retiro anticipado de ${def.nombre}. Motivo: ${cleanMotivo}`,
      usuario: params.usuario,
      timestamp: nowIso
    });

    return updatedSession;
  }

  /**
   * PASO 3: INICIAR TÚNEL
   * Habilita el inicio de ventilación y abatimiento.
   * Inicia el cronómetro del ciclo.
   */
  public async startTunnel(params: {
    tunelNumero: number;
    setpoint?: number;
    tiempoObjetivoMinutos?: number;
    temperaturaInicial?: number;
    usuario: string;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    if (session.estado !== 'ABIERTO') {
      throw new Error(`El túnel no se encuentra en estado ABIERTO (estado actual: ${session.estado}).`);
    }

    const activePallets = (session.pallets || []).filter(p => !p.esRetirado);
    if (activePallets.length === 0) {
      throw new Error('No es posible iniciar el túnel sin pallets incorporados. Incorpore al menos un pallet.');
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || 'Terminal Andén';
    const setpointVal = params.setpoint !== undefined ? params.setpoint : 0.0;
    const tiempoObj = params.tiempoObjetivoMinutos || 360;

    const initialTemp = params.temperaturaInicial !== undefined
      ? params.temperaturaInicial
      : session.temperaturaInicialPromedio || 14.0;

    const firstMeasure: PrecoolMeasurement = {
      hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
      temperaturaPared: -2.0,
      temperaturaPulpaPromedio: initialTemp,
      deltaT: Number((initialTemp - (-2.0)).toFixed(1))
    };

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-start`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'INICIO',
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      detalles: `Inicio de enfriamiento: ${activePallets.length} pallets. SetPoint: ${setpointVal}°C, Tiempo Estimado: ${tiempoObj} min, Temp Inicial Pulpa: ${initialTemp}°C.`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      estado: 'EN_PROCESO',
      horaInicio: nowIso,
      usuarioInicio: params.usuario,
      setpoint: setpointVal,
      temperaturaObjetivo: setpointVal,
      tiempoObjetivoMinutos: tiempoObj,
      temperaturaInicialPromedio: initialTemp,
      temperaturaActualPromedio: initialTemp,
      mediciones: [firstMeasure],
      bitacora: updatedBitacora
    });

    return updatedSession;
  }

  /**
   * PASO 4: DETENER TÚNEL
   * Detiene el túnel solicitando motivo obligatorio.
   * Acumula el tiempo activo transcurrido en el cronómetro.
   * No libera pallets para despacho.
   */
  public async pauseTunnel(params: {
    tunelNumero: number;
    motivo: string;
    usuario: string;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const cleanMotivo = String(params.motivo || '').trim();
    if (!cleanMotivo) {
      throw new Error('Debe especificar un motivo obligatorio para detener el túnel.');
    }

    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    if (session.estado !== 'EN_PROCESO') {
      throw new Error(`El túnel debe estar EN_PROCESO para poder detenerse (estado actual: ${session.estado}).`);
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || 'Terminal Andén';

    // Calcular segundos transcurridos desde el inicio o última reanudación
    const lastStart = session.horaInicio ? new Date(session.horaInicio).getTime() : Date.now();
    const elapsedSinceLastStart = Math.max(0, Math.floor((Date.now() - lastStart) / 1000));
    const totalAccumulated = (session.tiempoAcumuladoSegundos || 0) + elapsedSinceLastStart;

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-stop`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'DETENCION',
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      motivo: cleanMotivo,
      valorAnterior: 'EN_PROCESO',
      valorNuevo: 'DETENIDO',
      detalles: `Túnel detenido por ${params.usuario}. Motivo: ${cleanMotivo}. Tiempo activo acumulado: ${Math.floor(totalAccumulated / 60)} min.`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      estado: 'DETENIDO',
      horaDetencion: nowIso,
      motivoDetencion: cleanMotivo,
      usuarioDetencion: params.usuario,
      tiempoAcumuladoSegundos: totalAccumulated,
      bitacora: updatedBitacora
    });

    return updatedSession;
  }

  /**
   * REANUDAR TÚNEL DETENIDO
   * Reanuda la ventilación y abatimiento. Acumula el tiempo que estuvo en pausa.
   */
  public async resumeTunnel(params: {
    tunelNumero: number;
    usuario: string;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    if (session.estado !== 'DETENIDO') {
      throw new Error(`El túnel debe estar en estado DETENIDO para poder reanudarse (estado actual: ${session.estado}).`);
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || 'Terminal Andén';

    // Calcular tiempo que estuvo detenido
    const stopTime = session.horaDetencion ? new Date(session.horaDetencion).getTime() : Date.now();
    const pausedSeconds = Math.max(0, Math.floor((Date.now() - stopTime) / 1000));
    const totalPaused = (session.tiempoDetenidoSegundos || 0) + pausedSeconds;

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-resume`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'REANUDACION',
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      valorAnterior: 'DETENIDO',
      valorNuevo: 'EN_PROCESO',
      detalles: `Túnel reanudado por ${params.usuario}. Pausa registrada de ${Math.floor(pausedSeconds / 60)} min.`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      estado: 'EN_PROCESO',
      horaInicio: nowIso, // Reinicia el intervalo activo
      horaDetencion: undefined,
      tiempoDetenidoSegundos: totalPaused,
      bitacora: updatedBitacora
    });

    return updatedSession;
  }

  /**
   * REGISTRAR MEDICIÓN TÉRMICA EN TÚNEL
   */
  public async recordMeasurement(params: {
    tunelNumero: number;
    temperaturaPulpa: number;
    temperaturaPared: number;
    usuario: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    const nowStr = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    const deltaT = Number((params.temperaturaPulpa - params.temperaturaPared).toFixed(1));

    const newM: PrecoolMeasurement = {
      hora: nowStr,
      temperaturaPared: Number(params.temperaturaPared),
      temperaturaPulpaPromedio: Number(params.temperaturaPulpa),
      deltaT
    };

    const updatedMediciones = [...(session.mediciones || []), newM];

    const updatedSession = await precoolRepository.update(session.id, {
      mediciones: updatedMediciones,
      temperaturaActualPromedio: Number(params.temperaturaPulpa)
    });

    return updatedSession;
  }

  /**
   * PASO 5: DAR TÉRMINO AL TÚNEL
   * Concluye formalmente el ciclo.
   * Genera el acta/PDF de cierre.
   * Pasa pallets aprobados a VALIDADO (disponible) y no validados a PREFRIO_COMPLETO.
   */
  public async finishTunnel(params: {
    tunelNumero: number;
    usuario: string;
    observaciones?: string;
    resultadoCiclo?: 'CONFORME' | 'CON_OBSERVACIONES';
    temperaturaFinal?: number;
    dispositivo?: string;
    plantId?: string;
  }): Promise<PrecoolTunnelSession> {
    const session = await this.getActiveSessionForTunnel(params.tunelNumero, params.plantId);
    if (!session) {
      throw new Error(`No hay sesión activa para el Túnel ${params.tunelNumero}.`);
    }

    if (session.estado !== 'EN_PROCESO' && session.estado !== 'DETENIDO') {
      throw new Error(`El túnel debe estar EN_PROCESO o DETENIDO para dar término (estado actual: ${session.estado}).`);
    }

    const def = this.getTunnelDefinition(params.tunelNumero);
    const nowIso = new Date().toISOString();
    const deviceStr = params.dispositivo || 'Terminal Andén';

    // Computar tiempos finales
    let activeSecs = session.tiempoAcumuladoSegundos || 0;
    if (session.estado === 'EN_PROCESO' && session.horaInicio) {
      const elapsed = Math.max(0, Math.floor((Date.now() - new Date(session.horaInicio).getTime()) / 1000));
      activeSecs += elapsed;
    }

    const pausedSecs = session.tiempoDetenidoSegundos || 0;
    const totalSecs = activeSecs + pausedSecs;

    const formatDuration = (secs: number) => {
      const hrs = Math.floor(secs / 3600);
      const mins = Math.floor((secs % 3600) / 60);
      return `${hrs}h ${mins}m`;
    };

    const activePallets = (session.pallets || []).filter(p => !p.esRetirado);
    const totalBoxes = activePallets.reduce((sum, p) => sum + (p.cajas || 0), 0);
    const finalTemp = params.temperaturaFinal !== undefined
      ? params.temperaturaFinal
      : session.temperaturaActualPromedio || 1.0;

    const resCiclo = params.resultadoCiclo || (finalTemp <= 1.5 ? 'CONFORME' : 'CON_OBSERVACIONES');
    const obsTermino = params.observaciones || (resCiclo === 'CONFORME' ? 'Abatimiento conforme bajo protocolo frigorífico.' : 'Ciclo concluido con desviaciones térmicas observadas.');

    // Construir Acta / Datos de Reporte PDF de Cierre
    const actaPdfData: PrecoolClosingReportData = {
      codigoSesion: session.codigoSesion,
      tunelNombre: def.nombre,
      tunelNumero: def.numero,
      planta: session.plantId,
      empresa: session.clientId,
      temporada: session.seasonId || '2026-2027',
      fechaApertura: session.horaApertura || session.createdAt,
      fechaInicio: session.horaInicio || session.createdAt,
      fechaTermino: nowIso,
      duracionEnfriamientoFormateada: formatDuration(activeSecs),
      duracionDetenidoFormateada: formatDuration(pausedSecs),
      duracionTotalCiclo: formatDuration(totalSecs),
      usuarioResponsable: params.usuario,
      cantidadPalletsProcesados: activePallets.length,
      totalCajas: totalBoxes,
      setpointObjetivo: session.setpoint !== undefined ? session.setpoint : 0.0,
      temperaturaInicialPromedio: session.temperaturaInicialPromedio || 14.0,
      temperaturaFinalPromedio: finalTemp,
      resultadoCiclo: resCiclo,
      observaciones: obsTermino,
      mediciones: session.mediciones || [],
      pallets: activePallets.map(p => ({ ...p, temperaturaFinal: finalTemp })),
      generadoEn: nowIso
    };

    const eventItem: PrecoolEventLogItem = {
      id: `evt-pf-${Date.now()}-term`,
      tunelNumero: def.numero,
      tunelNombre: def.nombre,
      codigoSesion: session.codigoSesion,
      tipoMovimiento: 'TERMINO',
      clientId: session.clientId,
      plantId: session.plantId,
      seasonId: session.seasonId,
      usuario: params.usuario,
      fechaHoraServidor: nowIso,
      dispositivo: deviceStr,
      valorAnterior: session.estado,
      valorNuevo: 'FINALIZADO',
      detalles: `Término de faena en ${def.nombre}: ${activePallets.length} pallets procesados (${totalBoxes} cajas). Duración: ${formatDuration(activeSecs)}. Temp Final: ${finalTemp}°C. Resultado: ${resCiclo}.`
    };

    const updatedBitacora = [...(session.bitacora || []), eventItem];

    const updatedSession = await precoolRepository.update(session.id, {
      estado: 'FINALIZADO',
      horaTerminoReal: nowIso,
      usuarioTermino: params.usuario,
      observacionesTermino: obsTermino,
      resultadoCiclo: resCiclo,
      temperaturaActualPromedio: finalTemp,
      tiempoAcumuladoSegundos: activeSecs,
      actaPdfData,
      bitacora: updatedBitacora
    });

    // 8. TRANSICIÓN AUTORITATIVA DE ESTADOS EN EL REGISTRO CENTRAL DE PALLETS
    // Los pallets con validación física aprobada quedan inmediatamente disponibles (VALIDADO)
    // Los que aún tengan validación pendiente pasan a PREFRIO_COMPLETO
    for (const p of activePallets) {
      const prodPallet = await productivePalletRepository.getByFolio(p.folio);
      const isApproved = prodPallet?.estadoValidacion === 'APROBADO';
      const newStatus = isApproved ? 'VALIDADO' : 'PREFRIO_COMPLETO';

      await productivePalletRepository.updateByFolio(p.folio, {
        status: newStatus,
        temperaturaActual: finalTemp,
        sesionPrefrioId: session.id,
        observaciones: `Pre-frío ${def.nombre} finalizado (${resCiclo}). Temp: ${finalTemp}°C.`
      });

      await palletEventRepository.create({
        id: `evt-plt-${Date.now()}-${p.folio}`,
        folio: p.folio,
        palletId: p.palletId,
        clientId: session.clientId,
        plantId: session.plantId,
        tipoEvento: 'SALIDA_PREFRIO',
        detalles: `Salida de ${def.nombre}. Abatimiento completado a ${finalTemp}°C. Estado asignado: ${newStatus}${isApproved ? ' (Disponible para despacho)' : ' (Aguardando validación física)'}.`,
        usuario: params.usuario,
        timestamp: nowIso
      });
    }

    return updatedSession;
  }

  /**
   * BITÁCORA INALTERABLE TOTAL DE MOVIMIENTOS
   */
  public async getBitacora(filter?: {
    tunelNumero?: number;
    plantId?: string;
  }): Promise<PrecoolEventLogItem[]> {
    const all = await precoolRepository.getAll({ plantId: filter?.plantId });
    const events: PrecoolEventLogItem[] = [];

    for (const s of all) {
      if (filter?.tunelNumero && s.tunelNumero !== filter.tunelNumero) continue;
      if (s.bitacora && Array.isArray(s.bitacora)) {
        events.push(...s.bitacora);
      }
    }

    // Orden descendente por fecha
    events.sort((a, b) => new Date(b.fechaHoraServidor).getTime() - new Date(a.fechaHoraServidor).getTime());
    return events;
  }
}

export const precoolOperationalService = PrecoolOperationalService.getInstance();
