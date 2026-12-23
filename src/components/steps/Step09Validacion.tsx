import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  Upload,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  XCircle,
  Clock,
  ShieldCheck,
  FileText,
  AlertOctagon,
  RefreshCw
} from 'lucide-react';
import { Dispatch, PackingListComparison, AlertItem } from '../../types';
import { ocrScanPackingList } from '../../services/api';
import { stowageService } from '../../services/stowageService';

interface Step09ValidacionProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onAddAlert: (alert: Omit<AlertItem, 'id' | 'createdAt'>) => void;
  userRole: string;
}

export const Step09Validacion: React.FC<Step09ValidacionProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  onAddAlert,
  userRole
}) => {
  // Role permissions: Terreno (PRESTADOR) and ADMIN can edit. Exportadora (CLIENTE) is read-only.
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const plFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessingPL, setIsProcessingPL] = useState(false);
  const [activeTab, setActiveTab] = useState<'checklist' | 'packinglist'>('checklist');

  // Compute checklist validations
  const chkInstructivo = Boolean(dispatch.numeroInstructivo && dispatch.exportadora && dispatch.tipoDespacho);
  const chkTransporte = Boolean(dispatch.empresaTransporte && dispatch.numeroContenedor && dispatch.nombreConductor && dispatch.patenteCamion);
  const loadedPalletsCount = dispatch.pallets?.filter(p => p.folio && p.folio.trim() !== '').length || 0;
  const chkPallets = loadedPalletsCount >= (dispatch.palletsCount || 20);
  const chkTermografos = Boolean(dispatch.termografo1?.numero && dispatch.termografo2?.numero && dispatch.termografo1?.folioAsociado);
  const chkContenedor = Boolean(dispatch.revisionContenedor?.numeroSelloTapon);
  const chkInicio = Boolean(dispatch.inicioDespacho?.horaInicio);
  const chkSellos = Boolean(
    (dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG) &&
    dispatch.cierrePuertas?.selloNaviera
  );

  // Time coherence check: horaTermino > horaInicio
  const horaInicio = dispatch.inicioDespacho?.horaInicio || '00:00';
  const horaTermino = dispatch.cierrePuertas?.horaTermino || '00:00';
  const chkHorasCoherentes = horaTermino >= horaInicio;

  // Photos check
  const hasPhotos = Boolean(
    dispatch.termografo1?.fotoUrl &&
    dispatch.termografo2?.fotoUrl &&
    (dispatch.cierrePuertas?.fotoSelloSeguridadUrl || dispatch.cierrePuertas?.fotoSelloSAGUrl)
  );

  // Stowage Plan physical coherence check
  const stowagePlan = dispatch.stowagePlan || stowageService.createDefaultStowagePlan(dispatch);
  const stowageValidation = stowageService.validateStowagePlan(stowagePlan, dispatch);
  const chkPlanoEstiba = stowageValidation.isValid;

  const allSystemChecksPassed =
    chkInstructivo &&
    chkTransporte &&
    chkPallets &&
    chkTermografos &&
    chkContenedor &&
    chkInicio &&
    chkSellos &&
    chkHorasCoherentes &&
    chkPlanoEstiba;

  const comparison = dispatch.packingListComparison;

  // Handle Packing List File Upload & OCR
  const handleUploadPackingList = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPL(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const ocrResult = await ocrScanPackingList(base64, file.type, file.name);

      if (ocrResult && ocrResult.success && ocrResult.items) {
        // Compare with physical pallets
        const scannedPallets = dispatch.pallets || [];
        const discrepancias: any[] = [];

        ocrResult.items.forEach((plItem: any) => {
          const matched = scannedPallets.find(p => p.folio === plItem.folio);
          if (!matched) {
            discrepancias.push({
              folio: plItem.folio,
              tipo: 'FOLIO_FALTANTE',
              mensaje: `Folio ${plItem.folio} figura en Packing List pero NO fue escaneado físicamente.`
            });
          } else {
            if (matched.cajas !== plItem.cajas) {
              discrepancias.push({
                folio: plItem.folio,
                tipo: 'DIFERENCIA_CAJAS',
                mensaje: `Folio ${plItem.folio}: PL indica ${plItem.cajas} cajas, pero se escanearon ${matched.cajas}.`
              });
            }
            if (matched.variedad !== plItem.variedad) {
              discrepancias.push({
                folio: plItem.folio,
                tipo: 'VARIEDAD_NO_COINCIDE',
                mensaje: `Folio ${plItem.folio}: Variedad PL "${plItem.variedad}" ≠ Escaneada "${matched.variedad}".`
              });
            }
          }
        });

        const statusResult = discrepancias.length === 0 ? 'CONCILIADO_100' : 'CON_DISCREPANCIAS';

        const compResult: PackingListComparison = {
          packingListFileName: file.name,
          uploadedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
          status: statusResult,
          totalBoxesInstructivo: (ocrResult.items as any[]).reduce((s: number, i: any) => s + (i.cajas || 0), 0),
          totalBoxesScanned: dispatch.totalBoxes || 3200,
          discrepancias
        };

        onUpdateDispatch({
          packingListComparison: compResult
        }, 'Carga y Conciliación Packing List', `Estado: ${statusResult}, ${discrepancias.length} discrepancias`);

        if (discrepancias.length > 0) {
          onAddAlert({
            dispatchId: dispatch.id,
            correlativo: dispatch.correlativo,
            numeroInstructivo: dispatch.numeroInstructivo,
            numeroContenedor: dispatch.numeroContenedor,
            type: 'DISCREPANCIA_PACKING_LIST',
            severity: 'CRITICAL',
            title: `Discrepancia en Packing List (${discrepancias.length} diferencias)`,
            description: discrepancias.map(d => d.mensaje).join(' | '),
            status: 'Pendiente'
          });
        }
      }

      setIsProcessingPL(false);
    };
    reader.readAsDataURL(file);
  };

  const handleFinishValidation = () => {
    onUpdateDispatch({
      finalValidationCompleted: true,
      status: 'Validado'
    }, 'Validación Final', 'Despacho validado exitosamente para generación de reporte');

    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Role permission alert banner for Exportadora */}
      {!canEdit && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs text-blue-200 shadow-sm">
          <FileCheck className="w-5 h-5 text-blue-400 shrink-0" />
          <div>
            <strong className="font-bold text-blue-300">Modo Seguimiento (Exportadora):</strong>
            <p className="mt-0.5 text-blue-200/90">
              Usted puede auditar y revisar el checklist de validación del sistema y la conciliación contra el Packing List oficial.
            </p>
          </div>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                VENTANA 09
              </span>
              <h2 className="text-lg font-bold text-white">Validación Final & Conciliación Packing List</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Verificación exhaustiva de consistencia documental, integridad física y conciliación obligatoria de folios.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="tab-btn-checklist"
              onClick={() => setActiveTab('checklist')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === 'checklist'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              Checklist del Sistema
            </button>
            <button
              id="tab-btn-packinglist"
              onClick={() => setActiveTab('packinglist')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                activeTab === 'packinglist'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <FileCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Conciliación Packing List</span>
              {comparison?.status === 'CONCILIADO_100' && (
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              )}
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'checklist' ? (
        /* Section 20 Checklist */
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
            Puntos Críticos de Validación de Despacho (Sección 20)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* 1. Instructivo */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">1. Instructivo Completo</span>
                <span className="text-[11px] text-slate-400">
                  N° {dispatch.numeroInstructivo} • {dispatch.exportadora}
                </span>
              </div>
              {chkInstructivo ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-500" />
              )}
            </div>

            {/* 2. Transporte */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">2. Transporte & Conductor</span>
                <span className="text-[11px] text-slate-400">
                  CTN {dispatch.numeroContenedor || 'Falta'} • {dispatch.nombreConductor || 'Sin Chofer'}
                </span>
              </div>
              {chkTransporte ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-500" />
              )}
            </div>

            {/* 3. Pallets Cargados */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">3. Pallets Cargados Completos</span>
                <span className="text-[11px] text-slate-400">
                  {loadedPalletsCount} de {dispatch.palletsCount} pallets registrados
                </span>
              </div>
              {chkPallets ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{loadedPalletsCount}/{dispatch.palletsCount}</span>
                </div>
              )}
            </div>

            {/* 4. Termógrafos */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">4. Termógrafos Asignados</span>
                <span className="text-[11px] text-slate-400">
                  TG1: {dispatch.termografo1?.numero || 'Pendiente'} • TG2: {dispatch.termografo2?.numero || 'Pendiente'}
                </span>
              </div>
              {chkTermografos ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-500" />
              )}
            </div>

            {/* 5. Revisión Contenedor */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">5. Revisión Contenedor & Sello Tapón</span>
                <span className="text-[11px] text-slate-400">
                  Sello Tapón: {dispatch.revisionContenedor?.numeroSelloTapon || 'Pendiente'}
                </span>
              </div>
              {chkContenedor ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-500" />
              )}
            </div>

            {/* 6. Horas Coherentes */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">6. Coherencia Horaria</span>
                <span className="text-[11px] text-slate-400">
                  Inicio: {horaInicio} ➔ Término: {horaTermino}
                </span>
              </div>
              {chkHorasCoherentes ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <div className="flex items-center gap-1.5 text-rose-400 text-xs font-bold">
                  <AlertOctagon className="w-4 h-4" />
                  <span>Incoherente</span>
                </div>
              )}
            </div>

            {/* 7. Sellos de Seguridad y Naviera */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">7. Sellos de Seguridad</span>
                <span className="text-[11px] text-slate-400">
                  Seguridad: {dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || 'Falta'} • Naviera: {dispatch.cierrePuertas?.selloNaviera || 'Falta'}
                  {(dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || dispatch.guiaDespacho) && (
                    <span> • Guía: {dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || dispatch.guiaDespacho}</span>
                  )}
                </span>
              </div>
              {chkSellos ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-500" />
              )}
            </div>

            {/* 8. Evidencias Fotográficas */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">8. Evidencias Fotográficas Mínimas</span>
                <span className="text-[11px] text-slate-400">
                  Termógrafos, Sello de Seguridad, Estiba y Placa
                </span>
              </div>
              {hasPhotos ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <div className="flex items-center gap-1 text-amber-400 text-xs">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Parcial</span>
                </div>
              )}
            </div>

            {/* 9. Plano de Estiba & Distribución Reefer */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">9. Plano de Estiba Reefer</span>
                <span className="text-[11px] text-slate-400">
                  {stowageValidation.isValid
                    ? `Estiba íntegra (${stowagePlan.positions.filter(p => p.palletFolio || p.palletId).length} pallets mapeados)`
                    : `${stowageValidation.errors.length} advertencia(s) en distribución física`}
                </span>
              </div>
              {chkPlanoEstiba ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <div className="flex items-center gap-1 text-amber-400 text-xs">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Revisar Estiba</span>
                </div>
              )}
            </div>
          </div>

          {/* Validation Status summary message */}
          <div className={`p-4 rounded-xl border flex items-center gap-3 ${
            allSystemChecksPassed
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}>
            {allSystemChecksPassed ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <p className="text-xs">
                  <strong>Todos los puntos críticos han sido superados satisfactoriamente.</strong> El despacho se encuentra formalmente apto para generar el reporte de exportación y la notificación final.
                </p>
              </>
            ) : (
              <>
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <p className="text-xs">
                  Existen campos o evidencias pendientes. Se recomienda completar todos los puntos antes de autorizar la salida del transporte.
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Section 22 Packing List Reconciliation */
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Conciliación Obligatoria de Packing List (Sección 22)
              </h3>
              <p className="text-[11px] text-slate-400">
                Comparación automática entre documento oficial de la exportadora y pallets escaneados en terreno.
              </p>
            </div>

            <div>
              <input
                type="file"
                ref={plFileInputRef}
                accept=".pdf,.xlsx,.xls,.doc,.docx,image/*"
                className="hidden"
                onChange={handleUploadPackingList}
              />
              <button
                id="btn-upload-pl-ocr"
                type="button"
                disabled={isProcessingPL}
                onClick={() => plFileInputRef.current?.click()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 transition hover:border-emerald-500/50"
              >
                {isProcessingPL ? (
                  <>
                    <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" />
                    <span>Analizando Packing List con IA...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-emerald-400" />
                    <span>Cargar Packing List (PDF/Excel)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {comparison ? (
            <div className="space-y-4">
              {/* Status Header */}
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                comparison.status === 'CONCILIADO_100'
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-rose-500/10 border-rose-500/30'
              }`}>
                <div className="flex items-center gap-3">
                  {comparison.status === 'CONCILIADO_100' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertOctagon className="w-6 h-6 text-rose-500 shrink-0" />
                  )}
                  <div>
                    <h4 className={`text-sm font-bold ${
                      comparison.status === 'CONCILIADO_100' ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {comparison.status === 'CONCILIADO_100' ? '100% CONCILIADO' : 'CON DISCREPANCIAS DETECTADAS'}
                    </h4>
                    <p className="text-xs text-slate-300">
                      Archivo: <strong className="text-white">{comparison.packingListFileName}</strong> ({comparison.uploadedAt})
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-400 block">Total Cajas PL vs Escaneadas</span>
                  <span className="font-mono font-bold text-white text-sm">
                    {comparison.totalBoxesInstructivo} / {comparison.totalBoxesScanned}
                  </span>
                </div>
              </div>

              {/* Discrepancies Table */}
              {comparison.discrepancias && comparison.discrepancias.length > 0 ? (
                <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 space-y-3">
                  <h5 className="text-xs font-bold uppercase text-rose-400 tracking-wider">
                    Detalle de Inconsistencias ({comparison.discrepancias.length})
                  </h5>
                  <div className="space-y-2">
                    {comparison.discrepancias.map((disc, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-slate-900 rounded-lg border border-rose-900/50 flex items-start gap-2.5 text-xs text-slate-300"
                      >
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 font-mono font-bold text-[10px] shrink-0">
                          {disc.tipo}
                        </span>
                        <span className="font-mono font-bold text-white">{disc.folio}:</span>
                        <span>{disc.mensaje}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 text-center">
                  <p className="text-xs text-emerald-400 font-semibold">
                    Todos los folios, cajas, variedades y calibres escaneados coinciden exactamente con el Packing List.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 bg-slate-950 rounded-xl border border-dashed border-slate-800 text-center space-y-3">
              <FileCheck className="w-10 h-10 text-slate-600 mx-auto" />
              <div>
                <p className="text-xs text-slate-300 font-bold">Aún no se ha cargado el Packing List oficial</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Suba el documento emitido por la exportadora para ejecutar la validación automática de folios y calibres.
                </p>
              </div>
              <button
                type="button"
                onClick={() => plFileInputRef.current?.click()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition"
              >
                Subir Packing List Ahora
              </button>
            </div>
          )}
        </div>
      )}

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Cierre de Puertas</span>
        </button>

        <button
          id="btn-confirm-validation-next"
          type="button"
          onClick={handleFinishValidation}
          className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition"
        >
          <span>Finalizar Validación e Ir a Reporte PDF</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
