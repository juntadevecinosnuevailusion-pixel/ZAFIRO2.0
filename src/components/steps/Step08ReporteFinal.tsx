import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  ArrowLeft,
  Truck,
  ShieldCheck,
  Thermometer,
  Camera,
  Send,
  FolderArchive,
  History,
  UserCheck,
  ExternalLink,
  Copy,
  Check,
  Layers
} from 'lucide-react';
import { Dispatch, WhatsAppContact } from '../../types';
import { ZAFIRO_LOGO } from '../../assets/logo';
import { StowagePlanRenderer } from '../stowage/StowagePlanRenderer';
import { getStandardFilesForDispatch, downloadFolderAsZip } from '../../utils/folderManager';
import { sendWhatsAppNotification } from '../../services/api';

interface Step08ReporteFinalProps {
  dispatch: Dispatch;
  contacts: WhatsAppContact[];
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onPrev: () => void;
  userRole: string;
  currentUserName?: string;
}

export const Step08ReporteFinal: React.FC<Step08ReporteFinalProps> = ({
  dispatch,
  contacts,
  onUpdateDispatch,
  onPrev,
  userRole,
  currentUserName = 'Operador ZAFIRO'
}) => {
  const [activeTab, setActiveTab] = useState<'reporte' | 'envio' | 'expediente'>('reporte');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [selectedContactPhone, setSelectedContactPhone] = useState<string>(
    contacts[0]?.numeroWhatsApp || contacts[0]?.telefono || '+56987654321'
  );
  const [copied, setCopied] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);

  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  // =========================================================================
  // MOTOR DE COMPARACIÓN INTEGRAL PRE-SALIDA DEL CAMIÓN (SECCIÓN 9)
  // =========================================================================
  const comparison = useMemo(() => {
    const requested = (dispatch.requestedPallets || []).filter(r => r && r.folio && r.folio.trim() !== '');
    const received = (dispatch.pallets || []).filter(p => p && p.folio && p.folio.trim() !== '');
    const planPositions = (dispatch.stowagePlan?.positions || []).filter(
      pos => pos && pos.palletFolio && pos.palletFolio.trim() !== ''
    );
    const loadedFoliosSet = new Set<string>([
      ...planPositions.map(p => p.palletFolio!.trim().toUpperCase()),
      ...received.filter(p => p.posicion || p.stowagePositionCode).map(p => p.folio.trim().toUpperCase())
    ]);

    const reqMap = new Map<string, typeof requested[0]>();
    requested.forEach(r => reqMap.set(r.folio.trim().toUpperCase(), r));

    const recMap = new Map<string, typeof received[0]>();
    received.forEach(p => recMap.set(p.folio.trim().toUpperCase(), p));

    const coincidentes: string[] = [];
    const faltantes: string[] = [];
    const adicionales: string[] = [];
    const diferencias: Array<{ folio: string; tipo: string; detalle: string }> = [];

    // Comparar solicitados (instructivo) vs recibidos físicamente
    requested.forEach(r => {
      const key = r.folio.trim().toUpperCase();
      const phys = recMap.get(key);
      if (phys) {
        coincidentes.push(r.folio);
        if (r.boxes && phys.cajas && Number(r.boxes) !== Number(phys.cajas)) {
          diferencias.push({
            folio: r.folio,
            tipo: 'CAJAS',
            detalle: `Instructivo declara ${r.boxes} cajas vs físico ${phys.cajas} cajas`
          });
        }
        if (r.varietyName && phys.variedad && r.varietyName.trim().toUpperCase() !== phys.variedad.trim().toUpperCase()) {
          diferencias.push({
            folio: r.folio,
            tipo: 'VARIEDAD',
            detalle: `Instructivo declara "${r.varietyName}" vs físico "${phys.variedad}"`
          });
        }
        if (r.codigoEmbalaje && phys.codigoEmbalaje && r.codigoEmbalaje.trim().toUpperCase() !== phys.codigoEmbalaje.trim().toUpperCase()) {
          diferencias.push({
            folio: r.folio,
            tipo: 'EMBALAJE',
            detalle: `Instructivo declara código "${r.codigoEmbalaje}" vs físico "${phys.codigoEmbalaje}"`
          });
        }
      } else {
        faltantes.push(r.folio);
        diferencias.push({
          folio: r.folio,
          tipo: 'FALTANTE',
          detalle: 'Solicitado en instructivo pero no recibido físicamente en andén'
        });
      }
    });

    // Folios recibidos adicionales (no presentes en instructivo)
    received.forEach(p => {
      const key = p.folio.trim().toUpperCase();
      if (requested.length > 0 && !reqMap.has(key)) {
        adicionales.push(p.folio);
        diferencias.push({
          folio: p.folio,
          tipo: 'ADICIONAL',
          detalle: 'Recibido en andén pero no figuraba en instructivo'
        });
      }
      if (!loadedFoliosSet.has(key)) {
        diferencias.push({
          folio: p.folio,
          tipo: 'SIN_POSICION',
          detalle: 'Recibido en andén pero aún sin asignar a posición interior del contenedor'
        });
      }
      if (p.estadoFisicoPallet === 'DANADO' || p.estadoFisicoPallet === 'RECHAZADO') {
        diferencias.push({
          folio: p.folio,
          tipo: 'ESTADO_FISICO',
          detalle: `Pallet marcado como ${p.estadoFisicoPallet}${p.observacionEstadoFisico ? `: ${p.observacionEstadoFisico}` : ''}`
        });
      }
    });

    // Incorporar discrepancias del Packing List si existen
    if (dispatch.packingListComparison?.discrepancias?.length) {
      dispatch.packingListComparison.discrepancias.forEach(d => {
        diferencias.push({
          folio: d.folio || 'PACKING',
          tipo: d.tipo || 'PACKING_LIST',
          detalle: d.mensaje || 'Discrepancia detectada contra Packing List'
        });
      });
    }

    const cajasInstructivo =
      requested.reduce((s, r) => s + (Number(r.boxes) || 0), 0) ||
      dispatch.packingListComparison?.totalBoxesInstructivo ||
      dispatch.totalBoxes ||
      0;
    const cajasRecibidas = received.reduce((s, p) => s + (Number(p.cajas) || 0), 0);
    const cajasCargadas = received
      .filter(p => loadedFoliosSet.has(p.folio.trim().toUpperCase()))
      .reduce((s, p) => s + (Number(p.cajas) || 0), 0);

    const declaredPallets = dispatch.palletsCount || requested.length || 0;
    const receivedCount = received.length;
    const loadedCount = loadedFoliosSet.size;
    const hasBlockingDifferences =
      faltantes.length > 0 ||
      adicionales.length > 0 ||
      diferencias.length > 0 ||
      (declaredPallets > 0 && loadedCount !== declaredPallets);

    return {
      declaredPallets,
      instructivoFoliosCount: requested.length,
      receivedCount,
      loadedCount,
      cajasInstructivo,
      cajasRecibidas,
      cajasCargadas,
      coincidentes,
      faltantes,
      adicionales,
      diferencias,
      hasBlockingDifferences,
      received
    };
  }, [dispatch]);

  const pulpReadings = useMemo(
    () => comparison.received.filter(p => typeof p.temperatura === 'number' && !isNaN(p.temperatura)),
    [comparison.received]
  );

  const photoEvidences = useMemo(() => {
    const list: Array<{ title: string; subtitle: string; url: string }> = [];
    if (dispatch.revisionContenedor?.fotoFrenteCamionUrl) {
      list.push({ title: 'Frente Camión (Patio)', subtitle: dispatch.patenteCamion || 'Ingreso patio', url: dispatch.revisionContenedor.fotoFrenteCamionUrl });
    }
    if (dispatch.revisionContenedor?.fotoSelloTaponUrl) {
      list.push({ title: 'Sello Tapón (Patio)', subtitle: dispatch.revisionContenedor.numeroSelloTapon || '', url: dispatch.revisionContenedor.fotoSelloTaponUrl });
    }
    if (dispatch.revisionContenedor?.fotoPlacaAnoUrl) {
      list.push({ title: 'Placa / Tara Contenedor', subtitle: dispatch.revisionContenedor.tara || '', url: dispatch.revisionContenedor.fotoPlacaAnoUrl });
    }
    if (dispatch.revisionContenedor?.fotoTraseraCtnUrl) {
      list.push({ title: 'Trasera Contenedor', subtitle: dispatch.numeroContenedor || '', url: dispatch.revisionContenedor.fotoTraseraCtnUrl });
    }
    if (dispatch.revisionContenedor?.fotoContenedorAbiertoUrl || dispatch.inicioDespacho?.fotoContenedorAbiertoUrl) {
      list.push({
        title: 'Interior Contenedor Abierto',
        subtitle: 'Inspección limpieza',
        url: (dispatch.revisionContenedor?.fotoContenedorAbiertoUrl || dispatch.inicioDespacho?.fotoContenedorAbiertoUrl)!
      });
    }
    if (dispatch.fotoEstibaUrl) {
      list.push({ title: 'Estiba Interior Contenedor', subtitle: `${comparison.loadedCount} pallets`, url: dispatch.fotoEstibaUrl });
    }
    if (dispatch.cierrePuertas?.fotoCargaTerminadaUrl) {
      list.push({ title: 'Carga Terminada', subtitle: 'Previo a cierre puertas', url: dispatch.cierrePuertas.fotoCargaTerminadaUrl });
    }
    if (dispatch.cierrePuertas?.fotoSelloSAGUrl) {
      list.push({ title: 'Sello SAG', subtitle: dispatch.cierrePuertas.selloSAG || '', url: dispatch.cierrePuertas.fotoSelloSAGUrl });
    }
    if (dispatch.cierrePuertas?.fotoSelloNavieraUrl) {
      list.push({ title: 'Sello Naviera', subtitle: dispatch.cierrePuertas.selloNaviera || '', url: dispatch.cierrePuertas.fotoSelloNavieraUrl });
    }
    if (dispatch.cierrePuertas?.fotoGuiaDespachoUrl) {
      list.push({ title: 'Guía de Despacho SII', subtitle: dispatch.cierrePuertas.guiaDespacho || dispatch.guiaSII || '', url: dispatch.cierrePuertas.fotoGuiaDespachoUrl });
    }
    return list;
  }, [dispatch, comparison.loadedCount]);

  const compiledCode =
    dispatch.registrationName ||
    `${dispatch.correlativo || 'OP'}-${dispatch.numeroInstructivo || 'SIN-INST'}-${dispatch.numeroContenedor || 'SIN-CTN'}`;

  const defaultWhatsAppMessage = `*ZAFIRO 2.0 — REPORTE FINAL DE CONSOLIDACIÓN*
-------------------------------------
*Operación:* ${dispatch.correlativo || 'S/N'} (${compiledCode})
*Exportadora:* ${dispatch.exportadora || 'N/A'}
*Planta:* ${dispatch.plantName || 'N/A'}
*Instructivo:* ${dispatch.numeroInstructivo || 'N/A'}
*Contenedor:* ${dispatch.numeroContenedor || 'N/A'} | Patente: ${dispatch.patenteCamion || 'N/A'}

*Comparativo Pre-Salida:*
• Declarados / Instructivo: ${comparison.declaredPallets} plts (${comparison.cajasInstructivo} cjs)
• Recibidos en Andén: ${comparison.receivedCount} plts (${comparison.cajasRecibidas} cjs)
• Cargados en Contenedor: ${comparison.loadedCount} plts (${comparison.cajasCargadas} cjs)
• Diferencias detectadas: ${comparison.diferencias.length}

*Cierre y Sellos:*
• Sello SAG: ${dispatch.cierrePuertas?.selloSAG || 'Pendiente'}
• Sello Naviera: ${dispatch.cierrePuertas?.selloNaviera || 'Pendiente'}
• Guía SII: ${dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || 'Pendiente'}
• Responsable: ${dispatch.responsable || currentUserName}
-------------------------------------
_Emitido por ZAFIRO 2.0 Consolidación en Terreno_`;

  const [waMessage, setWaMessage] = useState(defaultWhatsAppMessage);

  const handleEmitAndPrint = () => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    onUpdateDispatch(
      {
        reportGeneratedAt: now,
        reportVerificationCode: `ZAF-${(dispatch.correlativo || 'OP').replace(/[^A-Z0-9]/gi, '')}-${Date.now().toString().slice(-6)}`,
        status: comparison.hasBlockingDifferences ? 'Con observaciones' : 'Cerrado'
      },
      'Etapa 08 — Emisión Reporte Final',
      `Reporte Final emitido (${comparison.diferencias.length} diferencia(s) detectadas antes de salida)`
    );
    setTimeout(() => {
      window.focus();
      window.print();
    }, 200);
  };

  const handleSendWhatsApp = async () => {
    setSendingWa(true);
    setSendSuccess(null);
    const contact = contacts.find(
      c => (c.numeroWhatsApp || c.telefono) === selectedContactPhone
    );
    await sendWhatsAppNotification(selectedContactPhone, waMessage, dispatch.correlativo || dispatch.id);
    const newLog = {
      id: `notif-${Date.now()}`,
      destinatario: `${contact?.nombre || 'Contacto'} (${selectedContactPhone})`,
      fechaHora: new Date().toISOString().replace('T', ' ').substring(0, 16),
      estado: 'Enviado' as const,
      tipo: 'WhatsApp' as const
    };
    onUpdateDispatch(
      {
        notificationsSent: [...(dispatch.notificationsSent || []), newLog],
        status: comparison.hasBlockingDifferences ? dispatch.status : 'Cerrado'
      },
      'Etapa 08 — Envío Reporte WhatsApp',
      `Enviado a ${newLog.destinatario}`
    );
    setSendingWa(false);
    setSendSuccess(`Notificación registrada y enviada a ${newLog.destinatario}.`);
  };

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    try {
      const files = getStandardFilesForDispatch(dispatch);
      const folderName = `${dispatch.exportadora || 'Operacion'}_${dispatch.correlativo || dispatch.numeroInstructivo}`;
      await downloadFolderAsZip(folderName, files, folderName);
    } finally {
      setDownloadingZip(false);
    }
  };

  const auditLogs = dispatch.auditLogs || dispatch.auditTrail || [];

  return (
    <div className="space-y-5">
      {/* Top Toolbar (No print) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#004DB3] text-white flex items-center justify-center shrink-0">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono font-black text-[#004DB3] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                ETAPA 08
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Reporte Final de Consolidación (Pre-Salida del Camión)
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Comparación oficial de instructivo, pallets recibidos en andén, carga en contenedor, diferencias y evidencias.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('reporte')}
            className={`min-h-[52px] px-4 py-2.5 rounded-2xl text-xs font-black border-2 transition cursor-pointer ${
              activeTab === 'reporte'
                ? 'bg-[#004DB3] text-white border-[#003d8f]'
                : 'bg-slate-100 text-slate-900 border-slate-300 hover:bg-slate-200'
            }`}
          >
            Reporte & Comparativo
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('envio')}
            className={`min-h-[52px] px-4 py-2.5 rounded-2xl text-xs font-black border-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'envio'
                ? 'bg-[#004DB3] text-white border-[#003d8f]'
                : 'bg-slate-100 text-slate-900 border-slate-300 hover:bg-slate-200'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Enviar</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('expediente')}
            className={`min-h-[52px] px-4 py-2.5 rounded-2xl text-xs font-black border-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'expediente'
                ? 'bg-[#004DB3] text-white border-[#003d8f]'
                : 'bg-slate-100 text-slate-900 border-slate-300 hover:bg-slate-200'
            }`}
          >
            <FolderArchive className="w-4 h-4" />
            <span>Expediente</span>
          </button>
          <button
            id="btn-step08-print-pdf"
            type="button"
            onClick={handleEmitAndPrint}
            className="min-h-[56px] px-5 py-2.5 bg-[#6DB300] hover:bg-[#5ea000] text-white rounded-2xl text-xs font-black flex items-center justify-center gap-2 shadow-sm transition cursor-pointer col-span-2 sm:col-span-1"
          >
            <Printer className="w-5 h-5" />
            <span>Emitir / Guardar PDF</span>
          </button>
        </div>
      </div>

      {/* TAB 1: REPORTE PROFESIONAL IMPRIMIBLE */}
      {activeTab === 'reporte' && (
        <div
          id="printable-dispatch-report"
          className="bg-white text-slate-900 rounded-2xl p-5 sm:p-8 shadow-sm border border-[#E2E8F0] space-y-6 print:p-0 print:border-none print:shadow-none"
        >
          {/* 1. Encabezado Oficial */}
          <div className="border-b-2 border-[#004DB3] pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl bg-white border border-slate-300 p-1 flex items-center justify-center shrink-0">
                <img src={ZAFIRO_LOGO} alt="ZAFIRO 2.0" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-[#004DB3] uppercase">
                  ZAFIRO 2.0 — ACTA Y REPORTE FINAL DE CONSOLIDACIÓN
                </h1>
                <p className="text-xs font-semibold text-slate-600">
                  Operaciones de Terreno · Consolidación de Carga para Exportadoras y Plantas de Embalaje
                </p>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Registro: <strong>{compiledCode}</strong> · Emisión: {new Date().toLocaleString('es-CL')}
                </p>
              </div>
            </div>

            {/* Semáforo Pre-Salida del Camión */}
            <div
              className={`px-4 py-2.5 rounded-xl border-2 text-center shrink-0 ${
                comparison.hasBlockingDifferences
                  ? 'bg-amber-50 border-amber-500 text-amber-950'
                  : 'bg-emerald-50 border-emerald-600 text-emerald-950'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 font-black text-xs uppercase">
                {comparison.hasBlockingDifferences ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>CON DIFERENCIAS — REVISAR ANTES DE SALIDA</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>CONCILIADO — APTO PARA SALIDA</span>
                  </>
                )}
              </div>
              <span className="text-[10px] font-mono block mt-0.5">
                {comparison.diferencias.length} diferencia(s) detectada(s)
              </span>
            </div>
          </div>

          {/* 2. Cuadro Comparativo Ejecutivo (Empresa vs Instructivo vs Recibidos vs Cargados) */}
          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#004DB3] border-b border-slate-200 pb-1.5">
              1. Cuadro Comparativo Pre-Salida del Camión
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">DECLARADO EMPRESA</span>
                <strong className="text-lg font-mono font-black text-slate-900">{comparison.declaredPallets} plts</strong>
                <span className="text-[10px] text-slate-500 block">{comparison.cajasInstructivo} cajas</span>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                <span className="text-[10px] font-mono text-blue-700 block">INSTRUCTIVO FOLIOS</span>
                <strong className="text-lg font-mono font-black text-[#004DB3]">{comparison.instructivoFoliosCount}</strong>
                <span className="text-[10px] text-blue-700 block">N° {dispatch.numeroInstructivo || 'S/N'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">RECIBIDOS ANDÉN</span>
                <strong className="text-lg font-mono font-black text-slate-900">{comparison.receivedCount} plts</strong>
                <span className="text-[10px] text-slate-500 block">{comparison.cajasRecibidas} cajas</span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-[10px] font-mono text-emerald-700 block">CARGADOS CTN</span>
                <strong className="text-lg font-mono font-black text-emerald-900">{comparison.loadedCount} plts</strong>
                <span className="text-[10px] text-emerald-700 block">{comparison.cajasCargadas} cajas</span>
              </div>
              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                <span className="text-[10px] font-mono text-rose-700 block">FOLIOS FALTANTES</span>
                <strong className="text-lg font-mono font-black text-rose-800">{comparison.faltantes.length}</strong>
                <span className="text-[10px] text-rose-700 block">vs Instructivo</span>
              </div>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                <span className="text-[10px] font-mono text-amber-700 block">FOLIOS ADICIONALES</span>
                <strong className="text-lg font-mono font-black text-amber-800">{comparison.adicionales.length}</strong>
                <span className="text-[10px] text-amber-700 block">No listados</span>
              </div>
            </div>

            {/* Detalle de Folios Coincidentes / Faltantes / Adicionales / Diferencias */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl">
                <strong className="text-emerald-900 block mb-1">
                  Folios Coincidentes ({comparison.coincidentes.length})
                </strong>
                <p className="font-mono text-[11px] text-emerald-800 break-words">
                  {comparison.coincidentes.length > 0 ? comparison.coincidentes.join(', ') : 'Sin folios solicitados previos o sin coincidencias'}
                </p>
              </div>
              <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-xl">
                <strong className="text-rose-900 block mb-1">
                  Folios Faltantes ({comparison.faltantes.length})
                </strong>
                <p className="font-mono text-[11px] text-rose-800 break-words">
                  {comparison.faltantes.length > 0 ? comparison.faltantes.join(', ') : 'Ninguno (0 faltantes)'}
                </p>
              </div>
              <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl">
                <strong className="text-amber-900 block mb-1">
                  Folios Adicionales ({comparison.adicionales.length})
                </strong>
                <p className="font-mono text-[11px] text-amber-800 break-words">
                  {comparison.adicionales.length > 0 ? comparison.adicionales.join(', ') : 'Ninguno (0 adicionales)'}
                </p>
              </div>
            </div>

            {comparison.diferencias.length > 0 && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-amber-900 uppercase">
                  <AlertOctagon className="w-4 h-4 text-amber-700" />
                  <span>Diferencias Detectadas Antes de Salida ({comparison.diferencias.length})</span>
                </div>
                <div className="space-y-1">
                  {comparison.diferencias.map((dif, idx) => (
                    <div key={idx} className="text-xs text-amber-950 flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-amber-200 font-mono font-bold text-[10px] shrink-0">
                        {dif.tipo}
                      </span>
                      <span className="font-mono font-bold">{dif.folio}:</span>
                      <span>{dif.detalle}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Datos del Contenedor, Sellos, Cierre y Responsable */}
          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#004DB3] border-b border-slate-200 pb-1.5 flex items-center gap-2">
              <Truck className="w-4 h-4" />
              <span>2. Datos de Operación, Contenedor, Sellos y Responsable</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Exportadora</span><strong>{dispatch.exportadora || 'N/A'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Planta Embalaje</span><strong>{dispatch.plantName || 'N/A'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Consignatario</span><strong>{dispatch.consignatario || 'N/A'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Booking / Destino</span><strong>{dispatch.booking || '-'} · {dispatch.puertoArribo || 'N/A'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Contenedor</span><strong className="font-mono text-[#004DB3]">{dispatch.numeroContenedor || 'Pendiente'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Transporte / Patente</span><strong>{dispatch.empresaTransporte || '-'} ({dispatch.patenteCamion || '-'})</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Conductor</span><strong>{dispatch.nombreConductor || '-'} ({dispatch.rutConductor || '-'})</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Tara / Daños Patio</span><strong>{dispatch.revisionContenedor?.tara || '-'} · Daños: {dispatch.revisionContenedor?.unidadPresentaDanos ? 'SÍ' : 'NO'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Sello Tapón (Patio)</span><strong className="font-mono">{dispatch.revisionContenedor?.numeroSelloTapon || '-'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Sello SAG (Cierre)</span><strong className="font-mono text-emerald-700">{dispatch.cierrePuertas?.selloSAG || 'Pendiente'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Sello Naviera (Cierre)</span><strong className="font-mono">{dispatch.cierrePuertas?.selloNaviera || 'Pendiente'}</strong></div>
              <div><span className="text-[10px] text-slate-500 uppercase block font-bold">Guía SII / Cierre</span><strong className="font-mono">{dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || '-'} ({dispatch.cierrePuertas?.horaTermino || '-'})</strong></div>
              <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                  <UserCheck className="w-4 h-4 text-[#004DB3]" />
                  Responsable de la Operación: <strong className="text-[#004DB3]">{dispatch.responsable || currentUserName}</strong>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  Ingreso Patio: {dispatch.revisionContenedor?.horaIngreso || '-'} · Cierre: {dispatch.cierrePuertas?.horaTermino || '-'}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Detalle de Pallets Recibidos, Posición Interior y Temperatura de Pulpa */}
          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#004DB3] border-b border-slate-200 pb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Thermometer className="w-4 h-4" />
                <span>3. Detalle de Pallets Recibidos, Posición Interior y Temperatura de Pulpa</span>
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {pulpReadings.length} medición(es) de pulpa registradas
              </span>
            </h3>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-mono uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Folio</th>
                    <th className="px-3 py-2">Especie / Variedad</th>
                    <th className="px-3 py-2">Calibre / Embalaje</th>
                    <th className="px-3 py-2 text-center">Cajas</th>
                    <th className="px-3 py-2 text-center">Posición CTN</th>
                    <th className="px-3 py-2 text-center">Estado Físico</th>
                    <th className="px-3 py-2">Temp. Pulpa / Operador / Hora</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {comparison.received.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-6 text-center text-slate-400">
                        Sin pallets recibidos físicamente registrados.
                      </td>
                    </tr>
                  ) : (
                    comparison.received.map((p, idx) => (
                      <tr key={p.id || idx} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold text-slate-500">{p.slotNumber}</td>
                        <td className="px-3 py-2 font-mono font-black text-slate-900">{p.folio}</td>
                        <td className="px-3 py-2">{p.especie || '-'} · {p.variedad || '-'}</td>
                        <td className="px-3 py-2 font-mono">{p.calibre || '-'} / {p.codigoEmbalaje || p.tipoEmbalaje || '-'}</td>
                        <td className="px-3 py-2 text-center font-mono font-bold">{p.cajas || 0}</td>
                        <td className="px-3 py-2 text-center font-mono font-bold text-[#004DB3]">
                          {p.stowagePositionCode || p.posicion || 'Sin ubicar'}
                        </td>
                        <td className="px-3 py-2 text-center text-[11px] font-semibold">
                          {p.estadoFisicoPallet || 'OPTIMO'}
                        </td>
                        <td className="px-3 py-2 text-[11px]">
                          {p.temperatura !== undefined ? (
                            <span className="font-mono">
                              <strong className="text-[#004DB3]">{p.temperatura.toFixed(1)}°C</strong>
                              {p.temperaturaPulpaOperador ? ` · ${p.temperaturaPulpaOperador}` : ''}
                              {p.temperaturaPulpaFechaHora ? ` (${p.temperaturaPulpaFechaHora.replace('T', ' ').substring(0, 16)})` : ''}
                            </span>
                          ) : (
                            <span className="text-slate-400">No aplica</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. Plano de Estiba Interior del Contenedor */}
          {dispatch.stowagePlan && (
            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#004DB3] border-b border-slate-200 pb-1.5 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>4. Plano de Estiba — Interior del Contenedor</span>
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <StowagePlanRenderer
                  plan={dispatch.stowagePlan}
                  dispatch={dispatch}
                  viewMode="reporte"
                  interactive={false}
                />
              </div>
            </div>
          )}

          {/* 6. Anexo Fotográfico y Evidencias */}
          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#004DB3] border-b border-slate-200 pb-1.5 flex items-center gap-2">
              <Camera className="w-4 h-4" />
              <span>5. Evidencias Fotográficas ({photoEvidences.length})</span>
            </h3>
            {photoEvidences.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No hay fotografías adjuntas en esta operación.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {photoEvidences.map((ev, i) => (
                  <div key={i} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    <img src={ev.url} alt={ev.title} className="w-full h-32 object-cover" />
                    <div className="p-2">
                      <strong className="text-[11px] text-slate-900 block truncate">{ev.title}</strong>
                      <span className="text-[10px] text-slate-500 font-mono block truncate">{ev.subtitle}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ENVÍO WHATSAPP */}
      {activeTab === 'envio' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-[#004DB3]" />
            <span>Notificación de Reporte Final (WhatsApp)</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Destinatario</label>
                <select
                  value={selectedContactPhone}
                  onChange={e => setSelectedContactPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900"
                >
                  {contacts.map(c => (
                    <option key={c.id} value={c.numeroWhatsApp || c.telefono || ''}>
                      {c.nombre} ({c.cargo} - {c.empresa}) · {c.numeroWhatsApp || c.telefono}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Mensaje Oficial</label>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(waMessage);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="text-xs font-bold text-[#004DB3] flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <textarea
                  rows={11}
                  value={waMessage}
                  readOnly={!canEdit}
                  onChange={e => setWaMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs text-slate-800"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <button
                    type="button"
                    disabled={sendingWa}
                    onClick={handleSendWhatsApp}
                    className="flex-1 min-h-[46px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sendingWa ? 'Enviando...' : 'Registrar y Enviar WhatsApp'}</span>
                  </button>
                )}
                <a
                  href={`https://wa.me/${selectedContactPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(waMessage)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[46px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4 text-[#004DB3]" />
                  <span>Abrir WhatsApp</span>
                </a>
              </div>

              {sendSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800">
                  {sendSuccess}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase text-slate-600">
                Historial de Envíos ({dispatch.notificationsSent?.length || 0})
              </h4>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {(dispatch.notificationsSent || []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Sin notificaciones enviadas aún.</p>
                ) : (
                  (dispatch.notificationsSent || []).map((n, i) => (
                    <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                      <div>
                        <strong className="block text-slate-900">{n.destinatario || n.contactName}</strong>
                        <span className="text-[11px] font-mono text-slate-500">{n.fechaHora || n.sentAt}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        {n.estado || n.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXPEDIENTE DIGITAL (.ZIP) & AUDITORÍA */}
      {activeTab === 'expediente' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-[#004DB3]" />
                <span>Expediente Digital y Bitácora Inmutable de Auditoría</span>
              </h3>
              <p className="text-xs text-slate-500">
                Incluye historial completo de acciones, responsables, fechas y excepciones autorizadas.
              </p>
            </div>
            <button
              type="button"
              disabled={downloadingZip}
              onClick={handleDownloadZip}
              className="min-h-[44px] px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingZip ? 'Empaquetando ZIP...' : 'Descargar Expediente (.ZIP)'}</span>
            </button>
          </div>

          {dispatch.stageExceptions && dispatch.stageExceptions.length > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-1.5 text-xs">
              <strong className="text-amber-900 uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Excepciones Autorizadas en el Flujo ({dispatch.stageExceptions.length})
              </strong>
              {dispatch.stageExceptions.map((ex, i) => (
                <p key={i} className="text-amber-950">
                  <strong>{ex.stageId}</strong> · Autorizado por {ex.authorizedBy} ({ex.authorizedRole}) el{' '}
                  {ex.authorizedAt.replace('T', ' ').substring(0, 16)}: "{ex.reason}"
                </p>
              ))}
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-mono uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">Fecha y Hora</th>
                  <th className="px-3 py-2">Usuario</th>
                  <th className="px-3 py-2">Acción</th>
                  <th className="px-3 py-2">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.map((log, i) => (
                  <tr key={log.id || i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{log.timestamp}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{log.user}</td>
                    <td className="px-3 py-2 font-bold text-[#004DB3]">{log.action}</td>
                    <td className="px-3 py-2 text-slate-700">{log.details || log.newValue || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer Sticky en Zona del Pulgar (No print, >=56px) */}
      <div className="thumb-sticky-bar bg-white border-2 border-slate-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 print:hidden shadow-xs">
        <button
          type="button"
          onClick={onPrev}
          className="w-full sm:w-auto min-h-[56px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-400 text-sm font-black rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Volver a Etapa 07 Validación</span>
        </button>

        <button
          type="button"
          onClick={handleEmitAndPrint}
          className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white text-sm font-black rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <Printer className="w-5 h-5" />
          <span>Emitir Reporte Final Pre-Salida</span>
        </button>
      </div>
    </div>
  );
};
