import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Layers,
  Check,
  Plus,
  Grid,
  Info,
  ShieldCheck,
  RotateCw,
  Sliders,
  Boxes,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  ArrowLeft,
  AlignCenter,
  Trash2,
  Edit2
} from 'lucide-react';
import { StowageTemplate, ThermographPosition, FloorBoardConfiguration } from '../../types/StowageTemplate';
import { PalletType } from '../../types/PalletType';
import { StowagePosition, Dispatch, StowagePlan, StowageOrientation } from '../../types';
import { stowageConfigService } from '../../services/stowageConfigService';
import { StowagePlanRenderer } from './StowagePlanRenderer';
import { StowagePositionHelper, PalletGroupInput } from '../../services/stowagePositionHelper';

interface CreateStowageTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newTemplate: StowageTemplate) => void;
  userRole?: string;
  currentDispatch?: Dispatch;
}

interface InternalPalletGroup {
  id: string;
  name: string;
  count: number;
  width: number;  // meters (e.g. 1.00)
  length: number; // meters (e.g. 1.20)
  orientation: StowageOrientation;
  palletTypeId?: string;
}

export const CreateStowageTypeModal: React.FC<CreateStowageTypeModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  userRole = 'Operador',
  currentDispatch
}) => {
  const palletTypes = useMemo(() => {
    return stowageConfigService.getPalletTypes().filter(p => p.active);
  }, []);

  const containerTypes = useMemo(() => {
    return stowageConfigService.getContainerTypes().filter(c => c.active);
  }, []);

  // Form Basic Info
  const [name, setName] = useState('20 Pallets (1.0x1.2) + 1 Remate (0.9x1.0)');
  const [code, setCode] = useState('EST-20-1-R09');
  const [description, setDescription] = useState('Estiba combinada con 20 pallets estándar y 1 pallet de remate en puerta');
  const [selectedContainerCode, setSelectedContainerCode] = useState("40-HC-RF");

  // Groups of pallets
  const [palletGroups, setPalletGroups] = useState<InternalPalletGroup[]>([
    {
      id: 'grp-main',
      name: 'Pallets Principales',
      count: 20,
      width: 1.00,
      length: 1.20,
      orientation: 'PUNTA',
      palletTypeId: 'pt-std-120-100'
    },
    {
      id: 'grp-remate',
      name: 'Pallet de Remate',
      count: 1,
      width: 0.90,
      length: 1.00,
      orientation: 'PUNTA',
      palletTypeId: 'pt-rem-100-090'
    }
  ]);

  // Positions generated and adjusted
  const [customPositions, setCustomPositions] = useState<StowagePosition[]>([]);
  const [selectedPosCode, setSelectedPosCode] = useState<string | null>('P21');
  const [activeTab, setActiveTab] = useState<'grupos' | 'posiciones'>('grupos');

  // Thermographs & Floorboard
  const [includeFrontTg, setIncludeFrontTg] = useState(true);
  const [includeMiddleTg, setIncludeMiddleTg] = useState(true);
  const [includeDoorTg, setIncludeDoorTg] = useState(true);
  const [hasFloorBoard, setHasFloorBoard] = useState(true);

  // Error / validation
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeContainer = containerTypes.find(c => c.code === selectedContainerCode) || {
    name: "Contenedor 40' High Cube Reefer",
    usableLength: 12.03,
    usableWidth: 2.35
  };

  const containerLength = activeContainer.usableLength || 12.03;
  const containerWidth = activeContainer.usableWidth || 2.35;

  // Auto-generate positions when groups change
  const regeneratePositionsFromGroups = () => {
    const groupInputs: PalletGroupInput[] = palletGroups.map(g => ({
      id: g.id,
      name: g.name,
      quantity: g.count,
      baseWidth: g.width,
      baseLength: g.length,
      orientation: g.orientation,
      palletTypeId: g.palletTypeId
    }));

    const positions = StowagePositionHelper.generateMixedStowagePositions(
      groupInputs,
      containerWidth,
      0.02
    );
    setCustomPositions(positions);
    if (positions.length > 0 && !selectedPosCode) {
      setSelectedPosCode(positions[positions.length - 1].positionCode);
    }
  };

  useEffect(() => {
    regeneratePositionsFromGroups();
  }, [palletGroups, containerWidth]);

  // Total pallets count
  const totalPallets = useMemo(() => {
    return palletGroups.reduce((sum, g) => sum + g.count, 0);
  }, [palletGroups]);

  // Presets
  const applyPreset = (presetType: '20_STD' | '20_PLUS_1_REM' | '20_PLUS_2_EUR' | '22_STD') => {
    if (presetType === '20_STD') {
      setName('20 Pallets Estándar (1.00x1.20 m)');
      setCode('EST-20-STD');
      setDescription('20 pallets estándar en 10 filas pareadas');
      setPalletGroups([
        {
          id: 'grp-main',
          name: 'Pallets Principales',
          count: 20,
          width: 1.00,
          length: 1.20,
          orientation: 'PUNTA',
          palletTypeId: 'pt-std-120-100'
        }
      ]);
    } else if (presetType === '20_PLUS_1_REM') {
      setName('20 Pallets (1.0x1.2) + 1 Remate (0.9x1.0)');
      setCode('EST-20-1-R09');
      setDescription('Estiba combinada de 21 bultos: 20 pallets de 1.0x1.2m + 1 pallet de 0.9x1.0m');
      setPalletGroups([
        {
          id: 'grp-main',
          name: 'Pallets Principales (1.0x1.2)',
          count: 20,
          width: 1.00,
          length: 1.20,
          orientation: 'PUNTA',
          palletTypeId: 'pt-std-120-100'
        },
        {
          id: 'grp-remate',
          name: 'Pallet Remate (0.9x1.0)',
          count: 1,
          width: 0.90,
          length: 1.00,
          orientation: 'PUNTA',
          palletTypeId: 'pt-rem-100-090'
        }
      ]);
    } else if (presetType === '20_PLUS_2_EUR') {
      setName('20 Pallets (1.0x1.2) + 2 Euro (0.8x1.2)');
      setCode('EST-20-2-EUR');
      setDescription('Estiba mixta de 22 bultos con 2 pallets Euro angostos en remate');
      setPalletGroups([
        {
          id: 'grp-main',
          name: 'Pallets Principales',
          count: 20,
          width: 1.00,
          length: 1.20,
          orientation: 'PUNTA',
          palletTypeId: 'pt-std-120-100'
        },
        {
          id: 'grp-euro',
          name: 'Pallets Euro Remate',
          count: 2,
          width: 0.80,
          length: 1.20,
          orientation: 'PUNTA',
          palletTypeId: 'pt-peq-100-080'
        }
      ]);
    } else if (presetType === '22_STD') {
      setName('22 Pallets Estándar (1.00x1.20 m)');
      setCode('EST-22-STD');
      setDescription('22 pallets estándar completos');
      setPalletGroups([
        {
          id: 'grp-main',
          name: 'Pallets Principales',
          count: 22,
          width: 1.00,
          length: 1.20,
          orientation: 'PUNTA',
          palletTypeId: 'pt-std-120-100'
        }
      ]);
    }
  };

  // Add extra pallet group
  const handleAddGroup = () => {
    const nextId = `grp-${crypto.randomUUID().slice(0, 5)}`;
    setPalletGroups(prev => [
      ...prev,
      {
        id: nextId,
        name: `Grupo #${prev.length + 1} (Ajuste)`,
        count: 1,
        width: 0.90,
        length: 1.00,
        orientation: 'PUNTA',
        palletTypeId: 'pt-rem-100-090'
      }
    ]);
  };

  const handleRemoveGroup = (groupId: string) => {
    if (palletGroups.length <= 1) return;
    setPalletGroups(prev => prev.filter(g => g.id !== groupId));
  };

  const handleUpdateGroup = (groupId: string, updates: Partial<InternalPalletGroup>) => {
    setPalletGroups(prev => prev.map(g => g.id === groupId ? { ...g, ...updates } : g));
  };

  // Position-level adjustments
  const handleTogglePositionOrientation = (posCode: string) => {
    setSelectedPosCode(posCode);
    setCustomPositions(prev => {
      const idx = prev.findIndex(p => p.positionCode === posCode);
      if (idx === -1) return prev;
      const updated = [...prev];
      updated[idx] = StowagePositionHelper.toggleOrientation(updated[idx], containerWidth, containerLength);
      return updated;
    });
  };

  const handleShiftPosition = (posCode: string, alignment: 'LEFT' | 'CENTER' | 'RIGHT' | 'NUDGE_LEFT' | 'NUDGE_RIGHT') => {
    setCustomPositions(prev => {
      const idx = prev.findIndex(p => p.positionCode === posCode);
      if (idx === -1) return prev;
      const updated = [...prev];
      updated[idx] = StowagePositionHelper.shiftPallet(updated[idx], alignment, 0.05, containerWidth);
      return updated;
    });
  };

  const handleChangePositionDimensions = (posCode: string, baseW: number, baseL: number) => {
    setCustomPositions(prev => {
      const idx = prev.findIndex(p => p.positionCode === posCode);
      if (idx === -1) return prev;
      const updated = [...prev];
      updated[idx] = StowagePositionHelper.changeDimensions(updated[idx], baseW, baseL, undefined, containerWidth, containerLength);
      return updated;
    });
  };

  // Metrics
  const totalLengthOccupied = useMemo(() => {
    if (customPositions.length === 0) return 0;
    return Math.max(...customPositions.map(p => p.y + p.length));
  }, [customPositions]);

  const freeDoorSpace = Number(Math.max(0, containerLength - totalLengthOccupied).toFixed(2));
  const isLengthExceeded = totalLengthOccupied > containerLength + 0.01;

  // Selected position object
  const activeSelectedPos = useMemo(() => {
    return customPositions.find(p => p.positionCode === selectedPosCode) || customPositions[customPositions.length - 1];
  }, [customPositions, selectedPosCode]);

  // Dummy plan for renderer
  const previewDummyPlan: StowagePlan | null = useMemo(() => {
    if (customPositions.length === 0) return null;
    return {
      id: 'preview-new-template',
      dispatchId: currentDispatch?.id || 'disp-new',
      templateId: 'preview',
      name: name || 'Plano Plantilla',
      length: containerLength,
      width: containerWidth,
      templateName: name,
      containerType: activeContainer.name,
      containerLength,
      containerWidth,
      positions: customPositions,
      thermographs: [],
      cartonPisoPresente: hasFloorBoard,
      cartonPisoVerificado: true,
      orientationMode: 'MIXTO',
      status: 'CONFIGURADO',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }, [customPositions, name, activeContainer, containerLength, containerWidth, hasFloorBoard, currentDispatch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Por favor ingrese un nombre para la nueva plantilla de estiba.');
      return;
    }
    if (!code.trim()) {
      setErrorMsg('Por favor ingrese un código identificador para la estiba.');
      return;
    }
    if (isLengthExceeded) {
      setErrorMsg(`La estiba excede el largo útil del contenedor (${totalLengthOccupied.toFixed(2)}m > ${containerLength.toFixed(2)}m). Reduzca la cantidad de pallets.`);
      return;
    }

    const thermographs: ThermographPosition[] = [];
    if (includeFrontTg && customPositions.length > 0) {
      thermographs.push({
        id: `tg-${crypto.randomUUID()}`,
        positionCode: customPositions[0].positionCode,
        type: 'SENSITECH',
        description: 'Termógrafo Pared Frontal / Motor'
      });
    }
    if (includeMiddleTg && customPositions.length > 4) {
      const midIdx = Math.floor(customPositions.length / 2);
      thermographs.push({
        id: `tg-${crypto.randomUUID()}`,
        positionCode: customPositions[midIdx].positionCode,
        type: 'CONVENCIONAL',
        description: 'Termógrafo Centro de Carga'
      });
    }
    if (includeDoorTg && customPositions.length > 1) {
      const lastIdx = customPositions.length - 1;
      thermographs.push({
        id: `tg-${crypto.randomUUID()}`,
        positionCode: customPositions[lastIdx].positionCode,
        type: 'CONVENCIONAL',
        description: 'Termógrafo Puerta Trasera / Remate'
      });
    }

    const floorBoardConfiguration: FloorBoardConfiguration = {
      presente: hasFloorBoard,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm de Piso Completo',
      observacion: 'Instalación completa de piso T-bar'
    };

    const newTemplate = stowageConfigService.createStowageTemplate({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim() || `${customPositions.length} pallets mixtos en ${activeContainer.name}`,
      containerType: activeContainer.name,
      containerLength,
      containerWidth,
      palletTypes: palletGroups.map((g, idx) => ({
        id: `pt-${idx}-${crypto.randomUUID().slice(0, 4)}`,
        stowageTemplateId: '',
        palletTypeId: g.palletTypeId || 'pt-std-120-100',
        quantity: g.count,
        defaultOrientation: g.orientation
      })),
      positions: customPositions,
      thermographPositions: thermographs,
      floorBoardConfiguration,
      orientationMode: 'MIXTO',
      status: 'ACTIVA',
      createdBy: userRole,
      updatedBy: userRole
    }, userRole);

    onCreated(newTemplate);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-6xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] my-auto">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white uppercase tracking-wide">
                  Configurar Estiba con Pallets Mixtos y Desplazamiento
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ESTIBA MULTI-FORMATO
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Permite combinar diferentes tipos de pallets (ej. 20 de 1.0×1.2m + 1 de 0.9×1.0m), girar entre punta y espejo y desplazar izquierda o derecha.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center gap-3 text-rose-300 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Presets Bar */}
          <div className="p-3 bg-slate-950/70 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-300 font-mono font-bold">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Cargar Configuraciones Frecuentes:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset('20_PLUS_1_REM')}
                className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <span>★ 20 de 1.0×1.2 + 1 de 0.9×1.0 (21P)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('20_STD')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-bold transition cursor-pointer"
              >
                <span>20 Estándar (1.0×1.2)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('20_PLUS_2_EUR')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-bold transition cursor-pointer"
              >
                <span>20 Estándar + 2 Euro (22P)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('22_STD')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-bold transition cursor-pointer"
              >
                <span>22 Estándar (1.0×1.2)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Column: Form Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              
              {/* Row 1: Nombre y Código */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1.5 uppercase font-mono">
                    Nombre de la Estiba <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1.5 uppercase font-mono">
                    Código Identificador <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white uppercase font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Tabs: Grupos de Pallets vs Ajuste Individual de Posiciones */}
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('grupos')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition cursor-pointer flex items-center gap-2 ${
                    activeTab === 'grupos'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Boxes className="w-4 h-4" />
                  <span>1. Composición de Pallets ({totalPallets} Totales)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('posiciones')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition cursor-pointer flex items-center gap-2 ${
                    activeTab === 'posiciones'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                  <span>2. Giro & Desplazamiento Izq/Der ({customPositions.length} Posiciones)</span>
                </button>
              </div>

              {/* TAB 1: GRUPOS DE PALLETS */}
              {activeTab === 'grupos' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-bold font-mono">
                      Grupos de Pallets Configurados:
                    </span>
                    <button
                      type="button"
                      onClick={handleAddGroup}
                      className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar Otro Grupo</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {palletGroups.map((group, idx) => (
                      <div
                        key={group.id}
                        className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-mono font-bold flex items-center justify-center">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={group.name}
                              onChange={(e) => handleUpdateGroup(group.id, { name: e.target.value })}
                              className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-blue-500 text-xs font-bold text-white focus:outline-none px-1"
                            />
                          </div>

                          {palletGroups.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveGroup(group.id)}
                              className="text-slate-500 hover:text-rose-400 transition cursor-pointer p-1"
                              title="Eliminar grupo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                          {/* Cantidad */}
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">CANTIDAD</label>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={group.count}
                              onChange={(e) => handleUpdateGroup(group.id, { count: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-bold text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>

                          {/* Ancho */}
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">ANCHO (m)</label>
                            <input
                              type="number"
                              step={0.01}
                              min={0.5}
                              max={2.35}
                              value={group.width}
                              onChange={(e) => handleUpdateGroup(group.id, { width: parseFloat(e.target.value) || 1.00 })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-bold text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>

                          {/* Largo */}
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">LARGO (m)</label>
                            <input
                              type="number"
                              step={0.01}
                              min={0.5}
                              max={2.5}
                              value={group.length}
                              onChange={(e) => handleUpdateGroup(group.id, { length: parseFloat(e.target.value) || 1.20 })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-bold text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>

                          {/* Orientación */}
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">ORIENTACIÓN</label>
                            <button
                              type="button"
                              onClick={() => handleUpdateGroup(group.id, { orientation: group.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA' })}
                              className="w-full py-1.5 px-2 bg-slate-900 border border-slate-700 hover:border-blue-500 rounded-xl text-white font-bold text-center flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <RotateCw className="w-3 h-3 text-blue-400" />
                              <span>{group.orientation}</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-400">
                          <span className="text-slate-500">Preset Rápido:</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateGroup(group.id, { width: 1.00, length: 1.20, palletTypeId: 'pt-std-120-100' })}
                            className="text-blue-400 hover:underline"
                          >
                            1.00×1.20m (Estándar)
                          </button>
                          <span>•</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateGroup(group.id, { width: 0.90, length: 1.00, palletTypeId: 'pt-rem-100-090' })}
                            className="text-emerald-400 hover:underline font-bold"
                          >
                            0.90×1.00m (Remate)
                          </button>
                          <span>•</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateGroup(group.id, { width: 0.80, length: 1.20, palletTypeId: 'pt-peq-100-080' })}
                            className="text-amber-400 hover:underline"
                          >
                            0.80×1.20m (Euro)
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: AJUSTE INDIVIDUAL (GIRAR PUNTA/ESPEJO Y DESPLAZAR IZQ/DER) */}
              {activeTab === 'posiciones' && (
                <div className="space-y-4">
                  {/* Active Selected Position Inspector */}
                  {activeSelectedPos && (
                    <div className="p-4 bg-gradient-to-r from-blue-950/40 via-slate-950 to-slate-950 rounded-2xl border-2 border-blue-500/40 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-blue-500 text-slate-950 font-bold font-mono text-sm flex items-center justify-center">
                            {activeSelectedPos.positionCode}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-2">
                              <span>Posición Seleccionada: {activeSelectedPos.positionCode}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/20 text-blue-300 font-bold">
                                {activeSelectedPos.orientation}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 font-mono">
                              Medidas: {activeSelectedPos.width.toFixed(2)}m (Ancho) × {activeSelectedPos.length.toFixed(2)}m (Largo) • Coordenadas: X={activeSelectedPos.x.toFixed(2)}m, Y={activeSelectedPos.y.toFixed(2)}m
                            </p>
                          </div>
                        </div>

                        {/* Quick Rotate Button */}
                        <button
                          type="button"
                          onClick={() => handleTogglePositionOrientation(activeSelectedPos.positionCode)}
                          className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold font-mono flex items-center gap-2 shadow-sm transition cursor-pointer"
                        >
                          <RotateCw className="w-4 h-4 text-white" />
                          <span>Girar Punta ⇄ Espejo</span>
                        </button>
                      </div>

                      {/* Shift Controls (Left, Center, Right, Nudge) */}
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono block">
                          Desplazamiento Lateral en Manga:
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          <button
                            type="button"
                            onClick={() => handleShiftPosition(activeSelectedPos.positionCode, 'LEFT')}
                            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer text-center"
                          >
                            ← Pegar Izquierda (0.00m)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShiftPosition(activeSelectedPos.positionCode, 'CENTER')}
                            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer text-center"
                          >
                            ↔ Centrar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShiftPosition(activeSelectedPos.positionCode, 'RIGHT')}
                            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer text-center"
                          >
                            → Pegar Derecha
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShiftPosition(activeSelectedPos.positionCode, 'NUDGE_LEFT')}
                            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer text-center"
                          >
                            ◀ -5 cm
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShiftPosition(activeSelectedPos.positionCode, 'NUDGE_RIGHT')}
                            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-slate-200 rounded-xl transition cursor-pointer text-center"
                          >
                            ▶ +5 cm
                          </button>
                        </div>
                      </div>

                      {/* Quick Dimensions Switcher for Selected Position */}
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs">
                        <span className="text-[10px] font-mono text-slate-400">Cambiar Medida de este Pallet:</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleChangePositionDimensions(activeSelectedPos.positionCode, 1.00, 1.20)}
                            className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-[11px] font-mono text-slate-300"
                          >
                            1.0×1.2m
                          </button>
                          <button
                            type="button"
                            onClick={() => handleChangePositionDimensions(activeSelectedPos.positionCode, 0.90, 1.00)}
                            className="px-2 py-1 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/40 rounded-lg text-[11px] font-mono text-emerald-300 font-bold"
                          >
                            0.9×1.0m (Remate)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleChangePositionDimensions(activeSelectedPos.positionCode, 0.80, 1.20)}
                            className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-[11px] font-mono text-slate-300"
                          >
                            0.8×1.2m
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Positions Selector Chips */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono text-slate-400 block">
                      Seleccionar Pallet para Ajustar:
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
                      {customPositions.map(p => {
                        const isSelected = p.positionCode === selectedPosCode;
                        return (
                          <button
                            key={p.positionCode}
                            type="button"
                            onClick={() => setSelectedPosCode(p.positionCode)}
                            className={`px-2 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer border ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-400 shadow-xs'
                                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {p.positionCode} ({p.width.toFixed(2)}x{p.length.toFixed(2)})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Safety & Sensors Checklist */}
              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-mono block">
                  Requerimientos de Seguridad Frigorífica
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeFrontTg}
                      onChange={(e) => setIncludeFrontTg(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 bg-slate-900 border-slate-700"
                    />
                    <span>TG1: Frente Motor (P01)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeMiddleTg}
                      onChange={(e) => setIncludeMiddleTg(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 bg-slate-900 border-slate-700"
                    />
                    <span>TG2: Centro Carga</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeDoorTg}
                      onChange={(e) => setIncludeDoorTg(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 bg-slate-900 border-slate-700"
                    />
                    <span>TG3: Puerta Trasera</span>
                  </label>
                </div>
              </div>

            </div>

            {/* Right Column: Live Plan Preview & Metrics (5 cols) */}
            <div className="lg:col-span-5 space-y-4 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Proyección 2D en Vivo</span>
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-bold">
                  {customPositions.length} Pallets Calculados
                </span>
              </div>

              {/* Live Preview Container */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex-1 flex flex-col justify-center min-h-[340px]">
                {previewDummyPlan ? (
                  <StowagePlanRenderer
                    plan={previewDummyPlan}
                    dispatch={currentDispatch}
                    viewMode="terreno"
                    interactive={true}
                    selectedPositionCode={selectedPosCode}
                    onSelectPosition={(pos) => {
                      setSelectedPosCode(pos.positionCode);
                      setActiveTab('posiciones');
                    }}
                    onOrientationToggle={handleTogglePositionOrientation}
                    onMovePosition={(posCode, newX, newY) => {
                      setCustomPositions(prev => {
                        const idx = prev.findIndex(p => p.positionCode === posCode);
                        if (idx === -1) return prev;
                        const updated = [...prev];
                        updated[idx] = { ...updated[idx], x: newX, y: newY };
                        return updated;
                      });
                    }}
                  />
                ) : (
                  <div className="text-center text-slate-500 text-xs py-12">
                    Generando plano...
                  </div>
                )}
              </div>

              {/* Physical Metrics Card */}
              <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2 text-xs font-mono">
                <div className="flex justify-between items-center text-slate-400">
                  <span>Largo total ocupado:</span>
                  <strong className={isLengthExceeded ? 'text-rose-400' : 'text-slate-200'}>
                    {totalLengthOccupied.toFixed(2)} m / {containerLength.toFixed(2)} m
                  </strong>
                </div>

                <div className="flex justify-between items-center text-slate-400">
                  <span>Espacio libre remate puerta:</span>
                  <strong className={isLengthExceeded ? 'text-rose-400' : 'text-emerald-400'}>
                    {freeDoorSpace} m
                  </strong>
                </div>

                <div className="flex justify-between items-center text-slate-400">
                  <span>Composición de carga:</span>
                  <strong className="text-emerald-300">
                    {palletGroups.map(g => `${g.count}P (${g.width}x${g.length})`).join(' + ')}
                  </strong>
                </div>

                {isLengthExceeded && (
                  <div className="p-2 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-[11px]">
                    ⚠️ Capacidad excedida: El largo total supera el límite de {containerLength} m del contenedor.
                  </div>
                )}
              </div>

            </div>

          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isLengthExceeded}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:from-slate-700 disabled:to-slate-800 text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition cursor-pointer flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>Guardar y Aplicar a este Despacho</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
