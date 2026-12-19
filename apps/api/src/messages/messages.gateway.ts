import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UseGuards } from '@nestjs/common';
import { MessagesService } from './services/messages.service.js';
import { ConversationsService } from './services/conversations.service.js';
import { WsClerkAuthGuard } from './guards/ws-clerk-auth.guard.js';
import { ConversationAccessGuard } from './guards/conversation-access.guard.js';
import { SendMessageDto } from './dto/send-message.dto.js';
import { SyncReconnectDto } from './dto/sync-reconnect.dto.js';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { isMockAuthAllowed } from '../auth/mock-auth.js';
import { resolvePortalUser, verifyClerkSessionToken } from '../auth/portal-identity.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { resolveTestSocketIdentity } from './guards/ws-clerk-auth.guard.js';

@WebSocketGateway({
  cors: {
    origin: process.env.WEB_APP_URL || 'http://localhost:5173',
    credentials: true,
  },
  namespace: 'messages',
})
export class MessagesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private messagesService: MessagesService,
    private conversationsService: ConversationsService,
    private prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      // Mock identities are accepted only in automated tests (see auth/mock-auth.ts)
      if (isMockAuthAllowed()) {
        const mockUser = resolveTestSocketIdentity(client);
        if (mockUser) {
          client.data.user = mockUser;
          await client.join(`user:${mockUser.id}`);
          return;
        }
      }

      // Identity comes only from a verified Clerk session token (see auth/portal-identity.ts).
      const handshake = client.handshake;
      const authHeader =
        (handshake.headers['authorization'] as string | undefined) ||
        (handshake.auth?.token ? `Bearer ${handshake.auth.token}` : undefined);
      const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      const clerkUserId = await verifyClerkSessionToken(token);
      const user = await resolvePortalUser(this.prisma, clerkUserId);
      if (user.status !== 'ACTIVE') {
        client.disconnect(true);
        return;
      }

      client.data.user = user;
      await client.join(`user:${user.id}`);
    } catch {
      client.disconnect(true);
    }
  }

  /**
   * Delivers a saved message live: to sockets viewing the conversation, and to each member's
   * personal room so their conversation list updates even when the thread is not open.
   * Clients de-duplicate by message id. Used for both socket and HTTP sends.
   */
  async broadcastMessage(message: { id: string; conversationId: string }) {
    if (!this.server) return;
    const memberIds = await this.conversationsService
      .getActiveMemberIds(message.conversationId)
      .catch(() => [] as string[]);
    const rooms = [
      `conversation:${message.conversationId}`,
      ...memberIds.map((id) => `user:${id}`),
    ];
    this.server.to(rooms).emit('message_created', message);
  }

  handleDisconnect(client: Socket) {
    // Rooms are automatically cleaned up by Socket.io
  }

  @UseGuards(WsClerkAuthGuard)
  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    const user: AuthenticatedUser = client.data.user;
    if (!user || !data.conversationId) {
      throw new WsException('Invalid conversation join request.');
    }

    // Verify user is an active participant in this conversation
    try {
      await this.conversationsService.getConversationById(data.conversationId, user);
      await client.join(`conversation:${data.conversationId}`);
      return { status: 'JOINED', conversationId: data.conversationId };
    } catch {
      throw new WsException('Conversation not found.');
    }
  }

  @UseGuards(WsClerkAuthGuard)
  @SubscribeMessage('leave_conversation')
  async handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (data.conversationId) {
      await client.leave(`conversation:${data.conversationId}`);
      return { status: 'LEFT', conversationId: data.conversationId };
    }
  }

  @UseGuards(WsClerkAuthGuard, ConversationAccessGuard)
  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      conversationId: string;
      content: string;
      idempotencyKey: string;
      fileVersionIds?: string[];
    },
  ) {
    const user: AuthenticatedUser = client.data.user;
    if (!data.conversationId || !data.content || !data.idempotencyKey) {
      throw new WsException('Missing required message parameters.');
    }

    const dto: SendMessageDto = {
      content: data.content,
      idempotencyKey: data.idempotencyKey,
      fileVersionIds: data.fileVersionIds,
    };

    // 1. Persist to PostgreSQL before emitting
    const message = await this.messagesService.sendMessage(
      data.conversationId,
      dto,
      user,
    );

    // 2. Deliver live to everyone in the conversation
    await this.broadcastMessage(message);

    // 3. Acknowledge directly to sender
    return { status: 'OK', message };
  }

  @UseGuards(WsClerkAuthGuard, ConversationAccessGuard)
  @SubscribeMessage('sync_reconnect')
  async handleSyncReconnect(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SyncReconnectDto,
  ) {
    const user: AuthenticatedUser = client.data.user;
    const messages = await this.messagesService.syncReconnect(
      data.conversationId,
      data.since,
      user,
    );

    return { status: 'SYNCED', messages };
  }
}
