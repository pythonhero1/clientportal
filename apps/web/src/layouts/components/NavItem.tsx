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

/** Navigation link for the midnight sidebar: gradient pill when active. */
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
        'focus-visible:outline-2 focus-visible:outline-[#8fb0ff] focus-visible:outline-offset-1',
        compact ? 'justify-center w-11 h-11 mx-auto' : 'px-3 py-2.5 gap-3 w-full',
        isActive
          ? 'bg-[image:var(--grad-btn)] text-white shadow-[0_10px_24px_-12px_rgb(53_103_224/80%)]'
          : 'text-[#a3b0c6] hover:text-white hover:bg-white/[0.06]',
      )
    }
  >
    {({ isActive }) => (
      <>
        <Icon className={cn('w-[18px] h-[18px] shrink-0', isActive ? 'text-white' : 'text-[#7d8aa3] group-hover:text-white')} />
        {!compact && <span className="flex-1 text-left truncate">{label}</span>}
        {badge !== undefined &&
          (compact ? (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#61e3ba]" aria-hidden="true" />
          ) : (
            <span
              className={cn(
                'ml-auto min-w-5 text-center text-[0.625rem] px-1.5 py-0.5 rounded-full font-semibold tabular-nums',
                isActive ? 'bg-white/20 text-white' : 'bg-[#61e3ba]/15 text-[#61e3ba]',
              )}
            >
              {badge}
            </span>
          ))}
      </>
    )}
  </NavLink>
);
