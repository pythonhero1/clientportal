import React from 'react';
import { cn } from '../../utils/cn';

const GRADIENTS = [
  'linear-gradient(135deg, #2556cc, #4a3fd0)',
  'linear-gradient(135deg, #0f7a5a, #2bb58a)',
  'linear-gradient(135deg, #4a3fd0, #8a5cf6)',
  'linear-gradient(135deg, #c2410c, #f59e0b)',
  'linear-gradient(135deg, #0e7490, #22b8cf)',
  'linear-gradient(135deg, #be185d, #f472b6)',
];

function hash(value: string): number {
  // FNV-1a: spreads short, similar keys across the palette.
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function initialsOf(name?: string | null, email?: string | null): string {
  const source = (name || '').trim() || (email || '').split('@')[0] || '?';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

export interface AvatarProps {
  name?: string | null;
  email?: string | null;
  /** Stable key for the colour; defaults to the name or email. */
  seed?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
}

const SIZES = {
  xs: 'w-6 h-6 text-[0.5625rem]',
  sm: 'w-8 h-8 text-[0.6875rem]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
};

export const Avatar: React.FC<AvatarProps> = ({ name, email, seed, size = 'sm', online, className }) => {
  // Colour follows the person's name so the same person looks the same everywhere.
  const key = (name || email || seed || '?').toLowerCase();
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full font-semibold text-white select-none ring-2 ring-[var(--surface)]',
          SIZES[size],
        )}
        style={{ background: GRADIENTS[hash(key) % GRADIENTS.length] }}
        aria-hidden="true"
      >
        {initialsOf(name, email)}
      </span>
      {online !== undefined && (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-[var(--surface)]',
            online ? 'bg-[#22c55e]' : 'bg-[var(--border-strong)]',
          )}
          aria-hidden="true"
        />
      )}
    </span>
  );
};
