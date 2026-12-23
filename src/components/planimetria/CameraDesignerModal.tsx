// ============================================================================
// ZAFIRO — EDITOR GRÁFICO DIRECTO 2D (FASE 2.2 — CAD & FAN GROUPS)
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import { CameraElement, ElementType, FrigoCamera, CameraFloor } from '../../types/planimetria';
import { 
  X, 
  Trash2, 
  RotateCw, 
  Copy, 
  DoorOpen, 
  Wind, 
  Box, 
  Grid, 
  Sliders, 
  CheckCircle, 
  Move,
  Undo2,
  Redo2,
  Magnet,
  Maximize2,
  ArrowRight,
  Layers,
  Group,
  Ungroup,
  ZoomIn,
  ZoomOut,
  AlertTriangle
} from 'lucide-react';

interface CameraDesignerModalProps {
  camera: FrigoCamera;
  floor: CameraFloor;
  elements: CameraElement[];
  onClose: () => void;
  onSaveLayout: (updatedElements: CameraElement[]) => void;
}

export const CameraDesignerModal: React.FC<CameraDesignerModalProps> = ({
  camera,
  floor,
  elements,
  onClose,
  onSaveLayout
}) => {
  const [layoutElements, setLayoutElements] = useState<CameraElement[]>(() => {
    const saved = localStorage.getItem('ZAFIRO_AI_DESIGN_DRAFT');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.draftElements && parsed.draftElements.length > 0) {
          return parsed.draftElements;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return JSON.parse(JSON.stringify(elements));
  });

  const [history, setHistory] = useState<CameraElement[][]>([JSON.parse(JSON.stringify(layoutElements))]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<
    'SELECT' | 'BAND' | 'AISLE' | 'DOOR' | 'FAN' | 'FAN_GROUP' | 'PILLAR' | 'OBSTACLE' | 'RESTRICTED_ZONE'
  >('SELECT');
  
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);

  // Drawing state for click-and-drag creation
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedElement = layoutElements.find(el => el.id === selectedId);

  // Push to history stack
  const pushHistory = (newElements: CameraElement[]) => {
    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push(JSON.parse(JSON.stringify(newElements)));
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
    setLayoutElements(newElements);

    // Sync with localStorage draft
    const saved = localStorage.getItem('ZAFIRO_AI_DESIGN_DRAFT');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        parsed.draftElements = newElements;
        localStorage.setItem('ZAFIRO_AI_DESIGN_DRAFT', JSON.stringify(parsed));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      setHistoryIndex(prevIdx);
      setLayoutElements(JSON.parse(JSON.stringify(history[prevIdx])));
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setLayoutElements(JSON.parse(JSON.stringify(history[nextIdx])));
    }
  };

  // Canvas Mouse Down for Drawing or Selecting
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const x = snapToGrid ? Math.round(rawX / 5) * 5 : Math.round(rawX);
    const y = snapToGrid ? Math.round(rawY / 5) * 5 : Math.round(rawY);

    if (activeTool !== 'SELECT') {
      setIsDrawing(true);
      setDrawStart({ x, y });
      setCurrentBox({ x, y, width: 8, height: 6 });
      setSelectedId(null);
    } else {
      if (e.target === e.currentTarget) {
        setSelectedId(null);
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const currentX = snapToGrid ? Math.round(rawX / 5) * 5 : Math.round(rawX);
    const currentY = snapToGrid ? Math.round(rawY / 5) * 5 : Math.round(rawY);

    const width = Math.max(5, currentX - drawStart.x);
    const height = Math.max(5, currentY - drawStart.y);

    setCurrentBox({
      x: width < 0 ? currentX : drawStart.x,
      y: height < 0 ? currentY : drawStart.y,
      width: Math.abs(width),
      height: Math.abs(height)
    });
  };

  const handleCanvasMouseUp = () => {
    if (!isDrawing || !currentBox) {
      setIsDrawing(false);
      setCurrentBox(null);
      return;
    }

    let typeMapped: ElementType = 'POSITION';
    let defaultName = 'Elemento';
    let defaultCapacity = 0;

    if (activeTool === 'BAND') {
      typeMapped = 'BAND';
      defaultName = 'Banda CAD';
      defaultCapacity = 30;
    } else if (activeTool === 'AISLE') {
      typeMapped = 'AISLE';
      defaultName = 'Pasillo Preciso';
    } else if (activeTool === 'DOOR') {
      typeMapped = 'DOOR';
      defaultName = 'Puerta 3m';
    } else if (activeTool === 'FAN' || activeTool === 'FAN_GROUP') {
      typeMapped = 'FAN';
      defaultName = activeTool === 'FAN_GROUP' ? 'Grupo Ventiladores (3)' : 'Ventilador';
    } else if (activeTool === 'PILLAR') {
      typeMapped = 'OBSTACLE';
      defaultName = 'Pilar Estructural';
    } else if (activeTool === 'OBSTACLE') {
      typeMapped = 'OBSTACLE';
      defaultName = 'Obstáculo';
    } else if (activeTool === 'RESTRICTED_ZONE') {
      typeMapped = 'BLOCKED_ZONE';
      defaultName = 'Zona Restringida';
    }

    const newEl: CameraElement = {
      id: `el-cad-${Date.now()}`,
      cameraId: camera.id,
      floorId: floor.id,
      type: typeMapped,
      code: typeMapped === 'BAND' ? `${camera.code}-B0${Math.floor(Math.random()*9+1)}` : undefined,
      name: defaultName,
      x: currentBox.x,
      y: currentBox.y,
      width: currentBox.width,
      height: currentBox.height,
      rotation: 0,
      maxCapacity: defaultCapacity,
      status: 'LIBRE',
      assignedPalletIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // If Fan Group, create 3 clustered fan elements or group property
    if (activeTool === 'FAN_GROUP') {
      newEl.name = 'Grupo de 3 Ventiladores';
    }

    pushHistory([...layoutElements, newEl]);
    setSelectedId(newEl.id);
    setIsDrawing(false);
    setCurrentBox(null);
    setActiveTool('SELECT');
  };

  const handleUpdateSelected = (fields: Partial<CameraElement>) => {
    if (!selectedId) return;
    const updated = layoutElements.map(el => el.id === selectedId ? { ...el, ...fields, updatedAt: new Date().toISOString() } : el);
    pushHistory(updated);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    const updated = layoutElements.filter(el => el.id !== selectedId);
    pushHistory(updated);
    setSelectedId(null);
  };

  const handleDuplicateSelected = () => {
    if (!selectedElement) return;
    const duplicated: CameraElement = {
      ...selectedElement,
      id: `el-dup-${Date.now()}`,
      x: Math.min(85, selectedElement.x + 4),
      y: Math.min(85, selectedElement.y + 4),
      updatedAt: new Date().toISOString()
    };
    pushHistory([...layoutElements, duplicated]);
    setSelectedId(duplicated.id);
  };

  const handleRotateSelected = () => {
    if (!selectedElement) return;
    handleUpdateSelected({ rotation: ((selectedElement.rotation || 0) + 90) % 360 });
  };

  const totalCapacity = layoutElements.filter(e => e.type === 'POSITION' || e.type === 'BAND').reduce((sum, e) => sum + (e.maxCapacity || 30), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE4ED] w-full max-w-7xl overflow-hidden flex flex-col h-[94vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B3B5C] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10">
              <Grid className="w-5 h-5 text-[#16B8B0]" />
            </div>
            <div>
              <h3 className="text-base font-bold">Editor Gráfico CAD 2D — {camera.name}</h3>
              <p className="text-xs text-slate-300 font-mono">Edición directa, grupos de ventiladores, pasillos precisos | Capacidad: {totalCapacity} Pallets</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white transition cursor-pointer"
              title="Deshacer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white transition cursor-pointer"
              title="Rehacer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSnapToGrid(!snapToGrid)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                snapToGrid ? 'bg-[#16B8B0] text-white' : 'bg-white/10 text-slate-300'
              }`}
              title="Ajuste Magnético (Snap to Grid)"
            >
              <Magnet className="w-3.5 h-3.5" />
              <span>Snap Grid</span>
            </button>

            <button
              type="button"
              onClick={() => setZoom(prev => Math.min(1.5, prev + 0.1))}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Zoom Acercar"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(prev => Math.max(0.7, prev - 0.1))}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Zoom Alejar"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSaveLayout(layoutElements)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#218653] hover:bg-[#196942] text-white text-xs font-bold transition shadow-2xs cursor-pointer ml-4"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Guardar Plano CAD</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition text-white cursor-pointer ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main 3-Panel Layout */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Panel: CAD Toolbar */}
          <div className="w-64 bg-[#F3F6FA] border-r border-[#DCE4ED] p-4 flex flex-col gap-4 overflow-y-auto shrink-0">
            <span className="text-[10px] font-mono font-bold text-[#526577] uppercase tracking-wider">Herramientas CAD 2D</span>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setActiveTool('SELECT')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'SELECT' ? 'bg-[#1765D1] text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Move className="w-4 h-4" />
                <span>Seleccionar y Mover</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('BAND')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'BAND' ? 'bg-[#218653] text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Box className="w-4 h-4 text-[#218653]" />
                <span>Dibujar Banda (Arrastrar)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('AISLE')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'AISLE' ? 'bg-slate-700 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Grid className="w-4 h-4 text-slate-500" />
                <span>Dibujar Pasillo Preciso</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('DOOR')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'DOOR' ? 'bg-blue-600 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <DoorOpen className="w-4 h-4 text-blue-600" />
                <span>Agregar Puerta (3m)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('FAN')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'FAN' ? 'bg-teal-600 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Wind className="w-4 h-4 text-teal-600" />
                <span>Ventilador Individual</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('FAN_GROUP')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'FAN_GROUP' ? 'bg-teal-700 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Wind className="w-4 h-4 text-teal-700 animate-pulse" />
                <span>Grupo de Ventiladores (3)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('PILLAR')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'PILLAR' ? 'bg-amber-600 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <Sliders className="w-4 h-4 text-amber-600" />
                <span>Agregar Pilar / Obstáculo</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('RESTRICTED_ZONE')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTool === 'RESTRICTED_ZONE' ? 'bg-rose-600 text-white' : 'bg-white text-[#172B3A] border border-[#DCE4ED] hover:bg-slate-100'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Zona Restringida</span>
              </button>
            </div>

            <div className="mt-auto pt-4 border-t border-[#DCE4ED] space-y-2">
              <span className="text-[10px] font-mono font-bold text-[#526577] uppercase tracking-wider">Acciones CAD</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRotateSelected}
                  disabled={!selectedId}
                  className="flex items-center justify-center gap-1 p-2 rounded-xl bg-white border border-[#DCE4ED] text-xs font-bold text-[#172B3A] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Girar 90°</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  disabled={!selectedId}
                  className="flex items-center justify-center gap-1 p-2 rounded-xl bg-white border border-[#DCE4ED] text-xs font-bold text-[#172B3A] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicar</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={!selectedId}
                className="w-full flex items-center justify-center gap-1 p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar Elemento</span>
              </button>
            </div>
          </div>

          {/* Center Panel: Interactive Canvas */}
          <div 
            ref={canvasRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            className="flex-1 bg-slate-100 relative overflow-auto p-6 flex items-center justify-center cursor-crosshair"
          >
            <div 
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 0.1s ease' }}
              className="relative w-[900px] h-[600px] bg-white rounded-2xl shadow-lg border-2 border-[#DCE4ED] overflow-hidden"
            >
              {/* Grid background */}
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:30px_30px]" />

              {/* Render Elements */}
              {layoutElements.map(el => {
                const isSelected = selectedId === el.id;
                let bgStyle = 'bg-white border-slate-300 text-slate-700';
                if (el.type === 'DOOR') bgStyle = 'bg-blue-50 border-blue-400 text-blue-900';
                if (el.type === 'AISLE') bgStyle = 'bg-slate-100 border-dashed border-slate-400 text-slate-500';
                if (el.type === 'BAND' || el.type === 'POSITION') bgStyle = 'bg-emerald-50 border-[#218653] text-[#218653]';
                if (el.type === 'FAN') bgStyle = 'bg-teal-50 border-teal-400 text-teal-900';
                if (el.type === 'OBSTACLE') bgStyle = 'bg-amber-50 border-amber-400 text-amber-900';
                if (el.type === 'BLOCKED_ZONE') bgStyle = 'bg-rose-50 border-rose-400 text-rose-900';

                return (
                  <div
                    key={el.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeTool === 'SELECT') setSelectedId(el.id);
                    }}
                    style={{
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.width}%`,
                      height: `${el.height}%`,
                      transform: `rotate(${el.rotation || 0}deg)`
                    }}
                    className={`absolute rounded-xl border-2 p-2 flex flex-col justify-between transition-shadow select-none ${bgStyle} ${
                      isSelected ? 'ring-4 ring-[#16B8B0]/40 border-[#16B8B0] z-20 shadow-lg' : 'z-10 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono font-bold">
                      <span className="truncate">{el.code || el.name}</span>
                      <span className="px-1 rounded bg-black/5">{el.type}</span>
                    </div>

                    <div className="text-center my-auto">
                      {el.type === 'DOOR' && <DoorOpen className="w-5 h-5 mx-auto text-blue-600" />}
                      {el.type === 'FAN' && <Wind className="w-5 h-5 mx-auto text-teal-600 animate-spin" />}
                      {el.type === 'BAND' && (
                        <div>
                          <Box className="w-4 h-4 mx-auto text-[#218653]" />
                          <span className="text-[10px] font-bold block">{el.maxCapacity} Pallets</span>
                        </div>
                      )}
                      {el.type === 'AISLE' && <span className="text-[10px] font-semibold text-slate-500">PASILLO</span>}
                      {el.type === 'OBSTACLE' && <span className="text-[10px] font-semibold text-amber-700">PILAR</span>}
                      {el.type === 'BLOCKED_ZONE' && <span className="text-[10px] font-semibold text-rose-700">ZONA RESTRINGIDA</span>}
                    </div>

                    <div className="text-[8px] font-semibold text-right uppercase">
                      X:{Math.round(el.x)} Y:{Math.round(el.y)}
                    </div>
                  </div>
                );
              })}

              {/* Drawing Preview Box */}
              {isDrawing && currentBox && (
                <div
                  style={{
                    left: `${currentBox.x}%`,
                    top: `${currentBox.y}%`,
                    width: `${currentBox.width}%`,
                    height: `${currentBox.height}%`
                  }}
                  className="absolute rounded-xl border-2 border-dashed border-[#16B8B0] bg-[#16B8B0]/20 z-30 pointer-events-none"
                />
              )}
            </div>
          </div>

          {/* Right Panel: Properties Inspector */}
          <div className="w-80 bg-white border-l border-[#DCE4ED] p-5 flex flex-col gap-4 overflow-y-auto shrink-0">
            <span className="text-[10px] font-mono font-bold text-[#526577] uppercase tracking-wider">Inspector CAD de Propiedades</span>

            {selectedElement ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Nombre / Identificador</label>
                  <input
                    type="text"
                    value={selectedElement.name || ''}
                    onChange={e => handleUpdateSelected({ name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#526577] block mb-1">Posición X (%)</label>
                    <input
                      type="number"
                      value={selectedElement.x}
                      onChange={e => handleUpdateSelected({ x: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#526577] block mb-1">Posición Y (%)</label>
                    <input
                      type="number"
                      value={selectedElement.y}
                      onChange={e => handleUpdateSelected({ y: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#526577] block mb-1">Ancho (%)</label>
                    <input
                      type="number"
                      value={selectedElement.width}
                      onChange={e => handleUpdateSelected({ width: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#526577] block mb-1">Alto (%)</label>
                    <input
                      type="number"
                      value={selectedElement.height}
                      onChange={e => handleUpdateSelected({ height: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Rotación (°)</label>
                  <input
                    type="number"
                    step={90}
                    value={selectedElement.rotation || 0}
                    onChange={e => handleUpdateSelected({ rotation: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-[#526577] my-auto">
                Seleccione un elemento en el lienzo CAD para editar sus propiedades físicas y coordenadas en metros.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
