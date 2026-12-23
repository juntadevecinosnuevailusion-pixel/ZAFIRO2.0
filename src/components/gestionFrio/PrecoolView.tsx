import React, { useState, useEffect, useRef } from 'react';
import {
  Wind,
  ThermometerSnowflake,
  Play,
  Pause,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  RefreshCw,
  TrendingDown,
  Layers,
  ChevronRight,
  UserCheck,
  Barcode,
  Search,
  FileText,
  Trash2,
  RotateCcw,
  ShieldAlert,
  AlertCircle,
  Eye,
  X,
  History,
  Printer
} from 'lucide-react';
import {
  PrecoolTunnelSession,
  PrecoolPalletEntry,
  PrecoolEventLogItem,
  PrecoolMeasurement,
  PrecoolClosingReportData
} from '../../types/GestionFrio';
import {
  precoolOperationalService,
  OFFICIAL_TUNNELS,
  TunnelDefinition
} from '../../services/precool/precoolOperationalService';
import { PrecoolBarcodeScannerModal } from './PrecoolBarcodeScannerModal';
import { PrecoolClosingReportModal } from './PrecoolClosingReportModal';

interface PrecoolViewProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
}

export const PrecoolView: React.FC<PrecoolViewProps> = ({
  clientId,
  plantId,
  seasonId
}) => {
  const [selectedTunnelNum, setSelectedTunnelNum] = useState<number>(1);
  const [activeSession, setActiveSession] = useState<PrecoolTunnelSession | null>(null);
  const [latestSession, setLatestSession] = useState<PrecoolTunnelSession | null>(null);
  const [bitacora, setBitacora] = useState<PrecoolEventLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'pallets' | 'curva' | 'bitacora'>('pallets');

  // Modals
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportData, setReportData] = useState<PrecoolClosingReportData | null>(null);

  // Open Tunnel Modal
  const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);
  const [openOperator, setOpenOperator] = useState('Operador Frigorífico');

  // Start Tunnel Modal
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [setpoint, setSetpoint] = useState<number>(0.0);
  const [targetTimeHours, setTargetTimeHours] = useState<number>(6);
  const [initialTemp, setInitialTemp] = useState<number>(14.0);

  // Pause Tunnel Modal (Mandatory reason)
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('Inspección de flujo de aire y lona');
  const [pauseReasonDetails, setPauseReasonDetails] = useState('');

  // Finish Tunnel Modal
  const [isFinishModalOpen, setIsFinishModalOpen] = useState(false);
  const [finishFinalTemp, setFinishFinalTemp] = useState<number>(1.0);
  const [finishObs, setFinishObs] = useState('Abatimiento conforme bajo protocolo frigorífico.');

  // Remove Pallet Modal (Mandatory reason)
  const [palletToRemove, setPalletToRemove] = useState<PrecoolPalletEntry | null>(null);
  const [removeReason, setRemoveReason] = useState('Re-asignación por corrección de calidad');

  // Real-time Timer
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const timerIntervalRef = useRef<any>(null);

  const activePlant = plantId && plantId !== 'ALL' ? plantId : 'plt-curico';
  const currentTunnelDef = OFFICIAL_TUNNELS.find(t => t.numero === selectedTunnelNum) || OFFICIAL_TUNNELS[0];

  const loadTunnelData = async (tunelNum: number) => {
    setLoading(true);
    try {
      const active = await precoolOperationalService.getActiveSessionForTunnel(tunelNum, activePlant);
      const latest = await precoolOperationalService.getLatestSessionForTunnel(tunelNum, activePlant);
      const log = await precoolOperationalService.getBitacora({ tunelNumero: tunelNum, plantId: activePlant });

      setActiveSession(active);
      setLatestSession(latest);
      setBitacora(log);

      if (active?.actaPdfData) {
        setReportData(active.actaPdfData);
      } else if (latest?.actaPdfData) {
        setReportData(latest.actaPdfData);
      }

      // Initialize timer state
      if (active && active.estado === 'EN_PROCESO' && active.horaInicio) {
        const liveSeconds = Math.max(0, Math.floor((Date.now() - new Date(active.horaInicio).getTime()) / 1000));
        setElapsedSeconds((active.tiempoAcumuladoSegundos || 0) + liveSeconds);
      } else if (active) {
        setElapsedSeconds(active.tiempoAcumuladoSegundos || 0);
      } else {
        setElapsedSeconds(0);
      }
    } catch (e) {
      console.error('Error cargando túnel:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTunnelData(selectedTunnelNum);
  }, [selectedTunnelNum, activePlant]);

  // Real-time timer tick when EN_PROCESO
  useEffect(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (activeSession && activeSession.estado === 'EN_PROCESO') {
      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [activeSession?.estado]);

  // Format seconds to HH:MM:SS
  const formatTimer = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // 1. ABRIR TÚNEL
  const handleOpenTunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const dev = typeof navigator !== 'undefined' ? navigator.userAgent : 'Terminal Móvil Andén';
      const session = await precoolOperationalService.openTunnel({
        tunelNumero: selectedTunnelNum,
        clientId: clientId && clientId !== 'ALL' ? clientId : 'cli-01',
        plantId: activePlant,
        seasonId: seasonId && seasonId !== 'ALL' ? seasonId : 'season-2026-2027',
        usuario: openOperator,
        dispositivo: dev
      });

      setIsOpenModalOpen(false);
      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error abriendo túnel.');
    }
  };

  // 2. AGREGAR PALLET MEDIANTE ESCÁNER (Confirmación)
  const handleConfirmAddPallet = async (pallet: PrecoolPalletEntry) => {
    try {
      await precoolOperationalService.addPalletToTunnel({
        tunelNumero: selectedTunnelNum,
        palletData: pallet,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        plantId: activePlant
      });

      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error incorporando pallet.');
    }
  };

  // RETIRAR PALLET
  const handleConfirmRemovePallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!palletToRemove) return;

    try {
      await precoolOperationalService.removePalletFromTunnel({
        tunelNumero: selectedTunnelNum,
        folio: palletToRemove.folio,
        motivo: removeReason,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        plantId: activePlant
      });

      setPalletToRemove(null);
      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error retirando pallet.');
    }
  };

  // 3. INICIAR TÚNEL
  const handleStartTunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await precoolOperationalService.startTunnel({
        tunelNumero: selectedTunnelNum,
        setpoint,
        tiempoObjetivoMinutos: targetTimeHours * 60,
        temperaturaInicial: initialTemp,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        plantId: activePlant
      });

      setIsStartModalOpen(false);
      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error iniciando túnel.');
    }
  };

  // 4. DETENER TÚNEL (con motivo obligatorio)
  const handlePauseTunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalReason = pauseReasonDetails.trim()
      ? `${pauseReason}: ${pauseReasonDetails}`
      : pauseReason;

    try {
      await precoolOperationalService.pauseTunnel({
        tunelNumero: selectedTunnelNum,
        motivo: finalReason,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        plantId: activePlant
      });

      setIsPauseModalOpen(false);
      setPauseReasonDetails('');
      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error deteniendo túnel.');
    }
  };

  // REANUDAR TÚNEL
  const handleResumeTunnel = async () => {
    try {
      await precoolOperationalService.resumeTunnel({
        tunelNumero: selectedTunnelNum,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        plantId: activePlant
      });

      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error reanudando túnel.');
    }
  };

  // 5. DAR TÉRMINO AL TÚNEL
  const handleFinishTunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const session = await precoolOperationalService.finishTunnel({
        tunelNumero: selectedTunnelNum,
        usuario: activeSession?.operadorResponsable || 'Operador Frigorífico',
        observaciones: finishObs,
        temperaturaFinal: finishFinalTemp,
        plantId: activePlant
      });

      setIsFinishModalOpen(false);
      if (session.actaPdfData) {
        setReportData(session.actaPdfData);
        setIsReportModalOpen(true);
      }
      await loadTunnelData(selectedTunnelNum);
    } catch (err: any) {
      alert(err.message || 'Error finalizando túnel.');
    }
  };

  const activePallets = (activeSession?.pallets || []).filter(p => !p.esRetirado);
  const occupancy = activePallets.length;
  const occupancyPct = Math.min(100, Math.round((occupancy / currentTunnelDef.capacidadMaxima) * 100));

  return (
    <div className="space-y-5 animate-fade-in font-sans">
      {/* 6-Tunnel Selector Bar (Túneles 1 a 5: 24 pallets, Túnel 6: 20 pallets) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {OFFICIAL_TUNNELS.map(tun => {
          const isSelected = selectedTunnelNum === tun.numero;
          const isSelectedActive = isSelected && activeSession && (activeSession.estado === 'EN_PROCESO' || activeSession.estado === 'ABIERTO' || activeSession.estado === 'DETENIDO');
          return (
            <button
              key={tun.numero}
              type="button"
              onClick={() => setSelectedTunnelNum(tun.numero)}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between min-h-[80px] ${
                isSelected
                  ? 'bg-[#102B46] border-[#0B1E32] text-white shadow-md'
                  : 'bg-white border-[#CBD5E1] hover:border-slate-400 text-[#172B3A]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider">
                  {tun.nombre}
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isSelectedActive
                      ? 'bg-teal-400 animate-ping'
                      : isSelected
                      ? 'bg-teal-400'
                      : 'bg-slate-300'
                  }`}
                />
              </div>

              <div className="mt-2">
                <span className={`text-[11px] font-mono block ${isSelected ? 'text-slate-200' : 'text-[#526577]'}`}>
                  Capacidad: {tun.capacidadMaxima} pal
                </span>
                <span className={`text-[10px] font-mono font-bold block ${isSelected ? 'text-teal-300' : 'text-[#1765A0]'}`}>
                  {tun.tipo === 'AIRE_FORZADO' ? 'Aire Forzado' : 'Californiano'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Operational Tunnel Console */}
      <div className="bg-white rounded-2xl border border-[#CBD5E1] shadow-xs overflow-hidden">
        {/* Top Console Bar */}
        <div className="bg-[#102B46] text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#0B1E32]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#0B1E32] text-teal-300 border border-[#087F70]/50">
                {currentTunnelDef.nombre} • {currentTunnelDef.tipo === 'AIRE_FORZADO' ? 'Aire Forzado' : 'Californiano'}
              </span>
              <span className="text-slate-300 font-mono text-xs font-medium">
                Capacidad: {currentTunnelDef.capacidadMaxima} pallets
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white font-mono">
                {activeSession ? activeSession.codigoSesion : `SIN CICLO ACTIVO`}
              </h2>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-mono font-black ${
                  activeSession?.estado === 'EN_PROCESO'
                    ? 'bg-cyan-500 text-slate-950 animate-pulse'
                    : activeSession?.estado === 'DETENIDO'
                    ? 'bg-amber-500 text-slate-950'
                    : activeSession?.estado === 'ABIERTO'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {activeSession?.estado || 'CERRADO'}
              </span>
            </div>
          </div>

          {/* Real-time Chronometer & Key Stats */}
          <div className="flex items-center gap-3 font-mono">
            <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-center min-w-[120px]">
              <span className="text-[10px] text-slate-400 uppercase block">Cronómetro Activo</span>
              <strong className="text-xl sm:text-2xl font-black text-cyan-300 block">
                {formatTimer(elapsedSeconds)}
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-center min-w-[100px]">
              <span className="text-[10px] text-slate-400 uppercase block">Ocupación</span>
              <strong className="text-xl sm:text-2xl font-black text-white block">
                {occupancy} / {currentTunnelDef.capacidadMaxima}
              </strong>
            </div>
          </div>
        </div>

        {/* Capacity Progress Bar */}
        <div className="bg-slate-100 h-2 w-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              occupancy >= currentTunnelDef.capacidadMaxima
                ? 'bg-rose-500'
                : occupancy > currentTunnelDef.capacidadMaxima * 0.8
                ? 'bg-amber-500'
                : 'bg-cyan-600'
            }`}
            style={{ width: `${occupancyPct}%` }}
          />
        </div>

        {/* Operational 5-Stage Action Buttons Bar */}
        <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-600">
            <span>Operador:</span>
            <strong className="text-slate-900">{activeSession?.operadorResponsable || openOperator}</strong>
            <span aria-hidden="true">·</span>
            <span>Planta:</span>
            <strong className="text-slate-900">{activePlant}</strong>
          </div>

          {/* Sequential Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* ETAPA 1: ABRIR TÚNEL (Si está cerrado) */}
            {!activeSession && (
              <button
                type="button"
                onClick={() => setIsOpenModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#0E9F98] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
              >
                <Wind className="w-4 h-4 text-white" />
                <span>1. Abrir Túnel</span>
              </button>
            )}

            {/* ETAPA 2: AGREGAR PALLET MEDIANTE ESCÁNER (Si está abierto) */}
            {activeSession?.estado === 'ABIERTO' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#102B46] hover:bg-[#1B3B5C] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <Barcode className="w-4 h-4 text-[#16B8B0]" />
                  <span>2. Escanear / Agregar Pallet</span>
                </button>

                {/* ETAPA 3: INICIAR TÚNEL */}
                <button
                  type="button"
                  onClick={() => setIsStartModalOpen(true)}
                  disabled={occupancy === 0}
                  className="px-4 py-2.5 rounded-xl bg-[#218653] hover:bg-[#1A6C42] disabled:opacity-40 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <Play className="w-4 h-4 text-white" />
                  <span>3. Iniciar Túnel</span>
                </button>
              </>
            )}

            {/* ETAPA 4: DETENER TÚNEL (Si está en proceso) */}
            {activeSession?.estado === 'EN_PROCESO' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#F3F6F9] hover:bg-[#E2E8F0] text-[#172B3A] border border-[#CBD5E1] font-bold text-xs transition flex items-center gap-1.5 cursor-pointer min-h-[44px]"
                  title="Incorporar pallet de último minuto si hay espacio"
                >
                  <Barcode className="w-3.5 h-3.5 text-[#102B46]" />
                  <span>Agregar Pallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPauseModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#D88722] hover:bg-[#B56D17] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <Pause className="w-4 h-4 text-white" />
                  <span>4. Detener Túnel</span>
                </button>

                {/* ETAPA 5: DAR TÉRMINO AL TÚNEL */}
                <button
                  type="button"
                  onClick={() => setIsFinishModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#218653] hover:bg-[#1A6C42] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>5. Dar Término al Túnel</span>
                </button>
              </>
            )}

            {/* SI ESTÁ DETENIDO: REANUDAR O DAR TÉRMINO */}
            {activeSession?.estado === 'DETENIDO' && (
              <>
                <button
                  type="button"
                  onClick={handleResumeTunnel}
                  className="px-4 py-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#0E9F98] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <Play className="w-4 h-4 text-white" />
                  <span>Reanudar Túnel</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFinishModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#218653] hover:bg-[#1A6C42] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>5. Dar Término al Túnel</span>
                </button>
              </>
            )}

            {/* SI ESTÁ FINALIZADO: VER ACTA Y ABRIR NUEVO */}
            {(!activeSession || activeSession.estado === 'FINALIZADO') && latestSession && (
              <button
                type="button"
                onClick={() => {
                  if (latestSession.actaPdfData) {
                    setReportData(latestSession.actaPdfData);
                  }
                  setIsReportModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1765D1] hover:bg-[#1252B5] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-xs min-h-[44px]"
              >
                <FileText className="w-4 h-4 text-white" />
                <span>Ver Acta PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation (Pallets Ingresados / Curva Térmica / Bitácora Inalterable) */}
        <div className="border-b border-slate-200 px-5 flex items-center gap-4 text-xs font-bold bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('pallets')}
            className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'pallets'
                ? 'border-cyan-600 text-cyan-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Pallets en Túnel ({occupancy})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('curva')}
            className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'curva'
                ? 'border-cyan-600 text-cyan-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ThermometerSnowflake className="w-4 h-4" />
            <span>Parámetros & Curva Térmica</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bitacora')}
            className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'bitacora'
                ? 'border-cyan-600 text-cyan-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Bitácora Inalterable ({bitacora.length})</span>
          </button>
        </div>

        {/* Tab 1: Pallets Ingresados */}
        {activeTab === 'pallets' && (
          <div className="p-5 space-y-4">
            {activePallets.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <Barcode className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs">No hay pallets incorporados en este ciclo aún.</p>
                {activeSession?.estado === 'ABIERTO' && (
                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs"
                  >
                    Abrir Escáner de Código de Barras
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-3">Pos</th>
                      <th className="p-3">Folio</th>
                      <th className="p-3">Variedad / Calibre</th>
                      <th className="p-3">Productor</th>
                      <th className="p-3">Embalaje</th>
                      <th className="p-3 text-center">Cajas</th>
                      <th className="p-3 text-center">Temp Ingreso</th>
                      <th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activePallets.map((p, idx) => (
                      <tr key={p.folio} className="hover:bg-slate-50 transition">
                        <td className="p-3 text-slate-400">{idx + 1}</td>
                        <td className="p-3 font-bold text-cyan-950 text-sm">{p.folio}</td>
                        <td className="p-3">
                          <strong className="text-slate-900 block">{p.variedad}</strong>
                          <span className="text-[10px] text-slate-500">{p.calibre} • {p.colorCategoria}</span>
                        </td>
                        <td className="p-3">
                          <span className="text-slate-900 block truncate max-w-[140px]">{p.productorNombre}</span>
                          {p.csgProductor && <span className="text-[10px] text-slate-400">Cod: {p.csgProductor}</span>}
                        </td>
                        <td className="p-3 text-slate-600">
                          <span className="block font-bold">{p.codigoEmbalaje}</span>
                          <span className="text-[10px] text-slate-400 truncate block max-w-[120px]">{p.nombreEmbalaje}</span>
                        </td>
                        <td className="p-3 text-center font-bold text-slate-900">{p.cajas}</td>
                        <td className="p-3 text-center font-bold text-cyan-900">
                          {p.temperaturaIngreso.toFixed(1)}°C
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => setPalletToRemove(p)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Retirar pallet anticipadamente del túnel con justificación"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Parámetros & Curva Térmica */}
        {activeTab === 'curva' && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase block">SetPoint Objetivo</span>
                <strong className="text-base text-slate-900 block">{activeSession?.setpoint !== undefined ? `${activeSession.setpoint.toFixed(1)} °C` : '0.0 °C'}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase block">Temp. Inicial Pulpa</span>
                <strong className="text-base text-slate-900 block">{activeSession?.temperaturaInicialPromedio !== undefined ? `${activeSession.temperaturaInicialPromedio.toFixed(1)} °C` : '14.0 °C'}</strong>
              </div>
              <div className="p-3 bg-cyan-50 rounded-xl border border-cyan-200">
                <span className="text-[10px] text-cyan-800 uppercase block">Temp. Actual Pulpa</span>
                <strong className="text-base text-cyan-900 block">{activeSession?.temperaturaActualPromedio !== undefined ? `${activeSession.temperaturaActualPromedio.toFixed(1)} °C` : '--'}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase block">Tiempo Estimado</span>
                <strong className="text-base text-slate-900 block">{activeSession?.tiempoObjetivoMinutos ? `${activeSession.tiempoObjetivoMinutos / 60} hrs` : '6 hrs'}</strong>
              </div>
            </div>

            {/* Measurements Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-mono font-bold text-xs text-slate-800 uppercase">
                  Curva de Abatimiento Térmico
                </h4>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-2.5">Hora</th>
                      <th className="p-2.5">Temp Pulpa (°C)</th>
                      <th className="p-2.5">Temp Pared (°C)</th>
                      <th className="p-2.5">Delta T (°C)</th>
                      <th className="p-2.5 text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeSession?.mediciones || []).map((m, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold">{m.hora}</td>
                        <td className="p-2.5 text-cyan-900 font-bold">{m.temperaturaPulpaPromedio.toFixed(1)}°C</td>
                        <td className="p-2.5 text-slate-600">{m.temperaturaPared.toFixed(1)}°C</td>
                        <td className="p-2.5 text-slate-600">{m.deltaT.toFixed(1)}°C</td>
                        <td className="p-2.5 text-center text-emerald-600 font-bold">
                          {m.temperaturaPulpaPromedio <= 1.5 ? 'Objetivo Cumplido' : 'En Enfriamiento'}
                        </td>
                      </tr>
                    ))}
                    {(!activeSession?.mediciones || activeSession.mediciones.length === 0) && (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400 text-xs italic">
                          No hay mediciones intermedias registradas aún.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Bitácora Inalterable */}
        {activeTab === 'bitacora' && (
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs text-slate-700 uppercase">
                Registro Total de Movimientos (Inalterable)
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                Auditoría en tiempo real con firma de dispositivo
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {bitacora.map(ev => (
                <div key={ev.id} className="p-3 hover:bg-slate-50 transition text-xs font-mono space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ev.tipoMovimiento === 'APERTURA'
                            ? 'bg-blue-100 text-blue-800'
                            : ev.tipoMovimiento === 'INCORPORACION'
                            ? 'bg-cyan-100 text-cyan-800'
                            : ev.tipoMovimiento === 'INICIO'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ev.tipoMovimiento === 'DETENCION'
                            ? 'bg-amber-100 text-amber-800'
                            : ev.tipoMovimiento === 'RETIRO'
                            ? 'bg-rose-100 text-rose-800'
                            : ev.tipoMovimiento === 'TERMINO'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ev.tipoMovimiento}
                      </span>
                      {ev.folio && (
                        <strong className="text-slate-900">Folio {ev.folio}</strong>
                      )}
                    </div>

                    <span className="text-slate-400 text-[10px]">
                      {new Date(ev.fechaHoraServidor).toLocaleString('es-CL')}
                    </span>
                  </div>

                  <p className="text-slate-700 text-[11px]">{ev.detalles}</p>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                    <span>Usuario: {ev.usuario}</span>
                    <span className="truncate max-w-[200px]" title={ev.dispositivo}>
                      Dispositivo: {ev.dispositivo}
                    </span>
                  </div>
                </div>
              ))}

              {bitacora.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-xs italic">
                  No hay movimientos registrados en la bitácora aún.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: ABRIR TÚNEL */}
      {isOpenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-xs">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Wind className="w-4 h-4 text-cyan-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Paso 1: Abrir {currentTunnelDef.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpenModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOpenTunnel} className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-900">
                Se inicializará un ciclo oficial en <strong>{currentTunnelDef.nombre}</strong> con capacidad máxima de <strong>{currentTunnelDef.capacidadMaxima} pallets</strong>.
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Operador Responsable de Apertura</label>
                <input
                  type="text"
                  value={openOperator}
                  onChange={e => setOpenOperator(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>

              <div className="font-mono text-[11px] text-slate-500 space-y-1">
                <div>Planta: {activePlant}</div>
                <div>Fecha y Hora: {new Date().toLocaleString('es-CL')}</div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsOpenModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-bold shadow-md cursor-pointer"
                >
                  Confirmar Apertura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: INICIAR TÚNEL */}
      {isStartModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-xs">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Paso 3: Iniciar {currentTunnelDef.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsStartModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStartTunnel} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">SetPoint Objetivo (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={setpoint}
                    onChange={e => setSetpoint(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tiempo Objetivo (Horas)</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={targetTimeHours}
                    onChange={e => setTargetTimeHours(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Temp. Inicial Pulpa Promedio (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={initialTemp}
                  onChange={e => setInitialTemp(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950">
                Se iniciará el cronómetro del ciclo con <strong>{occupancy} pallets</strong> cargados.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsStartModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold shadow-md cursor-pointer"
                >
                  Iniciar Ventilación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DETENER TÚNEL (Motivo Obligatorio) */}
      {isPauseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-xs">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Pause className="w-4 h-4 text-amber-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Paso 4: Detener {currentTunnelDef.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPauseModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePauseTunnel} className="p-5 space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950">
                La detención es temporal y requiere motivo obligatorio. Los pallets <strong>no se liberan para despacho</strong>.
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Motivo Obligatorio de Detención</label>
                <select
                  value={pauseReason}
                  onChange={e => setPauseReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                >
                  <option value="Inspección de flujo de aire y lona">Inspección de flujo de aire y lona</option>
                  <option value="Revisión de temperatura pulpa / muestreo">Revisión de temperatura pulpa / muestreo</option>
                  <option value="Mantenimiento preventivo de serpentín">Mantenimiento preventivo de serpentín</option>
                  <option value="Corte de energía / cambio de generador">Corte de energía / cambio de generador</option>
                  <option value="Ajuste de lonas y posicionamiento">Ajuste de lonas y posicionamiento</option>
                  <option value="Otro motivo operacional">Otro motivo operacional</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Detalles Adicionales del Motivo</label>
                <textarea
                  rows={2}
                  value={pauseReasonDetails}
                  onChange={e => setPauseReasonDetails(e.target.value)}
                  placeholder="Detalle la causa técnica de la detención..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsPauseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold shadow-md cursor-pointer"
                >
                  Confirmar Detención
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: DAR TÉRMINO AL TÚNEL */}
      {isFinishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-xs">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Paso 5: Término de {currentTunnelDef.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFinishModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFinishTunnel} className="p-5 space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950">
                Se concluirá el ciclo de <strong>{occupancy} pallets</strong>. Los pallets validados pasarán a estado <strong>VALIDADO (disponibles)</strong>.
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Temp. Final de Pulpa (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={finishFinalTemp}
                  onChange={e => setFinishFinalTemp(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Observaciones de Término</label>
                <textarea
                  rows={2}
                  value={finishObs}
                  onChange={e => setFinishObs(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFinishModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold shadow-md cursor-pointer"
                >
                  Finalizar & Generar Acta PDF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: RETIRO ANTICIPADO DE PALLET */}
      {palletToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-xs">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider">
                  Retiro Anticipado • Folio {palletToRemove.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPalletToRemove(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRemovePallet} className="p-5 space-y-4">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-950">
                El pallet saldrá del túnel y regresará a cámara. Se debe registrar el motivo obligatorio en la bitácora.
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Motivo Obligatorio de Retiro</label>
                <input
                  type="text"
                  value={removeReason}
                  onChange={e => setRemoveReason(e.target.value)}
                  required
                  placeholder="Ej: Falla física en zunchos, re-ubicación a túnel 2..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPalletToRemove(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold shadow-md cursor-pointer"
                >
                  Confirmar Retiro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: ESCÁNER DE CÓDIGO DE BARRAS */}
      <PrecoolBarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        tunelNumero={selectedTunnelNum}
        tunelNombre={currentTunnelDef.nombre}
        capacidadMaxima={currentTunnelDef.capacidadMaxima}
        ocupacionActual={occupancy}
        plantId={activePlant}
        usuario={activeSession?.operadorResponsable || openOperator}
        onConfirmPallet={handleConfirmAddPallet}
      />

      {/* MODAL 7: ACTA PDF DE CIERRE */}
      {reportData && (
        <PrecoolClosingReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          reportData={reportData}
        />
      )}
    </div>
  );
};
