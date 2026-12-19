import { describe, expect, it } from 'vitest';
import { filterItems, type PaletteItem } from './CommandPalette';

const items: PaletteItem[] = [
  { id: '1', label: 'Invoices', to: '/invoices', group: 'Go to', keywords: 'pay billing' },
  { id: '2', label: 'Book a call', to: '/meetings?book=1', group: 'Actions', keywords: 'meeting' },
  { id: '3', label: 'Acme redesign', hint: 'Ada', to: '/projects/a', group: 'Projects' },
];

describe('command palette search', () => {
  it('matches labels, keywords and hints, ignoring case', () => {
    expect(filterItems(items, 'PAY').map((i) => i.id)).toEqual(['1']);
    expect(filterItems(items, 'meeting').map((i) => i.id)).toEqual(['2']);
    expect(filterItems(items, 'acme ada').map((i) => i.id)).toEqual(['3']);
    expect(filterItems(items, '')).toHaveLength(3);
    expect(filterItems(items, 'zzz')).toHaveLength(0);
  });
});
