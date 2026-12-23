import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'frio'
  | 'success'
  | 'warning'
  | 'danger'
  | 'secondary'
  | 'violeta'
  | 'cian'
  | 'outline';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...props
}) => {
  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'text-xs px-2.5 py-1.5 rounded-lg min-h-[36px] gap-1.5',
    md: 'text-xs sm:text-sm px-3.5 py-2.5 rounded-xl min-h-[44px] gap-2',
    lg: 'text-sm sm:text-base px-5 py-3 rounded-xl min-h-[48px] gap-2.5 font-bold'
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[#1765D1] hover:bg-[#124EA6] text-white border border-[#124EA6] shadow-xs active:scale-[0.98]',
    frio:
      'bg-[#16B8B0] hover:bg-[#11958E] text-white border border-[#11958E] shadow-xs active:scale-[0.98]',
    success:
      'bg-[#218653] hover:bg-[#1A6C42] text-white border border-[#1A6C42] shadow-xs active:scale-[0.98]',
    warning:
      'bg-[#D88722] hover:bg-[#AF6C19] text-white border border-[#AF6C19] shadow-xs active:scale-[0.98]',
    danger:
      'bg-[#C94343] hover:bg-[#A33333] text-white border border-[#A33333] shadow-xs active:scale-[0.98]',
    secondary:
      'bg-white hover:bg-[#F2F5F9] text-[#172B3A] border border-[#CBD5E1] shadow-2xs active:scale-[0.98]',
    violeta:
      'bg-[#7255D9] hover:bg-[#593BB8] text-white border border-[#593BB8] shadow-xs active:scale-[0.98]',
    cian:
      'bg-[#19A9D5] hover:bg-[#148AB0] text-white border border-[#148AB0] shadow-xs active:scale-[0.98]',
    outline:
      'bg-transparent hover:bg-slate-100 text-[#172B3A] border border-[#CBD5E1]'
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center font-bold transition-all duration-150 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:pointer-events-none ${
        sizeClasses[size]
      } ${variantClasses[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
};
