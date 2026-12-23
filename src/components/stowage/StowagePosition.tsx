import React from 'react';
import {
  StowagePosition as IStowagePosition,
  PalletRecord,
  StowageThermographType
} from '../../types';
import {
  CheckCircle2,
  AlertTriangle,
  Radio,
  Thermometer,
  ShieldAlert,
  ArrowUpDown,
  Layers,
  Sparkles
} from 'lucide-react';

interface StowagePositionProps {
  position: IStowagePosition;
  pallet?: PalletRecord;
  isSelected?: boolean;
  onClick?: () => void;
  interactive?: boolean;
  showDetails?: boolean;
  compact?: boolean;
}

export const StowagePosition: React.FC<StowagePositionProps> = ({
  position,
  pallet,
  isSelected = false,
  onClick,
  interactive = true,
  showDetails = true,
  compact = false
}) => {
  const isPunta = position.orientation === 'PUNTA';
  const hasPallet = Boolean(position.palletId || position.palletFolio || pallet);
  const folio = position.palletFolio || pallet?.folio || '';
  const variedad = pallet?.variedad || '';
  const cajas = pallet?.cajas;
  const temp = pallet?.temperatura;

  // Status Styling Logic
  const getStatusStyles = () => {
    switch (position.status) {
      case 'VALIDADA':
        return {
          container: 'bg-emerald-500/15 border-emerald-600 text-emerald-950 shadow-xs',
          badge: 'bg-emerald-600 text-white',
          accent: 'text-emerald-700',
          indicator: 'bg-emerald-600'
        };
      case 'CARGADA':
        return {
          container: 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-2xs',
          badge: 'bg-emerald-500 text-white',
          accent: 'text-emerald-700',
          indicator: 'bg-emerald-500'
        };
      case 'ASIGNADA':
        return {
          container: 'bg-blue-50 border-blue-400 text-blue-900 shadow-2xs',
          badge: 'bg-blue-600 text-white',
          accent: 'text-blue-700',
          indicator: 'bg-blue-500'
        };
      case 'CON_ALERTA':
        return {
          container: 'bg-rose-50 border-rose-500 text-rose-900 animate-pulse shadow-xs',
          badge: 'bg-rose-600 text-white',
          accent: 'text-rose-700',
          indicator: 'bg-rose-500'
        };
      case 'RESERVADA':
        return {
          container: 'bg-amber-50/80 border-dashed border-amber-400 text-amber-900',
          badge: 'bg-amber-500 text-white',
          accent: 'text-amber-700',
          indicator: 'bg-amber-400'
        };
      case 'VACIA':
      default:
        return {
          container: 'bg-white/80 hover:bg-slate-50 border-dashed border-slate-300 text-slate-400',
          badge: 'bg-slate-200 text-slate-600',
          accent: 'text-slate-400',
          indicator: 'bg-slate-300'
        };
    }
  };

  const styles = getStatusStyles();

  // Exact physical proportions:
  // Pallet: ~1.00m width x ~1.20m length
  // PUNTA: Longitudinal (vertical in plan, taller than wide, ~1.00m x 1.20m ratio 5:6)
  // ESPEJO: Transverse (horizontal in plan, wider than tall, ~1.20m x 1.00m ratio 6:5)
  const sizeClasses = isPunta
    ? compact
      ? 'w-[72px] h-[92px]'
      : 'w-[90px] h-[116px] sm:w-[104px] sm:h-[130px]'
    : compact
      ? 'w-[92px] h-[72px]'
      : 'w-[116px] h-[90px] sm:w-[130px] sm:h-[104px]';

  return (
    <div
      onClick={interactive ? onClick : undefined}
      className={`relative rounded-xl border-2 transition-all flex flex-col justify-between p-1.5 select-none ${sizeClasses} ${styles.container} ${
        interactive ? 'cursor-pointer hover:scale-[1.02] hover:shadow-md' : ''
      } ${isSelected ? 'ring-3 ring-[#004DB3] ring-offset-1 border-[#004DB3] shadow-md z-10' : ''}`}
      title={`Posición ${position.positionCode} (${position.orientation}) - Estado: ${position.status}${folio ? ` - Folio: ${folio}` : ''}`}
    >
      {/* Top Bar: Position Code & Orientation Tag */}
      <div className="flex items-center justify-between gap-1 w-full">
        <div className="flex items-center gap-1">
          <span className="font-mono font-extrabold text-[11px] sm:text-xs text-slate-900 tracking-tight">
            {position.positionCode}
          </span>
          <span
            className={`px-1 py-0.2 rounded text-[8px] font-mono font-bold tracking-wider ${
              isPunta ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isPunta ? 'PUNTA' : 'ESPEJO'}
          </span>
        </div>

        {/* Status icon / dot */}
        <div className="flex items-center gap-1">
          {position.status === 'VALIDADA' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
          {position.status === 'CON_ALERTA' && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 animate-bounce" />}
          {position.status !== 'VALIDADA' && position.status !== 'CON_ALERTA' && (
            <span className={`w-2 h-2 rounded-full ${styles.indicator}`} />
          )}
        </div>
      </div>

      {/* Center: Pallet Data or Empty Slot Marker */}
      <div className="my-auto text-center w-full overflow-hidden">
        {hasPallet ? (
          <div className="space-y-0.5">
            <div className="font-mono font-black text-[11px] sm:text-[13px] text-slate-950 truncate tracking-tight">
              {folio || 'PALLET'}
            </div>
            {showDetails && (
              <div className="text-[9px] sm:text-[10px] text-slate-700 font-medium truncate leading-tight">
                {variedad ? <span className="font-semibold">{variedad}</span> : ''}
                {cajas ? <span className="ml-1 text-slate-500">({cajas} cj)</span> : ''}
              </div>
            )}
            {temp !== undefined && showDetails && (
              <div className="text-[9px] text-slate-600 font-mono font-semibold flex items-center justify-center gap-0.5">
                <Thermometer className="w-2.5 h-2.5 text-blue-600" />
                <span>{temp.toFixed(1)}°C</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-1">
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Vacía
            </span>
            <span className="text-[8px] text-slate-400 font-mono">
              {isPunta ? '1.0×1.2m' : '1.2×1.0m'}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Bar: Thermograph Badges or Status Badge */}
      <div className="flex items-center justify-between gap-1 w-full pt-0.5 border-t border-black/5 text-[8px]">
        {/* Thermograph Badge */}
        {position.thermographCode && position.thermographCode !== 'NO REGISTRADO' ? (
          <div
            className={`flex items-center gap-0.5 px-1 py-0.2 rounded font-mono font-bold tracking-tight ${
              position.thermographType === 'SENSITECH'
                ? 'bg-cyan-600 text-white'
                : 'bg-purple-600 text-white'
            }`}
            title={`Termógrafo ${position.thermographType}: ${position.thermographCode}`}
          >
            <Radio className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate max-w-[55px]">{position.thermographCode}</span>
          </div>
        ) : (
          <span className="text-[8px] font-mono text-slate-500 truncate">
            {hasPallet ? `#${pallet?.slotNumber || position.row}` : 'Sin pallet'}
          </span>
        )}

        {/* Status mini badge */}
        <span
          className={`px-1 py-0.2 rounded font-mono font-semibold uppercase text-[7px] ${
            position.status === 'CARGADA'
              ? 'bg-emerald-100 text-emerald-800'
              : position.status === 'VALIDADA'
                ? 'bg-emerald-200 text-emerald-900'
                : position.status === 'CON_ALERTA'
                  ? 'bg-rose-200 text-rose-900'
                  : 'text-slate-400'
          }`}
        >
          {position.status === 'CARGADA' ? 'OK' : position.status}
        </span>
      </div>

      {/* Orientation Indicator Corner Tag */}
      <div className="absolute -top-1.5 -right-1.5 pointer-events-none">
        {position.orientation === 'PUNTA' ? (
          <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[7px] font-black shadow-2xs">
            P
          </span>
        ) : (
          <span className="w-3.5 h-3.5 rounded-full bg-amber-600 text-white flex items-center justify-center text-[7px] font-black shadow-2xs">
            E
          </span>
        )}
      </div>
    </div>
  );
};
