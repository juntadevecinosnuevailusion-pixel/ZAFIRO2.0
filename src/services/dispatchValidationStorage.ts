import { PalletExtractedData } from './ocr/palletLabelRoiService';

export interface ValidatedPalletRecord extends PalletExtractedData {
  id?: number;
  fechaValidacion: string;     // ISO string
  estadoDespacho: 'VALIDADO' | 'CONSOLIDADO';
  operador?: string;
}

const DB_NAME = 'ZafiroDespachoDB';
const DB_VERSION = 1;
const STORE_NAME = 'pallets_validados';

/**
 * Abre o inicializa la base de datos local IndexedDB de ZAFIRO.
 */
function openZafiroDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: true,
        });
        // Índice único por código de pallet para evitar doble lectura en despacho
        store.createIndex('codigoPallet', 'codigoPallet', { unique: true });
        store.createIndex('fechaValidacion', 'fechaValidacion', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Guarda un pallet validado en la base de datos local.
 * Valida que los campos críticos existan y que el folio no esté duplicado.
 */
export async function saveValidatedPallet(
  data: PalletExtractedData,
  operador = 'Operador Despacho'
): Promise<{ ok: boolean; message: string; id?: number }> {
  // 1. Validación mínima antes de persistir
  if (!data.codigoPallet.trim()) {
    return { ok: false, message: 'El Código de Pallet es obligatorio para validar.' };
  }
  if (!data.calibreSize.trim() || !data.packingType.trim() || !data.numeroCajas.trim()) {
    return {
      ok: false,
      message: 'Faltan datos obligatorios (Packing, Calibre o N° Cajas). Complétalos antes de guardar.',
    };
  }

  const db = await openZafiroDB();

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const record: ValidatedPalletRecord = {
      ...data,
      codigoPallet: data.codigoPallet.trim(),
      fechaValidacion: new Date().toISOString(),
      estadoDespacho: 'VALIDADO',
      operador,
    };

    const addRequest = store.add(record);

    addRequest.onsuccess = () => {
      resolve({
        ok: true,
        message: `Pallet ${record.codigoPallet} guardado correctamente.`,
        id: addRequest.result as number,
      });
    };

    addRequest.onerror = () => {
      // Error ConstraintError indica folio repetido
      if (addRequest.error?.name === 'ConstraintError') {
        resolve({
          ok: false,
          message: `El pallet ${record.codigoPallet} ya fue validado anteriormente.`,
        });
      } else {
        resolve({
          ok: false,
          message: `Error al guardar en base de datos: ${addRequest.error?.message}`,
        });
      }
    };
  });
}

/**
 * Obtiene todos los pallets validados ordenados del más reciente al más antiguo.
 */
export async function getAllValidatedPallets(): Promise<ValidatedPalletRecord[]> {
  const db = await openZafiroDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const results = (request.result as ValidatedPalletRecord[]).reverse();
      resolve(results);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Elimina un registro por ID (por si el operador necesita corregir/anular una lectura).
 */
export async function deleteValidatedPallet(id: number): Promise<void> {
  const db = await openZafiroDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Exporta todos los registros guardados a un archivo CSV compatible con Excel
 * (útil mientras se habilita la sincronización con SQL).
 */
export async function exportPalletsToCsv(): Promise<void> {
  const records = await getAllValidatedPallets();
  if (records.length === 0) return;

  const headers = [
    'ID',
    'Codigo Pallet',
    'Packing Type',
    'Net Weight (Kg)',
    'Calibre',
    'N° Cajas',
    'Cat Color',
    'Estado',
    'Fecha Validacion',
  ];

  const rows = records.map((r) => [
    r.id ?? '',
    r.codigoPallet,
    r.packingType,
    r.netWeight,
    r.calibreSize,
    r.numeroCajas,
    r.catColor,
    r.estadoDespacho,
    r.fechaValidacion,
  ]);

  const csvContent =
    '\uFEFF' + // BOM UTF-8 para que Excel reconozca tildes y "N°"
    [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `ZAFIRO_Consolidacion_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}
