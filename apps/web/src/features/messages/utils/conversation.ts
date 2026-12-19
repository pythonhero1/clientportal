import type { ConversationDto, ConversationMembershipDto } from '../../../services/messages-api';

export type ChatViewer = 'client' | 'admin';

const isOwnerRole = (m: ConversationMembershipDto) => m.role === 'Owner' || m.role === 'OWNER';

/** The person on the other side of a conversation, from the viewer's point of view. */
export function counterpart(conv: ConversationDto, viewer: ChatViewer) {
  const active = (conv.memberships || []).filter((m) => !m.leftAt);
  const other =
    viewer === 'client'
      ? active.find(isOwnerRole) || active.find((m) => m.user?.role === 'Owner')
      : active.find((m) => !isOwnerRole(m) && m.user?.role !== 'Owner');
  return other?.user ?? null;
}

export function conversationTitle(conv: ConversationDto, viewer: ChatViewer): string {
  if (conv.title) return conv.title;
  if (conv.project?.name) return conv.project.name;
  const other = counterpart(conv, viewer);
  if (viewer === 'client') return other?.name || 'Stephen Oderinde';
  return other?.name || other?.email || 'Client conversation';
}

export function conversationSubtitle(conv: ConversationDto, viewer: ChatViewer): string {
  switch (conv.type) {
    case 'PROJECT':
      return 'Project channel';
    case 'GROUP':
      return `Group · ${(conv.memberships || []).filter((m) => !m.leftAt).length} members`;
    case 'GENERAL':
      return 'General channel';
    default:
      return viewer === 'client' ? 'Your project lead' : counterpart(conv, viewer)?.email || 'Direct message';
  }
}

/** "14:05" today, "Mon" this week, otherwise "12 Dec". */
export function shortTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (days < 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export function dayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}
