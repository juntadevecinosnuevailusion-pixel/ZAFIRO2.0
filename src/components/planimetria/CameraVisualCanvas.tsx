// ============================================================================
// ZAFIRO — CAMERA VISUAL CANVAS & OPERATIONAL MAP (FASE 1.4)
// ============================================================================

import React, { useState } from 'react';
import { CameraElement, PositionStatus, ElementType } from '../../types/planimetria';
import { 
  Box, 
  Lock, 
  AlertTriangle, 
  Wrench, 
  Plus, 
  Trash2, 
  RotateCw, 
  Grid,
  DoorOpen,
  Wind,
  ShieldAlert
} from 'lucide-react';

interface CameraVisualCanvasProps {
  elements: CameraElement[];
  onUpdateElement: (element: CameraElement) => void;
  onDeleteElement: (elementId: string) => void;
  onAddElement: (element: Omit<CameraElement, 'id' | 'createdAt' | 'updatedAt'>) => void;
  isAdminMode: boolean;
  onSelectPosition?: (element: CameraElement) => void;
  selectedElementId?: string | null;
}

export const CameraVisualCanvas: React.FC<CameraVisualCanvasProps> = ({
  elements,
  onUpdateElement,
  onDeleteElement,
  onAddElement,
  isAdminMode,
  onSelectPosition,
  selectedElementId
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent, el: CameraElement) => {
    if (!isAdminMode) return;
    e.stopPropagation();
    setDraggedId(el.id);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggedId || !isAdminMode) return;
    const canvasRect = e.currentTarget.getBoundingClientRect();
    const newX = Math.max(0, Math.min(92, ((e.clientX - canvasRect.left - dragOffset.x) / canvasRect.width) * 100));
    const newY = Math.max(0, Math.min(92, ((e.clientY - canvasRect.top - dragOffset.y) / canvasRect.height) * 100));

    const el = elements.find(item => item.id === draggedId);
    if (el) {
      onUpdateElement({
        ...el,
        x: Math.round(newX),
        y: Math.round(newY),
        updatedAt: new Date().toISOString()
      });
    }
  };

  const handleMouseUp = () => {
    setDraggedId(null);
  };

  // Status color mapping strictly adhering to industrial specifications
  const getStatusColor = (status: PositionStatus, type: ElementType) => {
    if (type === 'AISLE') return 'bg-slate-100 border-dashed border-slate-300 text-slate-400';
    if (type === 'OBSTACLE') return 'bg-amber-100 border-amber-300 text-amber-800';
    if (type === 'BLOCKED_ZONE') return 'bg-rose-100 border-rose-300 text-rose-800';
    if (type === 'DOOR') return 'bg-blue-50 border-blue-300 text-blue-800';
    if (type === 'FAN') return 'bg-teal-50 border-teal-300 text-teal-800';
    if (type === 'SECTOR_LABEL') return 'bg-indigo-50 border-indigo-200 text-indigo-800 font-bold';

    switch (status) {
      case 'LIBRE':
        return 'bg-slate-50 border-[#DCE4ED] text-[#172B3A] hover:border-[#16B8B0]';
      case 'PARCIAL':
        return 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs';
      case 'COMPLETA':
        return 'bg-emerald-50 border-[#218653] text-[#218653] shadow-2xs';
      case 'BLOQUEADA':
        return 'bg-rose-50 border-[#C94343] text-[#C94343]';
      case 'MANTENIMIENTO':
        return 'bg-amber-100 border-amber-500 text-amber-900';
      default:
        return 'bg-white border-slate-200 text-slate-700';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F3F6FA] rounded-2xl border border-[#DCE4ED] overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-[#DCE4ED] shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#172B3A]">
            <Grid className="w-4 h-4 text-[#16B8B0]" />
            <span>Mapa Operativo de Ubicaciones</span>
          </div>
          <span className="text-xs px-2 py-0.5 rounded-md bg-[#EBF3FC] text-[#1765D1] font-mono">
            Zoom: {Math.round(zoom * 100)}%
          </span>
          <span className="text-xs px-2 py-0.5 rounded-md bg-[#E6F8F7] text-[#087F70] font-mono">
            {elements.length} Elementos Renderizados
          </span>
        </div>

        {/* Legend */}
        <div className="hidden md:flex items-center gap-4 text-[11px] font-semibold text-[#526577]">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-50 border border-slate-300 inline-block" /> Libre</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-50 border border-amber-300 inline-block" /> Parcial</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-500 inline-block" /> Ocupada</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-50 border border-rose-500 inline-block" /> Bloqueada</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-600 inline-block" /> Mantenimiento</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom(prev => Math.max(0.6, prev - 0.15))}
            className="px-2 py-1 bg-[#F3F6FA] hover:bg-slate-200 text-xs font-bold rounded-md border border-[#DCE4ED] text-[#172B3A] cursor-pointer"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2 py-1 bg-[#F3F6FA] hover:bg-slate-200 text-xs font-bold rounded-md border border-[#DCE4ED] text-[#172B3A] cursor-pointer"
          >
            100%
          </button>
          <button
            type="button"
            onClick={() => setZoom(prev => Math.min(1.8, prev + 0.15))}
            className="px-2 py-1 bg-[#F3F6FA] hover:bg-slate-200 text-xs font-bold rounded-md border border-[#DCE4ED] text-[#172B3A] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {/* Main Canvas Workspace */}
      <div 
        className="relative flex-1 overflow-auto p-8 bg-slate-50 min-h-[580px] select-none flex items-center justify-center"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <div 
          className="relative w-[1000px] h-[650px] bg-white rounded-2xl shadow-md border-2 border-[#DCE4ED] overflow-hidden transition-transform duration-100"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          {/* Grid Background Pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:35px_35px] opacity-70" />

          {/* Render Elements */}
          {elements.map(el => {
            const isSelected = selectedElementId === el.id;
            const colorClass = getStatusColor(el.status, el.type);

            return (
              <div
                key={el.id}
                onMouseDown={e => handleMouseDown(e, el)}
                onClick={() => !isAdminMode && onSelectPosition && onSelectPosition(el)}
                style={{
                  left: `${el.x}%`,
                  top: `${el.y}%`,
                  width: `${el.width}%`,
                  height: `${el.height}%`,
                  transform: `rotate(${el.rotation}deg)`
                }}
                className={`absolute rounded-xl border-2 transition-shadow flex flex-col justify-between p-1.5 cursor-pointer group ${colorClass} ${
                  isSelected ? 'ring-4 ring-[#16B8B0]/40 border-[#16B8B0] z-20 shadow-lg' : 'z-10'
                } ${isAdminMode ? 'cursor-move' : 'cursor-pointer hover:shadow-md'}`}
              >
                {/* Header of Element */}
                <div className="flex items-center justify-between text-[9px] font-mono font-bold leading-none">
                  <span className="truncate">{el.code || el.name}</span>
                  {el.type === 'POSITION' && (
                    <span className="px-1 py-0.2 rounded bg-black/5 text-[8px]">
                      Max: {el.maxCapacity}
                    </span>
                  )}
                </div>

                {/* Body Content */}
                <div className="flex items-center justify-center my-auto">
                  {el.type === 'POSITION' && (
                    <div className="text-center">
                      <Box className={`w-4 h-4 mx-auto mb-0.5 ${el.assignedPalletIds.length > 0 ? 'text-[#218653]' : 'text-slate-400'}`} />
                      <span className="text-[10px] font-bold block">
                        {el.assignedPalletIds.length}/{el.maxCapacity} P
                      </span>
                    </div>
                  )}
                  {el.type === 'AISLE' && (
                    <div className="text-center">
                      <span className="text-[10px] font-semibold text-slate-400 tracking-wider">PASILLO</span>
                    </div>
                  )}
                  {el.type === 'DOOR' && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-blue-800">
                      <DoorOpen className="w-3.5 h-3.5" />
                      <span>PUERTA</span>
                    </div>
                  )}
                  {el.type === 'FAN' && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-teal-800">
                      <Wind className="w-3.5 h-3.5 animate-spin" />
                      <span>EVAPORADOR</span>
                    </div>
                  )}
                  {el.type === 'OBSTACLE' && <span className="text-[10px] font-semibold text-amber-800">PILAR</span>}
                </div>

                {/* Footer status */}
                <div className="flex items-center justify-between text-[8px] leading-none">
                  <span className="font-bold uppercase truncate">{el.status}</span>
                  {isAdminMode && (
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateElement({ ...el, rotation: (el.rotation + 90) % 360 });
                        }}
                        className="p-0.5 rounded bg-white text-slate-700 shadow-2xs hover:bg-slate-100"
                        title="Rotar 90°"
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteElement(el.id);
                        }}
                        className="p-0.5 rounded bg-rose-50 text-rose-600 shadow-2xs hover:bg-rose-100"
                        title="Eliminar"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
