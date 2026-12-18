import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';
import { Spinner } from './Spinner';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center font-semibold transition-[background,color,box-shadow,transform] duration-200 rounded-full cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] focus-visible:outline-offset-2';

    const variantClasses = {
      primary:
        'bg-[image:var(--grad-btn)] text-white border border-transparent shadow-[0_10px_24px_-12px_rgb(37_86_204/60%)] hover:shadow-[0_14px_28px_-12px_rgb(37_86_204/70%)] hover:-translate-y-px',
      secondary:
        'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-raised)] border border-[var(--border-strong)]',
      outline:
        'bg-transparent text-[var(--text)] hover:bg-[var(--surface-raised)] border border-[var(--border)]',
      ghost:
        'bg-transparent text-[var(--text)] hover:bg-[var(--surface-raised)] border border-transparent',
      danger:
        'bg-[var(--danger-text)] text-white hover:opacity-90 border border-transparent',
      link:
        'bg-transparent text-[var(--primary-link)] hover:underline p-0 h-auto border-none',
    };

    const sizeClasses = {
      sm: 'text-xs px-3.5 py-1.5 gap-1.5',
      md: 'text-sm px-5 py-2.5 gap-2',
      lg: 'text-base px-6 py-3 gap-2.5',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          baseClasses,
          variantClasses[variant],
          variant !== 'link' && sizeClasses[size],
          className
        )}
        {...props}
      >
        {isLoading && <Spinner size={size === 'lg' ? 'md' : 'sm'} className="mr-1" />}
        {!isLoading && leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
