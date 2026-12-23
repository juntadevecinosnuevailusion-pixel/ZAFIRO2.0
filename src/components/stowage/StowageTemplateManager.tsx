import React, { useState, useEffect, useMemo } from 'react';
import { StowageTemplate, StowageTemplatePalletType, ThermographPosition, FloorBoardConfiguration } from '../../types/StowageTemplate';
import { PalletType } from '../../types/PalletType';
import { StowagePosition, StowagePlan } from '../../types';
import { stowageConfigService, StowageValidationIssue } from '../../services/stowageConfigService';
import { StowagePlanRenderer } from './StowagePlanRenderer';
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Copy,
  CheckCircle,
  AlertTriangle,
  RotateCw,
  Boxes,
  Save,
  X,
  Radio,
  Sparkles,
  Info,
  Sliders,
  Trash2,
  ArrowUpDown,
  Move,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Magnet,
  Wand2
} from 'lucide-react';

interface StowageTemplateManagerProps {
  currentUser?: string;
  onTemplatesChanged?: () => void;
}

export const StowageTemplateManager: React.FC<StowageTemplateManagerProps> = ({
  currentUser = 'Administrador',
  onTemplatesChanged
}) => {
  const [templates, setTemplates] = useState<StowageTemplate[]>([]);
  const [palletTypes, setPalletTypes] = useState<PalletType[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVA' | 'BORRADOR'>('ALL');

  // Editor Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<StowageTemplate | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formContainerType, setFormContainerType] = useState("40' High Cube Reefer");
  const [formContainerLength, setFormContainerLength] = useState(12.03);
  const [formContainerWidth, setFormContainerWidth] = useState(2.35);
  const [formOrientationMode, setFormOrientationMode] = useState<'SOLO_PUNTA' | 'SOLO_ESPEJO' | 'MIXTO'>('MIXTO');
  const [formStatus, setFormStatus] = useState<'ACTIVA' | 'BORRADOR' | 'INACTIVA'>('ACTIVA');

  // Composition & Positions
  const [selectedPalletTypeId, setSelectedPalletTypeId] = useState<string>('');
  const [positions, setPositions] = useState<StowagePosition[]>([]);
  const [thermographPositions, setThermographPositions] = useState<ThermographPosition[]>([]);
  const [floorBoardConfig, setFloorBoardConfig] = useState<FloorBoardConfiguration>({
    presente: true,
    verificado: true,
    tipoCarton: 'Cartón Kraft Corrugado 3mm de Piso Completo',
    observacion: 'Instalación completa de piso T-bar'
  });

  const [incrementVersionOnSave, setIncrementVersionOnSave] = useState(false);
  const [selectedPosCode, setSelectedPosCode] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<StowageValidationIssue[]>([]);

  const loadData = () => {
    const tmpls = stowageConfigService.getStowageTemplates();
    const pts = stowageConfigService.getPalletTypes().filter(p => p.active);
    setTemplates(tmpls);
    setPalletTypes(pts);
    if (pts.length > 0 && !selectedPalletTypeId) {
      setSelectedPalletTypeId(pts[0].id);
    }
    if (onTemplatesChanged) onTemplatesChanged();
  };

  useEffect(() => {
    loadData();
  }, []);

  // Run validation whenever positions or container dimensions change
  useEffect(() => {
    if (isEditorOpen) {
      const issues = stowageConfigService.validateTemplatePhysicalLayout({
        containerLength: formContainerLength,
        containerWidth: formContainerWidth,
        positions,
        palletTypes: []
      });
      setValidationIssues(issues);
    }
  }, [positions, formContainerLength, formContainerWidth, isEditorOpen]);

  // Open Create Modal
  const handleOpenCreate = () => {
    const defaultPt = palletTypes[0] || { id: 'pt-std-120-100', length: 1.20, width: 1.00 };
    setEditingTemplate(null);
    setFormName('');
    setFormCode('');
    setFormDescription('');
    setFormContainerType("40' High Cube Reefer");
    setFormContainerLength(12.03);
    setFormContainerWidth(2.35);
    setFormOrientationMode('MIXTO');
    setFormStatus('ACTIVA');
    setIncrementVersionOnSave(false);

    // Initial 20 positions with exact physical coordinates and zero overlap
    const initialPositions: StowagePosition[] = [];
    const pW = defaultPt.width || 1.00;
    const pL = defaultPt.length || 1.20;
    let curY = 0.02;

    for (let i = 1; i <= 20; i += 2) {
      const row = Math.floor((i - 1) / 2) + 1;
      const code1 = `P${i < 10 ? '0' : ''}${i}`;
      const code2 = `P${i + 1 < 10 ? '0' : ''}${i + 1}`;

      initialPositions.push({
        id: `pos-${crypto.randomUUID()}`,
        positionCode: code1,
        palletTypeId: defaultPt.id,
        row,
        column: 1,
        x: 0.00,
        y: Number(curY.toFixed(3)),
        width: pW,
        length: pL,
        orientation: 'PUNTA',
        status: 'VACIA'
      });

      initialPositions.push({
        id: `pos-${crypto.randomUUID()}`,
        positionCode: code2,
        palletTypeId: defaultPt.id,
        row,
        column: 2,
        x: Number(Math.max(0, 2.35 - pW).toFixed(3)),
        y: Number(curY.toFixed(3)),
        width: pW,
        length: pL,
        orientation: 'PUNTA',
        status: 'VACIA'
      });

      curY = Number((curY + pL).toFixed(3));
    }

    setPositions(initialPositions);
    setThermographPositions([
      { id: 'tg-1', positionCode: 'P01', type: 'SENSITECH', description: 'Termógrafo Sensitech Frente Motor' },
      { id: 'tg-2', positionCode: 'P20', type: 'CONVENCIONAL', description: 'Termógrafo Convencional Puerta' }
    ]);
    setFloorBoardConfig({
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm',
      observacion: 'Sellado de piso T-bar'
    });
    setSelectedPosCode(null);
    setIsEditorOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (tmpl: StowageTemplate) => {
    setEditingTemplate(tmpl);
    setFormName(tmpl.name);
    setFormCode(tmpl.code);
    setFormDescription(tmpl.description || '');
    setFormContainerType(tmpl.containerType || "40' High Cube Reefer");
    setFormContainerLength(tmpl.containerLength || 12.03);
    setFormContainerWidth(tmpl.containerWidth || 2.35);
    setFormOrientationMode(tmpl.orientationMode || 'MIXTO');
    setFormStatus(tmpl.status || 'ACTIVA');
    setPositions(JSON.parse(JSON.stringify(tmpl.positions || [])));
    setThermographPositions(JSON.parse(JSON.stringify(tmpl.thermographPositions || [])));
    setFloorBoardConfig(tmpl.floorBoardConfiguration ? JSON.parse(JSON.stringify(tmpl.floorBoardConfiguration)) : {
      presente: true,
      verificado: true,
      tipoCarton: 'Cartón Kraft Corrugado 3mm'
    });
    setIncrementVersionOnSave(tmpl.status === 'ACTIVA');
    setSelectedPosCode(null);
    setIsEditorOpen(true);
  };

  // Duplicate
  const handleDuplicate = (id: string) => {
    stowageConfigService.duplicateStowageTemplate(id, currentUser);
    loadData();
  };

  // Toggle Orientation for a single position with real physical calculation
  const handleToggleOrientation = (posCode: string) => {
    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode === posCode) {
          const newOrientation = p.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA';
          return stowageConfigService.setOrientation(
            p,
            newOrientation,
            palletTypes,
            formContainerWidth,
            formContainerLength,
            prev
          );
        }
        return p;
      })
    );
  };

  // Change Pallet Type for a position
  const handleChangePalletType = (posCode: string, palletTypeId: string) => {
    const pt = palletTypes.find(t => t.id === palletTypeId);
    if (!pt) return;

    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode === posCode) {
          const isPunta = p.orientation === 'PUNTA';
          const newWidth = isPunta ? pt.width : pt.length;
          const newLength = isPunta ? pt.length : pt.width;
          let newX = p.x;
          if (newX + newWidth > formContainerWidth) {
            newX = Number(Math.max(0, formContainerWidth - newWidth).toFixed(3));
          }
          return {
            ...p,
            palletTypeId,
            width: newWidth,
            length: newLength,
            x: newX
          };
        }
        return p;
      })
    );
  };

  // Add Position without artificial overlap
  const handleAddPosition = () => {
    const nextSlot = positions.length + 1;
    const code = `P${nextSlot < 10 ? '0' : ''}${nextSlot}`;
    const row = Math.floor((nextSlot - 1) / 2) + 1;
    const col = ((nextSlot - 1) % 2) + 1;
    const pt = palletTypes.find(t => t.id === selectedPalletTypeId) || palletTypes[0];
    const pW = pt?.width || 1.00;
    const pL = pt?.length || 1.20;

    const newX = col === 1 ? 0.00 : Number(Math.max(0, formContainerWidth - pW).toFixed(3));
    const maxY = positions.length > 0 ? Math.max(...positions.map(p => p.y + p.length)) : 0.02;
    const newY = col === 1 ? maxY : (positions[positions.length - 1]?.y ?? maxY);

    const newPos: StowagePosition = {
      id: `pos-${crypto.randomUUID()}`,
      positionCode: code,
      palletTypeId: pt?.id || 'pt-std-120-100',
      row,
      column: col,
      x: Number(newX.toFixed(3)),
      y: Number(newY.toFixed(3)),
      width: Number(pW.toFixed(3)),
      length: Number(pL.toFixed(3)),
      orientation: 'PUNTA',
      status: 'VACIA'
    };

    setPositions(prev => [...prev, newPos]);
    setSelectedPosCode(code);
  };

  // Move Pallet by Free-Drag (direct coordinates from StowagePlanRenderer)
  const handleMovePosition = (posCode: string, newX: number, newY: number) => {
    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode !== posCode) return p;
        return {
          ...p,
          x: Number(newX.toFixed(3)),
          y: Number(newY.toFixed(3)),
          updatedAt: new Date().toISOString()
        };
      })
    );
    setSelectedPosCode(posCode);
  };

  // Move Pallet Directional (D-Pad UP, DOWN, LEFT, RIGHT)
  const handleMoveDirectional = (direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT', step: number = 0.05) => {
    if (!selectedPosCode) return;
    const res = stowageConfigService.movePalletDirectional(
      selectedPosCode,
      direction,
      step,
      positions,
      formContainerWidth,
      formContainerLength
    );
    setPositions(res.updatedPositions);
  };

  // Snap Pallet to Container Walls
  const handleSnapToWall = (wall: 'LEFT' | 'RIGHT' | 'TOP_MOTOR' | 'BOTTOM_DOOR') => {
    if (!selectedPosCode) return;
    const pos = positions.find(p => p.positionCode === selectedPosCode);
    if (!pos) return;
    const updated = stowageConfigService.stickToWall(pos, wall, formContainerWidth, formContainerLength);
    setPositions(prev => prev.map(p => (p.positionCode === selectedPosCode ? updated : p)));
  };

  // Join Pallet to Neighbor with Zero Gap
  const handleSnapToNeighbor = (direction: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
    if (!selectedPosCode) return;
    const pos = positions.find(p => p.positionCode === selectedPosCode);
    if (!pos) return;
    const res = stowageConfigService.joinToNeighbor(pos, positions, direction, 0);
    if (res) {
      setPositions(prev => prev.map(p => (p.positionCode === selectedPosCode ? res.updatedPos : p)));
    }
  };

  // Manual Coordinate Input
  const handleCoordinateChange = (axis: 'x' | 'y', value: number) => {
    if (!selectedPosCode || isNaN(value)) return;
    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode !== selectedPosCode) return p;
        const maxX = Math.max(0, formContainerWidth - p.width);
        const maxY = Math.max(0, formContainerLength - p.length);
        const clampedVal = axis === 'x' ? Math.max(0, Math.min(maxX, value)) : Math.max(0, Math.min(maxY, value));
        return {
          ...p,
          [axis]: Number(clampedVal.toFixed(3)),
          updatedAt: new Date().toISOString()
        };
      })
    );
  };

  // Physical Layout Actions: Puntas Separadas / Espejos Juntos
  const handleArrangePuntasSeparadasEspejosJuntos = () => {
    const arranged = stowageConfigService.arrangePuntasSeparadasEspejosJuntos(
      positions,
      formContainerWidth,
      formContainerLength
    );
    setPositions(arranged);
  };

  // Resolve Overlaps with Zero Gap
  const handleResolveOverlaps = () => {
    const resolved = stowageConfigService.resolveOverlaps(
      positions,
      formContainerWidth,
      formContainerLength
    );
    setPositions(resolved);
  };

  // Remove Position
  const handleRemovePosition = (posCode: string) => {
    setPositions(prev => prev.filter(p => p.positionCode !== posCode));
  };

  // Save Template
  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) {
      alert('Nombre y Código son requeridos.');
      return;
    }
    if (positions.length === 0) {
      alert('Debe incluir al menos 1 posición en la plantilla.');
      return;
    }

    // Tally pallet types composition
    const countsMap = new Map<string, number>();
    positions.forEach(p => {
      const id = p.palletTypeId || 'default';
      countsMap.set(id, (countsMap.get(id) || 0) + 1);
    });

    const palletTypesComposition: StowageTemplatePalletType[] = [];
    let seq = 1;
    countsMap.forEach((qty, ptId) => {
      palletTypesComposition.push({
        id: `tpt-${crypto.randomUUID()}`,
        stowageTemplateId: editingTemplate?.id || '',
        palletTypeId: ptId,
        quantity: qty,
        defaultOrientation: 'PUNTA',
        sequence: seq++
      });
    });

    if (editingTemplate) {
      stowageConfigService.updateStowageTemplate(
        editingTemplate.id,
        {
          name: formName.trim(),
          code: formCode.trim().toUpperCase(),
          description: formDescription.trim(),
          containerType: formContainerType,
          containerLength: formContainerLength,
          containerWidth: formContainerWidth,
          orientationMode: formOrientationMode,
          status: formStatus,
          palletTypes: palletTypesComposition,
          positions,
          thermographPositions,
          floorBoardConfiguration: floorBoardConfig
        },
        incrementVersionOnSave,
        currentUser
      );
    } else {
      stowageConfigService.createStowageTemplate(
        {
          name: formName.trim(),
          code: formCode.trim().toUpperCase(),
          description: formDescription.trim(),
          containerType: formContainerType,
          containerLength: formContainerLength,
          containerWidth: formContainerWidth,
          orientationMode: formOrientationMode,
          status: formStatus,
          palletTypes: palletTypesComposition,
          positions,
          thermographPositions,
          floorBoardConfiguration: floorBoardConfig,
          createdBy: currentUser,
          updatedBy: currentUser
        },
        currentUser
      );
    }

    setIsEditorOpen(false);
    loadData();
  };

  // Synthetic preview plan for StowagePlanRenderer in the designer
  const previewPlan: StowagePlan = useMemo(() => {
    return {
      id: 'preview-plan',
      dispatchId: 'preview',
      name: formName || 'Vista Previa de Estiba',
      containerType: formContainerType,
      usableLength: formContainerLength,
      usableWidth: formContainerWidth,
      length: formContainerLength,
      width: formContainerWidth,
      stowageTolerance: 0.005,
      orientationMode: formOrientationMode,
      status: 'CONFIGURADO',
      positions,
      thermographs: thermographPositions.map(tg => ({
        id: tg.id,
        type: tg.type,
        code: 'CONFIGURADO',
        positionCode: tg.positionCode
      })),
      cartonPisoPresente: floorBoardConfig.presente,
      cartonPisoVerificado: floorBoardConfig.verificado,
      cartonPisoObservacion: floorBoardConfig.observacion,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }, [formName, formContainerType, formContainerLength, formContainerWidth, formOrientationMode, positions, thermographPositions, floorBoardConfig]);

  const filteredTemplates = templates.filter(t => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    return t.status === statusFilter;
  });

  return (
    <div id="stowage-template-manager" className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#A8B5C4] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Tipos de Estiba Configurables
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#004DB3] border border-blue-200 text-xs font-mono font-bold">
              {templates.length} plantillas
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Defina patrones reutilizables de distribución física, combinación de pallets (PUNTA/ESPEJO), sensores y cartón de piso.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#004DB3] text-white font-bold text-xs hover:bg-[#003B8A] transition-colors shadow-2xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Plantilla de Estiba</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-3 rounded-xl border border-[#A8B5C4]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar plantilla por código, nombre o descripción..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                statusFilter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ACTIVA')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                statusFilter === 'ACTIVA' ? 'bg-white text-emerald-800 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Activas
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('BORRADOR')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                statusFilter === 'BORRADOR' ? 'bg-white text-amber-800 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Borradores
            </button>
          </div>
        </div>
      </div>

      {/* Templates List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredTemplates.map(tmpl => {
          const totalPositions = (tmpl.positions || []).length;
          const puntaCount = (tmpl.positions || []).filter(p => p.orientation === 'PUNTA').length;
          const espejoCount = (tmpl.positions || []).filter(p => p.orientation === 'ESPEJO').length;

          return (
            <div
              key={tmpl.id}
              className="bg-white rounded-xl border border-[#A8B5C4] shadow-2xs hover:border-[#004DB3] transition-all p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300">
                      {tmpl.code}
                    </span>
                    <span className="font-mono text-[11px] font-extrabold px-1.5 py-0.2 rounded bg-blue-50 text-[#004DB3] border border-blue-200">
                      v{tmpl.version}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        tmpl.status === 'ACTIVA'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {tmpl.status}
                    </span>
                  </div>

                  <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                    {totalPositions} Pallets
                  </span>
                </div>

                <h3 className="font-bold text-sm text-slate-900 mt-2 tracking-tight">
                  {tmpl.name}
                </h3>
                {tmpl.description && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {tmpl.description}
                  </p>
                )}

                {/* Specs Box */}
                <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Contenedor:</span>
                    <span className="font-semibold text-slate-800">{tmpl.containerType}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Distribución:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {puntaCount} Punta • {espejoCount} Espejo
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Cartón de Piso:</span>
                    <span className={`font-semibold ${tmpl.floorBoardConfiguration?.presente ? 'text-amber-700' : 'text-slate-400'}`}>
                      {tmpl.floorBoardConfiguration?.presente ? 'Sí (Configurado)' : 'No'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleDuplicate(tmpl.id)}
                  title="Duplicar plantilla"
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(tmpl)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#004DB3] text-white text-xs font-bold hover:bg-[#003B8A] transition-colors shadow-2xs"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Diseñar / Editar</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* FULL SCREEN / LARGE MODAL FOR VISUAL DESIGNER */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#A8B5C4] shadow-2xl max-w-6xl w-full max-h-[95vh] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="bg-slate-100 border-b border-[#A8B5C4] px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#004DB3]" />
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                    {editingTemplate ? `Editar Plantilla: ${editingTemplate.name}` : 'Diseñador de Tipo de Estiba'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Configure las dimensiones físicas, posiciones reales y orientación de carga en el contenedor reefer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Split into Form Controls & Live Visual Preview */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-y-auto">
              {/* Left Column: Form & Position Controls (5 cols) */}
              <div className="lg:col-span-5 space-y-4">
                {/* 1. Basic Metadata */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#004DB3]" />
                    <span>Identificación de la Estiba</span>
                  </h4>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        Nombre Plantilla *
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="Ej: 20 Pallets Estándar"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        Código *
                      </label>
                      <input
                        type="text"
                        required
                        value={formCode}
                        onChange={e => setFormCode(e.target.value.toUpperCase())}
                        placeholder="EST-20-STD"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        Tipo de Contenedor
                      </label>
                      <input
                        type="text"
                        value={formContainerType}
                        onChange={e => setFormContainerType(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        Estado
                      </label>
                      <select
                        value={formStatus}
                        onChange={e => setFormStatus(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="ACTIVA">ACTIVA</option>
                        <option value="BORRADOR">BORRADOR</option>
                        <option value="INACTIVA">INACTIVA</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Descripción
                    </label>
                    <textarea
                      rows={2}
                      value={formDescription}
                      onChange={e => setFormDescription(e.target.value)}
                      placeholder="Observaciones de estiba para el personal de terreno..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* 2. Physical Container Dimensions */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Dimensiones Contenedor (m)
                    </h4>
                    <span className="text-[10px] text-slate-500 font-mono">Norma ISO Reefer</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-600 font-mono">Largo Útil (m)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formContainerLength}
                        onChange={e => setFormContainerLength(parseFloat(e.target.value) || 12.03)}
                        className="w-full px-2 py-1 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-600 font-mono">Ancho Útil (m)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formContainerWidth}
                        onChange={e => setFormContainerWidth(parseFloat(e.target.value) || 2.35)}
                        className="w-full px-2 py-1 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Carton de Piso & Termografos */}
                <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span className="text-xs font-bold text-amber-900">Cartón de Piso T-Bar</span>
                    </div>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={floorBoardConfig.presente}
                        onChange={e =>
                          setFloorBoardConfig(prev => ({
                            ...prev,
                            presente: e.target.checked
                          }))
                        }
                        className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="text-xs font-bold text-amber-900">Requerido</span>
                    </label>
                  </div>

                  {floorBoardConfig.presente && (
                    <input
                      type="text"
                      placeholder="Tipo de Cartón (ej: Kraft Corrugado 3mm)"
                      value={floorBoardConfig.tipoCarton || ''}
                      onChange={e =>
                        setFloorBoardConfig(prev => ({
                          ...prev,
                          tipoCarton: e.target.value
                        }))
                      }
                      className="w-full px-2.5 py-1 text-xs bg-white border border-amber-200 rounded-lg text-slate-800"
                    />
                  )}
                </div>

                {/* 4. Selected Pallet Physical Inspector */}
                {selectedPosCode && (() => {
                  const selectedPos = positions.find(p => p.positionCode === selectedPosCode);
                  if (!selectedPos) return null;
                  const maxX = Number(Math.max(0, formContainerWidth - selectedPos.width).toFixed(3));
                  const maxY = Number(Math.max(0, formContainerLength - selectedPos.length).toFixed(3));

                  return (
                    <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Move className="w-4 h-4 text-[#004DB3]" />
                          <span className="text-xs font-black text-slate-900 font-mono">
                            Posición {selectedPos.positionCode}
                          </span>
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                            selectedPos.orientation === 'PUNTA' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {selectedPos.orientation} ({selectedPos.width.toFixed(2)}×{selectedPos.length.toFixed(2)}m)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleOrientation(selectedPos.positionCode)}
                          className="px-2 py-0.5 rounded bg-white border border-blue-300 text-[#004DB3] text-[10px] font-bold hover:bg-blue-100 flex items-center gap-1"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>Rotar 90°</span>
                        </button>
                      </div>

                      {/* Coordenadas X e Y directas */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white p-2 rounded-lg border border-slate-200">
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Coord. X (Ancho: 0 a {maxX.toFixed(2)}m)
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={maxX}
                              value={selectedPos.x}
                              onChange={e => handleCoordinateChange('x', parseFloat(e.target.value))}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                            />
                            <span className="text-[10px] text-slate-400 font-mono">m</span>
                          </div>
                        </div>

                        <div className="bg-white p-2 rounded-lg border border-slate-200">
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Coord. Y (Largo: 0 a {maxY.toFixed(2)}m)
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={maxY}
                              value={selectedPos.y}
                              onChange={e => handleCoordinateChange('y', parseFloat(e.target.value))}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                            />
                            <span className="text-[10px] text-slate-400 font-mono">m</span>
                          </div>
                        </div>
                      </div>

                      {/* D-Pad de Movimiento Físico */}
                      <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Desplazamiento Preciso (Paso ±0.05m)
                        </span>
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveDirectional('LEFT', 0.05)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-blue-100 text-slate-800 hover:text-blue-900 rounded font-bold text-xs flex items-center gap-1 border border-slate-300"
                            title="Mover Izquierda"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Izq</span>
                          </button>

                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveDirectional('UP', 0.05)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-blue-100 text-slate-800 hover:text-blue-900 rounded font-bold text-xs flex items-center justify-center gap-1 border border-slate-300"
                              title="Mover Arriba (hacia el Motor)"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                              <span>Arriba</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveDirectional('DOWN', 0.05)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-blue-100 text-slate-800 hover:text-blue-900 rounded font-bold text-xs flex items-center justify-center gap-1 border border-slate-300"
                              title="Mover Abajo (hacia la Puerta)"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                              <span>Abajo</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleMoveDirectional('RIGHT', 0.05)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-blue-100 text-slate-800 hover:text-blue-900 rounded font-bold text-xs flex items-center gap-1 border border-slate-300"
                            title="Mover Derecha"
                          >
                            <span>Der</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Botones de Pared y Snap */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Pegar a Paredes del Contenedor
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSnapToWall('LEFT')}
                            className="px-2 py-1 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-300 rounded text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <Magnet className="w-3 h-3 text-emerald-600" />
                            <span>Pared Izq (0.00m)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToWall('RIGHT')}
                            className="px-2 py-1 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-300 rounded text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <Magnet className="w-3 h-3 text-emerald-600" />
                            <span>Pared Der ({maxX.toFixed(2)}m)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToWall('TOP_MOTOR')}
                            className="px-2 py-1 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-300 rounded text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <Magnet className="w-3 h-3 text-emerald-600" />
                            <span>Frente Motor (0.00m)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToWall('BOTTOM_DOOR')}
                            className="px-2 py-1 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-300 rounded text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <Magnet className="w-3 h-3 text-emerald-600" />
                            <span>Puertas ({maxY.toFixed(2)}m)</span>
                          </button>
                        </div>
                      </div>

                      {/* Juntar con Pallet Vecino (GAP = 0) */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Juntar con Pallet Vecino (Gap = 0)
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          <button
                            type="button"
                            onClick={() => handleSnapToNeighbor('LEFT')}
                            className="px-1.5 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-300 rounded text-[10px] font-bold flex items-center justify-center gap-0.5"
                            title="Pegar al pallet de la izquierda"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            <span>Izq</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToNeighbor('RIGHT')}
                            className="px-1.5 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-300 rounded text-[10px] font-bold flex items-center justify-center gap-0.5"
                            title="Pegar al pallet de la derecha"
                          >
                            <span>Der</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToNeighbor('UP')}
                            className="px-1.5 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-300 rounded text-[10px] font-bold flex items-center justify-center gap-0.5"
                            title="Pegar al pallet de arriba"
                          >
                            <ArrowUp className="w-3 h-3" />
                            <span>Arr</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSnapToNeighbor('DOWN')}
                            className="px-1.5 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-300 rounded text-[10px] font-bold flex items-center justify-center gap-0.5"
                            title="Pegar al pallet de abajo"
                          >
                            <ArrowDown className="w-3 h-3" />
                            <span>Aba</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 5. Herramientas Físicas Globales */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-900 block">
                    Reglas Físicas de Distribución
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleArrangePuntasSeparadasEspejosJuntos}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer text-center"
                      title="Puntas separadas a paredes laterales con canal central, Espejos juntos gap = 0"
                    >
                      <Sliders className="w-3.5 h-3.5 shrink-0" />
                      <span>Puntas Separadas / Espejos Juntos</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResolveOverlaps}
                      className="px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer text-center"
                      title="Eliminar superposiciones respetando el espacio útil con gap = 0"
                    >
                      <Wand2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Resolver Solapamientos (Gap 0)</span>
                    </button>
                  </div>
                </div>

                {/* 6. Positions Quick List & Orientation Toggles */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Boxes className="w-4 h-4 text-[#004DB3]" />
                      <span className="text-xs font-bold text-slate-900">
                        Posiciones ({positions.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddPosition}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#004DB3] text-white text-[11px] font-bold hover:bg-[#003B8A]"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Agregar Posición</span>
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                    {positions.map(pos => {
                      const pt = palletTypes.find(t => t.id === pos.palletTypeId);
                      const isSelected = pos.positionCode === selectedPosCode;
                      return (
                        <div
                          key={pos.positionCode}
                          onClick={() => setSelectedPosCode(pos.positionCode)}
                          className={`flex items-center justify-between p-1.5 border rounded-lg text-xs cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-slate-900 w-8">
                              {pos.positionCode}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleOrientation(pos.positionCode);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 ${
                                pos.orientation === 'PUNTA'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <RotateCw className="w-2.5 h-2.5" />
                              <span>{pos.orientation}</span>
                            </button>
                            <span className="text-[11px] text-slate-500 font-mono">
                              X:{pos.x.toFixed(2)}m Y:{pos.y.toFixed(2)}m
                            </span>
                          </div>

                          <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                            <select
                              value={pos.palletTypeId}
                              onChange={e => handleChangePalletType(pos.positionCode, e.target.value)}
                              className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1 py-0.5 max-w-[110px] truncate"
                            >
                              {palletTypes.map(t => (
                                <option key={t.id} value={t.id}>
                                  {t.code} ({t.length}×{t.width}m)
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => handleRemovePosition(pos.positionCode)}
                              className="text-slate-400 hover:text-rose-600 p-1"
                              title="Eliminar posición"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Validation Alerts */}
                {validationIssues.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Alertas Físicas de Estiba ({validationIssues.length})</span>
                    </div>
                    <ul className="text-[11px] text-amber-800 space-y-0.5 list-disc pl-4">
                      {validationIssues.map((issue, idx) => (
                        <li key={idx}>{issue.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Right Column: Visual Interactive Live Preview using StowagePlanRenderer (7 cols) */}
              <div className="lg:col-span-7 flex flex-col items-center justify-start bg-slate-100/70 p-4 rounded-xl border border-slate-200">
                <div className="w-full flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-slate-900 uppercase tracking-tight flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#004DB3]" />
                    <span>Plano Real en Contenedor (Arrastre libre y Snapping a Paredes)</span>
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Haga click para seleccionar, arrastre o use los controles de movimiento
                  </span>
                </div>

                <div className="w-full flex justify-center">
                  <StowagePlanRenderer
                    plan={previewPlan}
                    selectedPositionCode={selectedPosCode}
                    onSelectPosition={pos => setSelectedPosCode(pos.positionCode)}
                    onOrientationToggle={handleToggleOrientation}
                    onMovePosition={handleMovePosition}
                    viewMode="editor"
                    interactive={true}
                    showSummaryBar={false}
                    showLegend={true}
                    className="w-full shadow-md"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-100 border-t border-[#A8B5C4] px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                {editingTemplate && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incrementVersionOnSave}
                      onChange={e => setIncrementVersionOnSave(e.target.checked)}
                      className="rounded border-slate-300 text-[#004DB3] focus:ring-[#004DB3]"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      Guardar como Nueva Versión (v{(editingTemplate.version || 1) + 1})
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#004DB3] text-white text-xs font-bold hover:bg-[#003B8A] transition-colors shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingTemplate ? 'Guardar Plantilla' : 'Crear Plantilla'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
