import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';

export interface NavItemProps {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  compact?: boolean;
  end?: boolean;
  onClick?: () => void;
}

/** Sidebar link: soft blue pill with blue text when active, as in the website's navigation. */
export const NavItem: React.FC<NavItemProps> = ({ to, label, icon: Icon, badge, compact = false, end, onClick }) => (
  <NavLink
    to={to}
    end={end}
    onClick={onClick}
    title={compact ? label : undefined}
    aria-label={compact ? label : undefined}
    className={({ isActive }) =>
      cn(
        'group relative flex items-center rounded-xl text-[0.8125rem] font-medium select-none no-underline transition-[background,color,box-shadow] duration-200',
        'focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] focus-visible:outline-offset-1',
        compact ? 'justify-center w-11 h-11 mx-auto' : 'px-3 py-2.5 gap-3 w-full',
        isActive
          ? 'bg-[var(--primary-soft)] text-[var(--primary-link)] font-semibold ring-1 ring-[var(--primary)]/15'
          : 'text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]',
      )
    }
  >
    {({ isActive }) => (
      <>
        {isActive && !compact && (
          <span className="absolute -left-4 top-2 bottom-2 w-[3px] rounded-r-full bg-[image:var(--grad-btn)]" aria-hidden="true" />
        )}
        <Icon
          className={cn(
            'w-[18px] h-[18px] shrink-0 transition-colors',
            isActive ? 'text-[var(--primary-link)]' : 'text-[var(--muted-text)] group-hover:text-[var(--text)]',
          )}
        />
        {!compact && <span className="flex-1 text-left truncate">{label}</span>}
        {badge !== undefined &&
          (compact ? (
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--primary)] ring-2 ring-[var(--surface)]" aria-hidden="true" />
          ) : (
            <span
              className={cn(
                'ml-auto min-w-5 text-center text-[0.625rem] px-1.5 py-0.5 rounded-full font-semibold tabular-nums',
                isActive ? 'bg-[var(--primary)] text-white' : 'bg-[image:var(--grad-btn)] text-white',
              )}
            >
              {badge}
            </span>
          ))}
      </>
    )}
  </NavLink>
);
