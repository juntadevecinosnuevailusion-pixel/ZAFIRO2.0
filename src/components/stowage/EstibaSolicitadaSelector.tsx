import React, { useState, useEffect, useMemo } from 'react';
import {
  Grid,
  CheckCircle2,
  Layers,
  ArrowRight,
  Info,
  Check,
  Eye,
  ShieldCheck,
  Plus,
  Sparkles,
  RotateCw,
  Sliders,
  Maximize2,
  ArrowLeft,
  AlignCenter
} from 'lucide-react';
import { Dispatch, StowagePlan, StowagePosition, StowageOrientation } from '../../types';
import { StowageTemplate } from '../../types/StowageTemplate';
import { stowageConfigService } from '../../services/stowageConfigService';
import { StowagePlanRenderer } from './StowagePlanRenderer';
import { CreateStowageTypeModal } from './CreateStowageTypeModal';
import { StowagePositionHelper } from '../../services/stowagePositionHelper';

interface EstibaSolicitadaSelectorProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  userRole?: string;
  title?: string;
  subtitle?: string;
  badgeText?: string;
  showCreationButton?: boolean;
}

export const EstibaSolicitadaSelector: React.FC<EstibaSolicitadaSelectorProps> = ({
  dispatch,
  onUpdateDispatch,
  userRole = 'CLIENTE',
  title = 'PLANTILLA DE ESTIBA OFICIAL',
  subtitle = 'Seleccione la configuración de estiba que rige el instructivo o cree un nuevo tipo de estiba autorizado.',
  badgeText = 'ESTIBA OFICIAL',
  showCreationButton = true
}) => {
  const [availableTemplates, setAvailableTemplates] = useState<StowageTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [previewPlan, setPreviewPlan] = useState<StowagePlan | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);

  // Direct position-level adjustment in terrain mode
  const [selectedPositionCode, setSelectedPositionCode] = useState<string | null>(null);
  const [showAdjustToolbar, setShowAdjustToolbar] = useState<boolean>(true);

  const containerWidth = previewPlan?.usableWidth || previewPlan?.width || 2.35;
  const containerLength = previewPlan?.usableLength || previewPlan?.length || 12.03;

  const loadTemplates = () => {
    const tmpls = stowageConfigService.getStowageTemplates().filter(t => t.status === 'ACTIVA');
    setAvailableTemplates(tmpls);

    // If dispatch already has an active stowagePlan, use it
    if (dispatch.stowagePlan && dispatch.stowagePlan.positions?.length > 0) {
      setPreviewPlan(dispatch.stowagePlan);
      if (dispatch.stowageTemplateId) {
        setSelectedTemplateId(dispatch.stowageTemplateId);
      }
      setSelectedPositionCode(prev => prev || dispatch.stowagePlan?.positions?.[0]?.positionCode || null);
    } else if (dispatch.stowageTemplateId) {
      setSelectedTemplateId(dispatch.stowageTemplateId);
      const found = tmpls.find(t => t.id === dispatch.stowageTemplateId);
      if (found) {
        const plan = stowageConfigService.createStowagePlanFromTemplate(dispatch, found, userRole);
        setPreviewPlan(plan);
        setSelectedPositionCode(prev => prev || plan.positions[0]?.positionCode || null);
      }
    } else if (tmpls.length > 0) {
      setSelectedTemplateId(tmpls[0].id);
      const plan = stowageConfigService.createStowagePlanFromTemplate(dispatch, tmpls[0], userRole);
      setPreviewPlan(plan);
      setSelectedPositionCode(prev => prev || plan.positions[0]?.positionCode || null);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, [dispatch.id, dispatch.stowageTemplateId]);

  const handleSelectTemplate = (template: StowageTemplate) => {
    setSelectedTemplateId(template.id);
    const newPlan = stowageConfigService.createStowagePlanFromTemplate(dispatch, template, userRole);
    setPreviewPlan(newPlan);
    setSelectedPositionCode(newPlan.positions[0]?.positionCode || null);

    onUpdateDispatch(
      {
        stowageTemplateId: template.id,
        stowagePlan: newPlan,
        palletsCount: template.positions?.length || dispatch.palletsCount || 20
      },
      'SELECCION_ESTIBA_TERRENO',
      `Configurada plantilla de estiba "${template.name}" (${template.positions?.length || 20} posiciones)`
    );
  };

  const handleTemplateCreated = (newTemplate: StowageTemplate) => {
    setLastCreatedId(newTemplate.id);
    const tmpls = stowageConfigService.getStowageTemplates().filter(t => t.status === 'ACTIVA');
    setAvailableTemplates(tmpls);
    handleSelectTemplate(newTemplate);
  };

  // Direct adjustments on active plan (stable in place - no jumping or rearming)
  const handleToggleOrientation = (posCode: string) => {
    setSelectedPositionCode(posCode);
    if (!previewPlan) return;
    const currentPositions = previewPlan.positions || [];
    const idx = currentPositions.findIndex(p => p.positionCode === posCode);
    if (idx === -1) return;

    const updatedPos = StowagePositionHelper.toggleOrientation(currentPositions[idx], containerWidth, containerLength);
    const updatedPositions = [...currentPositions];
    updatedPositions[idx] = updatedPos;

    const updatedPlan: StowagePlan = {
      ...previewPlan,
      positions: updatedPositions,
      updatedAt: new Date().toISOString()
    };

    setPreviewPlan(updatedPlan);
    onUpdateDispatch(
      { stowagePlan: updatedPlan },
      'GIRAR_PALLET_ESTIBA',
      `Posición ${posCode} girada a ${updatedPos.orientation} (${updatedPos.width}m x ${updatedPos.length}m)`
    );
  };

  const handleShiftPosition = (posCode: string, alignment: 'LEFT' | 'CENTER' | 'RIGHT' | 'NUDGE_LEFT' | 'NUDGE_RIGHT') => {
    if (!previewPlan) return;
    const currentPositions = previewPlan.positions || [];
    const idx = currentPositions.findIndex(p => p.positionCode === posCode);
    if (idx === -1) return;

    const updatedPos = StowagePositionHelper.shiftPallet(currentPositions[idx], alignment, 0.05, containerWidth);
    const updatedPositions = [...currentPositions];
    updatedPositions[idx] = updatedPos;

    const updatedPlan: StowagePlan = {
      ...previewPlan,
      positions: updatedPositions,
      updatedAt: new Date().toISOString()
    };

    setPreviewPlan(updatedPlan);
    onUpdateDispatch(
      { stowagePlan: updatedPlan },
      'DESPLAZAR_PALLET_ESTIBA',
      `Posición ${posCode} desplazada (${alignment}) a X=${updatedPos.x}m`
    );
  };

  const handleChangeDimensions = (posCode: string, newW: number, newL: number) => {
    if (!previewPlan) return;
    const currentPositions = previewPlan.positions || [];
    const idx = currentPositions.findIndex(p => p.positionCode === posCode);
    if (idx === -1) return;

    const updatedPos = StowagePositionHelper.changeDimensions(currentPositions[idx], newW, newL, undefined, containerWidth, containerLength);
    const updatedPositions = [...currentPositions];
    updatedPositions[idx] = updatedPos;

    const updatedPlan: StowagePlan = {
      ...previewPlan,
      positions: updatedPositions,
      updatedAt: new Date().toISOString()
    };

    setPreviewPlan(updatedPlan);
    onUpdateDispatch(
      { stowagePlan: updatedPlan },
      'CAMBIO_MEDIDAS_PALLET',
      `Posición ${posCode} modificada a dimensiones ${newW}m x ${newL}m`
    );
  };

  const currentTemplate = availableTemplates.find(t => t.id === selectedTemplateId) || availableTemplates[0];

  // Active selected position object
  const activePositionObj = useMemo(() => {
    if (!previewPlan?.positions || previewPlan.positions.length === 0) return null;
    return previewPlan.positions.find(p => p.positionCode === selectedPositionCode) || previewPlan.positions[previewPlan.positions.length - 1];
  }, [previewPlan, selectedPositionCode]);

  return (
    <div className="space-y-4" id="module-estiba-selector-oficial">
      
      {/* Header Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
              <Grid className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white uppercase tracking-wide">
                  {title}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {badgeText}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {showCreationButton && (
              <button
                type="button"
                id="btn-crear-nuevo-tipo-estiba"
                onClick={() => setIsCreateModalOpen(true)}
                className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-950/40 flex items-center gap-1.5 cursor-pointer transition transform hover:-translate-y-0.5"
              >
                <Plus className="w-4 h-4 text-emerald-200" />
                <span>Crear Nuevo Tipo de Estiba</span>
              </button>
            )}

            <div className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-300">
              Estiba Activa: <strong className="text-emerald-400">{currentTemplate?.name || 'Estándar'}</strong>
            </div>
          </div>
        </div>

        <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400">
          <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong>Estiba Multi-Formato & Ajuste Físico:</strong> Puedes seleccionar una plantilla oficial predefinida, crear una nueva combinación (ej. 20 pallets de 1.0×1.2m + 1 pallet de 0.9×1.0m) o ajustar individualmente cada pallet en el plano interactivo.
          </div>
        </div>
      </div>

      {/* Grid: Templates Selection & Live Visual Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left: Template Cards (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Plantillas de Estiba Disponibles</span>
            </h4>
            <span className="text-[11px] text-slate-500 font-mono">
              {availableTemplates.length} configuradas
            </span>
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {availableTemplates.map(tmpl => {
              const isSelected = tmpl.id === selectedTemplateId;
              const puntaCount = (tmpl.positions || []).filter(p => p.orientation === 'PUNTA').length;
              const espejoCount = (tmpl.positions || []).filter(p => p.orientation === 'ESPEJO').length;
              const isNewlyCreated = tmpl.id === lastCreatedId;

              // Check if mixed pallet sizes exist
              const sizes = Array.from(new Set((tmpl.positions || []).map(p => `${p.width.toFixed(2)}x${p.length.toFixed(2)}`)));
              const isMixedFormat = sizes.length > 1;

              return (
                <div
                  key={tmpl.id}
                  onClick={() => handleSelectTemplate(tmpl)}
                  className={`p-3.5 rounded-2xl border transition cursor-pointer text-left ${
                    isSelected
                      ? 'bg-blue-950/40 border-blue-500 shadow-md shadow-blue-950/40'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono text-blue-400 font-bold bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                          {tmpl.code}
                        </span>
                        <strong className="text-xs text-white truncate">{tmpl.name}</strong>
                        {isMixedFormat && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            PALLETS MIXTOS
                          </span>
                        )}
                        {isNewlyCreated && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            NUEVA
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {tmpl.description || `${tmpl.positions?.length || 20} pallets en contenedor reefer`}
                      </p>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-blue-500 border-blue-500 text-slate-950' : 'border-slate-700 bg-slate-950'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <div className="flex items-center gap-2.5">
                      <span>Total: <strong className="text-white">{tmpl.positions?.length || 0}P</strong></span>
                      <span>•</span>
                      <span className="text-blue-400">Punta: {puntaCount}</span>
                      <span>•</span>
                      <span className="text-amber-400">Espejo: {espejoCount}</span>
                    </div>

                    <span className="text-[10px] text-slate-500 truncate max-w-[100px]">
                      {tmpl.containerType || "40' HC"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Action to Create */}
          {showCreationButton && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-700 hover:border-emerald-500/60 text-slate-400 hover:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer bg-slate-950/40 hover:bg-slate-950"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>+ Crear Nueva Estiba con Pallets Mixtos</span>
            </button>
          )}
        </div>

        {/* Right: Plano Preview & Interactive Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-400" />
              <span>Plano Oficial Proyectado (Interactivo)</span>
            </h4>
            <span className="text-xs text-slate-400 font-mono">
              Contenedor: <strong className="text-slate-200">40' High Cube Reefer (12.03m x 2.35m)</strong>
            </span>
          </div>

          {/* Interactive 2D Canvas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl">
            {previewPlan ? (
              <StowagePlanRenderer
                plan={previewPlan}
                dispatch={dispatch}
                viewMode="terreno"
                interactive={true}
                selectedPositionCode={selectedPositionCode}
                onSelectPosition={(pos) => setSelectedPositionCode(pos.positionCode)}
                onOrientationToggle={handleToggleOrientation}
                onMovePosition={(posCode, newX, newY) => {
                  const currentPositions = previewPlan.positions || [];
                  const idx = currentPositions.findIndex(p => p.positionCode === posCode);
                  if (idx === -1) return;
                  const updatedPositions = [...currentPositions];
                  updatedPositions[idx] = { ...updatedPositions[idx], x: newX, y: newY };
                  const updatedPlan = { ...previewPlan, positions: updatedPositions, updatedAt: new Date().toISOString() };
                  setPreviewPlan(updatedPlan);
                  onUpdateDispatch({ stowagePlan: updatedPlan });
                }}
              />
            ) : (
              <div className="p-12 text-center text-slate-500 text-xs font-mono">
                Cargando plano de estiba...
              </div>
            )}
          </div>

          {/* Contextual Toolbar: Girar y Desplazar en Terreno */}
          {activePositionObj && (
            <div className="p-4 bg-slate-950 border border-blue-500/30 rounded-2xl space-y-3 shadow-lg">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-500 text-slate-950 font-bold font-mono text-sm flex items-center justify-center">
                    {activePositionObj.positionCode}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">Pallet {activePositionObj.positionCode}</span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300">
                        {activePositionObj.orientation}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Dimensiones: <strong className="text-slate-200">{activePositionObj.width.toFixed(2)}m (Ancho) × {activePositionObj.length.toFixed(2)}m (Largo)</strong> • Coordenadas: X={activePositionObj.x.toFixed(2)}m, Y={activePositionObj.y.toFixed(2)}m
                    </p>
                  </div>
                </div>

                {/* Girar Punta/Espejo Button */}
                <button
                  type="button"
                  onClick={() => handleToggleOrientation(activePositionObj.positionCode)}
                  className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold font-mono flex items-center gap-2 shadow-sm transition cursor-pointer"
                  title="Girar pallet entre Punta y Espejo"
                >
                  <RotateCw className="w-4 h-4 text-white" />
                  <span>Girar Punta ⇄ Espejo</span>
                </button>
              </div>

              {/* Lateral Shift Controls (Izquierda / Centro / Derecha / Nudge) */}
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                  Desplazar Lateralmente:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleShiftPosition(activePositionObj.positionCode, 'LEFT')}
                    className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer"
                    title="Pegar pallet a la pared izquierda (0.00m)"
                  >
                    ← Izquierda
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftPosition(activePositionObj.positionCode, 'CENTER')}
                    className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer"
                    title="Centrar pallet respecto a la manga del contenedor"
                  >
                    ↔ Centrar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftPosition(activePositionObj.positionCode, 'RIGHT')}
                    className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer"
                    title="Pegar pallet a la pared derecha"
                  >
                    → Derecha
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftPosition(activePositionObj.positionCode, 'NUDGE_LEFT')}
                    className="px-2 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer"
                    title="Desplazar 5cm a la izquierda"
                  >
                    ◀ -5cm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftPosition(activePositionObj.positionCode, 'NUDGE_RIGHT')}
                    className="px-2 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer"
                    title="Desplazar 5cm a la derecha"
                  >
                    ▶ +5cm
                  </button>
                </div>
              </div>

              {/* Quick Dimension Change */}
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400">
                  Formato de Pallet en Posición:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 1.00, 1.20)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 rounded-lg transition"
                  >
                    1.00×1.20 m (Estándar)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 0.90, 1.00)}
                    className="px-2.5 py-1 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/40 text-xs font-mono text-emerald-300 font-bold rounded-lg transition"
                  >
                    0.90×1.00 m (Remate)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 0.80, 1.20)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 rounded-lg transition"
                  >
                    0.80×1.20 m (Euro)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal to Create New Stowage Type */}
      <CreateStowageTypeModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleTemplateCreated}
        userRole={userRole}
        currentDispatch={dispatch}
      />
    </div>
  );
};
