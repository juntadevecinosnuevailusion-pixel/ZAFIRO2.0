import { PalletExtractedData } from './ocr/palletLabelRoiService';

export type OrigenRegistro = 'VALIDACION_PALLET' | 'DIRECTO_DESPACHO';
export type EstadoPallet = 'DISPONIBLE' | 'DESPACHADO';

export interface PalletRecord extends PalletExtractedData {
  id?: number;
  origenRegistro: OrigenRegistro;
  estado: EstadoPallet;
  fechaRegistro: string;
  despachoId?: string;        // N° de Guía, Contenedor o Patente Camión
  fechaDespacho?: string;
}

export interface DespachoActivo {
  despachoId: string;         // Ej. "CONT-001" o Patente "ABCD-12"
  clienteDestino: string;
  fechaCreacion: string;
}

const DB_NAME = 'ZafiroPlantaDB';
const DB_VERSION = 2;
const STORE_PALLETS = 'pallets';
const STORE_DESPACHOS = 'despachos';

function openDB(): Promise<IDBDatabase> {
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
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * MODO 1: Guardar pallet desde el módulo "Validación de Pallet" (queda DISPONIBLE para despacho).
 */
export async function registrarEnValidacion(
  data: PalletExtractedData
): Promise<{ ok: boolean; message: string; pallet?: PalletRecord }> {
  return upsertPalletPlanta(data, 'VALIDACION_PALLET');
}

/**
 * MODO 2: Agregar/Escanear pallet directamente dentro de "Despacho".
 * - Si el pallet NO existía en la BD: lo crea, lo valida y lo asigna al despacho inmediatamente.
 * - Si el pallet YA estaba validado (DISPONIBLE): lo toma y lo asigna al despacho.
 * - Si el pallet YA está en otro despacho: bloquea duplicidad y avisa al operador.
 */
export async function agregarPalletADespacho(
  data: PalletExtractedData,
  despachoId: string
): Promise<{ ok: boolean; message: string; pallet?: PalletRecord }> {
  if (!despachoId.trim()) {
    return { ok: false, message: 'Debes seleccionar o crear un Despacho / Camión antes de agregar pallets.' };
  }
  return upsertPalletPlanta(data, 'DIRECTO_DESPACHO', despachoId.trim());
}

/**
 * Lógica unificada de persistencia y control de duplicados para ambos módulos.
 */
async function upsertPalletPlanta(
  data: PalletExtractedData,
  origen: OrigenRegistro,
  despachoId?: string
): Promise<{ ok: boolean; message: string; pallet?: PalletRecord }> {
  const folio = data.codigoPallet.trim().toUpperCase();
  if (!folio) {
    return { ok: false, message: 'El Código de Pallet (Folio) es obligatorio.' };
  }

  const db = await openDB();

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PALLETS, 'readwrite');
    const store = tx.objectStore(STORE_PALLETS);
    const index = store.index('codigoPallet');
    const getReq = index.get(folio);

    getReq.onsuccess = () => {
      const existing = getReq.result as PalletRecord | undefined;

      // CASO A: El pallet YA existe en la base de datos local
      if (existing) {
        if (existing.estado === 'DESPACHADO') {
          resolve({
            ok: false,
            message: `El pallet ${folio} ya fue asignado al despacho ${existing.despachoId}.`,
          });
          return;
        }

        // Si estaba DISPONIBLE y ahora lo están agregando a un Despacho:
        if (despachoId) {
          const updated: PalletRecord = {
            ...existing,
            // Actualizar datos si venía incompleto y ahora trae lectura OCR
            packingType: data.packingType || existing.packingType,
            netWeight: data.netWeight || existing.netWeight,
            calibreSize: data.calibreSize || existing.calibreSize,
            numeroCajas: data.numeroCajas || existing.numeroCajas,
            catColor: data.catColor || existing.catColor,
            estado: 'DESPACHADO',
            despachoId,
            fechaDespacho: new Date().toISOString(),
          };
          store.put(updated);
          resolve({
            ok: true,
            message: `Pallet ${folio} (pre-validado) asignado al despacho ${despachoId}.`,
            pallet: updated,
          });
          return;
        }

        resolve({
          ok: false,
          message: `El pallet ${folio} ya se encuentra validado y disponible en cámara.`,
        });
        return;
      }

      // CASO B: Pallet NUEVO (no existía en validación previa)
      if (!data.packingType || !data.calibreSize || !data.numeroCajas) {
        resolve({
          ok: false,
          message: 'Faltan campos obligatorios (Packing, Calibre o N° Cajas) para registrar el pallet.',
        });
        return;
      }

      const newRecord: PalletRecord = {
        ...data,
        codigoPallet: folio,
        origenRegistro: origen,
        estado: despachoId ? 'DESPACHADO' : 'DISPONIBLE',
        fechaRegistro: new Date().toISOString(),
        ...(despachoId ? { despachoId, fechaDespacho: new Date().toISOString() } : {}),
      };

      const addReq = store.add(newRecord);
      addReq.onsuccess = () => {
        newRecord.id = addReq.result as number;
        resolve({
          ok: true,
          message: despachoId
            ? `Pallet ${folio} registrado directamente y cargado en ${despachoId}.`
            : `Pallet ${folio} validado y disponible para despacho.`,
          pallet: newRecord,
        });
      };
      addReq.onerror = () => {
        resolve({ ok: false, message: 'Error interno al guardar el pallet en IndexedDB.' });
      };
    };
  });
}

/**
 * Obtiene pallets disponibles (validados en cámara aún sin camión asignado).
 */
export async function getPalletsDisponibles(): Promise<PalletRecord[]> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PALLETS, 'readonly');
    const index = tx.objectStore(STORE_PALLETS).index('estado');
    const req = index.getAll('DISPONIBLE');
    req.onsuccess = () => resolve((req.result as PalletRecord[]).reverse());
  });
}

/**
 * Quita un pallet de un despacho y lo devuelve a estado DISPONIBLE (sin borrarlo).
 */
export async function quitarPalletDeDespacho(palletId: number): Promise<void> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PALLETS, 'readwrite');
    const store = tx.objectStore(STORE_PALLETS);
    const req = store.get(palletId);
    req.onsuccess = () => {
      const record = req.result as PalletRecord | undefined;
      if (record) {
        record.estado = 'DISPONIBLE';
        delete record.despachoId;
        delete record.fechaDespacho;
        store.put(record);
      }
      resolve();
    };
  });
}

/**
 * Obtiene los pallets cargados en un Despacho específico.
 */
export async function getPalletsPorDespacho(despachoId: string): Promise<PalletRecord[]> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PALLETS, 'readonly');
    const index = tx.objectStore(STORE_PALLETS).index('despachoId');
    const req = index.getAll(despachoId);
    req.onsuccess = () => resolve((req.result as PalletRecord[]).reverse());
  });
}

import { InstructivoExtractedData, InstructivoLineaDetalle } from './ocr/instructivoSpatialExtractor';

export interface CumplimientoLinea extends InstructivoLineaDetalle {
  cajasCargadas: number;
  palletsCargados: number;
  porcentajeCajas: number;
  porcentajePallets: number;
}

export interface CumplimientoInstructivoResult {
  numeroInstructivo: string;
  totalCajasSolicitadas: number;
  totalCajasCargadas: number;
  totalPalletsSolicitados: number;
  totalPalletsCargados: number;
  porcentajeCumplimiento: number;
  lineas: CumplimientoLinea[];
}

/**
 * Calcula el cumplimiento real de un instructivo comparando las líneas solicitadas (según OCR del instructivo)
 * con los pallets efectivamente cargados en IndexedDB para un despacho dado.
 */
export async function calcularCumplimientoInstructivo(
  instructivo: InstructivoExtractedData,
  despachoId: string
): Promise<CumplimientoInstructivoResult> {
  const palletsCargados = await getPalletsPorDespacho(despachoId);

  let totalCajasCargadas = 0;
  let totalPalletsCargados = palletsCargados.length;
  let totalPalletsSolicitados = instructivo.lineas.reduce((sum: number, l: InstructivoLineaDetalle) => sum + l.palletsSolicitados, 0);

  const lineasConCumplimiento: CumplimientoLinea[] = instructivo.lineas.map((linea) => {
    const matchingPallets = palletsCargados.filter((p: PalletRecord) => {
      const matchPacking = linea.packingType && p.packingType.toUpperCase() === linea.packingType.toUpperCase();
      const matchCalibre = linea.calibreSize && p.calibreSize.toUpperCase() === linea.calibreSize.toUpperCase();
      return matchPacking || matchCalibre;
    });

    const cajasCargadas = matchingPallets.reduce((sum: number, p: PalletRecord) => sum + (parseInt(p.numeroCajas, 10) || 0), 0);
    const palletsCargadosCount = matchingPallets.length;

    totalCajasCargadas += cajasCargadas;

    const porcentajeCajas = linea.cajasSolicitadas > 0 ? Math.min(100, Math.round((cajasCargadas / linea.cajasSolicitadas) * 100)) : 0;
    const porcentajePallets = linea.palletsSolicitados > 0 ? Math.min(100, Math.round((palletsCargadosCount / linea.palletsSolicitados) * 100)) : 0;

    return {
      ...linea,
      cajasCargadas,
      palletsCargados: palletsCargadosCount,
      porcentajeCajas,
      porcentajePallets,
    };
  });

  const porcentajeCumplimiento = instructivo.totalCajasSolicitadas > 0
    ? Math.min(100, Math.round((totalCajasCargadas / instructivo.totalCajasSolicitadas) * 100))
    : 0;

  return {
    numeroInstructivo: instructivo.numeroInstructivo,
    totalCajasSolicitadas: instructivo.totalCajasSolicitadas,
    totalCajasCargadas,
    totalPalletsSolicitados,
    totalPalletsCargados,
    porcentajeCumplimiento,
    lineas: lineasConCumplimiento,
  };
}

/**
 * Elimina todos los registros de pruebas de IndexedDB y localStorage
 * para iniciar la operación real en planta desde cero.
 */
export async function limpiarTodosLosDatosDePrueba(): Promise<void> {
  // 1. Limpiar IndexedDB (pallets y despachos)
  const db = await openDB();

  await new Promise<void>((resolve, reject) => {
    const storeNames = Array.from(db.objectStoreNames);
    if (storeNames.length === 0) {
      resolve();
      return;
    }

    const tx = db.transaction(storeNames, 'readwrite');
    for (const name of storeNames) {
      tx.objectStore(name).clear();
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  // 2. Limpiar cualquier estado residual en localStorage / sessionStorage de ZAFIRO
  Object.keys(localStorage).forEach((key) => {
    if (key.toLowerCase().includes('zafiro') || key.toLowerCase().includes('pallet') || key.toLowerCase().includes('despacho')) {
      localStorage.removeItem(key);
    }
  });
  sessionStorage.clear();
}

/**
 * Purgar almacenamiento completo de la aplicación (IndexedDB, localStorage y sessionStorage).
 */
export async function purgarAlmacenamientoCompleto(): Promise<void> {
  try {
    if (typeof indexedDB !== 'undefined' && 'databases' in indexedDB) {
      const dbs = await (indexedDB as any).databases();
      for (const dbInfo of dbs) {
        if (dbInfo.name) {
          indexedDB.deleteDatabase(dbInfo.name);
        }
      }
    }
  } catch {
    // ignore
  }

  try {
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase('ZafiroPlantaDB');
      indexedDB.deleteDatabase('ZafiroDespachoDB');
    }
  } catch {
    // ignore
  }

  if (typeof localStorage !== 'undefined') localStorage.clear();
  if (typeof sessionStorage !== 'undefined') sessionStorage.clear();
}


