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
  title = 'Plantillas de estiba',
  subtitle = 'Seleccione la configuración de estiba que rige el instructivo o cree un nuevo tipo de estiba autorizado.',
  badgeText = 'Estiba configurada',
  showCreationButton = true
}) => {
  const [availableTemplates, setAvailableTemplates] = useState<StowageTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [previewPlan, setPreviewPlan] = useState<StowagePlan | null>(null);

  // Direct position-level adjustment in terrain mode
  const [selectedPositionCode, setSelectedPositionCode] = useState<string | null>(null);
  const [showAdjustToolbar, setShowAdjustToolbar] = useState<boolean>(true);
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  const containerWidth = previewPlan?.usableWidth || previewPlan?.width || 2.35;
  const containerLength = previewPlan?.usableLength || previewPlan?.length || 12.03;

  const loadTemplates = () => {
    const allTmpls = stowageConfigService.getStowageTemplates().filter(t => t.status === 'ACTIVA');
    // Filter designs available for this specific dispatch
    const filtered = allTmpls.filter(t => {
      if (t.clientId && dispatch.clientId && t.clientId !== dispatch.clientId) return false;
      if (t.exporterId && dispatch.exporterId && t.exporterId !== dispatch.exporterId) return false;
      if (t.plantId && dispatch.plantId && t.plantId !== dispatch.plantId) return false;
      return true;
    });
    const tmpls = filtered.length > 0 ? filtered : allTmpls;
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
      const found = tmpls.find(t => t.id === dispatch.stowageTemplateId) || allTmpls.find(t => t.id === dispatch.stowageTemplateId);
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
      <div className="bg-white border border-[#DCE4ED] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF3FC] border border-[#1765D1]/30 text-[#1765D1] flex items-center justify-center shrink-0">
              <Grid className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[#172B3A] tracking-wide">
                  {title}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30">
                  {badgeText}
                </span>
              </div>
              <p className="text-xs text-[#526577] mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="px-3 py-1.5 bg-[#F8FAFC] border border-[#DCE4ED] rounded-xl text-xs font-mono text-[#526577]">
              Estiba Activa: <strong className="text-[#16B8B0] font-bold">{currentTemplate?.name || 'Estándar'}</strong>
            </div>
          </div>
        </div>

        <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#DCE4ED] flex items-start gap-2.5 text-xs text-[#526577]">
          <Info className="w-4 h-4 text-[#1765D1] shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong className="text-[#172B3A]">Estiba Multi-Formato & Ajuste Físico:</strong> Puede seleccionar una plantilla predefinida, crear una nueva combinación autorizada o ajustar individualmente cada pallet en el plano interactivo.
          </div>
        </div>
      </div>

      {/* Grid: Templates Selection & Live Visual Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left: Template Cards (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#172B3A] uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#1765D1]" />
              <span>Plantillas de Estiba Disponibles</span>
            </h4>
            <span className="text-[11px] text-[#526577] font-mono">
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
                      ? 'bg-[#F0F7FF] border-2 border-[#1765D1] shadow-xs'
                      : 'bg-white border-[#DCE4ED] hover:border-[#1765D1]/50 hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono text-[#1765D1] font-bold bg-[#EBF3FC] px-1.5 py-0.5 rounded border border-[#1765D1]/30">
                          {tmpl.code}
                        </span>
                        <strong className="text-xs text-[#172B3A] break-words flex-wrap">{tmpl.name}</strong>
                        {isMixedFormat && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#FFF7ED] text-[#D88722] border border-[#D88722]/30">
                            PALLETS MIXTOS
                          </span>
                        )}
                        {isNewlyCreated && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#EBF8F2] text-[#218653] border border-[#218653]/30">
                            NUEVA
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#526577] mt-1 break-words">
                        {tmpl.description || `${tmpl.positions?.length || 20} pallets en contenedor reefer`}
                      </p>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#1765D1] border-[#1765D1] text-white' : 'border-[#DCE4ED] bg-[#F8FAFC]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[#DCE4ED] flex items-center justify-between text-[11px] font-mono text-[#526577]">
                    <div className="flex items-center gap-2.5">
                      <span>Total: <strong className="text-[#172B3A]">{tmpl.positions?.length || 0}P</strong></span>
                      <span>•</span>
                      <span className="text-[#1765D1]">Punta: {puntaCount}</span>
                      <span>•</span>
                      <span className="text-[#D88722]">Espejo: {espejoCount}</span>
                    </div>

                    <span className="text-[10px] text-[#526577] truncate max-w-[100px]">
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
              className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#DCE4ED] hover:border-[#218653] text-[#526577] hover:text-[#218653] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer bg-white hover:bg-[#F8FAFC]"
            >
              <Plus className="w-4 h-4 text-[#218653]" />
              <span>+ Crear Nueva Estiba con Pallets Mixtos</span>
            </button>
          )}
        </div>

        {/* Right: Plano Preview & Interactive Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-xs font-bold text-[#172B3A] uppercase tracking-wider font-mono flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#1765D1]" />
              <span>Vista previa del plano</span>
            </h4>
            <span className="text-xs text-[#526577] font-mono">
              Contenedor: <strong className="text-[#172B3A]">40' High Cube Reefer (12.03m x 2.35m)</strong>
            </span>
          </div>

          {/* Interactive 2D Canvas */}
          <div className="bg-white border border-[#DCE4ED] rounded-2xl p-4 shadow-xs">
            {previewPlan ? (
              <StowagePlanRenderer
                plan={previewPlan}
                dispatch={dispatch}
                viewMode="terreno"
                interactive={true}
                selectedPositionCode={selectedPositionCode}
                onSelectPosition={(pos) => setSelectedPositionCode(pos.positionCode)}
                onOrientationToggle={handleToggleOrientation}
                onChangeDimensions={handleChangeDimensions}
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
              <div className="p-12 text-center text-[#526577] text-xs font-mono">
                Cargando plano de estiba...
              </div>
            )}
          </div>

          {/* Contextual Toolbar: Girar y Desplazar en Terreno */}
          {activePositionObj && (
            <div className="p-4 bg-white border border-[#DCE4ED] rounded-2xl space-y-3 shadow-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#1765D1] text-white font-bold font-mono text-sm flex items-center justify-center">
                    {activePositionObj.positionCode}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#172B3A]">Pallet {activePositionObj.positionCode}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30">
                        {activePositionObj.orientation}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#526577] font-mono mt-0.5">
                      Dimensiones: <strong className="text-[#172B3A]">{activePositionObj.width.toFixed(2)}m (Ancho) × {activePositionObj.length.toFixed(2)}m (Largo)</strong> • Coordenadas: X={activePositionObj.x.toFixed(2)}m, Y={activePositionObj.y.toFixed(2)}m
                    </p>
                  </div>
                </div>

                {/* Girar Punta/Espejo Button */}
                <button
                  type="button"
                  onClick={() => handleToggleOrientation(activePositionObj.positionCode)}
                  className="px-3.5 py-2 bg-[#1765D1] hover:bg-[#124EA6] text-white rounded-xl text-xs font-bold font-mono flex items-center gap-2 shadow-xs transition cursor-pointer"
                  title="Girar pallet entre Punta y Espejo"
                >
                  <RotateCw className="w-4 h-4 text-white" />
                  <span>Girar Punta ⇄ Espejo</span>
                </button>
              </div>

              {/* Quick Dimension Change */}
              <div className="pt-2 border-t border-[#DCE4ED] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-[#526577] font-medium">
                  Formato de Pallet en Posición:
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 1.00, 1.20)}
                    className="px-2.5 py-1 bg-[#F8FAFC] hover:bg-[#EBF3FC] border border-[#DCE4ED] text-xs font-mono text-[#172B3A] rounded-lg transition"
                  >
                    1.00×1.20 m (Estándar)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 0.90, 1.00)}
                    className="px-2.5 py-1 bg-[#E6F8F7] hover:bg-[#c9f1ee] border border-[#16B8B0]/50 text-xs font-mono text-[#16B8B0] font-bold rounded-lg transition"
                  >
                    0.90×1.00 m (Remate)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeDimensions(activePositionObj.positionCode, 0.80, 1.20)}
                    className="px-2.5 py-1 bg-[#F8FAFC] hover:bg-[#EBF3FC] border border-[#DCE4ED] text-xs font-mono text-[#172B3A] rounded-lg transition"
                  >
                    0.80×1.20 m (Euro)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
