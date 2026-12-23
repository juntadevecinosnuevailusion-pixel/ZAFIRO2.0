// ============================================================================
// ZAFIRO — PLANIMETRY & COLD ROOM MANAGEMENT MAIN VIEW (MAPA OPERATIVO & DISEÑADOR)
// ============================================================================

import React, { useState, useEffect } from 'react';
import { 
  FrigoCamera, 
  CameraFloor, 
  CameraSector, 
  CameraElement, 
  CameraMovement 
} from '../../types/planimetria';
import { ProductivePallet } from '../../types/GestionFrio';
import { productivePalletRepository } from '../../repositories';
import { PlanimetriaService } from '../../services/planimetriaService';
import { GeneratedCameraResult } from '../../services/cameraGenerator';
import { CameraVisualCanvas } from './CameraVisualCanvas';
import { PositionDetailModal } from './PositionDetailModal';
import { CameraBuilderWizard } from './CameraBuilderWizard';
import { CameraDesignerModal } from './CameraDesignerModal';
import { ZafiroAiArchitectModal } from './ZafiroAiArchitectModal';
import { 
  Warehouse, 
  Plus, 
  Search, 
  Sliders, 
  ShieldCheck, 
  Layers, 
  TrendingUp, 
  Box, 
  Eye,
  Edit3,
  FileSpreadsheet,
  Printer,
  Grid,
  Bot,
  Sparkles
} from 'lucide-react';

interface PlanimetriaCamarasViewProps {
  cameras: FrigoCamera[];
  floors: CameraFloor[];
  sectors: CameraSector[];
  elements: CameraElement[];
  movements: CameraMovement[];
  productivePallets?: ProductivePallet[];
  onUpdateCameras: (cameras: FrigoCamera[]) => void;
  onUpdateFloors: (floors: CameraFloor[]) => void;
  onUpdateElements: (elements: CameraElement[]) => void;
  onUpdateMovements: (movements: CameraMovement[]) => void;
  activePlantName?: string;
  activePlantCode?: string;
}

export const PlanimetriaCamarasView: React.FC<PlanimetriaCamarasViewProps> = ({
  cameras,
  floors,
  sectors,
  elements,
  movements,
  productivePallets = [],
  onUpdateCameras,
  onUpdateFloors,
  onUpdateElements,
  onUpdateMovements,
  activePlantName,
  activePlantCode
}) => {
  const [pallets, setPallets] = useState<ProductivePallet[]>(productivePallets);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(cameras[0]?.id || 'cam-01');
  const [selectedFloorId, setSelectedFloorId] = useState<string>(floors[0]?.id || 'floor-01-1');
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [searchFolio, setSearchFolio] = useState<string>('');
  const [selectedElement, setSelectedElement] = useState<CameraElement | null>(null);
  const [isBuilderOpen, setIsBuilderOpen] = useState<boolean>(false);
  const [isDesignerOpen, setIsDesignerOpen] = useState<boolean>(false);
  const [isAiArchitectOpen, setIsAiArchitectOpen] = useState<boolean>(false);

  useEffect(() => {
    productivePalletRepository.getAll().then(data => {
      if (Array.isArray(data) && data.length > 0) {
        setPallets(data);
      }
    });
  }, []);

  const currentCamera = cameras.find(c => c.id === selectedCameraId) || cameras[0];
  const cameraFloors = floors.filter(f => f.cameraId === selectedCameraId);
  const currentFloorElements = elements.filter(el => el.cameraId === selectedCameraId && el.floorId === selectedFloorId);

  // Statistics calculation
  const positionElements = currentFloorElements.filter(el => el.type === 'POSITION' || el.type === 'BAND');
  const totalCapacity = positionElements.reduce((sum, p) => sum + (p.maxCapacity || 6), 0);
  const totalOccupied = positionElements.reduce((sum, p) => sum + p.assignedPalletIds.length, 0);
  const freePositions = positionElements.filter(p => p.assignedPalletIds.length === 0).length;
  const occupancyPercentage = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

  // Handle element updates
  const handleUpdateElement = (updated: CameraElement) => {
    const nextElements = elements.map(el => el.id === updated.id ? updated : el);
    onUpdateElements(nextElements);
  };

  const handleDeleteElement = (elementId: string) => {
    const nextElements = elements.filter(el => el.id !== elementId);
    onUpdateElements(nextElements);
  };

  const handleAddElement = (newEl: Omit<CameraElement, 'id' | 'createdAt' | 'updatedAt'>) => {
    const created: CameraElement = {
      ...newEl,
      id: `el-${Date.now()}`,
      cameraId: selectedCameraId,
      floorId: selectedFloorId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onUpdateElements([...elements, created]);
  };

  // Pallet Assignment & Withdrawal
  const handleAssignPallet = (positionId: string, palletId: string) => {
    const validation = PlanimetriaService.validatePalletAssignment(palletId, positionId, elements);
    if (!validation.success) {
      alert(validation.message);
      return;
    }

    const nextElements = elements.map(el => {
      if (el.id === positionId) {
        const updatedPalletIds = [...el.assignedPalletIds, palletId];
        const newStatus = updatedPalletIds.length >= el.maxCapacity ? 'COMPLETA' : 'PARCIAL';
        return { ...el, assignedPalletIds: updatedPalletIds, status: newStatus, updatedAt: new Date().toISOString() };
      }
      return el;
    });

    onUpdateElements(nextElements);

    const pallet = pallets.find(p => p.id === palletId);
    const newMovement: CameraMovement = {
      id: `mov-${Date.now()}`,
      clientId: currentCamera.clientId,
      plantId: currentCamera.plantId,
      folio: pallet?.folio || 'UNKNOWN',
      palletId,
      destPositionId: positionId,
      destCameraId: selectedCameraId,
      timestamp: new Date().toISOString(),
      user: 'Operador Frigorífico',
      movementType: 'INGRESO',
      status: 'SUCCESS'
    };
    onUpdateMovements([newMovement, ...movements]);

    const updatedPos = nextElements.find(e => e.id === positionId);
    if (updatedPos) setSelectedElement(updatedPos);
  };

  const handleWithdrawPallet = (positionId: string, palletId: string) => {
    const nextElements = elements.map(el => {
      if (el.id === positionId) {
        const updatedPalletIds = el.assignedPalletIds.filter(id => id !== palletId);
        const newStatus = updatedPalletIds.length === 0 ? 'LIBRE' : 'PARCIAL';
        return { ...el, assignedPalletIds: updatedPalletIds, status: newStatus, updatedAt: new Date().toISOString() };
      }
      return el;
    });

    onUpdateElements(nextElements);

    const pallet = pallets.find(p => p.id === palletId);
    const newMovement: CameraMovement = {
      id: `mov-${Date.now()}`,
      clientId: currentCamera.clientId,
      plantId: currentCamera.plantId,
      folio: pallet?.folio || 'UNKNOWN',
      palletId,
      sourcePositionId: positionId,
      sourceCameraId: selectedCameraId,
      timestamp: new Date().toISOString(),
      user: 'Operador Frigorífico',
      movementType: 'RETIRO',
      status: 'SUCCESS'
    };
    onUpdateMovements([newMovement, ...movements]);

    const updatedPos = nextElements.find(e => e.id === positionId);
    if (updatedPos) setSelectedElement(updatedPos);
  };

  // Search folio action
  const handleSearchFolio = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchFolio.trim()) return;

    const targetPallet = pallets.find(p => p.folio.toLowerCase().includes(searchFolio.trim().toLowerCase()));
    if (!targetPallet) {
      alert(`No se encontró ningún pallet con el folio "${searchFolio}".`);
      return;
    }

    const targetElement = elements.find(el => el.assignedPalletIds.includes(targetPallet.id));
    if (!targetElement) {
      alert(`El pallet #${targetPallet.folio} existe pero no tiene ninguna ubicación asignada en las cámaras.`);
      return;
    }

    setSelectedCameraId(targetElement.cameraId);
    setSelectedFloorId(targetElement.floorId);
    setSelectedElement(targetElement);
  };

  // Handle Camera Created from Automatic Builder
  const handleCameraCreated = (result: GeneratedCameraResult) => {
    onUpdateCameras([...cameras, result.camera]);
    onUpdateFloors([...floors, ...result.floors]);
    onUpdateElements([...elements, ...result.elements]);
    setSelectedCameraId(result.camera.id);
    const firstFloor = result.floors[0];
    if (firstFloor) setSelectedFloorId(firstFloor.id);
  };

  // Export & Print actions
  const handleExportCSV = () => {
    const csvRows = [
      ['Codigo', 'Nombre', 'Tipo', 'Capacidad', 'Ocupados', 'Estado'],
      ...positionElements.map(e => [
        e.code || '',
        e.name || '',
        e.type,
        e.maxCapacity,
        e.assignedPalletIds.length,
        e.status
      ])
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `planimetria_${currentCamera?.code || 'camara'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12 print:m-0 print:p-0">
      {/* Top Banner & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#DCE4ED] shadow-xs print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16B8B0]" />
            <span className="text-xs font-mono font-bold uppercase tracking-wide text-[#16B8B0]">
              Diseñador Gráfico 2D & Mapa Operativo
            </span>
          </div>
          <h1 className="text-xl font-black text-[#172B3A]">
            {currentCamera ? currentCamera.name : 'Gestión de Cámaras'}
          </h1>
          <p className="text-xs text-[#526577]">
            Planta Activa: <strong className="text-[#172B3A]">{activePlantName || 'Planta Curicó'} ({activePlantCode || 'PLT-1102'})</strong>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Export & Print */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3F6FA] hover:bg-slate-200 text-[#172B3A] text-xs font-bold transition cursor-pointer border border-[#DCE4ED]"
            title="Exportar planilla CSV"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#218653]" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3F6FA] hover:bg-slate-200 text-[#172B3A] text-xs font-bold transition cursor-pointer border border-[#DCE4ED]"
            title="Imprimir mapa"
          >
            <Printer className="w-4 h-4 text-[#1765D1]" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAiArchitectOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#16B8B0] to-[#1765D1] hover:opacity-90 text-white text-xs font-bold transition shadow-2xs cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            <span>ZAFIRO AI (Arquitecto)</span>
          </button>

          {/* Graphical Designer 2D */}
          <button
            type="button"
            onClick={() => setIsDesignerOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16B8B0] hover:bg-[#139a93] text-white text-xs font-bold transition shadow-2xs cursor-pointer"
          >
            <Grid className="w-4 h-4" />
            <span>Diseñador Gráfico 2D</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBuilderOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1765D1] hover:bg-[#1250a8] text-white text-xs font-bold transition shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Constructor Automático</span>
          </button>
        </div>
      </div>

      {/* Camera & Floor Selector Bar + Folio Search */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 print:hidden">
        {/* Camera Selector */}
        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] flex items-center justify-between gap-3 shadow-xs">
          <div>
            <span className="text-[10px] font-mono text-[#526577] block uppercase font-bold">Cámara Frigorífica</span>
            <select
              value={selectedCameraId}
              onChange={e => {
                setSelectedCameraId(e.target.value);
                const firstFloor = floors.find(f => f.cameraId === e.target.value);
                if (firstFloor) setSelectedFloorId(firstFloor.id);
              }}
              className="mt-1 font-bold text-sm text-[#172B3A] bg-transparent focus:outline-none cursor-pointer w-full"
            >
              {cameras.map(c => (
                <option key={c.id} value={c.id}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>
          <Warehouse className="w-8 h-8 text-[#16B8B0] shrink-0" />
        </div>

        {/* Floor Selector */}
        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] flex items-center justify-between gap-3 shadow-xs">
          <div>
            <span className="text-[10px] font-mono text-[#526577] block uppercase font-bold">Nivel / Piso Activo</span>
            <select
              value={selectedFloorId}
              onChange={e => setSelectedFloorId(e.target.value)}
              className="mt-1 font-bold text-sm text-[#172B3A] bg-transparent focus:outline-none cursor-pointer w-full"
            >
              {cameraFloors.map(f => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <Layers className="w-8 h-8 text-[#1765D1] shrink-0" />
        </div>

        {/* Folio Search Bar */}
        <form onSubmit={handleSearchFolio} className="bg-white p-3 rounded-2xl border border-[#DCE4ED] flex items-center gap-2 shadow-xs">
          <div className="flex-1">
            <span className="text-[10px] font-mono text-[#526577] block uppercase font-bold">Buscar Pallet por Folio</span>
            <input
              type="text"
              value={searchFolio}
              onChange={e => setSearchFolio(e.target.value)}
              placeholder="Ej. 004523"
              className="w-full mt-0.5 text-xs font-bold text-[#172B3A] bg-transparent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="p-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#139a93] text-white transition cursor-pointer shadow-2xs"
            title="Buscar ubicación de pallet"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:grid-cols-4">
        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#E6F8F7] text-[#16B8B0]">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-[#526577] block">Capacidad Total</span>
            <span className="text-base font-black text-[#172B3A]">{totalCapacity} Pos</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-50 text-[#218653]">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-[#526577] block">Posiciones Ocupadas</span>
            <span className="text-base font-black text-[#218653]">{positionElements.filter(p => p.status === 'COMPLETA' || p.status === 'PARCIAL').length}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-slate-100 text-slate-700">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-[#526577] block">Posiciones Libres</span>
            <span className="text-base font-black text-[#172B3A]">{freePositions}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#DCE4ED] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#EBF3FC] text-[#1765D1]">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-[#526577] block">Ocupación Relativa</span>
            <span className="text-base font-black text-[#1765D1]">{occupancyPercentage}%</span>
          </div>
        </div>
      </div>

      {/* Visual Canvas Area (Mapa Operativo) */}
      <div className="h-[650px]">
        <CameraVisualCanvas
          elements={currentFloorElements}
          onUpdateElement={handleUpdateElement}
          onDeleteElement={handleDeleteElement}
          onAddElement={handleAddElement}
          isAdminMode={isAdminMode}
          onSelectPosition={pos => setSelectedElement(pos)}
          selectedElementId={selectedElement?.id}
        />
      </div>

      {/* Position Detail Modal */}
      {selectedElement && (
        <PositionDetailModal
          position={selectedElement}
          onClose={() => setSelectedElement(null)}
          onUpdatePosition={handleUpdateElement}
          productivePallets={pallets}
          onAssignPallet={handleAssignPallet}
          onWithdrawPallet={handleWithdrawPallet}
          isAdminMode={isAdminMode}
        />
      )}

      {/* Automatic Camera Builder Wizard */}
      {isBuilderOpen && (
        <CameraBuilderWizard
          onClose={() => setIsBuilderOpen(false)}
          onCameraCreated={handleCameraCreated}
          activePlantId={'plt-curico'}
          activeClientId={'cli-01'}
        />
      )}

      {/* 2D Graphical Designer Modal */}
      {isDesignerOpen && (
        <CameraDesignerModal
          camera={currentCamera}
          floor={cameraFloors.find(f => f.id === selectedFloorId) || cameraFloors[0]}
          elements={currentFloorElements}
          onClose={() => setIsDesignerOpen(false)}
          onSaveLayout={(updatedElements) => {
            const otherElements = elements.filter(el => !(el.cameraId === selectedCameraId && el.floorId === selectedFloorId));
            onUpdateElements([...otherElements, ...updatedElements]);
            setIsDesignerOpen(false);
          }}
        />
      )}

      {/* ZAFIRO AI — Arquitecto Virtual Modal */}
      {isAiArchitectOpen && (
        <ZafiroAiArchitectModal
          onClose={() => setIsAiArchitectOpen(false)}
          onCameraCreated={handleCameraCreated}
          activePlantId={'plt-curico'}
          activeClientId={'cli-01'}
        />
      )}
    </div>
  );
};
