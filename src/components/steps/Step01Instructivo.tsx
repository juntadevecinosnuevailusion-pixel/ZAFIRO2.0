import React, { useState, useRef, useEffect } from 'react';
import { FileText, Upload, Sparkles, Check, ArrowRight, Plus, AlertCircle, RefreshCw, Building2, MapPin, Camera } from 'lucide-react';
import { Dispatch, DispatchType, Client, Exporter, Plant } from '../../types';
import { ocrScanInstructivo } from '../../services/api';
import { clientRepository, exporterRepository, plantRepository, serviceConfigRepository } from '../../repositories';
import { ocrAuditService } from '../../services/ocr/ocrAuditService';
import { InstructivoOcrModal, SAMPLE_INSTRUCTIVOS } from './InstructivoOcrModal';
import { InstructivoOcrData } from '../../services/ocr/ocrTypes';
import { EstibaSolicitadaSelector } from '../stowage/EstibaSolicitadaSelector';

interface Step01InstructivoProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  userRole: string;
}

export const Step01Instructivo: React.FC<Step01InstructivoProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  userRole
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrSuccessMsg, setOcrSuccessMsg] = useState<string | null>(null);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);

  // Organizations master data
  const [clients, setClients] = useState<Client[]>([]);
  const [exporters, setExporters] = useState<Exporter[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);

  // Organizational IDs
  const [selectedClientId, setSelectedClientId] = useState<string>(dispatch?.clientId || 'cli-01');
  const [selectedExporterId, setSelectedExporterId] = useState<string>(dispatch?.exporterId || 'exp-01');
  const [selectedPlantId, setSelectedPlantId] = useState<string>(dispatch?.plantId || 'plt-curico');

  // Form states
  const [numeroInstructivo, setNumeroInstructivo] = useState(dispatch?.numeroInstructivo || '');
  const [tipoDespacho, setTipoDespacho] = useState<DispatchType>(dispatch?.tipoDespacho || 'MARÍTIMO');
  const [exportadora, setExportadora] = useState(dispatch?.exportadora || 'Exportadora San Francisco S.A.');
  const [consignatario, setConsignatario] = useState(dispatch?.consignatario || '');
  const [nave, setNave] = useState(dispatch?.nave || '');
  const [naviera, setNaviera] = useState(dispatch?.naviera || '');
  const [puertoZarpe, setPuertoZarpe] = useState(dispatch?.puertoZarpe || 'SAN ANTONIO, CHILE');
  const [puertoArribo, setPuertoArribo] = useState(dispatch?.puertoArribo || '');
  const [customTipoOpen, setCustomTipoOpen] = useState(false);
  const [newTipo, setNewTipo] = useState('');
  const [tipoOptions, setTipoOptions] = useState<string[]>(['MARÍTIMO', 'AÉREO', 'TERRESTRE']);

  // Load organizational entities
  useEffect(() => {
    const loadOrgData = async () => {
      const [allClients, allExporters, allPlants] = await Promise.all([
        clientRepository.getAll(),
        exporterRepository.getAll(),
        plantRepository.getAll()
      ]);
      setClients(allClients);
      setExporters(allExporters);
      setPlants(allPlants);
    };
    loadOrgData();
  }, []);

  // Update when dispatch changes
  useEffect(() => {
    if (dispatch?.clientId) setSelectedClientId(dispatch.clientId);
    if (dispatch?.exporterId) setSelectedExporterId(dispatch.exporterId);
    if (dispatch?.plantId) setSelectedPlantId(dispatch.plantId);
    if (dispatch?.exportadora) setExportadora(dispatch.exportadora);
  }, [dispatch?.id, dispatch?.clientId, dispatch?.exporterId, dispatch?.plantId]);

  // Handle Plant Selection Cascade
  const handleSelectPlant = async (plantId: string) => {
    setSelectedPlantId(plantId);
    const plant = plants.find(p => p && p.id === plantId);
    if (plant) {
      if (plant.exporterId) {
        setSelectedExporterId(plant.exporterId);
        const exp = exporters.find(e => e && e.id === plant.exporterId);
        if (exp) {
          setExportadora(exp.name);
          if (exp.clientId) setSelectedClientId(exp.clientId);
        }
      }
      if (plant.clientId) {
        setSelectedClientId(plant.clientId);
      }
    }
  };

  // Terreno Operator & Admin have full permission to create, upload, scan and edit Instructivo
  const canEdit = true;

  // Handle applying data from OCR (Modal or direct quick preset)
  const handleApplyOcrData = (
    data: InstructivoOcrData,
    fileInfo: { nombre: string; tamano: string; subidoEl: string; previewUrl?: string }
  ) => {
    const numInst = (data.numeroInstructivo || numeroInstructivo || 'HE-329').trim().toUpperCase();
    if (numInst) setNumeroInstructivo(numInst);
    if (data.tipoDespacho) setTipoDespacho(data.tipoDespacho as DispatchType);
    if (data.exportadora) setExportadora(data.exportadora);
    if (data.consignatario) setConsignatario(data.consignatario);
    if (data.nave) setNave(data.nave);
    if (data.naviera) setNaviera(data.naviera);
    if (data.puertoZarpe) setPuertoZarpe(data.puertoZarpe);
    if (data.puertoArribo) setPuertoArribo(data.puertoArribo);

    // Smart cascade match with master catalogues
    let matchedExpId = selectedExporterId;
    let matchedClientId = selectedClientId;
    if (data.exportadora) {
      const expMatch = exporters.find(e => 
        e.name.toLowerCase().includes(data.exportadora!.toLowerCase()) || 
        data.exportadora!.toLowerCase().includes(e.name.toLowerCase())
      );
      if (expMatch) {
        matchedExpId = expMatch.id;
        setSelectedExporterId(expMatch.id);
        if (expMatch.clientId) {
          matchedClientId = expMatch.clientId;
          setSelectedClientId(expMatch.clientId);
        }
      }
    }

    let matchedPlantId = selectedPlantId;
    if (data.planta || data.codigoPlanta) {
      const plantMatch = plants.find(p => 
        (data.codigoPlanta && p.code && p.code.toLowerCase().includes(data.codigoPlanta.toLowerCase())) ||
        (data.planta && p.name.toLowerCase().includes(data.planta.toLowerCase()))
      );
      if (plantMatch) {
        matchedPlantId = plantMatch.id;
        setSelectedPlantId(plantMatch.id);
      }
    }

    const ctnPart = dispatch.numeroContenedor || data.numeroContenedor || 'SIN-CTN';
    const regName = `${dispatch.correlativo}-${numInst}-${ctnPart}`;

    const clientObj = clients.find(c => c.id === matchedClientId);
    const exporterObj = exporters.find(e => e.id === matchedExpId);
    const plantObj = plants.find(p => p.id === matchedPlantId);

    onUpdateDispatch({
      clientId: matchedClientId,
      clientName: clientObj?.name || data.cliente || dispatch.clientName,
      exporterId: matchedExpId,
      exporterName: exporterObj?.name || data.exportadora || exportadora,
      plantId: matchedPlantId,
      plantName: plantObj?.name || data.planta || dispatch.plantName,
      plantCode: plantObj?.code || data.codigoPlanta || dispatch.plantCode,
      numeroInstructivo: numInst,
      tipoDespacho: (data.tipoDespacho as DispatchType) || tipoDespacho,
      exportadora: exporterObj?.name || data.exportadora || exportadora,
      consignatario: (data.consignatario || consignatario).trim(),
      nave: (data.nave || nave).trim(),
      naviera: (data.naviera || naviera).trim(),
      puertoZarpe: (data.puertoZarpe || puertoZarpe).trim(),
      puertoArribo: (data.puertoArribo || puertoArribo).trim(),
      registrationName: regName,
      speciesName: data.especie || dispatch.speciesName,
      varietyName: data.variedad || dispatch.varietyName,
      documentoInstructivo: {
        nombre: fileInfo.nombre,
        subidoEl: fileInfo.subidoEl,
        tamano: fileInfo.tamano
      }
    }, 'Carga Instructivo OCR', `Instructivo ${numInst} cargado y validado con OCR`);

    // Audit logs
    try {
      ocrAuditService.logOcrExecuted(dispatch, 'Operador Terreno', 'INSTRUCTIVO', data as any);
      ocrAuditService.logOcrConfirmed(dispatch, 'Operador Terreno', 'INSTRUCTIVO', data as any);
    } catch (e) {
      console.warn('Audit error in instructivo:', e);
    }

    setOcrSuccessMsg(`Instructivo "${numInst}" procesado exitosamente mediante OCR inteligente.`);
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setOcrSuccessMsg(null);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const result = await ocrScanInstructivo(base64, file.type, file.name);

      if (result && result.success && result.data) {
        handleApplyOcrData(result.data, {
          nombre: file.name,
          tamano: (file.size / 1024).toFixed(1) + ' KB',
          subidoEl: new Date().toISOString().replace('T', ' ').substring(0, 16)
        });
      }
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleAddNewTipo = () => {
    if (!newTipo.trim()) return;
    const clean = newTipo.trim().toUpperCase();
    if (!tipoOptions.includes(clean)) {
      setTipoOptions(prev => [...prev, clean]);
    }
    setTipoDespacho(clean as any);
    setNewTipo('');
    setCustomTipoOpen(false);
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    if (!numeroInstructivo.trim()) {
      alert('Por favor ingrese el N° de Instructivo');
      return;
    }

    // Recompute registration name: N° DESPACHO + N° INSTRUCTIVO + N° CONTENEDOR
    const ctnPart = dispatch.numeroContenedor || 'SIN-CTN';
    const regName = `${dispatch.correlativo}-${numeroInstructivo.trim()}-${ctnPart}`;

    const clientObj = clients.find(c => c.id === selectedClientId);
    const exporterObj = exporters.find(e => e.id === selectedExporterId);
    const plantObj = plants.find(p => p.id === selectedPlantId);

    onUpdateDispatch({
      clientId: selectedClientId,
      clientName: clientObj?.name || dispatch.clientName || 'FRUTAS DEL VALLE S.A.',
      exporterId: selectedExporterId,
      exporterName: exporterObj?.name || exportadora.trim(),
      plantId: selectedPlantId,
      plantName: plantObj?.name || dispatch.plantName || 'PLANTA PACKING',
      plantCode: plantObj?.code || dispatch.plantCode || 'PLT-1102',
      serviceConfigurationId: plantObj?.serviceConfigurationId || dispatch.serviceConfigurationId,
      numeroInstructivo: numeroInstructivo.trim(),
      tipoDespacho,
      exportadora: exporterObj?.name || exportadora.trim(),
      consignatario: consignatario.trim(),
      nave: nave.trim(),
      naviera: naviera.trim(),
      puertoZarpe: puertoZarpe.trim(),
      puertoArribo: puertoArribo.trim(),
      registrationName: regName
    }, 'Actualización Instructivo', `Instructivo ${numeroInstructivo.trim()} (${plantObj?.name || 'Planta'}) guardado`);

    onNext();
  };

  return (
    <div className="space-y-6">

      {/* SECCIÓN 1: SUBIR INSTRUCTIVO CON OCR PADDLEOCR.JS LOCAL */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-emerald-500/30 rounded-2xl p-5 sm:p-6 shadow-xl shadow-emerald-950/20 relative overflow-hidden">
        {/* Glow corner accent */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/30 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                OCR LOCAL · PADDLEOCR.JS PP-OCRv5/v6
              </span>
              <span className="text-xs text-slate-400 font-mono">
                VENTANA 01 · {dispatch.documentoInstructivo ? 'DOCUMENTO CARGADO' : 'PENDIENTE DE CARGA'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <span>Creación y Carga de Instructivo con OCR</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Información oficial que rige el despacho. Puedes <strong className="text-emerald-400 font-semibold">subir tu archivo PDF</strong>, <strong className="text-emerald-400 font-semibold">tomar una foto con la cámara en andén</strong> o <strong className="text-emerald-400 font-semibold">probar con un ejemplo</strong> para que PaddleOCR extraiga y complete los campos automáticamente en tu dispositivo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Primary Action Button: Open OCR Modal */}
            <button
              id="btn-open-ocr-modal"
              type="button"
              onClick={() => setIsOcrModalOpen(true)}
              className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-900/40 flex items-center gap-2 cursor-pointer transition transform hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>Subir Instructivo con OCR</span>
            </button>

            {/* Quick Camera Snapshot Button */}
            <button
              type="button"
              onClick={() => setIsOcrModalOpen(true)}
              className="px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer transition"
              title="Tomar foto con cámara en andén"
            >
              <Camera className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">Cámara</span>
            </button>

            {/* Direct Quick File Upload */}
            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,.xlsx,.xls,.doc,.docx,image/*"
              className="hidden"
              onChange={handleDocumentUpload}
            />
            <button
              id="btn-upload-direct-file"
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer transition"
              title="Selección directa de archivo"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" />
                  <span className="hidden sm:inline">Leyendo OCR...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-slate-400" />
                  <span className="hidden sm:inline">Archivo</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quick Sample Presets Bar */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-semibold text-slate-300">Carga rápida con instructivos de prueba:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_INSTRUCTIVOS.map(sample => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  handleApplyOcrData(sample.data, {
                    nombre: `${sample.data.numeroInstructivo}_${sample.exporter.replace(/\s+/g, '_')}.pdf`,
                    tamano: '284 KB',
                    subidoEl: new Date().toISOString().replace('T', ' ').substring(0, 16)
                  });
                }}
                className="px-2.5 py-1 bg-slate-950 hover:bg-emerald-950/40 border border-slate-800 hover:border-emerald-500/40 rounded-lg text-[11px] text-slate-300 hover:text-emerald-300 transition flex items-center gap-1.5 cursor-pointer font-mono"
              >
                <span className="font-bold text-emerald-400">{sample.data.numeroInstructivo}</span>
                <span className="text-slate-400 font-sans truncate max-w-[140px]">{sample.exporter}</span>
              </button>
            ))}
          </div>
        </div>

        {/* OCR Result Banner */}
        {ocrSuccessMsg && (
          <div className="mt-4 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-3">
              <Check className="w-5 h-5 text-emerald-400 shrink-0" />
              <p className="text-xs text-emerald-200 font-medium">{ocrSuccessMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOcrModalOpen(true)}
              className="text-[11px] font-mono text-emerald-400 hover:underline shrink-0"
            >
              Revisar campos OCR →
            </button>
          </div>
        )}

        {/* Document Attached Banner */}
        {dispatch.documentoInstructivo && (
          <div className="mt-4 p-3 bg-slate-950/80 border border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-xs text-slate-200 font-mono">
                    {dispatch.documentoInstructivo.nombre}
                  </strong>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                    OCR OFICIAL REGISTRADO
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Tamaño: {dispatch.documentoInstructivo.tamano || 'Cargado'} · Registrado: {dispatch.documentoInstructivo.subidoEl}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsOcrModalOpen(true)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 cursor-pointer transition flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Re-escanear con OCR</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECCIÓN 2: SELECCIÓN DE PLANTILLA DE ESTIBA */}
      <EstibaSolicitadaSelector
        dispatch={dispatch}
        onUpdateDispatch={onUpdateDispatch}
        userRole={userRole}
        title="Plantillas de estiba"
        subtitle="Seleccione la configuración de estiba solicitada por el instructivo o cree un nuevo tipo de estiba autorizado con cálculo físico automático."
        badgeText="Estiba configurada"
        showCreationButton={true}
      />

      {/* Instructivo Form Fields (Exact Fields from Section 7) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-6">
        {/* MULTI-TENANT HIERARCHY SELECTION (FASE 3) */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#00A6FF]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Estructura Organizacional (Cliente · Exportadora · Planta Frigorífica)
              </h4>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              FASE 3 — Aislamiento Multi-Planta
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* CLIENTE */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                EMPRESA CLIENTE <span className="text-emerald-400">*</span>
              </label>
              <select
                id="instructivo-select-client"
                value={selectedClientId}
                disabled={!canEdit}
                onChange={e => {
                  setSelectedClientId(e.target.value);
                  const relatedExporters = exporters.filter(exp => exp && exp.clientId === e.target.value);
                  if (relatedExporters.length > 0) {
                    setSelectedExporterId(relatedExporters[0].id);
                    setExportadora(relatedExporters[0].name);
                    const relatedPlants = plants.filter(p => p && p.exporterId === relatedExporters[0].id);
                    if (relatedPlants.length > 0) {
                      setSelectedPlantId(relatedPlants[0].id);
                    }
                  }
                }}
                className={`w-full px-3 py-2 bg-slate-900 border rounded-xl text-white text-xs font-semibold focus:outline-none ${
                  !canEdit
                    ? 'border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'border-slate-700 focus:border-[#00A6FF]'
                }`}
              >
                {clients.filter(Boolean).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* EXPORTADORA */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                EXPORTADORA <span className="text-emerald-400">*</span>
              </label>
              <select
                id="instructivo-select-exporter"
                value={selectedExporterId}
                disabled={!canEdit}
                onChange={e => {
                  setSelectedExporterId(e.target.value);
                  const exp = exporters.find(x => x && x.id === e.target.value);
                  if (exp) {
                    setExportadora(exp.name);
                    const relatedPlants = plants.filter(p => p && p.exporterId === exp.id);
                    if (relatedPlants.length > 0) {
                      setSelectedPlantId(relatedPlants[0].id);
                    }
                  }
                }}
                className={`w-full px-3 py-2 bg-slate-900 border rounded-xl text-white text-xs font-semibold focus:outline-none ${
                  !canEdit
                    ? 'border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'border-slate-700 focus:border-[#00A6FF]'
                }`}
              >
                {exporters
                  .filter(exp => exp && (!selectedClientId || exp.clientId === selectedClientId))
                  .map(e => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
              </select>
            </div>

            {/* PLANTA PACKING (with plant code) */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                <span>PLANTA PACKING <span className="text-emerald-400">*</span></span>
                <span className="text-[10px] text-emerald-400 font-mono">
                  {plants.find(p => p && p.id === selectedPlantId)?.code || ''}
                </span>
              </label>
              <select
                id="instructivo-select-plant"
                value={selectedPlantId}
                disabled={!canEdit}
                onChange={e => handleSelectPlant(e.target.value)}
                className={`w-full px-3 py-2 bg-slate-900 border rounded-xl text-white text-xs font-semibold focus:outline-none ${
                  !canEdit
                    ? 'border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'border-slate-700 focus:border-emerald-500'
                }`}
              >
                {plants
                  .filter(p => p && (!selectedExporterId || p.exporterId === selectedExporterId || p.clientId === selectedClientId))
                  .map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.code ? `(${p.code})` : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
          Campos Oficiales del Instructivo
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* N° DE INSTRUCTIVO */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              N° DE INSTRUCTIVO <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-numero-instructivo"
              type="text"
              value={numeroInstructivo}
              disabled={!canEdit}
              onChange={e => setNumeroInstructivo(e.target.value.toUpperCase())}
              placeholder="Ej: HE-329"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
              }`}
            />
          </div>

          {/* TIPO DE DESPACHO (dropdown + add new) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              TIPO DE DESPACHO <span className="text-emerald-400">*</span>
            </label>
            {!customTipoOpen ? (
              <div className="flex items-center gap-2">
                <select
                  id="select-tipo-despacho"
                  value={tipoDespacho}
                  disabled={!canEdit}
                  onChange={e => setTipoDespacho(e.target.value as any)}
                  className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                    !canEdit
                      ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                      : 'border-slate-700 focus:border-emerald-500'
                  }`}
                >
                  {tipoOptions.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setCustomTipoOpen(true)}
                    className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 cursor-pointer"
                    title="Crear nuevo tipo de despacho"
                  >
                    <Plus className="w-4 h-4 text-emerald-400" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newTipo}
                  onChange={e => setNewTipo(e.target.value)}
                  placeholder="Nuevo Tipo..."
                  className="w-full px-2.5 py-2 bg-slate-950 border border-emerald-500 rounded-xl text-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddNewTipo}
                  className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setCustomTipoOpen(false)}
                  className="px-2 py-2 text-slate-400 text-xs hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* EXPORTADORA */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              EXPORTADORA <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-exportadora"
              type="text"
              value={exportadora}
              disabled={!canEdit}
              onChange={e => setExportadora(e.target.value)}
              placeholder="Ej: Exportadora San Francisco S.A."
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* CONSIGNATARIO */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-300 mb-1">CONSIGNATARIO</label>
            <input
              id="input-consignatario"
              type="text"
              value={consignatario}
              disabled={!canEdit}
              onChange={e => setConsignatario(e.target.value)}
              placeholder="Ej: SHANGHAI FRESH FRUIT IMP & EXP CO."
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* NAVE */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">NAVE</label>
            <input
              id="input-nave"
              type="text"
              value={nave}
              disabled={!canEdit}
              onChange={e => setNave(e.target.value)}
              placeholder="Ej: CMA CGM CHEROKEE"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* NAVIERA */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">NAVIERA</label>
            <input
              id="input-naviera"
              type="text"
              value={naviera}
              disabled={!canEdit}
              onChange={e => setNaviera(e.target.value)}
              placeholder="Ej: HAPAG-LLOYD / MAERSK"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* PUERTO DE ZARPE */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">PUERTO DE ZARPE</label>
            <input
              id="input-puerto-zarpe"
              type="text"
              value={puertoZarpe}
              disabled={!canEdit}
              onChange={e => setPuertoZarpe(e.target.value)}
              placeholder="Ej: SAN ANTONIO, CHILE"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* PUERTO DE ARRIBO */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">PUERTO DE ARRIBO</label>
            <input
              id="input-puerto-arribo"
              type="text"
              value={puertoArribo}
              disabled={!canEdit}
              onChange={e => setPuertoArribo(e.target.value)}
              placeholder="Ej: SHANGHAI / HONG KONG"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>
        </div>

        {/* Action Footer */}
        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
          <p className="text-xs text-slate-400">
            {canEdit
              ? 'Al guardar, los datos quedan como información oficial para todas las etapas siguientes.'
              : 'Modo lectura para Terreno. Datos provistos por la Exportadora.'}
          </p>
          <button
            id="btn-save-instructivo-next"
            type="button"
            onClick={handleSave}
            className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
              canEdit
                ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
                : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
            }`}
          >
            <span>{canEdit ? 'Guardar y Continuar a Transporte' : 'Continuar a Transporte'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* OCR INSTRUCTIVO MODAL */}
      <InstructivoOcrModal
        isOpen={isOcrModalOpen}
        onClose={() => setIsOcrModalOpen(false)}
        onApplyData={handleApplyOcrData}
        clients={clients}
        exporters={exporters}
        plants={plants}
        currentInstructivoNumber={numeroInstructivo}
      />
    </div>
  );
};
