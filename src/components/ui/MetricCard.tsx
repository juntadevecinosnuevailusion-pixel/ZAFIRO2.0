import React from 'react';

export interface MetricCardProps {
  label: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBgColor?: string;
  accentColor?: string;
  onClick?: () => void;
  badge?: string;
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  unit,
  subtitle,
  icon,
  iconBgColor = 'bg-blue-50 text-[#1765D1]',
  accentColor = '#1765D1',
  onClick,
  badge,
  className = ''
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white p-4 sm:p-5 rounded-2xl border border-[#CBD5E1] shadow-xs transition-all duration-150 relative overflow-hidden group ${
        onClick ? 'cursor-pointer hover:border-slate-400 hover:shadow-sm' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#526577] truncate">
          {label}
        </span>
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${iconBgColor}`}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          className="text-2xl sm:text-3xl font-black font-mono tracking-tight"
          style={{ color: accentColor }}
        >
          {value}
        </span>
        {unit && (
          <span className="text-xs font-semibold text-[#526577] font-sans">
            {unit}
          </span>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#526577] font-medium pt-1 border-t border-[#F2F5F9]">
          <span className="truncate">{subtitle}</span>
          {badge && (
            <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
