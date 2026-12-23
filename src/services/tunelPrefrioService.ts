import { PalletRecord, getPalletsDisponibles, registrarEnValidacion } from './zafiroDbService';
import { PalletExtractedData } from './palletSpatialExtractor';

export interface MedicionTemperatura {
  id: string;
  hora: string;                 // Ej. "02:30"
  tempPulpaInicial?: number;    // °C al entrar al túnel (ej. 14.5)
  tempPulpaActual: number;      // °C medición de control (ej. 1.2)
  tempAmbienteTunel?: number;   // °C aire del túnel (ej. -0.5)
  observacion?: string;
}

export interface PalletEnTunel {
  codigoPallet: string;
  packingType: string;
  calibreSize: string;
  numeroCajas: string;
  netWeight: string;
  catColor: string;
  tempIngresoPulpa: number;     // Temperatura de pulpa del pallet al entrar
  tempSalidaPulpa?: number;     // Temperatura de pulpa del pallet al salir
  observacionPallet?: string;
}

export interface TunelPrefrioRecord {
  id?: number;
  numeroTunel: string;          // Ej. "TUNEL-01", "TUNEL-02"
  loteCarga: string;            // Ej. "T1-20261209-A"
  estado: 'EN_PROCESO' | 'FINALIZADO';
  fechaHoraInicio: string;
  fechaHoraFin?: string;
  operador: string;
  observacionesGenerales: string;
  pallets: PalletEnTunel[];
  curvaTemperaturas: MedicionTemperatura[];
}

const DB_NAME = 'ZafiroPlantaDB';
const DB_VERSION = 3;
const STORE_PALLETS = 'pallets';
const STORE_DESPACHOS = 'despachos';
const STORE_TUNELES = 'tuneles_prefrio';

function openTunelDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(STORE_PALLETS)) {
        const palletStore = db.createObjectStore(STORE_PALLETS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        palletStore.createIndex('codigoPallet', 'codigoPallet', { unique: true });
        palletStore.createIndex('estado', 'estado', { unique: false });
        palletStore.createIndex('despachoId', 'despachoId', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_DESPACHOS)) {
        db.createObjectStore(STORE_DESPACHOS, { keyPath: 'despachoId' });
      }

      if (!db.objectStoreNames.contains(STORE_TUNELES)) {
        const tunelStore = db.createObjectStore(STORE_TUNELES, {
          keyPath: 'id',
          autoIncrement: true,
        });
        tunelStore.createIndex('numeroTunel', 'numeroTunel', { unique: false });
        tunelStore.createIndex('estado', 'estado', { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Crea una nueva carga en un Túnel de Prefrío.
 */
export async function crearCargaTunel(
  numeroTunel: string,
  operador = 'Operador Frigorífico',
  observacionesGenerales = ''
): Promise<TunelPrefrioRecord> {
  const db = await openTunelDB();
  const ahora = new Date();
  const loteCarga = `${numeroTunel.toUpperCase()}-${ahora.toISOString().slice(0, 10).replace(/-/g, '')}-${ahora.getHours()}${ahora.getMinutes()}`;

  const nuevoTunel: TunelPrefrioRecord = {
    numeroTunel: numeroTunel.toUpperCase(),
    loteCarga,
    estado: 'EN_PROCESO',
    fechaHoraInicio: ahora.toISOString(),
    operador,
    observacionesGenerales,
    pallets: [],
    curvaTemperaturas: [],
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TUNELES, 'readwrite');
    const store = tx.objectStore(STORE_TUNELES);
    const req = store.add(nuevoTunel);
    req.onsuccess = () => {
      nuevoTunel.id = req.result as number;
      resolve(nuevoTunel);
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Agrega un pallet al Túnel reutilizando sus datos de Validación de Pallet.
 * Si el pallet aún no estaba validado y se escanea directo en túnel, lo registra automáticamente.
 */
export async function agregarPalletATunel(
  tunelId: number,
  folioOrOcrData: string | PalletExtractedData,
  tempIngresoPulpa: number,
  observacionPallet = ''
): Promise<{ ok: boolean; message: string }> {
  const folio =
    typeof folioOrOcrData === 'string'
      ? folioOrOcrData.trim().toUpperCase()
      : folioOrOcrData.codigoPallet.trim().toUpperCase();

  if (!folio) {
    return { ok: false, message: 'Debes indicar o escanear el Folio del Pallet.' };
  }

  // 1. Buscar si el pallet ya existe en Validación de Pallet
  const disponibles = await getPalletsDisponibles();
  let palletBase: PalletRecord | undefined = disponibles.find(
    (p) => p.codigoPallet === folio
  );

  // Si no existía pero viene con datos completos desde OCR, registrarlo primero en la BD
  if (!palletBase && typeof folioOrOcrData !== 'string') {
    const resReg = await registrarEnValidacion(folioOrOcrData);
    if (!resReg.ok || !resReg.pallet) {
      return { ok: false, message: resReg.message };
    }
    palletBase = resReg.pallet;
  }

  if (!palletBase) {
    return {
      ok: false,
      message: `El pallet ${folio} no figura en Validación de Pallet. Escanéalo con OCR o valídalo primero.`,
    };
  }

  const db = await openTunelDB();

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_TUNELES, 'readwrite');
    const store = tx.objectStore(STORE_TUNELES);
    const getReq = store.get(tunelId);

    getReq.onsuccess = () => {
      const tunel = getReq.result as TunelPrefrioRecord | undefined;
      if (!tunel) {
        resolve({ ok: false, message: 'No se encontró la carga de túnel seleccionada.' });
        return;
      }

      if (tunel.pallets.some((p) => p.codigoPallet === folio)) {
        resolve({ ok: false, message: `El pallet ${folio} ya está ingresado en este túnel.` });
        return;
      }

      // Copiar automáticamente todos los datos validados del pallet al informe del túnel
      tunel.pallets.push({
        codigoPallet: palletBase!.codigoPallet,
        packingType: palletBase!.packingType,
        calibreSize: palletBase!.calibreSize,
        numeroCajas: palletBase!.numeroCajas,
        netWeight: palletBase!.netWeight,
        catColor: palletBase!.catColor,
        tempIngresoPulpa,
        observacionPallet,
      });

      store.put(tunel);
      resolve({
        ok: true,
        message: `Pallet ${folio} (${palletBase!.calibreSize} - ${palletBase!.numeroCajas} cj) agregado al túnel con ${tempIngresoPulpa}°C.`,
      });
    };
  });
}

/**
 * Registra un control periódico de temperatura (pulpa / ambiente) y observación en el túnel.
 */
export async function registrarControlTemperaturaTunel(
  tunelId: number,
  medicion: Omit<MedicionTemperatura, 'id' | 'hora'>
): Promise<void> {
  const db = await openTunelDB();
  const ahora = new Date();
  const hora = ahora.toTimeString().slice(0, 5); // HH:MM

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_TUNELES, 'readwrite');
    const store = tx.objectStore(STORE_TUNELES);
    const req = store.get(tunelId);

    req.onsuccess = () => {
      const tunel = req.result as TunelPrefrioRecord | undefined;
      if (tunel) {
        tunel.curvaTemperaturas.push({
          id: `TEMP-${Date.now()}`,
          hora,
          ...medicion,
        });
        store.put(tunel);
      }
      resolve();
    };
  });
}

/**
 * Finaliza el ciclo de prefrío registrando temperaturas de salida de pulpa y cierre.
 */
export async function finalizarCicloTunel(
  tunelId: number,
  temperaturasSalida: Record<string, number>, // { [codigoPallet]: tempSalida }
  observacionCierre: string
): Promise<void> {
  const db = await openTunelDB();

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_TUNELES, 'readwrite');
    const store = tx.objectStore(STORE_TUNELES);
    const req = store.get(tunelId);

    req.onsuccess = () => {
      const tunel = req.result as TunelPrefrioRecord | undefined;
      if (tunel) {
        tunel.estado = 'FINALIZADO';
        tunel.fechaHoraFin = new Date().toISOString();
        if (observacionCierre.trim()) {
          tunel.observacionesGenerales = tunel.observacionesGenerales
            ? `${tunel.observacionesGenerales} | Cierre: ${observacionCierre}`
            : observacionCierre;
        }
        tunel.pallets = tunel.pallets.map((p) => ({
          ...p,
          tempSalidaPulpa: temperaturasSalida[p.codigoPallet] ?? p.tempSalidaPulpa,
        }));
        store.put(tunel);
      }
      resolve();
    };
  });
}

/**
 * Obtiene todos los registros de túneles (activos e históricos).
 */
export async function getAllTunelesPrefrio(): Promise<TunelPrefrioRecord[]> {
  const db = await openTunelDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_TUNELES, 'readonly');
    const req = tx.objectStore(STORE_TUNELES).getAll();
    req.onsuccess = () => resolve((req.result as TunelPrefrioRecord[]).reverse());
  });
}

/**
 * Exporta el Informe Completo del Túnel de Prefrío a CSV (Excel) con pallets,
 * temperaturas de ingreso/salida, curva horaria y observaciones.
 */
export function exportarInformeTunelCsv(tunel: TunelPrefrioRecord): void {
  const lineasCsv: string[] = [
    `INFORME DE TUNEL DE PREFRIO - ZAFIRO`,
    `Tunel;${tunel.numeroTunel};Lote Carga;${tunel.loteCarga};Estado;${tunel.estado}`,
    `Inicio;${tunel.fechaHoraInicio};Fin;${tunel.fechaHoraFin || 'En curso'};Operador;${tunel.operador}`,
    `Observaciones Generales;${tunel.observacionesGenerales || 'Sin observaciones'}`,
    ``,
    `DETALLE DE PALLETS EN TUNEL`,
    `Folio Pallet;Packing;Calibre;Cajas;Kilos Netos;Cat Color;Temp Ingreso (°C);Temp Salida (°C);Observacion Pallet`,
    ...tunel.pallets.map((p) =>
      [
        p.codigoPallet,
        p.packingType,
        p.calibreSize,
        p.numeroCajas,
        p.netWeight,
        p.catColor,
        p.tempIngresoPulpa,
        p.tempSalidaPulpa ?? '',
        p.observacionPallet ?? '',
      ].join(';')
    ),
    ``,
    `BITACORA DE CONTROL DE TEMPERATURAS`,
    `Hora;Temp Pulpa Actual (°C);Temp Ambiente Tunel (°C);Observacion Control`,
    ...tunel.curvaTemperaturas.map((t) =>
      [t.hora, t.tempPulpaActual, t.tempAmbienteTunel ?? '', t.observacion ?? ''].join(';')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lineasCsv.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Informe_${tunel.numeroTunel}_${tunel.loteCarga}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
