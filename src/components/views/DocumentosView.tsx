import React, { useState, useEffect, useRef } from 'react';
import {
  FolderArchive,
  Folder,
  FolderPlus,
  FileText,
  Image as ImageIcon,
  History,
  Send,
  ArrowRight,
  Download,
  Upload,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  ChevronRight,
  Building2,
  FileSpreadsheet,
  FileCheck,
  ShieldCheck,
  File,
  X
} from 'lucide-react';
import { Dispatch, DossierFile, ExportadoraFolder, DossierFileCategory } from '../../types';
import {
  buildExportadoraFolderHierarchy,
  downloadFolderAsZip,
  downloadExportadoraCompleteZip,
  saveCustomFile,
  saveCustomFolder,
  deleteCustomFile,
  getStoredCustomFolders
} from '../../utils/folderManager';

interface DocumentosViewProps {
  dispatches: Dispatch[];
  onSelectDispatch: (id: string) => void;
}

export const DocumentosView: React.FC<DocumentosViewProps> = ({
  dispatches,
  onSelectDispatch
}) => {
  const initialHierarchy = React.useMemo(() => buildExportadoraFolderHierarchy(dispatches), [dispatches]);
  const [hierarchy, setHierarchy] = useState<ExportadoraFolder[]>(initialHierarchy);
  const [selectedExportadora, setSelectedExportadora] = useState<string>(
    () => initialHierarchy[0]?.exportadora || ''
  );
  const [selectedDespachoKey, setSelectedDespachoKey] = useState<string>(
    () => initialHierarchy[0]?.carpetasDespacho?.[0]?.numeroDespacho || ''
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('TODAS');

  // Modals
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<DossierFile | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);

  // New folder form state
  const [newFolderExportadora, setNewFolderExportadora] = useState('');
  const [newFolderDespacho, setNewFolderDespacho] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [customExportadoraInput, setCustomExportadoraInput] = useState('');

  // Upload file state
  const [uploadCategory, setUploadCategory] = useState<DossierFileCategory>('INSTRUCTIVO');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadingFileName, setUploadingFileName] = useState('');
  const [uploadingBase64, setUploadingBase64] = useState('');
  const [uploadingSize, setUploadingSize] = useState('1.2 MB');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Re-build hierarchy when dispatches change or custom events fire
  const refreshHierarchy = () => {
    const updated = buildExportadoraFolderHierarchy(dispatches);
    setHierarchy(updated);
    if ((!selectedExportadora || !updated.some(h => h.exportadora === selectedExportadora)) && updated.length > 0) {
      setSelectedExportadora(updated[0].exportadora);
      if (updated[0].carpetasDespacho && updated[0].carpetasDespacho.length > 0) {
        setSelectedDespachoKey(updated[0].carpetasDespacho[0].numeroDespacho);
      }
    }
  };

  useEffect(() => {
    refreshHierarchy();

    const handleFilesChanged = () => refreshHierarchy();
    const handleFoldersChanged = () => refreshHierarchy();

    window.addEventListener('zafiro_files_changed', handleFilesChanged);
    window.addEventListener('zafiro_folders_changed', handleFoldersChanged);

    return () => {
      window.removeEventListener('zafiro_files_changed', handleFilesChanged);
      window.removeEventListener('zafiro_folders_changed', handleFoldersChanged);
    };
  }, [dispatches]);

  // Set default selection if none or if current selection became invalid
  useEffect(() => {
    if ((!selectedExportadora || !hierarchy.some(h => h.exportadora === selectedExportadora)) && hierarchy.length > 0) {
      setSelectedExportadora(hierarchy[0].exportadora);
      if (hierarchy[0].carpetasDespacho && hierarchy[0].carpetasDespacho.length > 0) {
        setSelectedDespachoKey(hierarchy[0].carpetasDespacho[0].numeroDespacho);
      }
    }
  }, [hierarchy, selectedExportadora]);

  const currentExpFolder = (hierarchy && hierarchy.length > 0)
    ? (hierarchy.find(h => h.exportadora === selectedExportadora) || hierarchy[0])
    : undefined;

  const currentDespachoFolder = currentExpFolder?.carpetasDespacho && currentExpFolder.carpetasDespacho.length > 0
    ? (currentExpFolder.carpetasDespacho.find(c => c.numeroDespacho === selectedDespachoKey) || currentExpFolder.carpetasDespacho[0])
    : undefined;

  // File upload reader
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFileName(file.name);
    setUploadingSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadingBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUpload = () => {
    if (!uploadingFileName) return;

    const fileExt = uploadingFileName.split('.').pop()?.toLowerCase();
    let tipo: 'pdf' | 'excel' | 'image' | 'text' | 'zip' = 'pdf';
    if (fileExt === 'xlsx' || fileExt === 'xls' || fileExt === 'csv') tipo = 'excel';
    else if (['jpg', 'jpeg', 'png', 'webp'].includes(fileExt || '')) tipo = 'image';
    else if (['txt', 'log'].includes(fileExt || '')) tipo = 'text';
    else if (fileExt === 'zip') tipo = 'zip';

    const newFile: DossierFile = {
      id: `custom-file-${Date.now()}`,
      nombre: uploadingFileName,
      categoria: uploadCategory,
      tamano: uploadingSize,
      fechaSubida: new Date().toISOString().replace('T', ' ').substring(0, 16),
      subidoPor: 'Operador / Administrador',
      tipo,
      url: uploadingBase64,
      exportadora: selectedExportadora,
      numeroDespacho: selectedDespachoKey || 'GENERAL',
      descripcion: uploadDescription || 'Archivo adjunto al expediente de despacho'
    };

    saveCustomFile(newFile);
    setIsUploadModalOpen(false);
    setUploadingFileName('');
    setUploadingBase64('');
    setUploadDescription('');
    refreshHierarchy();
  };

  // Create folder handler
  const handleCreateFolder = () => {
    const exp = customExportadoraInput.trim() || newFolderExportadora || selectedExportadora;
    const dNum = newFolderDespacho.trim() || 'CARPETA_GENERAL';
    const fName = newFolderName.trim() || `Despacho ${dNum}`;

    if (!exp) return;

    saveCustomFolder({
      id: `folder-${Date.now()}`,
      exportadora: exp,
      numeroDespacho: dNum,
      folderName: fName,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      createdBy: 'Usuario Administrador'
    });

    setIsNewFolderModalOpen(false);
    setNewFolderName('');
    setNewFolderDespacho('');
    setCustomExportadoraInput('');
    setSelectedExportadora(exp);
    setSelectedDespachoKey(dNum);
    refreshHierarchy();
  };

  // Download folder ZIP
  const handleDownloadCurrentFolderZip = async () => {
    if (!currentDespachoFolder) return;
    setDownloadingZip(true);
    try {
      const folderName = `${selectedExportadora}_${currentDespachoFolder.numeroDespacho}`;
      await downloadFolderAsZip(
        folderName,
        currentDespachoFolder.archivos,
        `${selectedExportadora}/${currentDespachoFolder.numeroDespacho}`
      );
    } catch (e) {
      console.error('Error downloading folder zip', e);
    } finally {
      setDownloadingZip(false);
    }
  };

  // Download exportadora complete ZIP
  const handleDownloadExportadoraZip = async () => {
    if (!currentExpFolder) return;
    setDownloadingZip(true);
    try {
      await downloadExportadoraCompleteZip(currentExpFolder);
    } catch (e) {
      console.error('Error downloading exportadora zip', e);
    } finally {
      setDownloadingZip(false);
    }
  };

  // Filter files
  const filteredFiles = (currentDespachoFolder?.archivos || []).filter(f => {
    const matchSearch =
      f.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.descripcion && f.descripcion.toLowerCase().includes(searchTerm.toLowerCase())) ||
      f.categoria.toLowerCase().includes(searchTerm.toLowerCase());

    const matchCategory =
      activeCategoryFilter === 'TODAS' || f.categoria === activeCategoryFilter;

    return matchSearch && matchCategory;
  });

  // Category badge helper
  const getCategoryBadge = (cat: DossierFileCategory) => {
    switch (cat) {
      case 'INSTRUCTIVO':
        return <span className="px-2 py-0.5 rounded bg-[#6DB300]/15 text-[#3d6600] border border-[#6DB300]/40 text-[10px] font-bold">INSTRUCTIVO</span>;
      case 'PACKING_LIST':
        return <span className="px-2 py-0.5 rounded bg-[#00A6FF]/15 text-[#006099] border border-[#00A6FF]/40 text-[10px] font-bold">PACKING LIST</span>;
      case 'REPORTE':
        return <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold">REPORTE FINAL</span>;
      case 'FOTO':
        return <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">FOTOGRAFÍA</span>;
      case 'SAG_FITOSANITARIO':
        return <span className="px-2 py-0.5 rounded bg-[#C80D26]/15 text-[#C80D26] border border-[#C80D26]/40 text-[10px] font-bold">SELLO SAG</span>;
      case 'TRANSPORTE':
        return <span className="px-2 py-0.5 rounded bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 text-[10px] font-bold">TRANSPORTE</span>;
      case 'AUDITORIA':
        return <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-[#A8B5C4] text-[10px] font-bold">TRAZABILIDAD</span>;
      default:
        return <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-[#A8B5C4] text-[10px] font-bold">DOCUMENTO</span>;
    }
  };

  const getFileIcon = (tipo: string, cat: DossierFileCategory) => {
    if (tipo === 'excel') return <FileSpreadsheet className="w-5 h-5 text-[#6DB300]" />;
    if (tipo === 'image') return <ImageIcon className="w-5 h-5 text-amber-600" />;
    if (cat === 'REPORTE') return <FileCheck className="w-5 h-5 text-purple-600" />;
    if (cat === 'SAG_FITOSANITARIO') return <ShieldCheck className="w-5 h-5 text-[#C80D26]" />;
    if (cat === 'AUDITORIA') return <History className="w-5 h-5 text-[#004DB3]" />;
    return <FileText className="w-5 h-5 text-[#004DB3]" />;
  };

  return (
    <div className="space-y-6 view-container">
      {/* Header Banner */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#004DB3]/10 border border-[#004DB3]/30 flex items-center justify-center text-[#004DB3]">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Expedientes Digitales & Estructura de Carpetas
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Organización jerárquica de archivos custodiados por <strong className="text-slate-800">Exportadora</strong> y <strong className="text-slate-800">Número de Despacho</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Global Actions (Maestro-Detalle Expediente Digital Único — táctil >=52px en móvil) */}
        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          <button
            id="btn-nueva-carpeta"
            type="button"
            onClick={() => {
              setNewFolderExportadora(selectedExportadora);
              setIsNewFolderModalOpen(true);
            }}
            className="flex-1 sm:flex-initial min-h-[52px] sm:min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-950 text-xs font-black rounded-xl border-2 border-slate-300 flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[#004DB3]" />
            <span>Nueva Carpeta</span>
          </button>

          <button
            id="btn-subir-archivo"
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="flex-1 sm:flex-initial min-h-[52px] sm:min-h-[44px] px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-black rounded-xl flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Subir Archivo</span>
          </button>

          {currentExpFolder && (
            <button
              id="btn-descargar-exportadora-zip"
              type="button"
              disabled={downloadingZip}
              onClick={handleDownloadExportadoraZip}
              className="w-full sm:w-auto h-10 px-3.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl border border-[#E2E8F0] flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50 cursor-pointer"
              title="Descargar todos los despachos y carpetas de esta exportadora en un archivo ZIP estructurado"
            >
              <Download className="w-4 h-4 text-[#004DB3]" />
              <span>{downloadingZip ? 'Comprimiendo...' : 'Descargar ZIP'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Folder Explorer Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Exportadoras & Carpetas de Despacho (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Selector de Exportadora */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#004DB3]" />
                Exportadoras ({hierarchy.length})
              </span>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {(hierarchy || []).map(exp => {
                const totalFiles = (exp.carpetasDespacho || []).reduce(
                  (acc, curr) => acc + (curr.archivos || []).length,
                  0
                );
                const isSelected = selectedExportadora === exp.exportadora;
                return (
                  <button
                    key={exp.exportadora}
                    type="button"
                    onClick={() => {
                      setSelectedExportadora(exp.exportadora);
                      if (exp.carpetasDespacho && exp.carpetasDespacho.length > 0) {
                        setSelectedDespachoKey(exp.carpetasDespacho[0].numeroDespacho);
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-xl text-xs font-medium flex items-center justify-between transition ${
                      isSelected
                        ? 'bg-[#004DB3]/10 border-2 border-[#004DB3] text-[#004DB3] font-bold'
                        : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="truncate pr-2">
                      <span className="font-bold block truncate">{exp.exportadora}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {(exp.carpetasDespacho || []).length} carpetas de despacho
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-mono font-bold text-[#004DB3] shrink-0 border border-[#A8B5C4]">
                      {totalFiles} arch.
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subcarpetas por Número de Despacho */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5 text-[#00A6FF]" />
                Carpetas por N° Despacho
              </span>
              <span className="text-[11px] text-slate-500 font-mono font-semibold">
                {(currentExpFolder?.carpetasDespacho || []).length} carpetas
              </span>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {(currentExpFolder?.carpetasDespacho || []).map(despachoFolder => {
                const isSelected = selectedDespachoKey === despachoFolder.numeroDespacho;
                const isPendingStart = despachoFolder.numeroDespacho.includes('PENDIENTE') || !despachoFolder.numeroDespacho.startsWith('D.');

                return (
                  <div
                    key={despachoFolder.numeroDespacho}
                    onClick={() => setSelectedDespachoKey(despachoFolder.numeroDespacho)}
                    className={`p-3 rounded-xl border transition cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#00A6FF]/15 border-2 border-[#00A6FF] shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Folder className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#004DB3]' : 'text-slate-500'}`} />
                        <span className="text-xs font-bold font-mono text-slate-900 truncate">
                          {despachoFolder.numeroDespacho}
                        </span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                        isPendingStart
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-[#6DB300]/15 text-[#3d6600] border border-[#6DB300]/40'
                      }`}>
                        {isPendingStart ? 'Por Iniciar' : despachoFolder.status}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 line-clamp-1">
                      {despachoFolder.displayTitle}
                    </p>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200">
                      <span>{(despachoFolder.archivos || []).length} archivos custodiados</span>
                      {despachoFolder.dispatchId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDispatch(despachoFolder.dispatchId!);
                          }}
                          className="text-[#004DB3] hover:text-[#003d8f] font-bold flex items-center gap-0.5 hover:underline"
                        >
                          <span>Flujo</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {(!currentExpFolder || !currentExpFolder.carpetasDespacho || currentExpFolder.carpetasDespacho.length === 0) && (
                <div className="p-6 text-center text-slate-500 text-xs">
                  No hay carpetas de despacho registradas para esta exportadora.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Archivos de la Carpeta Seleccionada (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            {/* Breadcrumb Path & Folder Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                {/* Path breadcrumb */}
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono flex-wrap">
                  <Folder className="w-3.5 h-3.5 text-[#004DB3]" />
                  <span className="text-slate-700 font-semibold">{selectedExportadora || 'Exportadora'}</span>
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                  <span className="text-[#004DB3] font-bold">{selectedDespachoKey || 'Carpeta'}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>{currentDespachoFolder?.displayTitle || 'Contenido de la Carpeta'}</span>
                </h3>
              </div>

              {/* Folder action buttons */}
              <div className="flex items-center gap-2">
                <button
                  id="btn-descargar-carpeta-zip"
                  type="button"
                  disabled={downloadingZip || !currentDespachoFolder || currentDespachoFolder.archivos.length === 0}
                  onClick={handleDownloadCurrentFolderZip}
                  className="px-3.5 py-1.5 bg-[#004DB3]/10 hover:bg-[#004DB3]/20 text-[#004DB3] text-xs font-bold rounded-xl border border-[#004DB3]/30 flex items-center gap-1.5 transition disabled:opacity-50"
                  title="Descargar todos los archivos de esta carpeta en formato .ZIP"
                >
                  <Download className="w-3.5 h-3.5 text-[#004DB3]" />
                  <span>{downloadingZip ? 'Descargando...' : 'Descargar Carpeta (.ZIP)'}</span>
                </button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Search input */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar archivo por nombre o contenido..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-[#004DB3]"
                />
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                {(['TODAS', 'INSTRUCTIVO', 'PACKING_LIST', 'REPORTE', 'FOTO', 'SAG_FITOSANITARIO', 'TRANSPORTE', 'AUDITORIA'] as const).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition whitespace-nowrap ${
                      activeCategoryFilter === cat
                        ? 'bg-[#004DB3] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 border border-slate-200 hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {cat.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* List / Grid of Files */}
            <div className="space-y-2.5 pt-2">
              {(filteredFiles || []).map(file => (
                <div
                  key={file.id}
                  className="bg-white border border-[#A8B5C4]/70 hover:border-[#004DB3] hover:shadow-xs p-3.5 rounded-xl transition flex items-center justify-between gap-4 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 border border-[#A8B5C4]/50 flex items-center justify-center shrink-0">
                      {getFileIcon(file.tipo, file.categoria)}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 group-hover:text-[#004DB3] transition truncate">
                          {file.nombre}
                        </span>
                        {getCategoryBadge(file.categoria)}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-600 flex-wrap">
                        <span className="font-mono font-semibold">{file.tamano}</span>
                        <span>•</span>
                        <span>{file.fechaSubida}</span>
                        {file.subidoPor && (
                          <>
                            <span>•</span>
                            <span className="text-slate-500">{file.subidoPor}</span>
                          </>
                        )}
                      </div>

                      {file.descripcion && (
                        <p className="text-[11px] text-slate-500 truncate max-w-xl">
                          {file.descripcion}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions for this file */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewFile(file)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-[#A8B5C4] transition"
                      title="Previsualizar archivo"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        // Download single file
                        const content = file.tipo === 'text'
                          ? `Archivo: ${file.nombre}\nExportadora: ${file.exportadora}\nDespacho: ${file.numeroDespacho}\nFecha: ${file.fechaSubida}`
                          : `%PDF-1.4\n% ZAFIRO ARCHIVO: ${file.nombre}\nDespacho: ${file.numeroDespacho}\n`;
                        const blob = new Blob([content], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = file.url || url;
                        a.download = file.nombre;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        if (!file.url) URL.revokeObjectURL(url);
                      }}
                      className="p-2 rounded-lg bg-[#004DB3]/10 hover:bg-[#004DB3]/20 text-[#004DB3] border border-[#004DB3]/30 transition"
                      title="Descargar archivo"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    {file.id.startsWith('custom-file-') && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`¿Eliminar el archivo "${file.nombre}" de esta carpeta?`)) {
                            deleteCustomFile(file.id);
                            refreshHierarchy();
                          }
                        }}
                        className="p-2 rounded-lg bg-[#C80D26]/10 hover:bg-[#C80D26]/20 text-[#C80D26] border border-[#C80D26]/30 transition"
                        title="Eliminar archivo personalizado"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {filteredFiles.length === 0 && (
                <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#A8B5C4] bg-slate-50 space-y-3">
                  <FolderArchive className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600 font-medium">
                    No hay archivos que coincidan con la búsqueda en esta carpeta.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar primer archivo a esta carpeta</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: Crear Nueva Carpeta por Exportadora y Despacho */}
      {isNewFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-[#004DB3]" />
                <h3 className="text-base font-bold text-slate-900">Crear Nueva Carpeta de Archivos</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewFolderModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Exportadora selection */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">1. Exportadora</label>
                <select
                  value={newFolderExportadora}
                  onChange={e => {
                    setNewFolderExportadora(e.target.value);
                    if (e.target.value !== '__NEW__') {
                      setCustomExportadoraInput('');
                    }
                  }}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-[#004DB3]"
                >
                  <option value="">Seleccione una exportadora existente...</option>
                  {(hierarchy || []).map(h => (
                    <option key={h.exportadora} value={h.exportadora}>
                      {h.exportadora}
                    </option>
                  ))}
                  <option value="__NEW__">+ Crear Nueva Exportadora personalizada</option>
                </select>

                {newFolderExportadora === '__NEW__' && (
                  <input
                    type="text"
                    placeholder="Escriba el nombre de la nueva Exportadora..."
                    value={customExportadoraInput}
                    onChange={e => setCustomExportadoraInput(e.target.value)}
                    className="w-full mt-2 bg-slate-50 border border-[#004DB3] rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none"
                  />
                )}
              </div>

              {/* Despacho o Identificador */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  2. Número de Despacho o Subcarpeta
                </label>
                <input
                  type="text"
                  placeholder="Ej: D.0008, D.0010, o Certificados Fitosanitarios"
                  value={newFolderDespacho}
                  onChange={e => setNewFolderDespacho(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-slate-900 font-mono font-medium focus:outline-none focus:border-[#004DB3]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Permite agrupar los archivos bajo un número de despacho específico o crear una subcarpeta temática.
                </p>
              </div>

              {/* Nombre visible de la carpeta */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  3. Título / Etiqueta de la Carpeta (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Despacho D.0008 - Maersk Nansha"
                  value={newFolderName}
                  onChange={e => setNewFolderName(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-[#004DB3]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsNewFolderModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar y Crear Carpeta</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Subir Archivo a Carpeta */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#004DB3]" />
                <h3 className="text-base font-bold text-slate-900">Subir Archivo a la Carpeta</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              onChange={handleFileSelected}
            />

            <div className="space-y-4 text-xs">
              {/* Destination info */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500">Destino de la Carpeta</span>
                  <p className="text-xs font-bold text-slate-900">
                    {selectedExportadora} / <span className="text-[#004DB3] font-mono">{selectedDespachoKey}</span>
                  </p>
                </div>
                <Folder className="w-5 h-5 text-[#004DB3]" />
              </div>

              {/* Drag & drop or pick file */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-6 border-2 border-dashed border-[#A8B5C4] hover:border-[#004DB3] rounded-2xl bg-slate-50 hover:bg-slate-100 text-center cursor-pointer transition space-y-2"
              >
                <Upload className="w-8 h-8 text-[#004DB3] mx-auto" />
                {uploadingFileName ? (
                  <div>
                    <p className="text-xs font-bold text-slate-900">{uploadingFileName}</p>
                    <p className="text-[10px] text-slate-500 font-mono">{uploadingSize}</p>
                    <span className="text-[11px] text-[#004DB3] font-semibold block mt-1">
                      Clic para cambiar de archivo
                    </span>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Haz clic aquí para seleccionar el archivo
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Formatos compatibles: PDF, Excel, JPG, PNG, TXT, ZIP
                    </p>
                  </div>
                )}
              </div>

              {/* Categoria */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Categoría del Documento</label>
                <select
                  value={uploadCategory}
                  onChange={e => setUploadCategory(e.target.value as DossierFileCategory)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-[#004DB3]"
                >
                  <option value="INSTRUCTIVO">Instructivo Oficial de Despacho</option>
                  <option value="PACKING_LIST">Packing List / Planilla de Carga</option>
                  <option value="REPORTE">Reporte Oficial Certificado</option>
                  <option value="FOTO">Fotografía de Faena (Sellos / Estiba / TG)</option>
                  <option value="SAG_FITOSANITARIO">Certificado SAG / Fitosanitario</option>
                  <option value="TRANSPORTE">Guía de Despacho SII / Documentación Chofer</option>
                  <option value="AUDITORIA">Bitácora / Auditoría de Eventos</option>
                  <option value="OTRO">Otro Documento Adjunto</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notas / Descripción (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: Certificado fitosanitario emitido en planta"
                  value={uploadDescription}
                  onChange={e => setUploadDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-[#004DB3]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!uploadingFileName}
                onClick={handleSaveUpload}
                className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Guardar en Carpeta</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Previsualizador de Archivo */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                {getFileIcon(previewFile.tipo, previewFile.categoria)}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 truncate max-w-md">
                    {previewFile.nombre}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {previewFile.exportadora} • {previewFile.numeroDespacho} • {previewFile.tamano}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Preview content */}
            <div className="flex-1 overflow-y-auto bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs text-slate-800">
              {previewFile.url && previewFile.tipo === 'image' ? (
                <div className="flex justify-center">
                  <img
                    src={previewFile.url}
                    alt={previewFile.nombre}
                    className="max-h-96 rounded-lg object-contain border border-slate-200"
                  />
                </div>
              ) : (
                <div className="space-y-3 font-mono">
                  <div className="p-3 bg-white rounded-lg border border-[#A8B5C4] space-y-1">
                    <p className="text-[#004DB3] font-bold">=== CUSTODIA DIGITAL ZAFIRO DESPACHOS ===</p>
                    <p>Documento: {previewFile.nombre}</p>
                    <p>Categoría: {previewFile.categoria}</p>
                    <p>Exportadora: {previewFile.exportadora}</p>
                    <p>Despacho N°: {previewFile.numeroDespacho}</p>
                    <p>Fecha de Subida: {previewFile.fechaSubida}</p>
                    <p>Responsable: {previewFile.subidoPor || 'Sistema'}</p>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {previewFile.descripcion || 'Este documento se encuentra firmado digitalmente e integrado al expediente inmutable de exportación frutícola. Cumple con los estándares de trazabilidad para inspección SAG y validación de arribo en destino.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-[11px] text-slate-500 font-mono">
                ID: {previewFile.id}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
