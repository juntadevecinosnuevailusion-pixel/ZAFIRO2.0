import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  Filter,
  Thermometer,
  Calendar,
  User,
  Plus,
  RefreshCw,
  FileCheck2,
  Layers,
  ChevronRight,
  Camera,
  History,
  AlertOctagon,
  Eye,
  RotateCcw,
  Tag,
  Check,
  X,
  MapPin,
  Clock,
  Sparkles,
  Info,
  Sliders,
  FileText,
  Lock,
  ArrowRight
} from 'lucide-react';
import {
  ProductivePallet,
  PalletValidation,
  PalletValidationResult,
  PalletPhysicalChecks,
  PhysicalCheckItem,
  PhysicalCheckStatus,
  PhysicalCheckId
} from '../../types/GestionFrio';
import { PackagingCodeMaster, UserAccount } from '../../types';
import { productivePalletRepository, palletValidationRepository, palletEventRepository } from '../../repositories';
import { ProductivePalletService, ProductivePalletViewData } from '../../services/productivePalletService';
import { OcrFolioScannerModal, ScannedFolioResult } from '../modals/OcrFolioScannerModal';

interface ValidacionPalletsViewProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  initialFolio?: string;
  currentUser?: UserAccount | null;
  packagingCodes?: PackagingCodeMaster[];
  onNavigateHistorial?: (folio: string) => void;
}

type ViewTab = 'INSPECCION' | 'OBSERVADOS' | 'EN_ESPERA' | 'HISTORIAL';

export const ValidacionPalletsView: React.FC<ValidacionPalletsViewProps> = ({
  clientId,
  plantId,
  seasonId,
  initialFolio = '',
  currentUser,
  packagingCodes = [],
  onNavigateHistorial
}) => {
  const [activeTab, setActiveTab] = useState<ViewTab>('INSPECCION');
  const [pallets, setPallets] = useState<ProductivePallet[]>([]);
  const [validations, setValidations] = useState<PalletValidation[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Folio Query state (Strictly STRING preserving leading zeroes)
  const [queryFolio, setQueryFolio] = useState(initialFolio);
  const [searchedFolio, setSearchedFolio] = useState('');
  const [selectedPallet, setSelectedPallet] = useState<ProductivePallet | null>(null);
  const [palletViewData, setPalletViewData] = useState<ProductivePalletViewData | null>(null);
  const [searchNotFoundMessage, setSearchNotFoundMessage] = useState<string | null>(null);

  // Prior history for the selected pallet
  const [palletValidationHistory, setPalletValidationHistory] = useState<PalletValidation[]>([]);
  const [reinspectingValidationId, setReinspectingValidationId] = useState<string | undefined>(undefined);
  const [correccionPrevia, setCorreccionPrevia] = useState('');

  // 4 Controles Físicos Obligatorios
  const [controles, setControles] = useState<PalletPhysicalChecks>(() =>
    ProductivePalletService.createDefaultPhysicalChecks()
  );

  // Mediciones Técnicas y Calidad (SIN VALORES FICTICIOS PRECARGADOS)
  const [temperaturaMedidaInput, setTemperaturaMedidaInput] = useState<string>('');
  const [calibreVerificado, setCalibreVerificado] = useState<string>('');
  const [pesoMuestraInput, setPesoMuestraInput] = useState<string>('');
  const [cajasInspeccionadasInput, setCajasInspeccionadasInput] = useState<string>('');
  const [condicionFruta, setCondicionFruta] = useState<'OPTIMA' | 'BUENA' | 'REGULAR' | 'DEFICIENTE' | ''>('');
  const [inspectorName, setInspectorName] = useState<string>(
    currentUser?.nombreCompleto || 'Inspector Control Calidad'
  );
  const [observacionesGenerales, setObservacionesGenerales] = useState<string>('');

  // Modal para Dictamen Condicional
  const [isConditionalModalOpen, setIsConditionalModalOpen] = useState(false);
  const [justificacionCondicional, setJustificacionCondicional] = useState('');
  const [autorizadoPor, setAutorizadoPor] = useState(
    currentUser?.role === 'ADMIN' ? currentUser.nombreCompleto : 'Jefe de Frío / Supervisor'
  );

  // Modal para Registrar Corrección en Pallet Observado
  const [correctingPallet, setCorrectingPallet] = useState<ProductivePallet | null>(null);
  const [textoCorreccion, setTextoCorreccion] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  // Modal para Ver Detalle de Validación Histórica
  const [viewingValidationDetail, setViewingValidationDetail] = useState<PalletValidation | null>(null);

  // Modal de PaddleOCR para lectura por cámara
  const [isOcrScannerOpen, setIsOcrScannerOpen] = useState(false);

  // Feedback banner (Success / Error)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'warning'; message: string } | null>(null);

  // Carga general de datos
  const loadData = async () => {
    setLoading(true);
    try {
      const plts = await productivePalletRepository.getAll({ clientId, plantId, seasonId });
      const vals = await palletValidationRepository.getAll({ clientId, plantId });
      setPallets(plts);
      setValidations(vals);
    } catch (e) {
      console.error('Error cargando datos de validación:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [clientId, plantId, seasonId]);

  useEffect(() => {
    if (initialFolio) {
      setQueryFolio(initialFolio);
      handleConsultarFolio(initialFolio);
    }
  }, [initialFolio]);

  // Consultar Folio manual o desde OCR
  const handleConsultarFolio = async (folioToSearch?: string) => {
    const rawFolio = (folioToSearch !== undefined ? folioToSearch : queryFolio).trim();
    if (!rawFolio) {
      setFeedback({ type: 'warning', message: 'Por favor ingrese o escanee un número de folio.' });
      return;
    }

    setLoading(true);
    setSearchNotFoundMessage(null);
    setFeedback(null);
    setSearchedFolio(rawFolio);

    try {
      const pallet = await productivePalletRepository.getByFolio(rawFolio, clientId, plantId);
      if (!pallet) {
        setSelectedPallet(null);
        setPalletViewData(null);
        setPalletValidationHistory([]);
        setSearchNotFoundMessage(
          `El folio "${rawFolio}" no se encuentra registrado en el inventario de esta planta o empresa activa. Verifique el número o registre su recepción previa.`
        );
      } else {
        setSelectedPallet(pallet);
        const viewData = ProductivePalletService.toViewData(pallet, packagingCodes);
        setPalletViewData(viewData);

        // Cargar historial de validaciones previas de este folio
        const history = await palletValidationRepository.getByFolio(pallet.folio);
        history.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setPalletValidationHistory(history);

        // Inicializar controles físicos limpios (en estado PENDIENTE, sin valores falsos)
        setControles(ProductivePalletService.createDefaultPhysicalChecks());

        // Campos de medición limpios
        setTemperaturaMedidaInput('');
        setCalibreVerificado(pallet.calibre || '');
        setPesoMuestraInput('');
        setCajasInspeccionadasInput('');
        setCondicionFruta('');
        setObservacionesGenerales('');
        setReinspectingValidationId(undefined);
        setCorreccionPrevia('');

        // Si el pallet ya estaba observado, pre-cargar el aviso
        if (pallet.esObservado || pallet.estadoValidacion === 'RECHAZADO' || pallet.estadoValidacion === 'CONDICIONAL') {
          setFeedback({
            type: 'warning',
            message: `Atención: Este pallet se encuentra actualmente en estado ${pallet.estadoValidacion || pallet.status}. Puede realizar una nueva inspección (reinspección) para evaluar si fue corregido.`
          });
        }
      }
    } catch (e) {
      console.error('Error consultando folio:', e);
      setFeedback({ type: 'error', message: 'Ocurrió un error al consultar el folio en el servidor.' });
    } finally {
      setLoading(false);
    }
  };

  // Manejo de resultado desde PaddleOCR
  const handleOcrFolioConfirmed = (result: ScannedFolioResult) => {
    setIsOcrScannerOpen(false);
    if (result.folio) {
      setQueryFolio(result.folio);
      handleConsultarFolio(result.folio);
    }
  };

  // Actualizar un Control Físico individual
  const handleUpdateControl = (
    checkId: PhysicalCheckId,
    estado: PhysicalCheckStatus,
    motivoObservacion?: string,
    comentario?: string
  ) => {
    setControles(prev => {
      const key = checkId;
      const current = prev[key];
      return {
        ...prev,
        [key]: {
          ...current,
          estado,
          motivoObservacion: estado === 'NO_CONFORME' ? motivoObservacion ?? current.motivoObservacion : undefined,
          comentario: comentario !== undefined ? comentario : current.comentario
        }
      };
    });
  };

  // Iniciar reinspección de un pallet observado
  const handleIniciarReinspeccion = (pallet: ProductivePallet, prevValId?: string, correccionText?: string) => {
    setActiveTab('INSPECCION');
    setQueryFolio(pallet.folio);
    handleConsultarFolio(pallet.folio);
    setReinspectingValidationId(prevValId);
    setCorreccionPrevia(correccionText || pallet.observaciones || '');
  };

  // Guardar corrección previa a reinspección
  const handleSaveCorrectionNote = async () => {
    if (!correctingPallet || !textoCorreccion.trim()) return;
    setSavingCorrection(true);
    try {
      await productivePalletRepository.update(correctingPallet.id, {
        observaciones: `Corrección registrada: ${textoCorreccion.trim()}`,
        updatedAt: new Date().toISOString()
      });

      await palletEventRepository.create({
        id: `evt-${Date.now()}`,
        folio: correctingPallet.folio,
        palletId: correctingPallet.id,
        clientId: correctingPallet.clientId,
        plantId: correctingPallet.plantId,
        tipoEvento: 'AUDITORIA',
        detalles: `Corrección física registrada: ${textoCorreccion.trim()} por ${inspectorName}`,
        usuario: inspectorName,
        timestamp: new Date().toISOString()
      });

      setFeedback({ type: 'success', message: `Corrección guardada para el folio ${correctingPallet.folio}.` });
      setCorrectingPallet(null);
      setTextoCorreccion('');
      await loadData();
    } catch (e) {
      console.error('Error guardando nota de corrección:', e);
      setFeedback({ type: 'error', message: 'No se pudo guardar la nota de corrección.' });
    } finally {
      setSavingCorrection(false);
    }
  };

  // Guardar Dictamen de Validación (APROBADO / RECHAZADO / CONDICIONAL)
  const handleSubmitValidation = async (outcome: PalletValidationResult) => {
    if (!selectedPallet) {
      setFeedback({ type: 'error', message: 'Debe consultar y cargar un pallet antes de dictaminar.' });
      return;
    }

    // Regla de Negocio: Validar mediciones obligatorias
    const tempNum = parseFloat(temperaturaMedidaInput);
    if (isNaN(tempNum)) {
      setFeedback({
        type: 'error',
        message: 'Debe ingresar la temperatura de pulpa medida real con termómetro (ej: 0.8 °C).'
      });
      return;
    }

    const cajasNum = parseInt(cajasInspeccionadasInput, 10);
    if (isNaN(cajasNum) || cajasNum <= 0) {
      setFeedback({
        type: 'error',
        message: 'Debe ingresar la cantidad de cajas inspeccionadas físicamente (mínimo 1).'
      });
      return;
    }

    if (!condicionFruta) {
      setFeedback({
        type: 'error',
        message: 'Debe seleccionar la condición de la fruta (Óptima, Buena, Regular o Deficiente).'
      });
      return;
    }

    // Regla Crítica: Para APROBAR, verificar los 4 controles físicos
    if (outcome === 'APROBADO') {
      const checkResults = ProductivePalletService.arePhysicalChecksApproved(controles);
      if (!checkResults.approved) {
        const errorDetails = [
          ...checkResults.failingChecks.map(f => `Control NO CONFORME: ${f}`),
          ...checkResults.pendingChecks.map(p => `Control PENDIENTE: ${p}`)
        ].join('. ');

        setFeedback({
          type: 'error',
          message: `No es posible APROBAR el pallet: ${errorDetails}. Resuelva o dictamine Rechazo/Condicional.`
        });
        return;
      }
    }

    // Si es CONDICIONAL, abrir el modal de autorización obligatoria
    if (outcome === 'CONDICIONAL') {
      setIsConditionalModalOpen(true);
      return;
    }

    await executeSaveValidation(outcome);
  };

  const executeSaveValidation = async (
    outcome: PalletValidationResult,
    justificacion?: string,
    autorizado?: string
  ) => {
    if (!selectedPallet) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const correlativoOp = `VAL-2026-${(validations.length + 1).toString().padStart(4, '0')}`;
      const tempNum = parseFloat(temperaturaMedidaInput);
      const cajasNum = parseInt(cajasInspeccionadasInput, 10);
      const pesoNum = pesoMuestraInput ? parseFloat(pesoMuestraInput) : undefined;

      const newValidation: PalletValidation = {
        id: `val-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        identificadorOperacion: correlativoOp,
        folio: selectedPallet.folio,
        palletId: selectedPallet.id,
        clientId: selectedPallet.clientId,
        plantId: selectedPallet.plantId,
        inspectorName: inspectorName.trim() || 'Inspector Control Calidad',
        timestamp: new Date().toISOString(),
        controlesFisicos: controles,
        temperaturaMedida: tempNum,
        calibreVerificado: calibreVerificado || selectedPallet.calibre || 'S/C',
        pesoMuestra: pesoNum,
        cajasInspeccionadas: cajasNum,
        condicionFruta: condicionFruta as any,
        etiquetadoCorrecto: controles.etiquetas.estado === 'CONFORME',
        conformidadCalidad: outcome === 'APROBADO',
        resultado: outcome,
        justificacionCondicional: justificacion,
        autorizadoPor: autorizado,
        correccionRealizada: correccionPrevia || undefined,
        esReinspeccion: !!reinspectingValidationId,
        validacionPreviaId: reinspectingValidationId,
        observaciones: observacionesGenerales.trim() || undefined
      };

      // 1. Persistir validación en el repositorio
      await palletValidationRepository.create(newValidation);

      // 2. Actualizar estado del pallet según el dictamen
      let newStatus = selectedPallet.status;
      let esObs = false;
      let motivoObs: string | undefined = undefined;

      if (outcome === 'APROBADO') {
        newStatus = 'VALIDADO';
        esObs = false;
        motivoObs = undefined;
      } else if (outcome === 'RECHAZADO') {
        newStatus = 'BLOQUEADO';
        esObs = true;
        motivoObs =
          observacionesGenerales.trim() ||
          (Object.values(controles) as PhysicalCheckItem[])
            .filter(c => c.estado === 'NO_CONFORME')
            .map(c => `${c.titulo}: ${c.motivoObservacion || 'No conforme'}`)
            .join('; ') ||
          'Rechazado en controles físicos';
      } else if (outcome === 'CONDICIONAL') {
        newStatus = 'BLOQUEADO'; // Bloqueado para despacho hasta autorización formal de embarque
        esObs = true;
        motivoObs = justificacion || 'Validación condicional';
      }

      await productivePalletRepository.update(selectedPallet.id, {
        estadoValidacion: outcome,
        ultimaValidacionId: newValidation.id,
        temperaturaActual: tempNum,
        status: newStatus,
        esObservado: esObs,
        motivoObservacionActual: motivoObs,
        updatedAt: new Date().toISOString()
      });

      // 3. Registrar evento inmutable de trazabilidad
      await palletEventRepository.create({
        id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        folio: selectedPallet.folio,
        palletId: selectedPallet.id,
        clientId: selectedPallet.clientId,
        plantId: selectedPallet.plantId,
        tipoEvento: 'VALIDACION_CALIDAD',
        detalles: `Dictamen: ${outcome} (Temp: ${tempNum}°C, Cajas: ${cajasNum}) - Op: ${correlativoOp}. Inspector: ${newValidation.inspectorName}`,
        usuario: newValidation.inspectorName,
        timestamp: newValidation.timestamp,
        referenciaId: correlativoOp
      });

      setFeedback({
        type: 'success',
        message: `Inspección registrada con éxito. Operación ${correlativoOp} dictaminada como ${outcome}.`
      });

      setIsConditionalModalOpen(false);
      setJustificacionCondicional('');
      await loadData();
      await handleConsultarFolio(selectedPallet.folio);
    } catch (err: any) {
      console.error('Error al guardar validación:', err);
      setFeedback({ type: 'error', message: err.message || 'Error al persistir la validación.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtrado de listas
  const observedPallets = useMemo(() => {
    return pallets.filter(
      p => p.esObservado || p.estadoValidacion === 'RECHAZADO' || p.estadoValidacion === 'CONDICIONAL' || p.status === 'BLOQUEADO'
    );
  }, [pallets]);

  const waitingPallets = useMemo(() => {
    return pallets.filter(
      p => !p.estadoValidacion || p.estadoValidacion === 'PENDIENTE'
    );
  }, [pallets]);

  return (
    <div className="space-y-4 animate-fade-in pb-12">
      {/* Header & View Mode Switcher */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 sm:p-2.5 rounded-xl bg-[#102B46] text-white shadow-xs">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                  Validación de Pallets
                </h1>
                <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded-full bg-blue-100 text-[#1765D1] border border-blue-200">
                  Fase 2 Operacional
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Control operacional de frío, 4 inspecciones físicas obligatorias y temperatura de pulpa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Refrescar datos"
            >
              <RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>
        </div>

        {/* View Mode Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('INSPECCION')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer min-h-[40px] ${
              activeTab === 'INSPECCION'
                ? 'bg-[#16B8B0] text-white shadow-xs'
                : 'bg-[#F3F6F9] text-[#172B3A] border border-[#CBD5E1] hover:bg-[#E2E8F0]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Inspección Terreno</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('OBSERVADOS')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer min-h-[40px] ${
              activeTab === 'OBSERVADOS'
                ? 'bg-[#C94343] text-white shadow-xs'
                : 'bg-[#F3F6F9] text-[#172B3A] border border-[#CBD5E1] hover:bg-[#E2E8F0]'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>Observados ({observedPallets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('EN_ESPERA')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer min-h-[40px] ${
              activeTab === 'EN_ESPERA'
                ? 'bg-[#D88722] text-white shadow-xs'
                : 'bg-[#F3F6F9] text-[#172B3A] border border-[#CBD5E1] hover:bg-[#E2E8F0]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>En Espera ({waitingPallets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('HISTORIAL')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer min-h-[40px] ${
              activeTab === 'HISTORIAL'
                ? 'bg-[#102B46] text-white shadow-xs'
                : 'bg-[#F3F6F9] text-[#172B3A] border border-[#CBD5E1] hover:bg-[#E2E8F0]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historial ({validations.length})</span>
          </button>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-medium flex items-center justify-between gap-2 transition animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-300 text-emerald-800'
              : feedback.type === 'error'
              ? 'bg-rose-50 border border-rose-300 text-rose-800'
              : 'bg-amber-50 border border-amber-300 text-amber-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {feedback.type === 'error' && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            {feedback.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: INSPECCIÓN OPERACIONAL EN TERRENO */}
      {/* ========================================================================= */}
      {activeTab === 'INSPECCION' && (
        <div className="space-y-4">
          {/* Query Bar (Input + OCR button + Consult button) */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
            <form
              onSubmit={e => {
                e.preventDefault();
                handleConsultarFolio();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Ingrese Folio exacto (ej: 004523, 60047, 003891)..."
                  value={queryFolio}
                  onChange={e => setQueryFolio(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-slate-900 placeholder:font-sans placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#16B8B0]"
                />
              </div>

              {/* Botón Cámara / PaddleOCR */}
              <button
                type="button"
                onClick={() => setIsOcrScannerOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-[#F3F6F9] hover:bg-[#E2E8F0] text-[#172B3A] text-xs font-bold border border-[#CBD5E1] transition flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
                title="Escanear etiqueta con cámara y PaddleOCR"
              >
                <Camera className="w-4 h-4 text-[#16B8B0]" />
                <span>Escanear Tarja</span>
              </button>

              {/* Botón Consultar */}
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#0E9F98] text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Consultar</span>
              </button>
            </form>

            {searchNotFoundMessage && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2 animate-in fade-in">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Folio no encontrado en existencias activas</p>
                  <p className="text-[11px] mt-0.5 text-amber-700">{searchNotFoundMessage}</p>
                </div>
              </div>
            )}
          </div>

          {/* Ficha de Datos Productivos Originales (Card Superior) */}
          {palletViewData && selectedPallet && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden animate-in fade-in">
              {/* Header de la Ficha Productiva */}
              <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-3.5 sm:p-4 text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex flex-col items-center justify-center font-mono">
                      <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold">Folio</span>
                      <span className="text-sm font-black text-white">{palletViewData.folio}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-white">
                          {palletViewData.variedad_timbrada} · Calibre {palletViewData.calibre}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-sans ${
                            palletViewData.tipo_pallet_key === 'COMPLETO_ESTANDAR'
                              ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                              : palletViewData.tipo_pallet_key === 'PITUFO'
                              ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40'
                              : 'bg-purple-500/30 text-purple-200 border border-purple-400/40'
                          }`}
                        >
                          {palletViewData.tipo_pallet}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Exportadora: <strong className="text-white">{palletViewData.cli_nombre}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-white/10 border border-white/20 text-slate-200 font-mono">
                      {palletViewData.total_cajas} Cajas · {palletViewData.kilos_neto.toFixed(1)} kg
                    </span>
                    {onNavigateHistorial && (
                      <button
                        type="button"
                        onClick={() => onNavigateHistorial(palletViewData.folio)}
                        className="px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        title="Ver línea de tiempo completa"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Trazabilidad</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Grid de Metadatos Productivos Originales */}
              <div className="p-3.5 sm:p-4 bg-slate-50 border-b border-slate-200">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Código Embalaje</span>
                    <span className="font-mono font-bold text-slate-900 block truncate">{palletViewData.enva_codigo}</span>
                    <span className="text-[10px] text-slate-500 block truncate">{palletViewData.nombre_etiqueta}</span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Color / Categoría</span>
                    <span className="font-bold text-slate-900 block truncate">{palletViewData.cate_nombre}</span>
                    <span className="text-[10px] text-slate-500 font-mono block">Lote: {palletViewData.lote}</span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Proceso & Días Fruta</span>
                    <span className="font-mono font-bold text-slate-900 block">{palletViewData.fecha_proceso}</span>
                    <span className="text-[10px] text-slate-500 font-mono block">{palletViewData.dias_fruta} días de fruta</span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Ubicación Frigorífico</span>
                    <span className="font-bold text-slate-900 block truncate">{palletViewData.camara_nombre}</span>
                    <span className="text-[10px] text-slate-500 font-mono block">{palletViewData.posicion_camara}</span>
                  </div>
                </div>

                {/* Banner de aviso si ya fue observado o rechazado */}
                {selectedPallet.esObservado && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold">Pallet Observado / Bloqueado:</strong>
                        <p className="text-[11px] text-rose-800 mt-0.5">
                          {selectedPallet.motivoObservacionActual || 'Requiere reinspección para verificar correcciones.'}
                        </p>
                      </div>
                    </div>
                    {correccionPrevia && (
                      <span className="text-[11px] font-mono bg-white px-2 py-1 rounded border border-rose-200 text-slate-700">
                        Corrección: {correccionPrevia}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Formulario de los Cuatro Controles Físicos Obligatorios */}
              <div className="p-3.5 sm:p-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#004DB3]" />
                      Cuatro Controles Físicos Obligatorios
                    </h3>
                    <span className="text-[11px] font-bold text-slate-500">
                      Requisito estricto: 4 de 4 conformes para aprobar
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-3">
                    Examine el pallet en andén y evalúe cada control. No deje controles pendientes.
                  </p>

                  {/* Grid de Controles Físicos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* 1. Zunchado */}
                    <ControlFisicoCard
                      control={controles.zunchado}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('zunchado', estado, motivo, com)}
                      motivosDisponibles={['Cantidad insuficiente', 'Tensión deficiente', 'Instalación incorrecta', 'Otro motivo']}
                    />

                    {/* 2. Cajas */}
                    <ControlFisicoCard
                      control={controles.cajas}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('cajas', estado, motivo, com)}
                      motivosDisponibles={['Cantidad no coincide', 'Daños visibles / abolladuras', 'Cajas abiertas o rotas', 'Otro motivo']}
                    />

                    {/* 3. Etiquetas / reetiquetado */}
                    <ControlFisicoCard
                      control={controles.etiquetas}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('etiquetas', estado, motivo, com)}
                      motivosDisponibles={['Etiqueta faltante o desprendida', 'Información ilegible', 'Correspondencia errónea', 'Otro motivo']}
                    />

                    {/* 4. Ventana / identificación */}
                    <ControlFisicoCard
                      control={controles.ventana}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('ventana', estado, motivo, com)}
                      motivosDisponibles={['Información visible no coincide con producto físico', 'Discrepancia de variedad/calibre', 'Otro motivo']}
                    />

                    {/* 5. Estructura del pallet */}
                    <ControlFisicoCard
                      control={controles.estructura}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('estructura', estado, motivo, com)}
                      motivosDisponibles={['Base de pallet dañada', 'Inestabilidad / ladeo', 'Presentación defectuosa', 'Otro motivo']}
                    />

                    {/* 6. Presentación general */}
                    <ControlFisicoCard
                      control={controles.presentacion}
                      onUpdate={(estado, motivo, com) => handleUpdateControl('presentacion', estado, motivo, com)}
                      motivosDisponibles={['Desorden en distribución', 'Cajas mal apiladas', 'Otro motivo']}
                    />
                  </div>
                </div>

                {/* Sección de Mediciones Técnicas y Calidad */}
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 mb-3 flex items-center gap-1.5">
                    <Thermometer className="w-4 h-4 text-cyan-600" />
                    Mediciones de Calidad y Temperatura de Pulpa
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {/* Temperatura Medida (OBLIGATORIA, SIN PRECARGA FICTICIA) */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Temp. Pulpa Medida (°C) <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="Ej: 0.8"
                          value={temperaturaMedidaInput}
                          onChange={e => setTemperaturaMedidaInput(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                          required
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-mono">°C</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">Norma exportación: 0.0 °C a 1.2 °C</p>
                    </div>

                    {/* Cajas Inspeccionadas */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Cajas Inspeccionadas <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Ej: 5"
                        value={cajasInspeccionadasInput}
                        onChange={e => setCajasInspeccionadasInput(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                        required
                      />
                      <p className="text-[10px] text-slate-500 mt-0.5">Muestreo físico en andén</p>
                    </div>

                    {/* Condición de Fruta */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Condición de Fruta <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={condicionFruta}
                        onChange={e => setCondicionFruta(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#004DB3] min-h-[44px]"
                        required
                      >
                        <option value="">Seleccione condición...</option>
                        <option value="OPTIMA">Óptima (Firme, pedicelo verde)</option>
                        <option value="BUENA">Buena (Apta exportación)</option>
                        <option value="REGULAR">Regular (Deshidratación leve)</option>
                        <option value="DEFICIENTE">Deficiente (Blanda / Pitting)</option>
                      </select>
                    </div>
                  </div>

                  {/* Campos adicionales opcionales */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Calibre Verificado en Terreno
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: 2JD, 3J, 4JD"
                        value={calibreVerificado}
                        onChange={e => setCalibreVerificado(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Peso Muestra Caja (kg)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Ej: 5.05"
                        value={pesoMuestraInput}
                        onChange={e => setPesoMuestraInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                        Inspector Responsable
                      </label>
                      <input
                        type="text"
                        value={inspectorName}
                        onChange={e => setInspectorName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                        required
                      />
                    </div>
                  </div>

                  {/* Observaciones generales */}
                  <div className="mt-3">
                    <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                      Observaciones / Comentarios Generales
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Indique detalles relevantes de la inspección, estado del pallet o motivo de reinspección..."
                      value={observacionesGenerales}
                      onChange={e => setObservacionesGenerales(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                    />
                  </div>
                </div>

                {/* Barra de Acciones y Dictamen Final */}
                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    <span className="font-bold text-slate-700">Estado de los 4 controles:</span>{' '}
                    {(Object.values(controles) as PhysicalCheckItem[]).filter(c => c.estado === 'CONFORME').length}/4 conformes
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* Botón Rechazar */}
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSubmitValidation('RECHAZADO')}
                      className="px-4 py-3 rounded-xl bg-[#C94343] hover:bg-[#A83232] disabled:opacity-50 text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
                    >
                      <XCircle className="w-4 h-4 text-white" />
                      <span>Rechazar Pallet</span>
                    </button>

                    {/* Botón Dictamen Condicional */}
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSubmitValidation('CONDICIONAL')}
                      className="px-4 py-3 rounded-xl bg-[#D88722] hover:bg-[#B56D17] disabled:opacity-50 text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
                    >
                      <AlertTriangle className="w-4 h-4 text-white" />
                      <span>Dictamen Condicional</span>
                    </button>

                    {/* Botón Aprobar */}
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSubmitValidation('APROBADO')}
                      className="px-5 py-3 rounded-xl bg-[#218653] hover:bg-[#1A6C42] disabled:opacity-50 text-white text-xs font-black transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
                    >
                      {isSubmitting ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-white" />
                      )}
                      <span>Aprobar Pallet</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PALLETS OBSERVADOS / REINSPECCIÓN */}
      {/* ========================================================================= */}
      {activeTab === 'OBSERVADOS' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-600" />
                Pallets Observados y Bloqueados ({observedPallets.length})
              </h2>
              <p className="text-xs text-slate-500">
                Pallets que no cumplieron controles físicos o temperatura de pulpa. Registre la corrección realizada antes de reinspeccionar.
              </p>
            </div>
          </div>

          {observedPallets.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="font-bold text-slate-700">No hay pallets observados en este momento</p>
              <p className="text-[11px] mt-1">Todos los pallets inspeccionados se encuentran conformes o aprobados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {observedPallets.map(p => {
                const lastVal = validations.find(v => v.folio === p.folio);
                return (
                  <div key={p.id} className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-black px-2 py-0.5 rounded bg-slate-100 text-[#004DB3] border border-slate-200">
                          {p.folio}
                        </span>
                        <div>
                          <span className="font-bold text-slate-900 block text-xs">
                            {p.varietyName} · {p.calibre}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {p.producerCode ? `Cod: ${p.producerCode} · ` : ''}{p.cajas} cajas
                          </span>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        {p.estadoValidacion || 'BLOQUEADO'}
                      </span>
                    </div>

                    <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-100 text-xs text-rose-900">
                      <strong className="block text-[10px] uppercase font-bold text-rose-700">Motivo de Observación:</strong>
                      <p className="text-[11px] mt-0.5">
                        {p.motivoObservacionActual || p.observaciones || 'Observado en inspección física'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px]">{p.camaraNombre || 'Sin cámara'} ({p.posicionCamara || 'Libre'})</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectingPallet(p);
                            setTextoCorreccion(p.observaciones || '');
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                        >
                          Registrar Corrección
                        </button>

                        <button
                          type="button"
                          onClick={() => handleIniciarReinspeccion(p, lastVal?.id, p.observaciones)}
                          className="px-3 py-1.5 rounded-xl bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reinspeccionar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PALLETS EN ESPERA */}
      {/* ========================================================================= */}
      {activeTab === 'EN_ESPERA' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                Pallets Pendientes de Validación ({waitingPallets.length})
              </h2>
              <p className="text-xs text-slate-500">
                Pallets en frío que aún no han sido inspeccionados físicamente.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Folio</th>
                    <th className="px-3 py-2.5">Variedad / Calibre</th>
                    <th className="px-3 py-2.5">Productor</th>
                    <th className="px-3 py-2.5 text-right">Cajas</th>
                    <th className="px-3 py-2.5">Ubicación</th>
                    <th className="px-3 py-2.5">Estado</th>
                    <th className="px-3 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waitingPallets.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No hay pallets pendientes de validación en este momento.
                      </td>
                    </tr>
                  ) : (
                    waitingPallets.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 transition">
                        <td className="px-3 py-2.5 font-mono font-black text-slate-900">
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[#004DB3]">
                            {p.folio}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <strong className="block text-slate-900">{p.varietyName}</strong>
                          <span className="text-[10px] text-slate-500 font-mono">Cal: {p.calibre}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-slate-800 block truncate max-w-[130px]">{p.producerName}</span>
                          {p.producerCode && <span className="text-[10px] text-slate-500 font-mono">Cod: {p.producerCode}</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                          {p.cajas}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-slate-800 block truncate text-[11px]">{p.camaraNombre || 'Sin cámara'}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{p.posicionCamara || 'Posición libre'}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            Pendiente
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('INSPECCION');
                              setQueryFolio(p.folio);
                              handleConsultarFolio(p.folio);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold transition cursor-pointer shadow-2xs"
                          >
                            Inspeccionar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: HISTORIAL DE INSPECCIONES */}
      {/* ========================================================================= */}
      {activeTab === 'HISTORIAL' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-slate-700" />
                Historial de Validaciones e Inspecciones ({validations.length})
              </h2>
              <p className="text-xs text-slate-500">
                Registro inmutable de todas las inspecciones realizadas con su identificador de operación.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Operación</th>
                    <th className="px-3 py-2.5">Folio</th>
                    <th className="px-3 py-2.5">Inspector</th>
                    <th className="px-3 py-2.5 text-center">Temp (°C)</th>
                    <th className="px-3 py-2.5 text-center">Controles</th>
                    <th className="px-3 py-2.5 text-center">Resultado</th>
                    <th className="px-3 py-2.5 text-right">Fecha / Hora</th>
                    <th className="px-3 py-2.5 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validations.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No se registran validaciones históricas.
                      </td>
                    </tr>
                  ) : (
                    validations.map(val => (
                      <tr key={val.id} className="hover:bg-slate-50 transition">
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                          {val.identificadorOperacion || val.id}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-black text-[#004DB3]">
                          {val.folio}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 truncate max-w-[140px]">
                          {val.inspectorName}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-900">
                          {val.temperaturaMedida !== undefined ? `${val.temperaturaMedida.toFixed(1)} °C` : 'N/D'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {val.controlesFisicos ? (
                            <span className="font-mono text-[11px] font-bold text-slate-700">
                              {(Object.values(val.controlesFisicos) as PhysicalCheckItem[]).filter(c => c.estado === 'CONFORME').length}/4
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-mono">OK</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              val.resultado === 'APROBADO'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : val.resultado === 'RECHAZADO'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}
                          >
                            {val.resultado}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] text-slate-500">
                          {new Date(val.timestamp).toLocaleString('es-CL')}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingValidationDetail(val)}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition cursor-pointer"
                            title="Ver detalle de la inspección"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REGISTRAR CORRECCIÓN EN PALLET OBSERVADO */}
      {/* ========================================================================= */}
      {correctingPallet && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#004DB3]" />
                <h3 className="text-sm font-black text-slate-900">
                  Registrar Corrección: Folio {correctingPallet.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCorrectingPallet(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3">
              <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-200">
                <span className="font-bold text-rose-800 block text-[11px]">Observación previa:</span>
                <p className="text-[11px] text-rose-900 mt-0.5">
                  {correctingPallet.motivoObservacionActual || correctingPallet.observaciones || 'Sin detalle'}
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                  Descripción de la Corrección Realizada en Planta <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej: Se reemplazaron 2 flejes plásticos cortados, se añadieron esquineros nuevos y se re-etiquetó con código autorizado..."
                  value={textoCorreccion}
                  onChange={e => setTextoCorreccion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#004DB3]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setCorrectingPallet(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCorrectionNote}
                disabled={savingCorrection || !textoCorreccion.trim()}
                className="px-4 py-1.5 rounded-xl bg-[#004DB3] hover:bg-[#003d8f] disabled:opacity-50 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {savingCorrection ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Guardar y Proceder</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DICTAMEN CONDICIONAL (JUSTIFICACIÓN Y AUTORIZACIÓN OBLIGATORIA) */}
      {/* ========================================================================= */}
      {isConditionalModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-amber-300 shadow-xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Dictamen Condicional: Folio {selectedPallet?.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsConditionalModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3">
              <p className="text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                <strong>Atención:</strong> Un dictamen condicional mantiene el pallet bloqueado para despacho hasta la autorización formal de exportación.
              </p>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                  Justificación Técnica / Causa de Condición <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Detalle el motivo técnico de la condición (ej: temperatura de pulpa levemente al límite esperando abatimiento en cámara 01)..."
                  value={justificacionCondicional}
                  onChange={e => setJustificacionCondicional(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                  Supervisor que Autoriza la Condición <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nombre y cargo del supervisor responsable"
                  value={autorizadoPor}
                  onChange={e => setAutorizadoPor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsConditionalModalOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!justificacionCondicional.trim() || !autorizadoPor.trim() || isSubmitting}
                onClick={() => executeSaveValidation('CONDICIONAL', justificacionCondicional, autorizadoPor)}
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Confirmar Dictamen Condicional</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VER DETALLE DE VALIDACIÓN HISTÓRICA */}
      {/* ========================================================================= */}
      {viewingValidationDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 border border-slate-200 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#004DB3]" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Inspección {viewingValidationDetail.identificadorOperacion || viewingValidationDetail.id}
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">Folio: {viewingValidationDetail.folio}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingValidationDetail(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Resultado</span>
                  <span
                    className={`font-black text-xs ${
                      viewingValidationDetail.resultado === 'APROBADO'
                        ? 'text-emerald-700'
                        : viewingValidationDetail.resultado === 'RECHAZADO'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {viewingValidationDetail.resultado}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Inspector</span>
                  <span className="font-semibold block truncate">{viewingValidationDetail.inspectorName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Temp. Pulpa</span>
                  <span className="font-mono font-bold block">{viewingValidationDetail.temperaturaMedida} °C</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Fecha / Hora</span>
                  <span className="font-mono block text-[11px]">
                    {new Date(viewingValidationDetail.timestamp).toLocaleString('es-CL')}
                  </span>
                </div>
              </div>

              {/* Controles Físicos */}
              {viewingValidationDetail.controlesFisicos && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <h4 className="font-bold text-[11px] text-slate-900 uppercase">Estado de los 4 Controles Físicos:</h4>
                  {Object.values(viewingValidationDetail.controlesFisicos).map((c: PhysicalCheckItem) => (
                    <div
                      key={c.id}
                      className={`p-2 rounded-lg border flex items-start justify-between gap-2 text-[11px] ${
                        c.estado === 'CONFORME'
                          ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50/50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <div>
                        <strong className="block">{c.titulo}</strong>
                        {c.motivoObservacion && <p className="text-[10px] mt-0.5">Motivo: {c.motivoObservacion}</p>}
                        {c.comentario && <p className="text-[10px] italic">Comentario: {c.comentario}</p>}
                      </div>
                      <span className="font-bold font-mono text-[10px] uppercase">{c.estado}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Justificación condicional si aplica */}
              {viewingValidationDetail.justificacionCondicional && (
                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
                  <strong className="block text-[10px] uppercase font-bold text-amber-800">Justificación Condicional:</strong>
                  <p className="text-[11px] text-amber-900 mt-0.5">{viewingValidationDetail.justificacionCondicional}</p>
                  <p className="text-[10px] text-slate-500 mt-1">Autorizado por: {viewingValidationDetail.autorizadoPor || 'Supervisor'}</p>
                </div>
              )}

              {/* Observaciones generales */}
              {viewingValidationDetail.observaciones && (
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <strong className="block text-[10px] uppercase font-bold text-slate-500">Observaciones Generales:</strong>
                  <p className="text-[11px] text-slate-800 mt-0.5">{viewingValidationDetail.observaciones}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setViewingValidationDetail(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PADDLE OCR DE FOLIOS CON CÁMARA */}
      {/* ========================================================================= */}
      {isOcrScannerOpen && (
        <OcrFolioScannerModal
          isOpen={isOcrScannerOpen}
          onClose={() => setIsOcrScannerOpen(false)}
          onConfirmFolio={handleOcrFolioConfirmed}
          packagingCodes={packagingCodes}
          title="Escaneo OCR de Folio – Tarja de Frigorífico"
        />
      )}
    </div>
  );
};

/**
 * Componente interno de Tarjeta de Control Físico táctil (44px min para móvil)
 */
interface ControlFisicoCardProps {
  control: PhysicalCheckItem;
  motivosDisponibles: string[];
  onUpdate: (estado: PhysicalCheckStatus, motivo?: string, comentario?: string) => void;
}

const ControlFisicoCard: React.FC<ControlFisicoCardProps> = ({
  control,
  motivosDisponibles,
  onUpdate
}) => {
  const isConforme = control.estado === 'CONFORME';
  const isNoConforme = control.estado === 'NO_CONFORME';

  return (
    <div
      className={`p-3 rounded-xl border transition ${
        isConforme
          ? 'bg-emerald-50/40 border-emerald-300'
          : isNoConforme
          ? 'bg-rose-50/50 border-rose-300 shadow-2xs'
          : 'bg-white border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <span className="text-xs font-black text-slate-900 block">{control.titulo}</span>
          <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">
            {control.descripcion}
          </span>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[9px] font-bold font-mono uppercase shrink-0 ${
            isConforme
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : isNoConforme
              ? 'bg-rose-100 text-rose-800 border border-rose-300'
              : 'bg-amber-100 text-amber-800 border border-amber-300'
          }`}
        >
          {control.estado}
        </span>
      </div>

      {/* Botones de selección táctiles grandes (min-h-[44px]) */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button
          type="button"
          onClick={() => onUpdate('CONFORME')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
            isConforme
              ? 'bg-[#218653] text-white shadow-xs font-black'
              : 'bg-[#F3F6F9] hover:bg-emerald-50 text-[#172B3A] font-bold border border-[#CBD5E1]'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>Conforme</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdate('NO_CONFORME', control.motivoObservacion || motivosDisponibles[0])}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
            isNoConforme
              ? 'bg-[#C94343] text-white shadow-xs font-black'
              : 'bg-[#F3F6F9] hover:bg-rose-50 text-[#172B3A] font-bold border border-[#CBD5E1]'
          }`}
        >
          <X className="w-4 h-4" />
          <span>No Conforme</span>
        </button>
      </div>

      {/* Si es NO CONFORME, desplegar selector de motivo y comentario */}
      {isNoConforme && (
        <div className="mt-2.5 pt-2.5 border-t border-rose-200/80 space-y-2 text-xs animate-in fade-in">
          <div>
            <label className="block text-[10px] font-bold uppercase text-rose-900 mb-1">
              Motivo de la No Conformidad:
            </label>
            <select
              value={control.motivoObservacion || motivosDisponibles[0]}
              onChange={e => onUpdate('NO_CONFORME', e.target.value, control.comentario)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white text-xs font-semibold text-rose-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
            >
              {motivosDisponibles.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-rose-900 mb-1">
              Comentario Detallado del Inspector:
            </label>
            <input
              type="text"
              placeholder="Describa el defecto detectado..."
              value={control.comentario || ''}
              onChange={e => onUpdate('NO_CONFORME', control.motivoObservacion, e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>
      )}
    </div>
  );
};
