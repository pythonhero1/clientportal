import { io, Socket } from 'socket.io-client';
import { getActivePersona } from './projects-api';
import type { MessageDto } from './messages-api';
import { API_BASE_URL } from './api-client';
import { getFreshToken } from './session';

/**
 * Live messaging over Socket.IO. The API may live on another origin (Render) than this site
 * (Cloudflare Pages), so the socket connects to the API origin.
 *
 * Clerk tokens expire within about a minute, so the auth payload is a function: Socket.IO calls it
 * on every connection attempt, including automatic reconnects, and it supplies a fresh token.
 */
class MessagesSocketClient {
  private socket: Socket | null = null;
  private joined = new Set<string>();
  private messageListeners: ((msg: MessageDto) => void)[] = [];
  private statusListeners: ((connected: boolean) => void)[] = [];

  connect(): Socket {
    if (this.socket) {
      return this.socket;
    }

    this.socket = io(`${API_BASE_URL}/messages`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: (cb) => {
        getFreshToken()
          .then((token) => {
            if (token) {
              cb({ token });
            } else if (window.location.hostname === 'localhost') {
              // Local automated-test mode only; the API ignores these outside NODE_ENV=test.
              const persona = getActivePersona();
              cb({ 'x-mock-user-id': persona.id, 'x-mock-role': persona.role });
            } else {
              cb({});
            }
          })
          .catch(() => cb({}));
      },
    });

    this.socket.on('connect', () => {
      this.notifyStatus(true);
      // Rejoin every open conversation after a reconnect.
      this.joined.forEach((conversationId) => {
        this.socket?.emit('join_conversation', { conversationId });
      });
    });

    this.socket.on('disconnect', () => this.notifyStatus(false));
    this.socket.on('connect_error', () => this.notifyStatus(false));

    this.socket.on('message_created', (msg: MessageDto) => {
      this.messageListeners.forEach((listener) => listener(msg));
    });

    return this.socket;
  }

  joinConversation(conversationId: string) {
    this.joined.add(conversationId);
    if (this.socket?.connected) {
      this.socket.emit('join_conversation', { conversationId });
    }
  }

  leaveConversation(conversationId: string) {
    this.joined.delete(conversationId);
    if (this.socket?.connected) {
      this.socket.emit('leave_conversation', { conversationId });
    }
  }

  sendMessage(
    conversationId: string,
    content: string,
    idempotencyKey: string,
    fileVersionIds?: string[],
  ): Promise<MessageDto> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Socket not connected'));
        return;
      }
      this.socket
        .timeout(10_000)
        .emit(
          'send_message',
          { conversationId, content, idempotencyKey, fileVersionIds },
          (err: Error | null, res: any) => {
            if (err) {
              reject(new Error('The live connection did not confirm the message.'));
            } else if (res?.status === 'OK' && res?.message) {
              resolve(res.message);
            } else {
              reject(new Error(res?.error || res?.message || 'Failed to send message'));
            }
          },
        );
    });
  }

  onMessage(callback: (msg: MessageDto) => void): () => void {
    this.messageListeners.push(callback);
    return () => {
      this.messageListeners = this.messageListeners.filter((cb) => cb !== callback);
    };
  }

  onStatusChange(callback: (connected: boolean) => void): () => void {
    this.statusListeners.push(callback);
    callback(this.socket?.connected || false);
    return () => {
      this.statusListeners = this.statusListeners.filter((cb) => cb !== callback);
    };
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.joined.clear();
  }

  private notifyStatus(connected: boolean) {
    this.statusListeners.forEach((cb) => cb(connected));
  }
}

export const messagesSocket = new MessagesSocketClient();
