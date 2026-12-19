import React, { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Paperclip, SendHorizontal, X, FileText, Loader2 } from 'lucide-react';
import type { FileVersionDto } from '../../../services/files-api';
import { AttachmentPickerModal } from './AttachmentPickerModal';
import { SavedReplies } from './SavedReplies';
import { cn } from '../../../utils/cn';

interface MessageComposerProps {
  onSend: (content: string, fileVersionIds?: string[]) => Promise<any>;
  isSending: boolean;
  isConnected: boolean;
  projectId?: string | null;
  /** Stephen's view: show saved replies. */
  savedReplies?: boolean;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({ onSend, isSending, projectId, savedReplies }) => {
  const [content, setContent] = useState('');
  const [attachedVersions, setAttachedVersions] = useState<FileVersionDto[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to about six lines.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    // A hidden textarea (e.g. the thread pane on mobile before it opens) measures 0: keep its natural height.
    if (el.scrollHeight > 0) el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [content]);

  const canSend = (content.trim().length > 0 || attachedVersions.length > 0) && !isSending;

  const handleSend = async () => {
    if (!canSend) return;
    const fileVersionIds = attachedVersions.map((v) => v.id);
    const textToSend = content.trim();
    const versions = attachedVersions;

    setContent('');
    setAttachedVersions([]);
    try {
      await onSend(textToSend, fileVersionIds);
    } catch {
      // Put the unsent message back so nothing is lost.
      setContent(textToSend);
      setAttachedVersions(versions);
    }
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleAttach = (version: FileVersionDto) => {
    if (!attachedVersions.some((v) => v.id === version.id)) {
      setAttachedVersions((prev) => [...prev, version]);
    }
  };

  return (
    <div className="px-3 md:px-5 pb-3 md:pb-4 pt-2 bg-[var(--canvas)]">
      <div className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--card-shadow)] focus-within:border-[var(--primary)]/50 focus-within:ring-4 focus-within:ring-[var(--primary)]/10 transition-[border,box-shadow]">
        {attachedVersions.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {attachedVersions.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[var(--primary-soft)] text-[0.6875rem] text-[var(--text)]"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span className="truncate max-w-[160px] font-medium">{v.fileName}</span>
                <button
                  type="button"
                  onClick={() => setAttachedVersions((prev) => prev.filter((x) => x.id !== v.id))}
                  className="p-0.5 rounded-full hover:text-[var(--danger-text)] text-[var(--muted-text)] transition-colors"
                  aria-label={`Remove ${v.fileName}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-1.5 p-1.5">
          <button
            type="button"
            onClick={() => setIsPickerOpen(true)}
            className="w-10 h-10 shrink-0 flex items-center justify-center text-[var(--muted-text)] hover:text-[var(--primary)] hover:bg-[var(--primary-soft)] rounded-full transition-colors cursor-pointer"
            aria-label="Attach project file"
            title="Attach a project file"
          >
            <Paperclip className="w-4.5 h-4.5" />
          </button>
          {savedReplies && (
            <SavedReplies
              onInsert={(text) => {
                setContent((c) => (c.trim() ? `${c.trimEnd()}\n\n${text}` : text));
                requestAnimationFrame(() => textareaRef.current?.focus());
              }}
            />
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Message"
            placeholder="Write a message…"
            className="portal-bare-input flex-1 bg-transparent text-[var(--text)] text-sm px-1 py-2.5 resize-none border-0 focus:outline-none focus-visible:outline-none placeholder-[var(--muted-text)] leading-normal"
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            aria-label="Send message"
            className={cn(
              'w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-white transition-[transform,box-shadow,opacity] duration-200',
              'bg-[image:var(--grad-btn)] shadow-[0_10px_24px_-12px_rgb(37_86_204/70%)]',
              'disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed enabled:hover:-translate-y-px enabled:cursor-pointer',
            )}
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <p className="hidden md:block text-[0.625rem] text-[var(--muted-text)] mt-1.5 px-3">
        Enter to send · Shift + Enter for a new line
      </p>

      <AttachmentPickerModal
        open={isPickerOpen}
        onOpenChange={setIsPickerOpen}
        projectId={projectId}
        onSelect={handleAttach}
      />
    </div>
  );
};
