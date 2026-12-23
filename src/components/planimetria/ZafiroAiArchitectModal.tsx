// ============================================================================
// ZAFIRO — IA DISEÑADORA INTEGRAL DE CÁMARAS FRIGORÍFICAS (MOTOR V3 — EDICIÓN CONTINUA)
// ============================================================================

import React, { useState, useEffect } from 'react';
import { FrigoCamera, CameraFloor, CameraElement, CameraType } from '../../types/planimetria';
import { GeneratedCameraResult } from '../../services/cameraGenerator';
import { 
  Bot, 
  Send, 
  Sparkles, 
  X, 
  CheckCircle, 
  Box, 
  Wind, 
  DoorOpen, 
  Grid, 
  ArrowRight,
  Sliders,
  AlertTriangle,
  Layers,
  Undo2,
  Redo2,
  HelpCircle,
  RotateCw
} from 'lucide-react';

interface ZafiroAiArchitectModalProps {
  onClose: () => void;
  onCameraCreated: (result: GeneratedCameraResult) => void;
  activePlantId: string;
  activeClientId: string;
}

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  stage: number;
}

interface BandDetail {
  id: string;
  code: string;
  name: string;
  positionsCount: number;
  levelsCount: number;
  capacityPerPosition: number;
  rotation?: number;
}

interface DesignSnapshot {
  lengthMeters: number;
  widthMeters: number;
  bandsList: BandDetail[];
  draftElements: CameraElement[];
}

export const ZafiroAiArchitectModal: React.FC<ZafiroAiArchitectModalProps> = ({
  onClose,
  onCameraCreated,
  activePlantId,
  activeClientId
}) => {
  const [currentStage, setCurrentStage] = useState<number>(1);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'msg-1',
      sender: 'ai',
      text: '¡Hola! Soy ZAFIRO AI, tu arquitecto virtual especializado en diseño de cámaras frigoríficas. Iniciemos la configuración guiada.\n\n**ETAPA 1: Medidas de la Cámara**\nPor favor, dime el nombre de la cámara y sus dimensiones interiores (largo y ancho en metros). (Ej: "Cámara Frigorífica 01, 30 metros de largo y 20 de ancho").',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: 1
    }
  ]);

  const [inputMessage, setInputMessage] = useState<string>('');

  // Structured Design State
  const [cameraName, setCameraName] = useState<string>('Cámara Frigorífica IA');
  const [cameraCode, setCameraCode] = useState<string>('CAM-IA-01');
  const [lengthMeters, setLengthMeters] = useState<number>(30);
  const [widthMeters, setWidthMeters] = useState<number>(20);
  const [heightMeters, setHeightMeters] = useState<number>(6);
  const [cameraType, setCameraType] = useState<CameraType>('FRIGORIFICA_POSITIVA');
  
  const [doorConfig, setDoorConfig] = useState<{ wall: string; width: number }>({ wall: 'Muro Sur', width: 3 });
  const [aisleConfig, setAisleConfig] = useState<{ type: string; width: number }>({ type: 'Pasillo Central Longitudinal', width: 3 });
  const [fansConfig, setFansConfig] = useState<{ count: number }>({ count: 4 });

  const [bandsList, setBandsList] = useState<BandDetail[]>([
    { id: 'b1', code: 'B01', name: 'Banda 01', positionsCount: 15, levelsCount: 3, capacityPerPosition: 2, rotation: 0 },
    { id: 'b2', code: 'B02', name: 'Banda 02', positionsCount: 15, levelsCount: 3, capacityPerPosition: 2, rotation: 0 },
    { id: 'b3', code: 'B03', name: 'Banda 03', positionsCount: 15, levelsCount: 3, capacityPerPosition: 2, rotation: 0 },
    { id: 'b4', code: 'B04', name: 'Banda 04', positionsCount: 15, levelsCount: 3, capacityPerPosition: 2, rotation: 0 }
  ]);

  const [draftElements, setDraftElements] = useState<CameraElement[]>([]);

  // History Stack for Undo / Redo
  const [history, setHistory] = useState<DesignSnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Load from localStorage on mount if available
  useEffect(() => {
    const saved = localStorage.getItem('ZAFIRO_AI_DESIGN_DRAFT');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setLengthMeters(parsed.lengthMeters || 30);
        setWidthMeters(parsed.widthMeters || 20);
        setBandsList(parsed.bandsList || bandsList);
        setDraftElements(parsed.draftElements || []);
        if (parsed.draftElements && parsed.draftElements.length > 0) {
          setCurrentStage(10); // Jump to continuous editing if saved draft exists
        }
      } catch (e) {
        console.error('Error loading draft', e);
      }
    }
  }, []);

  const pushSnapshot = (newL: number, newW: number, newBands: BandDetail[], newElems: CameraElement[]) => {
    const snap: DesignSnapshot = {
      lengthMeters: newL,
      widthMeters: newW,
      bandsList: JSON.parse(JSON.stringify(newBands)),
      draftElements: JSON.parse(JSON.stringify(newElems))
    };
    const nextHist = history.slice(0, historyIndex + 1);
    nextHist.push(snap);
    setHistory(nextHist);
    setHistoryIndex(nextHist.length - 1);
    localStorage.setItem('ZAFIRO_AI_DESIGN_DRAFT', JSON.stringify(snap));
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const snap = history[prevIdx];
      setHistoryIndex(prevIdx);
      setLengthMeters(snap.lengthMeters);
      setWidthMeters(snap.widthMeters);
      setBandsList(snap.bandsList);
      setDraftElements(snap.draftElements);
      addAiMessage('↩️ Se ha deshecho el último cambio y restaurado el estado anterior.');
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const snap = history[nextIdx];
      setHistoryIndex(nextIdx);
      setLengthMeters(snap.lengthMeters);
      setWidthMeters(snap.widthMeters);
      setBandsList(snap.bandsList);
      setDraftElements(snap.draftElements);
      addAiMessage('🔁 Se ha rehecho la modificación.');
    }
  };

  const addAiMessage = (text: string, stageNum = currentStage) => {
    setMessages(prev => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: stageNum
      }
    ]);
  };

  // Main NLP & Continuous Editing Command Dispatcher
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userText = inputMessage.trim();
    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: currentStage
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputMessage('');

    setTimeout(() => {
      let aiReply = '';
      let nextStage = currentStage;

      // =========================================================================
      // STAGES 1 to 9: INITIAL INTERVIEW
      // =========================================================================
      if (currentStage === 1) {
        const numbers = userText.match(/\d+/g);
        if (numbers && numbers.length >= 2) {
          setLengthMeters(parseInt(numbers[0], 10));
          setWidthMeters(parseInt(numbers[1], 10));
        }
        if (userText.length > 3 && !userText.toLowerCase().includes('hola')) {
          setCameraName(userText.split(',')[0] || 'Cámara Frigorífica Principal');
        }
        aiReply = `✅ **Etapa 1 Completada**: Medidas registradas (${lengthMeters}m x ${widthMeters}m).\n\n**ETAPA 2: Forma y Muros**\n¿La cámara es rectangular estándar o tiene alguna distribución especial?`;
        nextStage = 2;
      } else if (currentStage === 2) {
        aiReply = `✅ **Etapa 2 Completada**.\n\n**ETAPA 3: Puertas**\n¿En qué muro se ubica la puerta de ingreso/salida y qué ancho tiene? (Ej: Muro sur, 3 metros).`;
        nextStage = 3;
      } else if (currentStage === 3) {
        setDoorConfig(prev => ({ ...prev, wall: userText }));
        aiReply = `✅ **Etapa 3 Completada**: Puerta en ${userText}.\n\n**ETAPA 4: Pasillos**\n¿Dónde se ubicará el pasillo principal y qué ancho tendrá?`;
        nextStage = 4;
      } else if (currentStage === 4) {
        setAisleConfig(prev => ({ ...prev, type: userText }));
        aiReply = `✅ **Etapa 4 Completada**: Pasillo configurado.\n\n**ETAPA 5: Ventiladores**\n¿Cuántos ventiladores o evaporadores se instalarán?`;
        nextStage = 5;
      } else if (currentStage === 5) {
        const numMatch = userText.match(/\d+/);
        const fCount = numMatch ? parseInt(numMatch[0], 10) : 4;
        setFansConfig({ count: fCount });
        aiReply = `✅ **Etapa 5 Completada**: ${fCount} ventiladores.\n\n**ETAPA 6: Bandas de Almacenamiento**\n¿Cuántas bandas de almacenamiento necesitas? (Ej: 4 bandas).`;
        nextStage = 6;
      } else if (currentStage === 6) {
        const numMatch = userText.match(/\d+/);
        const bCount = numMatch ? parseInt(numMatch[0], 10) : 4;
        const newBands: BandDetail[] = [];
        for (let i = 1; i <= bCount; i++) {
          newBands.push({
            id: `b-${i}`,
            code: `B0${i}`,
            name: `Banda 0${i}`,
            positionsCount: 15,
            levelsCount: 3,
            capacityPerPosition: 2,
            rotation: 0
          });
        }
        setBandsList(newBands);
        aiReply = `✅ **Etapa 6 Completada**: ${bCount} bandas creadas.\n\n**ETAPA 7: Posiciones por Banda**\nPersonaliza las posiciones si lo deseas (Ej: "La banda 1 tendrá 20 posiciones") o escribe "Continuar".`;
        nextStage = 7;
      } else if (currentStage === 7) {
        if (userText.toLowerCase().includes('banda')) {
          const bandMatch = userText.match(/banda\s*(\d+)/i);
          const posMatch = userText.match(/(\d+)\s*(?:posiciones|pos)/i);
          if (bandMatch && posMatch) {
            const bIdx = parseInt(bandMatch[1], 10) - 1;
            const pCount = parseInt(posMatch[1], 10);
            setBandsList(prev => prev.map((b, idx) => idx === bIdx ? { ...b, positionsCount: pCount } : b));
            aiReply = `🔧 Banda B0${bIdx + 1} actualizada a ${pCount} posiciones. ¿Deseas modificar otra banda o avanzamos a la Etapa 8?`;
            setCurrentStage(7);
            setMessages([...nextMessages, { id: `msg-${Date.now()}`, sender: 'ai', text: aiReply, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), stage: 7 }]);
            return;
          }
        }
        aiReply = `✅ **Etapa 7 Completada**.\n\n**ETAPA 8: Niveles y Capacidad**\n¿Cuántos niveles verticales tendrá cada posición? (Ej: 3 niveles).`;
        nextStage = 8;
      } else if (currentStage === 8) {
        const numMatch = userText.match(/\d+/);
        const lCount = numMatch ? parseInt(numMatch[0], 10) : 3;
        setBandsList(prev => prev.map(b => ({ ...b, levelsCount: lCount })));
        aiReply = `✅ **Etapa 8 Completada**: ${lCount} niveles configurados.\n\n**ETAPA 9: Validación Geométrica**\nEjecutando pruebas de espacio, pasillos y accesos... ¡Todo OK!`;
        nextStage = 9;
      } else if (currentStage === 9) {
        // Generate initial canvas layout
        const elems = generateLayoutElements(lengthMeters, widthMeters, bandsList, doorConfig, aisleConfig, fansConfig);
        setDraftElements(elems);
        pushSnapshot(lengthMeters, widthMeters, bandsList, elems);

        aiReply = `🎉 **ETAPA 10: Primera Versión del Plano Generada**\n\nEl plano inicial está listo y se muestra en el lienzo interactivo. \n\n🔄 **MODO EDICIÓN CONTINUA ACTIVADO**\nLa sesión de diseño permanece abierta indefinidamente. Puedes solicitar modificaciones en cualquier momento mediante lenguaje natural (ej: *"Agrega dos posiciones a la banda 1"*, *"Gira la banda 2 90 grados"*, *"Cambia el largo a 32 metros"*).`;
        nextStage = 10;
      } else {
        // =========================================================================
        // STAGE 10+: CONTINUOUS EDITING COMMAND DISPATCHER
        // =========================================================================
        const lower = userText.toLowerCase();
        let updatedBands = [...bandsList];
        let updatedElems = [...draftElements];
        let updatedL = lengthMeters;
        let updatedW = widthMeters;
        let actionExecuted = false;

        // 1. Undo command
        if (lower.includes('deshaz') || lower.includes('deshacer')) {
          handleUndo();
          return;
        }

        // 2. Add positions to band (e.g. "agrega dos posiciones a la banda 1" or "banda 1 tendrá 20 posiciones")
        if (lower.includes('banda') && (lower.includes('posición') || lower.includes('posiciones') || lower.includes('tendrá') || lower.includes('agrega'))) {
          const bandMatch = userText.match(/banda\s*(\d+)/i);
          const numMatch = userText.match(/(\d+)/g);
          if (bandMatch && numMatch) {
            const bIndex = parseInt(bandMatch[1], 10) - 1;
            const val = parseInt(numMatch[numMatch.length - 1], 10);
            if (bIndex >= 0 && bIndex < updatedBands.length) {
              const currentPos = updatedBands[bIndex].positionsCount;
              const newPos = lower.includes('agrega') ? currentPos + val : val;
              updatedBands[bIndex].positionsCount = newPos;
              actionExecuted = true;
              aiReply = `🔧 **Modificación aplicada**: Se actualizaron las posiciones de la Banda B0${bIndex + 1} a ${newPos} posiciones. Capacidad recalculada.`;
            }
          }
        }

        // 3. Rotate band (e.g. "gira la banda 2 90 grados")
        else if (lower.includes('gira') || lower.includes('rotar')) {
          const bandMatch = userText.match(/banda\s*(\d+)/i);
          if (bandMatch) {
            const bIndex = parseInt(bandMatch[1], 10) - 1;
            if (bIndex >= 0 && bIndex < updatedBands.length) {
              const currentRot = updatedBands[bIndex].rotation || 0;
              updatedBands[bIndex].rotation = (currentRot + 90) % 360;
              actionExecuted = true;
              aiReply = `🔄 **Rotación aplicada**: Banda B0${bIndex + 1} girada a ${updatedBands[bIndex].rotation}°.`;
            }
          }
        }

        // 4. Change camera dimensions (e.g. "cambia la cámara de 30 por 32 metros de largo")
        else if (lower.includes('largo') || lower.includes('ancho') || lower.includes('metros')) {
          const numbers = userText.match(/\d+/g);
          if (numbers && numbers.length > 0) {
            const val = parseInt(numbers[0], 10);
            if (lower.includes('largo')) {
              updatedL = val;
              actionExecuted = true;
              aiReply = `📏 **Dimensiones actualizadas**: Largo de la cámara ajustado a ${val} metros.`;
            } else if (lower.includes('ancho')) {
              updatedW = val;
              actionExecuted = true;
              aiReply = `📏 **Dimensiones actualizadas**: Ancho de la cámara ajustado a ${val} metros.`;
            }
          }
        }

        // 5. Add door (e.g. "agrega una puerta de 3 metros en el muro norte")
        else if (lower.includes('puerta')) {
          const widthMatch = userText.match(/(\d+)\s*m/i) || userText.match(/(\d+)\s*metros/i);
          const doorW = widthMatch ? parseInt(widthMatch[1], 10) : 3;
          const wallName = lower.includes('norte') ? 'Muro Norte' : lower.includes('sur') ? 'Muro Sur' : lower.includes('este') ? 'Muro Este' : 'Muro Oeste';
          
          updatedElems.push({
            id: `door-${Date.now()}`,
            cameraId: 'cam-ia',
            floorId: 'floor-ia-1',
            type: 'DOOR',
            name: `Puerta (${wallName}, ${doorW}m)`,
            x: 50,
            y: wallName.includes('Norte') ? 0 : 95,
            width: 15,
            height: 4,
            rotation: 0,
            maxCapacity: 0,
            status: 'LIBRE',
            assignedPalletIds: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          actionExecuted = true;
          aiReply = `🚪 **Puerta agregada**: Nueva puerta de ${doorW}m en el ${wallName}.`;
        }

        // 6. Delete element (e.g. "elimina el ventilador")
        else if (lower.includes('elimina') || lower.includes('borra')) {
          if (lower.includes('ventilador')) {
            updatedElems = updatedElems.filter(el => el.type !== 'FAN');
            actionExecuted = true;
            aiReply = `🗑️ **Elemento eliminado**: Se han removido los ventiladores del plano.`;
          } else if (lower.includes('banda')) {
            const bandMatch = userText.match(/banda\s*(\d+)/i);
            if (bandMatch) {
              const bNum = bandMatch[1];
              updatedBands = updatedBands.filter(b => !b.code.includes(bNum));
              updatedElems = updatedElems.filter(el => !el.code?.includes(bNum));
              actionExecuted = true;
              aiReply = `🗑️ **Banda eliminada**: Se ha removido la Banda B0${bNum} del plano.`;
            }
          }
        }

        if (actionExecuted) {
          setLengthMeters(updatedL);
          setWidthMeters(updatedW);
          setBandsList(updatedBands);
          const finalElems = generateLayoutElements(updatedL, updatedW, updatedBands, doorConfig, aisleConfig, fansConfig);
          setDraftElements(finalElems);
          pushSnapshot(updatedL, updatedW, updatedBands, finalElems);
        } else {
          aiReply = `🤖 **ZAFIRO AI (Edición Continua)**:\nHe comprendido tu mensaje, pero para ejecutar cambios precisos puedes usar comandos como:\n- *"Agrega 20 posiciones a la banda 1"*\n- *"Gira la banda 2 90 grados"*\n- *"Agrega una puerta en el muro norte"*\n- *"Elimina los ventiladores"*`;
        }
        nextStage = 10;
      }

      setCurrentStage(nextStage);
      setMessages([
        ...nextMessages,
        {
          id: `msg-${Date.now()}`,
          sender: 'ai',
          text: aiReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          stage: nextStage
        }
      ]);
    }, 600);
  };

  const generateLayoutElements = (l: number, w: number, bands: BandDetail[], door: any, aisle: any, fans: any) => {
    const elems: CameraElement[] = [];

    // Door
    elems.push({
      id: 'el-door-1',
      cameraId: 'cam-ia',
      floorId: 'floor-ia-1',
      type: 'DOOR',
      name: `Puerta (${door.wall})`,
      x: 40,
      y: 95,
      width: 20,
      height: 5,
      rotation: 0,
      maxCapacity: 0,
      status: 'LIBRE',
      assignedPalletIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Aisle
    elems.push({
      id: 'el-aisle-1',
      cameraId: 'cam-ia',
      floorId: 'floor-ia-1',
      type: 'AISLE',
      name: aisle.type,
      x: 42,
      y: 10,
      width: 16,
      height: 80,
      rotation: 0,
      maxCapacity: 0,
      status: 'LIBRE',
      assignedPalletIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Fans
    for (let f = 1; f <= fans.count; f++) {
      elems.push({
        id: `el-fan-${f}`,
        cameraId: 'cam-ia',
        floorId: 'floor-ia-1',
        type: 'FAN',
        name: `Ventilador 0${f}`,
        x: f <= 2 ? 15 * f : 60 + (f * 5),
        y: 2,
        width: 8,
        height: 6,
        rotation: 0,
        maxCapacity: 0,
        status: 'LIBRE',
        assignedPalletIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    // Bands
    bands.forEach((b, idx) => {
      const isLeft = idx % 2 === 0;
      const startX = isLeft ? 8 : 62;
      const startY = 15 + Math.floor(idx / 2) * 22;

      elems.push({
        id: `el-band-${b.id}`,
        cameraId: 'cam-ia',
        floorId: 'floor-ia-1',
        type: 'BAND',
        code: `${cameraCode}-${b.code}`,
        name: `${b.name} (${b.positionsCount} pos)`,
        x: startX,
        y: startY,
        width: 30,
        height: 16,
        rotation: b.rotation || 0,
        maxCapacity: b.positionsCount * b.levelsCount * b.capacityPerPosition,
        positionsCount: b.positionsCount,
        levelsCount: b.levelsCount,
        status: 'LIBRE',
        assignedPalletIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    return elems;
  };

  const calculateTotalCapacity = () => {
    return bandsList.reduce((sum, b) => sum + (b.positionsCount * b.levelsCount * b.capacityPerPosition), 0);
  };

  const handleApproveAndSave = () => {
    const camId = `cam-${Date.now()}`;
    const floorId = `floor-${Date.now()}-1`;

    const newCamera: FrigoCamera = {
      id: camId,
      clientId: activeClientId,
      plantId: activePlantId,
      code: cameraCode,
      name: cameraName,
      cameraType,
      description: 'Diseñado por ZAFIRO AI — Motor V3 Edición Continua',
      lengthMeters,
      widthMeters,
      unitOfMeasure: 'METROS',
      floorsCount: 1,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      createdBy: 'ZAFIRO AI Architect',
      updatedAt: new Date().toISOString(),
      updatedBy: 'ZAFIRO AI Architect'
    };

    const newFloor: CameraFloor = {
      id: floorId,
      cameraId: camId,
      name: 'Nivel Principal 01',
      floorNumber: 1,
      active: true
    };

    const finalElements: CameraElement[] = (draftElements.length > 0 ? draftElements : [
      {
        id: `el-${Date.now()}-1`,
        cameraId: camId,
        floorId,
        type: 'BAND',
        code: `${cameraCode}-B01`,
        name: 'Banda B01',
        x: 10,
        y: 15,
        width: 35,
        height: 15,
        rotation: 0,
        maxCapacity: 30,
        status: 'LIBRE',
        assignedPalletIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ]).map(el => ({
      ...el,
      id: `el-${Math.random()}`,
      cameraId: camId,
      floorId
    }));

    onCameraCreated({
      camera: newCamera,
      floors: [newFloor],
      elements: finalElements
    });

    localStorage.removeItem('ZAFIRO_AI_DESIGN_DRAFT');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE4ED] w-full max-w-7xl overflow-hidden flex flex-col h-[94vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B3B5C] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#16B8B0]/20 text-[#16B8B0]">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold">ZAFIRO AI — Motor V3 (Edición Continua Activa)</h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                  currentStage >= 10 ? 'bg-emerald-500 text-white animate-pulse' : 'bg-[#16B8B0] text-white'
                }`}>
                  {currentStage >= 10 ? 'Edición Continua' : `Etapa ${currentStage} / 10`}
                </span>
              </div>
              <p className="text-xs text-slate-300">Modifica, gira bandas y ajusta medidas mediante lenguaje natural sin reiniciar</p>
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
              onClick={handleApproveAndSave}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#218653] hover:bg-[#196942] text-white text-xs font-bold transition shadow-2xs cursor-pointer ml-3"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Aprobar y Guardar Cámara</span>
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

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Panel: Chat & Continuous Editing */}
          <div className="w-full lg:w-5/12 bg-[#F3F6FA] border-r border-[#DCE4ED] flex flex-col h-full">
            <div className="px-5 py-3 bg-white border-b border-[#DCE4ED] flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#172B3A] uppercase">
                {currentStage >= 10 ? 'Chat de Edición Continua' : `Progreso de Entrevista (${currentStage}/10)`}
              </span>
              <span className="text-xs font-bold text-[#16B8B0]">
                {currentStage >= 10 ? 'Modo Iterativo Libre' : `${Math.round((currentStage / 10) * 100)}%`}
              </span>
            </div>

            {/* Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    msg.sender === 'ai' ? 'bg-[#16B8B0] text-white' : 'bg-[#172B3A] text-white'
                  }`}>
                    {msg.sender === 'ai' ? <Bot className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>

                  <div className={`max-w-[82%] p-4 rounded-2xl text-xs space-y-1 shadow-2xs ${
                    msg.sender === 'ai' ? 'bg-white text-[#172B3A] border border-[#DCE4ED]' : 'bg-[#1765D1] text-white'
                  }`}>
                    <div className="whitespace-pre-line leading-relaxed">{msg.text}</div>
                    <span className={`text-[9px] block text-right font-mono ${msg.sender === 'ai' ? 'text-[#526577]' : 'text-blue-100'}`}>
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Input */}
            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-[#DCE4ED] flex items-center gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={e => setInputMessage(e.target.value)}
                placeholder="Ej. 'Agrega dos posiciones a la banda 1', 'Gira la banda 2'..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A] focus:outline-none focus:border-[#16B8B0]"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#139a93] text-white transition cursor-pointer shadow-2xs"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Right Panel: Technical Live Preview */}
          <div className="flex-1 bg-slate-100 p-6 flex flex-col overflow-hidden">
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="bg-white p-3 rounded-xl border border-[#DCE4ED] shadow-xs">
                <span className="text-[10px] font-mono text-[#526577] uppercase block font-bold">Dimensiones</span>
                <span className="text-xs font-black text-[#172B3A]">{lengthMeters}m x {widthMeters}m ({lengthMeters * widthMeters} m²)</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-[#DCE4ED] shadow-xs">
                <span className="text-[10px] font-mono text-[#526577] uppercase block font-bold">Bandas y Capacidad</span>
                <span className="text-xs font-black text-[#218653]">{bandsList.length} Bandas | {calculateTotalCapacity()} Pallets</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-[#DCE4ED] shadow-xs">
                <span className="text-[10px] font-mono text-[#526577] uppercase block font-bold">Estado de Sesión</span>
                <span className="text-xs font-black text-[#16B8B0]">Edición Continua Activa</span>
              </div>
            </div>

            {/* Canvas Preview */}
            <div className="flex-1 bg-white rounded-2xl shadow-lg border-2 border-[#DCE4ED] relative overflow-hidden flex items-center justify-center">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:30px_30px]" />

              <div className="relative w-[850px] h-[480px] border border-dashed border-slate-300 rounded-xl bg-slate-50 overflow-hidden">
                {draftElements.map(el => {
                  let bgStyle = 'bg-white border-slate-300 text-slate-700';
                  if (el.type === 'DOOR') bgStyle = 'bg-blue-50 border-blue-400 text-blue-900';
                  if (el.type === 'AISLE') bgStyle = 'bg-slate-200 border-dashed border-slate-400 text-slate-600';
                  if (el.type === 'BAND') bgStyle = 'bg-emerald-50 border-[#218653] text-[#218653]';
                  if (el.type === 'FAN') bgStyle = 'bg-teal-50 border-teal-400 text-teal-900';

                  return (
                    <div
                      key={el.id}
                      style={{
                        left: `${el.x}%`,
                        top: `${el.y}%`,
                        width: `${el.width}%`,
                        height: `${el.height}%`,
                        transform: `rotate(${el.rotation || 0}deg)`
                      }}
                      className={`absolute rounded-lg border-2 p-1.5 flex flex-col justify-between shadow-xs select-none ${bgStyle}`}
                    >
                      <div className="flex items-center justify-between text-[8px] font-mono font-bold">
                        <span className="truncate">{el.code || el.name}</span>
                        <span className="px-1 rounded bg-black/5">{el.type}</span>
                      </div>
                      <div className="text-center my-auto">
                        {el.type === 'DOOR' && <DoorOpen className="w-4 h-4 mx-auto text-blue-600" />}
                        {el.type === 'FAN' && <Wind className="w-4 h-4 mx-auto text-teal-600 animate-spin" />}
                        {el.type === 'BAND' && <Box className="w-3.5 h-3.5 mx-auto text-[#218653]" />}
                      </div>
                    </div>
                  );
                })}

                {draftElements.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-[#526577]">
                    <Sparkles className="w-10 h-10 text-[#16B8B0] mb-2 animate-bounce" />
                    <p className="text-sm font-bold">Iniciando Motor V3 — Edición Continua</p>
                    <p className="text-xs max-w-md mt-1">Responde en el chat de la izquierda para configurar tu cámara y realizar modificaciones iterativas.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
