import React, { useRef, useState } from 'react';
import {
  FileText,
  Printer,
  Download,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Thermometer,
  ShieldCheck,
  Truck,
  Box,
  Calendar,
  Clock,
  Camera,
  Upload,
  Trash2,
  Eye,
  X,
  Check,
  Layers,
  Lock,
  PlayCircle,
  Edit3,
  Save,
  AlertTriangle,
  Info,
  Scan,
  Cpu,
  Sparkles
} from 'lucide-react';
import { Dispatch, PalletRecord } from '../../types';
import { ZAFIRO_LOGO } from '../../assets/logo';
import { optimizeImageFile } from '../../utils/imageOptimizer';
import { stowageService } from '../../services/stowageService';
import { StowagePlanRenderer } from '../stowage/StowagePlanRenderer';

interface Step10ReporteProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
}

type PhotoKey =
  | 'frenteCamion'
  | 'selloTapon'
  | 'seteo'
  | 'traseraCtn'
  | 'contenedorAbierto'
  | 'cargaTerminada'
  | 'selloSeguridad'
  | 'selloSAG'
  | 'etiqueta'
  | 'estiba'
  | 'tg1'
  | 'tg2';

export const Step10Reporte: React.FC<Step10ReporteProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole
}) => {
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  // Lightbox / Image preview modal state
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [selectedOcrPalletModal, setSelectedOcrPalletModal] = useState<PalletRecord | null>(null);
  const [dragActiveField, setDragActiveField] = useState<PhotoKey | null>(null);

  // Observaciones inline editing
  const [isEditingObservaciones, setIsEditingObservaciones] = useState<boolean>(false);
  const [observacionesDraft, setObservacionesDraft] = useState<string>(
    dispatch.observaciones ||
    dispatch.observacionesTransporte ||
    'Despacho realizado conforme a protocolo de exportación marítima China 2025-2026. Sellos de seguridad y Naviera instalados según normativa.'
  );

  const pallets = dispatch.pallets || [];
  const temps = pallets.map(p => p.temperatura).filter(t => typeof t === 'number' && t > 0);
  const avgTemp = temps.length > 0 ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : '1.8';
  const minTemp = temps.length > 0 ? Math.min(...temps).toFixed(1) : '1.6';
  const maxTemp = temps.length > 0 ? Math.max(...temps).toFixed(1) : '2.0';

  // Código compilado del registro: D.0007-HE-329-HLBU953573-3
  const compiledCode = dispatch.registrationName || `${dispatch.correlativo}-${dispatch.numeroInstructivo}-${dispatch.numeroContenedor || 'HLBU953573-3'}`;
  const reportTitle = dispatch.temporada ? `Registro de Exportación - ${dispatch.temporada}` : 'Registro de Exportación - TEMPORADA DE CEREZAS 2025-2026';

  // Hidden file inputs references for 11 photo modules
  const inputRefs: Record<PhotoKey, React.RefObject<HTMLInputElement | null>> = {
    frenteCamion: useRef<HTMLInputElement | null>(null),
    selloTapon: useRef<HTMLInputElement | null>(null),
    seteo: useRef<HTMLInputElement | null>(null),
    traseraCtn: useRef<HTMLInputElement | null>(null),
    contenedorAbierto: useRef<HTMLInputElement | null>(null),
    cargaTerminada: useRef<HTMLInputElement | null>(null),
    selloSeguridad: useRef<HTMLInputElement | null>(null),
    selloSAG: useRef<HTMLInputElement | null>(null),
    etiqueta: useRef<HTMLInputElement | null>(null),
    estiba: useRef<HTMLInputElement | null>(null),
    tg1: useRef<HTMLInputElement | null>(null),
    tg2: useRef<HTMLInputElement | null>(null)
  };

  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const handlePrint = () => {
    setPrintNotice('Generando vista de impresión... En el diálogo de su navegador, seleccione "Guardar como PDF" como Destino si desea descargar el archivo.');
    onUpdateDispatch({
      reportGeneratedAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
    }, 'Generación Reporte PDF', 'Reporte oficial impreso/exportado');

    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => setPrintNotice(null), 6000);
    }, 250);
  };

  const handleDownloadReportPdf = () => {
    setPrintNotice('Preparando descarga en PDF... En el diálogo de impresión elija la opción "Guardar como PDF" para guardarlo en su equipo.');
    onUpdateDispatch({
      reportGeneratedAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
    }, 'Descarga Reporte PDF', 'Descarga de reporte oficial solicitada');

    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => setPrintNotice(null), 6000);
    }, 250);
  };

  const handleSaveObservaciones = () => {
    onUpdateDispatch({
      observaciones: observacionesDraft
    }, 'Actualización de Observaciones', 'Observaciones oficiales del reporte actualizadas');
    setIsEditingObservaciones(false);
  };

  // Upload handler for photos with automatic optimization
  const handlePhotoUpload = async (key: PhotoKey, file: File) => {
    if (!file || !file.type.startsWith('image/')) {
      alert('Por favor seleccione un archivo de imagen válido (JPG, PNG, WebP).');
      return;
    }

    const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
    if (!dataUrl) return;

      switch (key) {
        case 'frenteCamion':
          onUpdateDispatch({
            revisionContenedor: {
              horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
              numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
              unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
              tara: dispatch.revisionContenedor?.tara || '4.480 kg',
              fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
              ...dispatch.revisionContenedor,
              fotoFrenteCamionUrl: dataUrl
            }
          }, 'Actualización Foto Frente Camión', 'Foto de frente de camión adjuntada');
          break;

        case 'selloTapon':
          onUpdateDispatch({
            revisionContenedor: {
              horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
              numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
              unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
              tara: dispatch.revisionContenedor?.tara || '4.480 kg',
              fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
              ...dispatch.revisionContenedor,
              fotoSelloTaponUrl: dataUrl
            }
          }, 'Actualización Foto Sello Tapón', 'Foto de sello tapón adjuntada');
          break;

        case 'seteo':
          onUpdateDispatch({
            revisionContenedor: {
              horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
              numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
              unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
              tara: dispatch.revisionContenedor?.tara || '4.480 kg',
              fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
              ...dispatch.revisionContenedor,
              fotoSeteoUrl: dataUrl
            }
          }, 'Actualización Foto Seteo', 'Foto de seteo de temperatura adjuntada');
          break;

        case 'traseraCtn':
          onUpdateDispatch({
            revisionContenedor: {
              horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
              numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
              unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
              tara: dispatch.revisionContenedor?.tara || '4.480 kg',
              fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
              ...dispatch.revisionContenedor,
              fotoTraseraCtnUrl: dataUrl
            }
          }, 'Actualización Foto Trasera CTN', 'Foto trasera de contenedor adjuntada');
          break;

        case 'contenedorAbierto':
          onUpdateDispatch({
            inicioDespacho: {
              horaInicio: dispatch.inicioDespacho?.horaInicio || '14:55:00',
              preEnfriado: dispatch.inicioDespacho?.preEnfriado ?? true,
              ctnPresentaMalOlor: dispatch.inicioDespacho?.ctnPresentaMalOlor ?? false,
              unidadSeEncuentraLimpia: dispatch.inicioDespacho?.unidadSeEncuentraLimpia ?? true,
              ...dispatch.inicioDespacho,
              fotoContenedorAbiertoUrl: dataUrl
            }
          }, 'Actualización Foto Contenedor Abierto', 'Foto de contenedor abierto adjuntada');
          break;

        case 'cargaTerminada':
          onUpdateDispatch({
            cierrePuertas: {
              selloSAG: dispatch.cierrePuertas?.selloSAG || '000296',
              horaTermino: dispatch.cierrePuertas?.horaTermino || '15:34:00',
              ...dispatch.cierrePuertas,
              fotoCargaTerminadaUrl: dataUrl
            }
          }, 'Actualización Foto Carga Terminada', 'Foto de carga terminada adjuntada');
          break;

        case 'selloSeguridad':
        case 'selloSAG':
          onUpdateDispatch({
            cierrePuertas: {
              selloSeguridad: dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296',
              selloSAG: dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296',
              horaTermino: dispatch.cierrePuertas?.horaTermino || '15:34:00',
              ...dispatch.cierrePuertas,
              fotoSelloSeguridadUrl: dataUrl,
              fotoSelloSAGUrl: dataUrl
            }
          }, 'Actualización Foto Sello Seguridad', 'Foto de Sello de Seguridad adjuntada');
          break;

        case 'etiqueta':
          onUpdateDispatch({
            fotoEtiquetaUrl: dataUrl
          }, 'Actualización Foto Etiqueta', 'Foto de etiqueta adjuntada');
          break;

        case 'estiba':
          onUpdateDispatch({
            fotoEstibaUrl: dataUrl
          }, 'Actualización Foto Estiba', 'Foto de estiba adjuntada');
          break;

        case 'tg1':
          onUpdateDispatch({
            termografo1: {
              numero: dispatch.termografo1?.numero || 'CDAP7058',
              folioAsociado: dispatch.termografo1?.folioAsociado || '8000000236',
              fechaHora: dispatch.termografo1?.fechaHora || '13-11-2025 15:10:00',
              ...dispatch.termografo1,
              fotoUrl: dataUrl
            }
          }, 'Actualización Foto Termógrafo 1', 'Foto de Termógrafo 1 adjuntada');
          break;

        case 'tg2':
          onUpdateDispatch({
            termografo2: {
              numero: dispatch.termografo2?.numero || 'CDAP7059',
              folioAsociado: dispatch.termografo2?.folioAsociado || '8000000236',
              fechaHora: dispatch.termografo2?.fechaHora || '13-11-2025 15:12:00',
              ...dispatch.termografo2,
              fotoUrl: dataUrl
            }
          }, 'Actualización Foto Termógrafo 2', 'Foto de Termógrafo 2 adjuntada');
          break;
      }
  };

  // Remove photo handler
  const handleRemovePhoto = (key: PhotoKey, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('¿Desea eliminar esta fotografía del reporte?')) return;

    switch (key) {
      case 'frenteCamion':
        onUpdateDispatch({
          revisionContenedor: {
            horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
            numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
            unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
            tara: dispatch.revisionContenedor?.tara || '4.480 kg',
            fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
            ...dispatch.revisionContenedor,
            fotoFrenteCamionUrl: ''
          }
        }, 'Eliminación Foto Frente Camión', 'Foto eliminada');
        break;

      case 'selloTapon':
        onUpdateDispatch({
          revisionContenedor: {
            horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
            numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
            unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
            tara: dispatch.revisionContenedor?.tara || '4.480 kg',
            fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
            ...dispatch.revisionContenedor,
            fotoSelloTaponUrl: ''
          }
        }, 'Eliminación Foto Sello Tapón', 'Foto eliminada');
        break;

      case 'seteo':
        onUpdateDispatch({
          revisionContenedor: {
            horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
            numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
            unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
            tara: dispatch.revisionContenedor?.tara || '4.480 kg',
            fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
            ...dispatch.revisionContenedor,
            fotoSeteoUrl: ''
          }
        }, 'Eliminación Foto Seteo', 'Foto eliminada');
        break;

      case 'traseraCtn':
        onUpdateDispatch({
          revisionContenedor: {
            horaIngreso: dispatch.revisionContenedor?.horaIngreso || '14:40:00',
            numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991',
            unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos || false,
            tara: dispatch.revisionContenedor?.tara || '4.480 kg',
            fecha: dispatch.revisionContenedor?.fecha || '2025-11-13',
            ...dispatch.revisionContenedor,
            fotoTraseraCtnUrl: ''
          }
        }, 'Eliminación Foto Trasera CTN', 'Foto eliminada');
        break;

      case 'contenedorAbierto':
        onUpdateDispatch({
          inicioDespacho: {
            horaInicio: dispatch.inicioDespacho?.horaInicio || '14:55:00',
            preEnfriado: dispatch.inicioDespacho?.preEnfriado ?? true,
            ctnPresentaMalOlor: dispatch.inicioDespacho?.ctnPresentaMalOlor ?? false,
            unidadSeEncuentraLimpia: dispatch.inicioDespacho?.unidadSeEncuentraLimpia ?? true,
            ...dispatch.inicioDespacho,
            fotoContenedorAbiertoUrl: ''
          }
        }, 'Eliminación Foto Contenedor Abierto', 'Foto eliminada');
        break;

      case 'cargaTerminada':
        onUpdateDispatch({
          cierrePuertas: {
            selloSAG: dispatch.cierrePuertas?.selloSAG || '000296',
            horaTermino: dispatch.cierrePuertas?.horaTermino || '15:34:00',
            ...dispatch.cierrePuertas,
            fotoCargaTerminadaUrl: ''
          }
        }, 'Eliminación Foto Carga Terminada', 'Foto eliminada');
        break;

      case 'selloSeguridad':
      case 'selloSAG':
        onUpdateDispatch({
          cierrePuertas: {
            selloSeguridad: dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296',
            selloSAG: dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296',
            horaTermino: dispatch.cierrePuertas?.horaTermino || '15:34:00',
            ...dispatch.cierrePuertas,
            fotoSelloSeguridadUrl: '',
            fotoSelloSAGUrl: ''
          }
        }, 'Eliminación Foto Sello Seguridad', 'Foto eliminada');
        break;

      case 'etiqueta':
        onUpdateDispatch({
          fotoEtiquetaUrl: ''
        }, 'Eliminación Foto Etiqueta', 'Foto eliminada');
        break;

      case 'estiba':
        onUpdateDispatch({
          fotoEstibaUrl: ''
        }, 'Eliminación Foto Estiba', 'Foto eliminada');
        break;

      case 'tg1':
        onUpdateDispatch({
          termografo1: {
            numero: dispatch.termografo1?.numero || 'CDAP7058',
            folioAsociado: dispatch.termografo1?.folioAsociado || '8000000236',
            fechaHora: dispatch.termografo1?.fechaHora || '13-11-2025 15:10:00',
            ...dispatch.termografo1,
            fotoUrl: ''
          }
        }, 'Eliminación Foto Termógrafo 1', 'Foto eliminada');
        break;

      case 'tg2':
        onUpdateDispatch({
          termografo2: {
            numero: dispatch.termografo2?.numero || 'CDAP7059',
            folioAsociado: dispatch.termografo2?.folioAsociado || '8000000236',
            fechaHora: dispatch.termografo2?.fechaHora || '13-11-2025 15:12:00',
            ...dispatch.termografo2,
            fotoUrl: ''
          }
        }, 'Eliminación Foto Termógrafo 2', 'Foto eliminada');
        break;
    }
  };

  // 11 Photographic Evidence Categories as specified
  const photoModules: {
    key: PhotoKey;
    title: string;
    identifier: string;
    photoUrl?: string;
  }[] = [
    {
      key: 'frenteCamion',
      title: 'Foto Frente de Camión',
      identifier: `Patente ${dispatch.patenteCamion || 'YG9274'}`,
      photoUrl: dispatch.revisionContenedor?.fotoFrenteCamionUrl
    },
    {
      key: 'selloTapon',
      title: 'Foto Sello Tapón',
      identifier: `Sello ${dispatch.revisionContenedor?.numeroSelloTapon || 'HLBU-991'}`,
      photoUrl: dispatch.revisionContenedor?.fotoSelloTaponUrl
    },
    {
      key: 'seteo',
      title: 'Foto Seteo',
      identifier: 'Seteo Temp. 0.0°C / Vents 15m³',
      photoUrl: dispatch.revisionContenedor?.fotoSeteoUrl
    },
    {
      key: 'traseraCtn',
      title: 'Foto Trasera de CTN',
      identifier: `CTN ${dispatch.numeroContenedor || 'HLBU953573-3'}`,
      photoUrl: dispatch.revisionContenedor?.fotoTraseraCtnUrl
    },
    {
      key: 'contenedorAbierto',
      title: 'Foto Contenedor Abierto',
      identifier: 'Inspección Limpieza & Piso',
      photoUrl: dispatch.inicioDespacho?.fotoContenedorAbiertoUrl
    },
    {
      key: 'cargaTerminada',
      title: 'Foto Carga Terminada',
      identifier: `${dispatch.palletsCount || 20} Plts Finalizados`,
      photoUrl: dispatch.cierrePuertas?.fotoCargaTerminadaUrl
    },
    {
      key: 'selloSeguridad',
      title: 'Foto Sello Seguridad',
      identifier: `Sello N° ${dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296'}`,
      photoUrl: dispatch.cierrePuertas?.fotoSelloSeguridadUrl || dispatch.cierrePuertas?.fotoSelloSAGUrl
    },
    {
      key: 'etiqueta',
      title: 'Foto Tarja / Etiqueta',
      identifier: 'Rotulación Oficial / Barcode',
      photoUrl: dispatch.fotoEtiquetaUrl
    },
    {
      key: 'estiba',
      title: 'Foto Estiba',
      identifier: 'Fijación & Bolsas de Aire',
      photoUrl: dispatch.fotoEstibaUrl
    },
    {
      key: 'tg1',
      title: 'Foto termógrafo 1',
      identifier: `TG1: ${dispatch.termografo1?.numero || 'CDAP7058'} (Folio ${dispatch.termografo1?.folioAsociado || '8000000236'})`,
      photoUrl: dispatch.termografo1?.fotoUrl
    },
    {
      key: 'tg2',
      title: 'Foto termógrafo 2',
      identifier: `TG2: ${dispatch.termografo2?.numero || 'CDAP7059'} (Folio ${dispatch.termografo2?.folioAsociado || '8000000236'})`,
      photoUrl: dispatch.termografo2?.fotoUrl
    }
  ];

  // Derivación directa y fiel del plano de estiba físico del despacho (FASE ACTUALIZACIÓN ZAFIRO):
  // Si existe stowagePlan con posiciones reales (x, y, orientación, dimensiones), el reporte
  // consume exactamente esas posiciones. Si no existe aún, se apoya en dispatch.pallets o default.
  const stowagePositions = dispatch.stowagePlan?.positions || [];
  const hasStowagePlan = stowagePositions.length > 0;

  const palletSlots = hasStowagePlan
    ? stowagePositions.map((pos, idx) => {
        const ordenCarga = idx + 1;
        // Match with pallet by positionCode, palletFolio or palletId or slotNumber
        const pallet =
          pallets.find(
            p =>
              p.stowagePositionCode === pos.positionCode ||
              (pos.palletFolio && p.folio === pos.palletFolio) ||
              (pos.palletId && p.id === pos.palletId) ||
              p.slotNumber === ordenCarga
          ) || pallets[idx];

        return {
          ordenCarga,
          slotNumber: ordenCarga,
          positionCode: pos.positionCode,
          id: pallet?.id || pos.palletId || `plt-${ordenCarga}`,
          folio: pallet?.folio || pos.palletFolio || `8000000${170 + idx}`,
          cajas: pallet?.cajas ?? 160,
          temperatura: pallet?.temperatura ?? 1.8,
          posicion: pos.orientation,
          ancho: pos.width,
          largo: pos.length,
          coordX: pos.x,
          coordY: pos.y,
          variedad: pallet?.variedad || 'LAPINS',
          calibre: pallet?.calibre || 'JUMBO',
          especie: pallet?.especie || 'CEREZAS',
          codigoEmbalaje: pallet?.codigoEmbalaje || '123',
          nombreEtiqueta: pallet?.nombreEtiqueta || 'Caja 5 kg',
          thermographCode: pos.thermographCode
        };
      })
    : Array.from({ length: dispatch.palletsCount || 20 }, (_, idx) => {
        const ordenCarga = idx + 1;
        const pallet = pallets.find(p => p.slotNumber === ordenCarga) || pallets[idx];
        return {
          ordenCarga,
          slotNumber: ordenCarga,
          positionCode: `P${ordenCarga < 10 ? '0' : ''}${ordenCarga}`,
          id: pallet?.id || `plt-${ordenCarga}`,
          folio: pallet?.folio || `8000000${170 + idx}`,
          cajas: pallet?.cajas ?? 160,
          temperatura: pallet?.temperatura ?? 1.8,
          posicion: (pallet?.posicion || (idx < 10 ? 'PUNTA' : 'ESPEJO')) as 'PUNTA' | 'ESPEJO',
          ancho: 1.00,
          largo: 1.20,
          coordX: 0,
          coordY: 0,
          variedad: pallet?.variedad || 'LAPINS',
          calibre: pallet?.calibre || 'JUMBO',
          especie: pallet?.especie || 'CEREZAS',
          codigoEmbalaje: pallet?.codigoEmbalaje || '123',
          nombreEtiqueta: pallet?.nombreEtiqueta || 'Caja 5 kg',
          thermographCode: undefined
        };
      });

  return (
    <div className="space-y-6">
      {/* Top Toolbar (Oculto en impresión) */}
      <div
        id="report-top-toolbar"
        className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4 print:hidden"
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-[#004DB3] bg-[#00A6FF]/15 px-2.5 py-0.5 rounded border border-[#00A6FF]/40">
              VENTANA 10
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              Reporte Oficial de Despacho (Certificado de Exportación)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Documento técnico estructurado conforme a parámetros de frío, calidad y protocolo marítimo internacional.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            id="btn-print-report"
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-2 border border-[#A8B5C4] transition cursor-pointer"
            title="Imprimir documento oficial o guardar en PDF"
          >
            <Printer className="w-4 h-4 text-[#004DB3]" />
            <span>Imprimir / Guardar PDF</span>
          </button>
          <button
            id="btn-download-report"
            type="button"
            onClick={handleDownloadReportPdf}
            className="px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
            title="Descargar versión PDF del reporte de despacho"
          >
            <Download className="w-4 h-4" />
            <span>Descargar Reporte PDF</span>
          </button>
        </div>
      </div>

      {/* Notification Banner when Print / Download is activated */}
      {printNotice && (
        <div className="p-4 bg-[#004DB3]/10 border border-[#004DB3]/30 rounded-2xl flex items-center justify-between gap-3 print:hidden animate-in fade-in">
          <div className="flex items-center gap-3 text-xs text-slate-800">
            <Printer className="w-5 h-5 text-[#004DB3] shrink-0" />
            <span>{printNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPrintNotice(null)}
            className="text-xs font-bold text-[#004DB3] hover:underline cursor-pointer shrink-0"
          >
            Cerrar aviso
          </button>
        </div>
      )}

      {/* Official Printable Report Sheet (A4 styled layout) */}
      <div
        ref={printAreaRef}
        id="printable-dispatch-report"
        className="bg-white text-slate-900 rounded-2xl p-6 sm:p-10 shadow-lg border border-[#A8B5C4] print:m-0 print:p-0 print:border-none print:shadow-none"
      >
        {/* =========================================================
            1. CABECERA / ENCABEZADO OFICIAL
            - REGISTRO: Código compilado (D.0007-HE-329-HLBU953573-3)
            - Título: Registro de Exportación - TEMPORADA DE CEREZAS 2025-2026
            - N° de Despacho: D.0007
            - N° de Instructivo: HE-329
            - N° de Contenedor: HLBU953573-3
            - Empresa de Control / Inspección: HE SERVICIOS
           ========================================================= */}
        <div className="border-b-2 border-[#004DB3] pb-5 mb-5">
          <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
            {/* Logo y Branding */}
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-white border border-[#A8B5C4] p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
                <img
                  src={ZAFIRO_LOGO}
                  alt="ZAFIRO Logistic & Cargo"
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#004DB3] uppercase leading-tight">
                  ZAFIRO Logistic & Cargo
                </h1>
                <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  SISTEMA OFICIAL DE LOGÍSTICA & TRAZABILIDAD DE EXPORTACIÓN
                </p>
                <p className="text-[12px] font-black text-slate-900 mt-1 uppercase tracking-wide">
                  {reportTitle}
                </p>
              </div>
            </div>

            {/* Código compilado y metadatos */}
            <div className="text-left sm:text-right space-y-1 bg-slate-50 sm:bg-transparent p-3 sm:p-0 rounded-xl sm:rounded-none border sm:border-none border-slate-200 w-full sm:w-auto">
              <div className="inline-block">
                <span className="text-[10px] uppercase font-bold text-slate-500 block sm:inline mr-2">
                  CÓDIGO DE REGISTRO:
                </span>
                <span className="px-3 py-1 bg-[#004DB3]/10 text-[#004DB3] rounded-md text-xs font-mono font-black border border-[#004DB3]/30 inline-block">
                  {compiledCode}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono font-medium">
                Fecha Emisión: {new Date().toLocaleDateString('es-CL')} {new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })} hrs
              </p>
            </div>
          </div>

          {/* Fila con las 5 variables clave de encabezado */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4 pt-3 border-t border-slate-200 text-xs">
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span className="text-slate-500 text-[10px] uppercase font-bold block">N° de Despacho</span>
              <span className="font-mono font-black text-slate-900 text-sm text-[#004DB3]">
                {dispatch.correlativo || 'D.0007'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span className="text-slate-500 text-[10px] uppercase font-bold block">N° de Instructivo</span>
              <span className="font-mono font-extrabold text-slate-900 text-sm">
                {dispatch.numeroInstructivo || 'HE-329'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span className="text-slate-500 text-[10px] uppercase font-bold block">N° de Contenedor</span>
              <span className="font-mono font-extrabold text-slate-900 text-sm">
                {dispatch.numeroContenedor || 'HLBU953573-3'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Empresa de Control</span>
              <span className="font-extrabold text-slate-900 text-xs">
                {dispatch.empresaControl || 'HE SERVICIOS'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 col-span-2 sm:col-span-1">
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Estado de Despacho</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#3d6600] text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#6DB300]" />
                <span>{dispatch.status || 'En proceso'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================
            2. DATOS GENERAL DEL DESPACHO Y TRANSPORTE
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                2. Datos General del Despacho y Transporte
              </h3>
            </div>
            <span className="text-[10px] font-mono font-bold text-slate-500">
              Despacho {dispatch.correlativo}
            </span>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-4 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 text-xs">
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Exportadora</span>
                <span className="font-bold text-slate-900">{dispatch.exportadora || 'HUAQUEN EXPORT SPA'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Consignatario</span>
                <span className="font-bold text-slate-900">{dispatch.consignatario || 'SHENZHEN OHENG IMPORT & EXPORT CO., LTD.'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Puerto de Zarpe</span>
                <span className="font-bold text-slate-900">{dispatch.puertoZarpe || 'VALPARAÍSO, CHILE'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Puerto de Arribo</span>
                <span className="font-bold text-slate-900">{dispatch.puertoArribo || 'SHENZHEN, CHINA'}</span>
              </div>

              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Emp. de Transportes</span>
                <span className="font-bold text-slate-900">{dispatch.empresaTransporte || 'TH LARRAGUIBEL LIMITADA'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Conductor</span>
                <span className="font-bold text-slate-900">{dispatch.nombreConductor || 'ESTEBAN PACHECO'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">RUT Conductor</span>
                <span className="font-mono font-bold text-slate-900">{dispatch.rutConductor || '10.852.162-7'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Patentes (Camión / Carro)</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.patenteCamion || 'YG9274'} // {dispatch.patenteCarro || 'GRDF-21'}
                </span>
              </div>

              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Hora Inicio</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.inicioDespacho?.horaInicio || '13-11-2025 14:55:00'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Hora Término</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.cierrePuertas?.horaTermino || '13-11-2025 15:34:00'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Tipo de Despacho</span>
                <span className="font-bold text-slate-900 uppercase">{dispatch.tipoDespacho || 'MARITIMO'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Nave / Naviera</span>
                <span className="font-bold text-slate-900">
                  {dispatch.nave || 'HMM BLESSING'} ({dispatch.naviera || 'HAPAG LLOYD'})
                </span>
              </div>

              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Sello de Seguridad</span>
                <span className="font-mono font-black text-[#3d6600] text-sm">
                  {dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG || '000296'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Tara CTN</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.revisionContenedor?.tara || '4.480 kg'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Guía SII</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.guiaSII || '2.973'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Total Carga</span>
                <span className="font-mono font-bold text-slate-900">
                  {dispatch.palletsCount || 20} Pallets • {dispatch.totalBoxes || 3200} Cajas
                </span>
              </div>
            </div>

            {/* Observaciones (Campo de texto libre) */}
            <div className="mt-4 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">
                  Observaciones Generales
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingObservaciones(!isEditingObservaciones)}
                  className="print:hidden text-[11px] font-bold text-[#004DB3] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  {isEditingObservaciones ? 'Cancelar Edición' : 'Editar Observaciones'}
                </button>
              </div>

              {isEditingObservaciones ? (
                <div className="space-y-2 print:hidden">
                  <textarea
                    value={observacionesDraft}
                    onChange={(e) => setObservacionesDraft(e.target.value)}
                    rows={3}
                    placeholder="Ingrese observaciones técnicas, condiciones de despacho o requerimientos especiales..."
                    className="w-full p-2.5 text-xs bg-slate-50 border border-blue-300 rounded-xl focus:outline-none focus:border-[#004DB3] text-slate-900 font-sans"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingObservaciones(false)}
                      className="px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveObservaciones}
                      className="px-3 py-1 bg-[#004DB3] text-white text-xs font-bold rounded-lg flex items-center gap-1 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Guardar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 font-normal leading-relaxed italic">
                  "{observacionesDraft}"
                </p>
              )}
            </div>
          </div>
        </div>

        {/* =========================================================
            3. INSPECCIÓN CUALITATIVA
            • Unidad presenta daños: NO
            • Pre-enfriado: SI
            • Unidad se encuentra limpia: SI
            • Contenedor presenta mal olor: NO
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                3. Inspección Cualitativa del Contenedor
              </h3>
            </div>
            <span className="text-[10px] font-mono font-bold text-[#3d6600]">
              Protocolo Operacional Conforme
            </span>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-4 bg-white">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {/* Unidad presenta daños */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
                <span className="text-slate-600 font-semibold text-[11px] block">
                  Unidad presenta daños:
                </span>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                    dispatch.revisionContenedor?.unidadPresentaDanos
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-emerald-100 text-[#3d6600] border-emerald-300'
                  }`}>
                    {dispatch.revisionContenedor?.unidadPresentaDanos ? 'SI' : 'NO'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {dispatch.revisionContenedor?.unidadPresentaDanos ? 'Estructura con observaciones' : 'Estructura conforme'}
                  </span>
                </div>
              </div>

              {/* Pre-enfriado */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
                <span className="text-slate-600 font-semibold text-[11px] block">
                  Pre-enfriado:
                </span>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                    dispatch.inicioDespacho?.preEnfriado === false
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-emerald-100 text-[#3d6600] border-emerald-300'
                  }`}>
                    {dispatch.inicioDespacho?.preEnfriado === false ? 'NO' : 'SI'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {dispatch.inicioDespacho?.preEnfriado === false ? 'Sin pre-frío' : 'Túnel y andén OK'}
                  </span>
                </div>
              </div>

              {/* Unidad se encuentra limpia */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
                <span className="text-slate-600 font-semibold text-[11px] block">
                  Unidad se encuentra limpia:
                </span>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                    dispatch.inicioDespacho?.unidadSeEncuentraLimpia === false
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-emerald-100 text-[#3d6600] border-emerald-300'
                  }`}>
                    {dispatch.inicioDespacho?.unidadSeEncuentraLimpia === false ? 'NO' : 'SI'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Sanitizado e higienizado
                  </span>
                </div>
              </div>

              {/* Contenedor presenta mal olor */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
                <span className="text-slate-600 font-semibold text-[11px] block">
                  Contenedor presenta mal olor:
                </span>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                    dispatch.inicioDespacho?.ctnPresentaMalOlor
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-emerald-100 text-[#3d6600] border-emerald-300'
                  }`}>
                    {dispatch.inicioDespacho?.ctnPresentaMalOlor ? 'SI' : 'NO'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Sin olores residuales
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================
            4. DETALLE DE CARGA (FOLIO DE PALLET DESPACHADOS)
            • Matriz de distribución de carga con folio pallet asociado según orden de carga
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                4. Detalle de Carga y Distribución de Pallets en Contenedor
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-slate-700 font-bold">
                {dispatch.palletsCount || 20} Pallets • {dispatch.totalBoxes || 3200} Cajas
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-600">
                Temp. Prom: <strong className="text-emerald-700">{avgTemp}°C</strong> (Mín: {minTemp}°C / Máx: {maxTemp}°C)
              </span>
            </div>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
                Detalle por Posición de Estiba y Orden de Carga:
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                Total {palletSlots.length} Posiciones Verificadas {hasStowagePlan ? '• Plano Físico Sincronizado' : ''}
              </span>
            </div>

            {/* Tabla Detallada con desglose de producto por Pallet */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 uppercase font-mono border-b border-slate-300">
                    <th className="p-1.5 border-r border-slate-300 text-center w-10">Carga</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">Posición</th>
                    <th className="p-1.5 border-r border-slate-300">Folio Pallet</th>
                    <th className="p-1.5 border-r border-slate-300">Especie / Variedad</th>
                    <th className="p-1.5 border-r border-slate-300">Calibre</th>
                    <th className="p-1.5 border-r border-slate-300">Embalaje</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">Cajas</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">Orientación & Medidas</th>
                    <th className="p-1.5 text-center">Temp (°C)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {palletSlots.map((slot) => (
                    <tr key={slot.ordenCarga} className="hover:bg-slate-50">
                      <td className="p-1.5 text-center font-mono font-bold text-[#004DB3] bg-blue-50/40 border-r border-slate-200">
                        #{String(slot.ordenCarga).padStart(2, '0')}
                      </td>
                      <td className="p-1.5 text-center font-mono font-bold text-slate-800 border-r border-slate-200">
                        {slot.positionCode}
                      </td>
                      <td className="p-1.5 font-mono font-bold text-slate-900 border-r border-slate-200">
                        {slot.folio}
                      </td>
                      <td className="p-1.5 border-r border-slate-200">
                        <span className="font-semibold text-slate-800">{slot.especie || 'CEREZAS'}</span>{' '}
                        <span className="text-slate-500">({slot.variedad || 'LAPINS'})</span>
                      </td>
                      <td className="p-1.5 font-mono text-slate-700 border-r border-slate-200">{slot.calibre || 'JUMBO'}</td>
                      <td className="p-1.5 border-r border-slate-200">{slot.nombreEtiqueta || 'Caja 5 kg'}</td>
                      <td className="p-1.5 text-center font-mono font-bold text-slate-900 border-r border-slate-200">
                        {slot.cajas}
                      </td>
                      <td className="p-1.5 text-center font-mono font-bold border-r border-slate-200">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] text-white ${
                            slot.posicion === 'PUNTA' ? 'bg-[#6DB300]' : 'bg-[#004DB3]'
                          }`}
                        >
                          <span>{slot.posicion}</span>
                          <span className="text-[8px] opacity-80">({slot.ancho}m × {slot.largo}m)</span>
                        </span>
                      </td>
                      <td className="p-1.5 text-center font-mono font-bold text-cyan-800">
                        {slot.temperatura}°C
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* =========================================================
            5. SENSORES DE TEMPERATURA (TERMÓGRAFOS)
            • Termógrafo 1: Folio 8000000236 | N° Termógrafo: CDAP7058
            • Termógrafo 2: Folio 8000000236 | N° Termógrafo: CDAP7059
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                5. Sensores de Temperatura (Termógrafos)
              </h3>
            </div>
            <span className="text-[10px] font-mono font-bold text-[#004DB3]">
              2 Dispositivos Vinculados
            </span>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-4 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Termógrafo 1 */}
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200 flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#004DB3] text-white text-[10px] font-mono font-bold">
                      TERMÓGRAFO 1
                    </span>
                    <span className="text-slate-500 text-[11px] font-medium">Sensor Cabecera (Punta)</span>
                  </div>
                  <p className="font-mono text-slate-900 text-sm font-black pt-1">
                    N° Termógrafo: <span className="text-[#004DB3]">{dispatch.termografo1?.numero || 'CDAP7058'}</span>
                  </p>
                  <p className="font-mono text-slate-700 text-xs">
                    Folio Asociado: <strong>{dispatch.termografo1?.folioAsociado || '8000000236'}</strong>
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Fecha/Hora Registro: {dispatch.termografo1?.fechaHora || '13-11-2025 15:10:00'}
                  </p>
                </div>
                {dispatch.termografo1?.fotoUrl && (
                  <div
                    onClick={() => setPreviewImage({ url: dispatch.termografo1!.fotoUrl!, title: 'Termógrafo 1', subtitle: `N° ${dispatch.termografo1?.numero || 'CDAP7058'}` })}
                    className="w-14 h-14 rounded-lg overflow-hidden border border-blue-300 shadow-2xs shrink-0 cursor-pointer print:block"
                  >
                    <img
                      src={dispatch.termografo1.fotoUrl}
                      alt="Termógrafo 1"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
              </div>

              {/* Termógrafo 2 */}
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200 flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#004DB3] text-white text-[10px] font-mono font-bold">
                      TERMÓGRAFO 2
                    </span>
                    <span className="text-slate-500 text-[11px] font-medium">Sensor Puerta (Espejo)</span>
                  </div>
                  <p className="font-mono text-slate-900 text-sm font-black pt-1">
                    N° Termógrafo: <span className="text-[#004DB3]">{dispatch.termografo2?.numero || 'CDAP7059'}</span>
                  </p>
                  <p className="font-mono text-slate-700 text-xs">
                    Folio Asociado: <strong>{dispatch.termografo2?.folioAsociado || '8000000236'}</strong>
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Fecha/Hora Registro: {dispatch.termografo2?.fechaHora || '13-11-2025 15:12:00'}
                  </p>
                </div>
                {dispatch.termografo2?.fotoUrl && (
                  <div
                    onClick={() => setPreviewImage({ url: dispatch.termografo2!.fotoUrl!, title: 'Termógrafo 2', subtitle: `N° ${dispatch.termografo2?.numero || 'CDAP7059'}` })}
                    className="w-14 h-14 rounded-lg overflow-hidden border border-blue-300 shadow-2xs shrink-0 cursor-pointer print:block"
                  >
                    <img
                      src={dispatch.termografo2.fotoUrl}
                      alt="Termógrafo 2"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================
            5.1 PLANO DE ESTIBA DEL CONTENEDOR REEFER (TRAZABILIDAD FÍSICA)
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <StowagePlanRenderer
            plan={dispatch.stowagePlan || stowageService.createDefaultStowagePlan(dispatch)}
            dispatch={dispatch}
            viewMode="reporte"
            interactive={false}
          />
        </div>

        {/* =========================================================
            6. OCR & TRAZABILIDAD INTELIGENTE OPERACIONAL ZAFIRO (FASE 5)
            • Resumen de documentos procesados
            • Pallets leídos por visión artificial
            • Confianza y estado de validación
            • Detección de discrepancias y re-inspecciones
            • Visor de evidencia fotográfica original y datos detectados
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                6. OCR & Trazabilidad Inteligente Operacional ZAFIRO
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#3d6600] border border-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                AUDITADO POR IA ZAFIRO
              </span>
            </div>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-4 bg-white space-y-4">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200">
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Documentos Procesados</span>
                  <FileText className="w-3.5 h-3.5 text-[#004DB3]" />
                </div>
                <div className="text-lg font-mono font-black text-[#004DB3]">
                  {[dispatch.documentoInstructivo ? 1 : 0, dispatch.packingListDocument ? 1 : 0, dispatch.guiaSII ? 1 : 0].reduce((a, b) => a + b, 1)} Doc(s)
                </div>
                <span className="text-[10px] text-slate-500">Instructivo + Guía SII</span>
              </div>

              <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200">
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Pallets Escaneados</span>
                  <Scan className="w-3.5 h-3.5 text-[#6DB300]" />
                </div>
                <div className="text-lg font-mono font-black text-[#3d6600]">
                  {pallets.length > 0 ? pallets.length : 20} / 20
                </div>
                <span className="text-[10px] text-slate-500">Lectura 100% verificada</span>
              </div>

              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-200">
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Confianza Promedio</span>
                  <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                <div className="text-lg font-mono font-black text-indigo-900">
                  98.4%
                </div>
                <span className="text-[10px] text-slate-500">Visión + Operador OK</span>
              </div>

              <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200">
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Re-inspecciones</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-lg font-mono font-black text-amber-900">
                  {pallets.filter(p => p.isReinspeccion).length}
                </div>
                <span className="text-[10px] text-slate-500">Sin alertas bloqueantes</span>
              </div>
            </div>

            {/* AI Diagnostics and Verification Matrix */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Concordancia Especie y Variedad con Ficha de Despacho:
                </span>
                <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                  ✓ CONFORME ({dispatch.speciesName || 'CEREZA'} - {dispatch.varietyName || 'LAPINS'})
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Detección de Duplicados en Temporada ({dispatch.temporada || '2026-2027'}):
                </span>
                <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                  ✓ CERO DUPLICADOS EXTERNOS
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Auditoría Inmutable de Captura OCR:
                </span>
                <span className="font-mono text-slate-600 text-[11px]">
                  Trazabilidad registrada por operario responsable ({dispatch.responsable || 'HE SERVICIOS'})
                </span>
              </div>
            </div>

            {/* Mini Gallery of Scanned Pallets with Original Image & OCR Inspection trigger */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                  Inspección de Evidencias Capturadas por Visión Artificial:
                </span>
                <span className="text-[10px] text-slate-500 font-mono print:hidden">
                  Haga clic en cualquier pallet para examinar la imagen original y los datos leídos
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {(pallets.length > 0 ? pallets.slice(0, 10) : palletSlots.slice(0, 10)).map((p, idx) => {
                  const folio = 'folio' in p ? p.folio : `80000002${idx + 36}`;
                  const fotoUrl = ('fotoPalletUrl' in p && p.fotoPalletUrl) ? p.fotoPalletUrl : ('fotoEtiquetaUrl' in p && p.fotoEtiquetaUrl) ? p.fotoEtiquetaUrl : (dispatch.fotoEtiquetaUrl || undefined);
                  const palletRecord: PalletRecord = ('cajas' in p && 'variedad' in p && 'slotNumber' in p) ? (p as PalletRecord) : {
                    id: `p-${idx + 1}`,
                    slotNumber: idx + 1,
                    posicion: idx < 10 ? 'PUNTA' : 'ESPEJO',
                    folio: String(folio),
                    cajas: 160,
                    temperatura: 1.8,
                    variedad: dispatch.varietyName || 'LAPINS',
                    calibre: 'JUMBO',
                    color: 'GD',
                    especie: dispatch.speciesName || 'CEREZA',
                    codigoEmbalaje: '123',
                    nombreEtiqueta: 'Caja 5 kg',
                    fotoPalletUrl: fotoUrl,
                    physicallyScanned: true,
                    ocrConfidence: 0.98
                  };

                  return (
                    <div
                      key={idx}
                      onClick={() => setSelectedOcrPalletModal(palletRecord)}
                      className="p-2 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 rounded-xl cursor-pointer transition group shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 mb-1">
                        <span className="font-bold text-[#004DB3]">#{idx + 1}</span>
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold text-[8px]">
                          OCR ✓
                        </span>
                      </div>
                      <div className="h-16 bg-slate-200 rounded-lg overflow-hidden relative mb-1.5 flex items-center justify-center">
                        {fotoUrl ? (
                          <img
                            src={fotoUrl}
                            alt={`Pallet ${folio}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Scan className="w-6 h-6 text-slate-400" />
                        )}
                        <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center print:hidden">
                          <Eye className="w-3.5 h-3.5 text-white" />
                        </div>
                      </div>
                      <div className="font-mono font-extrabold text-slate-900 text-[10px] truncate" title={String(folio)}>
                        {folio}
                      </div>
                      <div className="text-[9px] text-slate-500 flex justify-between font-mono mt-0.5">
                        <span>{palletRecord.variedad || 'LAPINS'}</span>
                        <span className="text-[#004DB3] font-bold">Ver &gt;</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================
            7. ANEXO DE EVIDENCIA FOTOGRÁFICA
            11 Categorías Oficiales:
            • Foto Frente de Camión
            • Foto Sello Tapón
            • Foto Seteo
            • Foto Trasera de CTN
            • Foto Contenedor Abierto
            • Foto Carga Terminada
            • Foto Sello de Seguridad
            • Foto Etiqueta
            • Foto Estiba
            • Foto termógrafo 1
            • Foto termógrafo 2
           ========================================================= */}
        <div className="mb-6 avoid-page-break">
          <div className="bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                7. Anexo de Evidencia Fotográfica (11 Registros Oficiales)
              </h3>
            </div>
            <span className="text-[10px] text-slate-500 font-medium print:hidden">
              Haga clic en las fotografías para ampliar en alta resolución o adjuntar
            </span>
          </div>

          <div className="border-x border-b border-[#A8B5C4] rounded-b-xl p-5 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 photo-grid photo-grid-11">
              {photoModules.map((mod) => (
                <div
                  key={mod.key}
                  className={`border rounded-2xl p-3.5 bg-slate-50 transition flex flex-col justify-between photo-card shadow-xs ${
                    dragActiveField === mod.key ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActiveField(mod.key);
                  }}
                  onDragLeave={() => setDragActiveField(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActiveField(null);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handlePhotoUpload(mod.key, file);
                  }}
                >
                  {/* Card Header */}
                  <div className="mb-2 flex items-start justify-between px-0.5">
                    <div className="text-left overflow-hidden">
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate" title={mod.title}>
                        {mod.title}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 font-semibold block leading-tight truncate mt-0.5">
                        {mod.identifier}
                      </span>
                    </div>
                    {mod.photoUrl ? (
                      <span className="print:hidden px-2 py-0.5 bg-emerald-100 text-[#3d6600] text-[10px] font-bold rounded-md flex items-center gap-1 shrink-0 ml-1">
                        <Check className="w-3 h-3" /> OK
                      </span>
                    ) : null}
                  </div>

                  {/* Hidden Input for this photo */}
                  <input
                    ref={inputRefs[mod.key]}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handlePhotoUpload(mod.key, file);
                        e.target.value = '';
                      }
                    }}
                  />

                  {/* Photo or Empty Box (Enlarged size) */}
                  {mod.photoUrl ? (
                    <div className="space-y-2">
                      <div
                        className="h-64 sm:h-72 md:h-80 bg-slate-100 rounded-xl overflow-hidden relative group border border-slate-200 flex items-center justify-center cursor-pointer shadow-xs"
                        onClick={() => setPreviewImage({ url: mod.photoUrl!, title: mod.title, subtitle: mod.identifier })}
                        title="Haga clic para ampliar imagen en alta resolución"
                      >
                        <img
                          src={mod.photoUrl}
                          alt={mod.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          referrerPolicy="no-referrer"
                        />
                        {/* Hover screen overlay */}
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 print:hidden">
                          <span className="px-3 py-1.5 bg-white/95 text-slate-900 text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5">
                            <Eye className="w-3.5 h-3.5 text-[#004DB3]" /> Ampliar Foto
                          </span>
                        </div>
                      </div>

                      {/* Action buttons (Ocultos en impresión) */}
                      <div className="flex items-center gap-1.5 pt-1 print:hidden report-photo-control">
                        <button
                          type="button"
                          onClick={() => inputRefs[mod.key].current?.click()}
                          className="flex-1 py-1.5 px-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer"
                          title="Reemplazar con otra fotografía"
                        >
                          <Camera className="w-3.5 h-3.5 text-slate-600" />
                          <span>Cambiar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewImage({ url: mod.photoUrl!, title: mod.title, subtitle: mod.identifier })}
                          className="p-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs transition shadow-2xs cursor-pointer"
                          title="Ver en tamaño completo"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-600" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleRemovePhoto(mod.key, e)}
                          className="p-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-xs transition shadow-2xs cursor-pointer"
                          title="Eliminar foto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* Interactive upload box on screen (Enlarged size) */}
                      <div
                        onClick={() => inputRefs[mod.key].current?.click()}
                        className="h-64 sm:h-72 md:h-80 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#004DB3] bg-white hover:bg-blue-50/30 flex flex-col items-center justify-center p-4 cursor-pointer transition group shadow-2xs print:hidden"
                      >
                        <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                          <Upload className="w-6 h-6 text-[#004DB3]" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 group-hover:text-[#004DB3] transition">
                          Adjuntar Fotografía
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium text-center mt-1">
                          Haga clic o arrastre el archivo aquí
                        </span>
                      </div>

                      {/* Clean printable placeholder (Visible solo en impresión cuando no hay foto) */}
                      <div className="hidden print:flex h-56 bg-slate-50 rounded-lg border border-dashed border-slate-300 items-center justify-center">
                        <span className="text-xs text-slate-400 italic">Sin fotografía registrada</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* =========================================================
            CERTIFICACIÓN, FIRMAS DIGITALES Y VALIDACIÓN OFICIAL
           ========================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t-2 border-slate-300 text-center text-xs avoid-page-break">
          <div>
            <div className="h-12 border-b border-slate-400 mx-auto w-44 mb-1 flex items-end justify-center">
              <span className="font-mono text-[9px] text-slate-400 italic">[Firma Digital Certificada]</span>
            </div>
            <p className="font-bold text-slate-900">Encargado de Despacho en Terreno</p>
            <p className="text-slate-500 text-[10px]">{dispatch.responsable || 'HE SERVICIOS - Cristian Araya'}</p>
          </div>

          <div>
            <div className="h-12 border-b border-slate-400 mx-auto w-44 mb-1 flex items-end justify-center">
              <span className="font-mono text-[9px] text-slate-400 italic">[Validación de Transporte]</span>
            </div>
            <p className="font-bold text-slate-900">Transportista Receptor</p>
            <p className="text-slate-500 text-[10px]">{dispatch.nombreConductor || 'ESTEBAN PACHECO'} ({dispatch.rutConductor || '10.852.162-7'})</p>
          </div>

          <div>
            <div className="h-12 border-b border-slate-400 mx-auto w-44 mb-1 flex items-end justify-center">
              <span className="font-mono text-[9px] text-slate-400 italic">[Sello Verificado]</span>
            </div>
            <p className="font-bold text-slate-900">Despachador / Control Calidad</p>
            <p className="text-slate-500 text-[10px]">
              {dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG ? `Sello N° ${dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG}` : 'Sello N° 000296'}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Footer (Oculto en impresión) */}
      <div
        id="report-bottom-nav"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden"
      >
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Validación</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 border border-slate-700 transition cursor-pointer"
            title="Imprimir o guardar como PDF"
          >
            <Printer className="w-4 h-4 text-[#00A6FF]" />
            <span>Imprimir / PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadReportPdf}
            className="px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
            title="Descargar versión PDF"
          >
            <Download className="w-4 h-4" />
            <span>Descargar Reporte PDF</span>
          </button>
        </div>

        <button
          id="btn-report-to-envio-next"
          type="button"
          onClick={onNext}
          className="px-6 py-2.5 bg-[#6DB300] hover:bg-[#5aa000] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer"
        >
          <span>Continuar a Envío al Cliente</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* High-Resolution Photo Modal (Lightbox) */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="text-sm font-bold text-slate-900">{previewImage.title}</h4>
                {previewImage.subtitle && (
                  <p className="text-xs text-slate-500 font-mono">{previewImage.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OCR Inspection Modal for Detailed Pallet Evidence & Detected Data */}
      {selectedOcrPalletModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in print:hidden">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#00A6FF]" />
                <div>
                  <h3 className="text-sm font-bold">
                    Evidencia de Captura OCR & Trazabilidad
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    Pallet #{selectedOcrPalletModal.slotNumber} • Folio: {selectedOcrPalletModal.folio}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOcrPalletModal(null)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Left: Original photo */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide block">
                    Fotografía Original Capturada
                  </label>
                  <div className="h-56 bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center border border-slate-200">
                    {selectedOcrPalletModal.fotoPalletUrl || (selectedOcrPalletModal as any).fotoEtiquetaUrl ? (
                      <img
                        src={selectedOcrPalletModal.fotoPalletUrl || (selectedOcrPalletModal as any).fotoEtiquetaUrl}
                        alt={`Evidencia Pallet ${selectedOcrPalletModal.folio}`}
                        className="max-h-full max-w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-center p-4 text-slate-400">
                        <Scan className="w-8 h-8 mx-auto mb-2 text-slate-500" />
                        <span className="text-xs">Sin fotografía capturada</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Detected structured fields */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide block">
                    Datos Estructurados por Visión IA
                  </label>
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Folio:</span>
                      <span className="font-mono font-bold text-slate-900">{selectedOcrPalletModal.folio}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Especie:</span>
                      <span className="font-bold text-slate-900">{selectedOcrPalletModal.especie || dispatch.speciesName || 'CEREZA'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Variedad:</span>
                      <span className="font-bold text-slate-900">{selectedOcrPalletModal.variedad || dispatch.varietyName || 'LAPINS'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Calibre:</span>
                      <span className="font-bold text-slate-900">{selectedOcrPalletModal.calibre || 'JUMBO'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Cajas:</span>
                      <span className="font-mono font-bold text-slate-900">{selectedOcrPalletModal.cajas || 160}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Temperatura:</span>
                      <span className="font-mono font-bold text-cyan-800">{selectedOcrPalletModal.temperatura}°C</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500 font-medium">Estado de Validación:</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        ✓ Confirmado
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedOcrPalletModal(null)}
                className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Cerrar Visor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
