import React from 'react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/** Consistent page heading: small eyebrow, display-font title, supporting line and actions. */
export const PageHeader: React.FC<PageHeaderProps> = ({ eyebrow, title, description, actions, className }) => (
  <div className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between text-left', className)}>
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-[var(--primary-link)] mb-1.5">
          {eyebrow}
        </p>
      )}
      <h1 className="text-2xl md:text-[1.75rem] font-semibold leading-tight tracking-tight text-[var(--text)]">
        {title}
      </h1>
      {description && <p className="text-sm text-[var(--muted-text)] mt-1.5 max-w-2xl">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);
