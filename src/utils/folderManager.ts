import JSZip from 'jszip';
import { Dispatch, DossierFile, ExportadoraFolder } from '../types';

const STORAGE_KEY_CUSTOM_FILES = 'zafiro_custom_dossier_files';
const STORAGE_KEY_CUSTOM_FOLDERS = 'zafiro_custom_dossier_folders';

export interface CustomFolderEntry {
  id: string;
  exportadora: string;
  numeroDespacho: string; // e.g. "D.0007" or "GENERAL" or "PENDIENTE-HE-335"
  folderName: string;
  createdAt: string;
  createdBy: string;
}

// Helper to get custom uploaded files from localStorage
export function getStoredCustomFiles(): DossierFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_FILES);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading custom files', e);
    return [];
  }
}

// Helper to save custom uploaded files
export function saveCustomFile(file: DossierFile): void {
  try {
    const files = getStoredCustomFiles();
    files.unshift(file);
    localStorage.setItem(STORAGE_KEY_CUSTOM_FILES, JSON.stringify(files));
    window.dispatchEvent(new CustomEvent('zafiro_files_changed', { detail: files }));
  } catch (e) {
    console.error('Error saving custom file', e);
  }
}

// Helper to delete a file
export function deleteCustomFile(fileId: string): void {
  try {
    const files = getStoredCustomFiles().filter(f => f.id !== fileId);
    localStorage.setItem(STORAGE_KEY_CUSTOM_FILES, JSON.stringify(files));
    window.dispatchEvent(new CustomEvent('zafiro_files_changed', { detail: files }));
  } catch (e) {
    console.error('Error deleting file', e);
  }
}

// Helper to get custom user-created folders
export function getStoredCustomFolders(): CustomFolderEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_FOLDERS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading custom folders', e);
    return [];
  }
}

// Helper to save a new folder
export function saveCustomFolder(folder: CustomFolderEntry): void {
  try {
    const folders = getStoredCustomFolders();
    folders.push(folder);
    localStorage.setItem(STORAGE_KEY_CUSTOM_FOLDERS, JSON.stringify(folders));
    window.dispatchEvent(new CustomEvent('zafiro_folders_changed', { detail: folders }));
  } catch (e) {
    console.error('Error saving custom folder', e);
  }
}

// Calculate the next official correlativo based on started/assigned dispatches
export function getNextOfficialCorrelativo(dispatches: Dispatch[]): string {
  let maxNum = 0;
  for (const d of dispatches) {
    if (d.correlativo && d.correlativo.startsWith('D.')) {
      const num = parseInt(d.correlativo.replace('D.', ''), 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  const nextNum = maxNum > 0 ? maxNum + 1 : 8; // default to D.0008 if max is 7
  return `D.${String(nextNum).padStart(4, '0')}`;
}

// Generate the standard dossier files belonging to a specific dispatch
export function getStandardFilesForDispatch(d: Dispatch): DossierFile[] {
  const files: DossierFile[] = [];
  const exportadora = d.exportadora || 'Exportadora General';
  const dispatchNum = d.correlativo || (d.numeroInstructivo ? `PENDIENTE_${d.numeroInstructivo}` : 'SIN_NUMERO');
  const dateStr = d.scheduledDate || d.fechaProgramada || '2026-09-12';

  // 1. Instructivo
  files.push({
    id: `file-inst-${d.id}`,
    nombre: d.documentoInstructivo?.nombre || `Instructivo_${d.numeroInstructivo || 'OFICIAL'}.pdf`,
    categoria: 'INSTRUCTIVO',
    tamano: d.documentoInstructivo?.tamano || '1.4 MB',
    fechaSubida: `${dateStr} 09:15`,
    subidoPor: d.responsable || 'Exportadora',
    tipo: 'pdf',
    exportadora,
    numeroDespacho: dispatchNum,
    numeroInstructivo: d.numeroInstructivo,
    descripcion: `Instructivo de despacho marítimo oficial para ${d.consignatario || 'destino'}`
  });

  // 2. Packing List
  files.push({
    id: `file-pk-${d.id}`,
    nombre: d.packingListComparison?.packingListFileName || `PackingList_${d.numeroInstructivo || 'Export'}.xlsx`,
    categoria: 'PACKING_LIST',
    tamano: '2.1 MB',
    fechaSubida: `${dateStr} 10:30`,
    subidoPor: 'Control Calidad Planta',
    tipo: 'excel',
    exportadora,
    numeroDespacho: dispatchNum,
    numeroInstructivo: d.numeroInstructivo,
    descripcion: `Nómina de folios, calibres y cajas de exportación (${d.palletsCount || 20} pallets)`
  });

  // 3. Reporte Final de Despacho (if in process or closed)
  if (d.status === 'Cerrado' || d.status === 'En proceso' || d.cierrePuertas?.horaTermino) {
    files.push({
      id: `file-rep-${d.id}`,
      nombre: `Reporte_Oficial_${d.correlativo || d.numeroInstructivo}.pdf`,
      categoria: 'REPORTE',
      tamano: '3.8 MB',
      fechaSubida: `${dateStr} 12:45`,
      subidoPor: 'Supervisor ZAFIRO',
      tipo: 'pdf',
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Certificado y acta oficial de carga con validación de sellos y temperaturas`
    });
  }

  // 4. Guía de Despacho Transporte / SII
  if (d.guiaSII || d.empresaTransporte) {
    files.push({
      id: `file-guia-${d.id}`,
      nombre: `Guia_Despacho_SII_${d.guiaSII || '554091'}.pdf`,
      categoria: 'TRANSPORTE',
      tamano: '850 KB',
      fechaSubida: `${dateStr} 11:00`,
      subidoPor: d.nombreConductor || 'Transportes',
      tipo: 'pdf',
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Guía electrónica SII y control de pesaje/patentes ${d.patenteCamion || ''}`
    });
  }

  // 5. Fotos de Sellos y Termógrafos
  if (d.termografo1?.fotoUrl) {
    files.push({
      id: `file-tg1-${d.id}`,
      nombre: `Foto_Termografo_TG1_${d.termografo1.numero || '1'}.jpg`,
      categoria: 'FOTO',
      tamano: '1.8 MB',
      fechaSubida: d.termografo1.fechaHora || `${dateStr} 11:20`,
      subidoPor: 'Inspector en Andén',
      tipo: 'image',
      url: d.termografo1.fotoUrl,
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Evidencia fotográfica de activación e inserción de termógrafo 1`
    });
  }

  const fotoSello = d.cierrePuertas?.fotoSelloSeguridadUrl || d.cierrePuertas?.fotoSelloSAGUrl;
  const numSello = d.cierrePuertas?.selloSeguridad || d.cierrePuertas?.selloSAG || 'Oficial';
  if (fotoSello) {
    files.push({
      id: `file-sello-seguridad-${d.id}`,
      nombre: `Foto_Sello_Seguridad_${numSello}.jpg`,
      categoria: 'TRANSPORTE',
      tamano: '2.2 MB',
      fechaSubida: `${dateStr} 12:30`,
      subidoPor: 'Despachador en Terreno',
      tipo: 'image',
      url: fotoSello,
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Precinto y sello de seguridad del contenedor`
    });
  }

  if (d.cierrePuertas?.fotoGuiaDespachoUrl) {
    files.push({
      id: `file-foto-guia-${d.id}`,
      nombre: `Foto_Guia_Despacho_${d.cierrePuertas.guiaDespacho || d.guiaSII || 'SII'}.jpg`,
      categoria: 'TRANSPORTE',
      tamano: '1.8 MB',
      fechaSubida: `${dateStr} 12:35`,
      subidoPor: 'Operador en Terreno',
      tipo: 'image',
      url: d.cierrePuertas.fotoGuiaDespachoUrl,
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Evidencia fotográfica de la Guía de Despacho SII firmada al cierre de puertas`
    });
  }

  if (d.fotoEstibaUrl) {
    files.push({
      id: `file-estiba-${d.id}`,
      nombre: `Foto_Estiba_Final_Contenedor.jpg`,
      categoria: 'FOTO',
      tamano: '2.5 MB',
      fechaSubida: `${dateStr} 12:20`,
      subidoPor: 'Operador de Andén',
      tipo: 'image',
      url: d.fotoEstibaUrl,
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Registro de estiba correcta, bolsas de aire y ventilación interior`
    });
  }

  if (d.revisionContenedor?.fotoTraseraCtnUrl) {
    files.push({
      id: `file-ctn-${d.id}`,
      nombre: `Foto_Revision_Contenedor_${d.numeroContenedor || 'CTN'}.jpg`,
      categoria: 'TRANSPORTE',
      tamano: '1.9 MB',
      fechaSubida: `${dateStr} 10:15`,
      subidoPor: 'Control de Acceso',
      tipo: 'image',
      url: d.revisionContenedor.fotoTraseraCtnUrl,
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Inspección de estructura, goma hermética y aseo previo a carga`
    });
  }

  // 6. Registro de Auditoría
  if (d.auditLogs && d.auditLogs.length > 0) {
    files.push({
      id: `file-audit-${d.id}`,
      nombre: `Bitacora_Auditoria_${dispatchNum}.txt`,
      categoria: 'AUDITORIA',
      tamano: '120 KB',
      fechaSubida: `${dateStr} 13:00`,
      subidoPor: 'Sistema ZAFIRO',
      tipo: 'text',
      exportadora,
      numeroDespacho: dispatchNum,
      numeroInstructivo: d.numeroInstructivo,
      descripcion: `Log cronológico inmutable con timestamps de cada paso del despacho`
    });
  }

  return files;
}

// Compile all files organized into folders by Exportadora and Número de Despacho
export function buildExportadoraFolderHierarchy(dispatches: Dispatch[]): ExportadoraFolder[] {
  const customFiles = getStoredCustomFiles();
  const customFolders = getStoredCustomFolders();

  // 1. Group unique exportadoras
  const exportadoraMap: { [key: string]: { [despachoKey: string]: DossierFile[] } } = {};
  const dispatchMetaMap: { [key: string]: Dispatch } = {};

  // Standard exportadoras from dispatches
  for (const d of dispatches) {
    const exp = d.exportadora || 'Exportadora San Francisco S.A.';
    const dispatchKey = d.correlativo
      ? d.correlativo
      : `PENDIENTE (Inst: ${d.numeroInstructivo || 'Sin Inst'})`;

    if (!exportadoraMap[exp]) {
      exportadoraMap[exp] = {};
    }
    if (!exportadoraMap[exp][dispatchKey]) {
      exportadoraMap[exp][dispatchKey] = [];
    }

    dispatchMetaMap[`${exp}__${dispatchKey}`] = d;

    // Add standard files
    const stdFiles = getStandardFilesForDispatch(d);
    exportadoraMap[exp][dispatchKey].push(...stdFiles);
  }

  // 2. Add custom folders if not yet in map
  for (const cf of customFolders) {
    if (!exportadoraMap[cf.exportadora]) {
      exportadoraMap[cf.exportadora] = {};
    }
    const folderKey = cf.numeroDespacho || cf.folderName;
    if (!exportadoraMap[cf.exportadora][folderKey]) {
      exportadoraMap[cf.exportadora][folderKey] = [];
    }
  }

  // 3. Add custom files
  for (const f of customFiles) {
    const exp = f.exportadora || 'Exportadora San Francisco S.A.';
    const dKey = f.numeroDespacho || 'GENERAL';

    if (!exportadoraMap[exp]) {
      exportadoraMap[exp] = {};
    }
    if (!exportadoraMap[exp][dKey]) {
      exportadoraMap[exp][dKey] = [];
    }
    exportadoraMap[exp][dKey].push(f);
  }

  // 4. Transform into structured ExportadoraFolder array
  const result: ExportadoraFolder[] = [];

  for (const [expName, despachosObj] of Object.entries(exportadoraMap)) {
    const carpetasDespacho = Object.entries(despachosObj).map(([dKey, archivos]) => {
      const meta = dispatchMetaMap[`${expName}__${dKey}`];
      let displayTitle = dKey;
      if (meta) {
        if (meta.correlativo) {
          displayTitle = `Despacho ${meta.correlativo} (Inst: ${meta.numeroInstructivo} - ${meta.nave || 'Marítimo'})`;
        } else {
          displayTitle = `Instructivo ${meta.numeroInstructivo} [Pendiente Inicio de Carga]`;
        }
      }

      return {
        numeroDespacho: dKey,
        displayTitle,
        dispatchId: meta?.id,
        status: meta?.status || 'Programado',
        archivos
      };
    });

    result.push({
      exportadora: expName,
      carpetasDespacho,
      archivosGenerales: []
    });
  }

  return result;
}

// Create a realistic sample text content for files to be included in ZIP
function createMockFileContent(file: DossierFile): string {
  if (file.tipo === 'text' || file.categoria === 'AUDITORIA') {
    return `=== BITÁCORA DE AUDITORÍA Y TRAZABILIDAD ZAFIRO ===\n` +
      `Exportadora: ${file.exportadora}\n` +
      `Despacho: ${file.numeroDespacho}\n` +
      `Instructivo: ${file.numeroInstructivo || 'N/A'}\n` +
      `Fecha de generación: ${new Date().toLocaleString()}\n` +
      `Generado por: ${file.subidoPor || 'Sistema ZAFIRO'}\n\n` +
      `EVENTOS REGISTRADOS:\n` +
      `[09:15] Creación y recepción de instructivo de despacho.\n` +
      `[10:30] Llegada de camión a andén y revisión de sellos tapón.\n` +
      `[11:00] Inicio de faena de carga física en andén. N° Despacho oficial registrado.\n` +
      `[12:15] Escaneo OCR de pallets completado sin diferencias con Packing List.\n` +
      `[12:45] Colocación de termógrafos TG1 y TG2.\n` +
      `[13:00] Cierre de puertas con sello de seguridad de contenedor y precinto de naviera.\n` +
      `=== FIN DEL REGISTRO INMUTABLE ===\n`;
  }

  return `%PDF-1.4\n% ZAFIRO Logistic & Cargo - EXPEDIENTE DIGITAL\n` +
    `Documento: ${file.nombre}\n` +
    `Categoría: ${file.categoria}\n` +
    `Exportadora: ${file.exportadora}\n` +
    `Despacho: ${file.numeroDespacho}\n` +
    `Instructivo: ${file.numeroInstructivo || 'N/A'}\n` +
    `Fecha: ${file.fechaSubida}\n` +
    `Estado: Conforme y verificado en andén.\n`;
}

// Download a complete folder as a ZIP file
export async function downloadFolderAsZip(
  folderTitle: string,
  files: DossierFile[],
  folderStructureName: string
): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder(folderStructureName) || zip;

  for (const file of files) {
    const cleanFileName = file.nombre.replace(/[/\\?%*:|"<>]/g, '_');
    const content = createMockFileContent(file);
    folder.file(cleanFileName, content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${folderTitle.replace(/[/\\?%*:|"<>]/g, '_')}_Expediente.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Download all folders of an exportadora as a structured hierarchical ZIP
export async function downloadExportadoraCompleteZip(
  exportadoraFolder: ExportadoraFolder
): Promise<void> {
  const zip = new JSZip();
  const expFolder = zip.folder(exportadoraFolder.exportadora.replace(/[/\\?%*:|"<>]/g, '_')) || zip;

  for (const despacho of exportadoraFolder.carpetasDespacho) {
    const subFolderName = despacho.numeroDespacho.replace(/[/\\?%*:|"<>]/g, '_');
    const dSubFolder = expFolder.folder(subFolderName) || expFolder;

    for (const file of despacho.archivos) {
      const cleanFileName = file.nombre.replace(/[/\\?%*:|"<>]/g, '_');
      const content = createMockFileContent(file);
      dSubFolder.file(cleanFileName, content);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${exportadoraFolder.exportadora.replace(/[/\\?%*:|"<>]/g, '_')}_Carpetas_Completas.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
