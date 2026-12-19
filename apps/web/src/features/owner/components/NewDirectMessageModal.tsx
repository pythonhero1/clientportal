import React, { useEffect, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Avatar } from '../../../components/ui/Avatar';
import { messagesApi, type ClientSummaryDto, type ConversationDto } from '../../../services/messages-api';
import { Search, Loader2 } from 'lucide-react';

interface NewDirectMessageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpened: (conversation: ConversationDto) => void;
}

/** Admin: pick an approved client and open (or create) the private conversation with them. */
export const NewDirectMessageModal: React.FC<NewDirectMessageModalProps> = ({ open, onOpenChange, onOpened }) => {
  const [clients, setClients] = useState<ClientSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [term, setTerm] = useState('');

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTerm('');
    setIsLoading(true);
    messagesApi
      .listClients()
      .then((list) => setClients(Array.isArray(list) ? list : []))
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [open]);

  const active = clients.filter((c) => c.status === 'ACTIVE');
  const query = term.trim().toLowerCase();
  const shown = active.filter(
    (c) => !query || [c.name, c.email, c.companyName].some((v) => v?.toLowerCase().includes(query)),
  );

  const handleOpen = async (client: ClientSummaryDto) => {
    setOpeningId(client.id);
    setError(null);
    try {
      const conversation = await messagesApi.openDirectConversation(client.id);
      onOpened(conversation);
      onOpenChange(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="New message" description="Start a private conversation with an approved client.">
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-text)]" />
          <input
            type="search"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name, email or company"
            aria-label="Search clients"
            className="w-full bg-[var(--surface-raised)] rounded-full pl-9 pr-3 py-2.5 text-sm text-[var(--text)] placeholder-[var(--muted-text)] border border-transparent focus:border-[var(--border-strong)]"
          />
        </div>

        {error && <p className="text-xs text-[var(--danger-text)]">{error}</p>}

        <div className="max-h-80 overflow-y-auto -mx-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-[var(--muted-text)]">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : shown.length === 0 ? (
            <p className="text-sm text-[var(--muted-text)] text-center py-10">
              {active.length === 0 ? 'No approved clients yet. Approve sign-ups on the Clients page.' : 'No clients match your search.'}
            </p>
          ) : (
            shown.map((client) => (
              <button
                key={client.id}
                onClick={() => handleOpen(client)}
                disabled={!!openingId}
                className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl text-left hover:bg-[var(--surface-raised)] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Avatar name={client.name} email={client.email} seed={client.id} size="md" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-[var(--text)] truncate">{client.name || client.email}</span>
                  <span className="block text-xs text-[var(--muted-text)] truncate">
                    {[client.companyName, client.email].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {openingId === client.id && <Loader2 className="w-4 h-4 animate-spin text-[var(--muted-text)]" />}
              </button>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
};
