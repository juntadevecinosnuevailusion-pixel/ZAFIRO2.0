import React from 'react';

export type BadgeVariant =
  | 'primary'
  | 'frio'
  | 'success'
  | 'warning'
  | 'danger'
  | 'violeta'
  | 'cian'
  | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  icon?: React.ReactNode;
  pulse?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  children,
  icon,
  pulse = false,
  className = ''
}) => {
  const variantStyles: Record<BadgeVariant, string> = {
    primary: 'bg-[#1765D1]/12 text-[#1765D1] border-[#1765D1]/30',
    frio: 'bg-[#16B8B0]/15 text-[#11958E] border-[#16B8B0]/40',
    success: 'bg-[#218653]/15 text-[#218653] border-[#218653]/35',
    warning: 'bg-[#D88722]/15 text-[#AF6C19] border-[#D88722]/40',
    danger: 'bg-[#C94343]/15 text-[#C94343] border-[#C94343]/35',
    violeta: 'bg-[#7255D9]/15 text-[#7255D9] border-[#7255D9]/35',
    cian: 'bg-[#19A9D5]/15 text-[#148AB0] border-[#19A9D5]/35',
    neutral: 'bg-slate-100 text-[#172B3A] border-slate-300'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border transition-colors ${
        variantStyles[variant]
      } ${className}`}
    >
      {pulse && (
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse shrink-0" />
      )}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
