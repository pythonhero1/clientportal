import React from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { Sidebar } from './Sidebar';
import { X } from 'lucide-react';

export interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role?: 'Admin' | 'Owner' | 'Client';
  userName?: string;
  userEmail?: string;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({ open, onOpenChange, role = 'Client', userName, userEmail }) => (
  <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 bg-[#0a1324]/60 backdrop-blur-sm z-50 md:hidden portal-fade-in" />
      <RadixDialog.Content
        className="fixed inset-y-0 left-0 z-50 w-[280px] bg-[var(--surface)] shadow-2xl md:hidden flex flex-col focus:outline-none portal-slide-in"
        aria-describedby={undefined}
      >
        <RadixDialog.Title className="sr-only">Mobile Navigation Menu</RadixDialog.Title>
        <div className="absolute top-5 right-3 z-10">
          <RadixDialog.Close asChild>
            <button
              className="p-2 rounded-lg text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </RadixDialog.Close>
        </div>
        <Sidebar
          role={role}
          compact={false}
          onItemClick={() => onOpenChange(false)}
          className="w-full h-full"
          userName={userName}
          userEmail={userEmail}
        />
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);
