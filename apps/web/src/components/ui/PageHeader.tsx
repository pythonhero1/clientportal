import React from 'react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  /** Second part of the title, shown in the website's blue-to-green gradient. */
  highlight?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/** Consistent page heading: small eyebrow, display-font title, supporting line and actions. */
export const PageHeader: React.FC<PageHeaderProps> = ({ eyebrow, title, highlight, description, actions, className }) => (
  <div className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between text-left', className)}>
    <div className="min-w-0">
      {eyebrow && <p className="portal-pill mb-3">{eyebrow}</p>}
      <h1 className="text-[1.75rem] md:text-[2.125rem] font-semibold leading-[1.1] tracking-tight text-[var(--text)]">
        {title}
        {highlight && (
          <>
            {' '}
            <span className="text-gradient">{highlight}</span>
          </>
        )}
      </h1>
      {description && <p className="text-sm text-[var(--muted-text)] mt-1.5 max-w-2xl">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);
