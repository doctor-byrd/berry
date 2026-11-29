import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, OnApplicationShutdown } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { environment } from '../common/environment';

export interface VerifiedSocketUser {
  userId: string;
  sessionId?: string;
  role?: string;
}

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: 'notifications',
})
export class NotificationGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnApplicationShutdown
{
  private readonly logger = new Logger(NotificationGateway.name);
  private pubClient: Redis | null = null;
  private subClient: Redis | null = null;

  @WebSocketServer()
  server: Server;

  constructor(private readonly jwtService: JwtService) {}

  /**
   * Attaches the Valkey/Redis Pub/Sub adapter so Socket.IO rooms broadcast
   * across all horizontally scaled NestJS BFF pods.
   */
  async afterInit(server: Server): Promise<void> {
    try {
      this.pubClient = new Redis(environment.REDIS_URL, {
        maxRetriesPerRequest: null,
      });
      this.subClient = this.pubClient.duplicate();

      this.pubClient.on('error', (err) =>
        this.logger.error(`Socket.IO Redis pubClient error: ${err.message}`),
      );
      this.subClient.on('error', (err) =>
        this.logger.error(`Socket.IO Redis subClient error: ${err.message}`),
      );

      // When `namespace` is set on @WebSocketGateway, NestJS passes a Namespace instance
      // whose parent root Server lives on `.server`.
      const io = (server as unknown as { server?: Server }).server ?? server;
      io.adapter(createAdapter(this.pubClient, this.subClient));

      this.logger.log(
        'Socket.IO Redis/Valkey adapter initialized for multi-pod scaling.',
      );
    } catch (error) {
      this.logger.error(
        'Failed to attach Socket.IO Redis adapter',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  /**
   * Authenticates incoming WebSocket connections via Nest-signed JWT
   * and joins user- and role-scoped rooms.
   */
  async handleConnection(client: Socket): Promise<void> {
    const verified = await this.authenticateSocket(client);

    if (!verified) {
      this.logger.warn(
        `Socket client [${client.id}] rejected: Invalid or missing auth token`,
      );
      client.disconnect(true);
      return;
    }

    client.data.user = verified;
    await client.join(`user:${verified.userId}`);

    if (verified.role) {
      await client.join(`role:${verified.role}`);
    }

    this.logger.log(
      `Socket client [${client.id}] authenticated and joined [user:${verified.userId}]`,
    );
  }

  handleDisconnect(client: Socket): void {
    const userId = (client.data?.user as VerifiedSocketUser | undefined)?.userId;
    this.logger.log(
      `Socket client disconnected: [${client.id}]${userId ? ` (user:${userId})` : ''}`,
    );
  }

  /**
   * Cross-pod targeted delivery to a specific user's connected devices.
   */
  sendToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  /**
   * Cross-pod broadcast to all connected clients holding a specific role
   * (e.g., 'role:admin' for compliance/DLQ alerts).
   */
  broadcastToRoles(roleRoom: string, event: string, payload: unknown): void {
    const normalizedRoom = roleRoom.startsWith('role:')
      ? roleRoom
      : `role:${roleRoom}`;
    this.server.to(normalizedRoom).emit(event, payload);
  }

  private async authenticateSocket(
    client: Socket,
  ): Promise<VerifiedSocketUser | null> {
    const authToken = client.handshake.auth?.token as string | undefined;
    const headerAuth = client.handshake.headers?.authorization;
    const bearerToken =
      authToken ||
      (headerAuth?.startsWith('Bearer ') ? headerAuth.slice(7) : undefined);

    if (bearerToken) {
      try {
        const payload = await this.jwtService.verifyAsync<{
          sub: string;
          sid?: string;
          role?: string;
        }>(bearerToken, {
          secret: environment.JWT_SECRET,
        });

        if (!payload?.sub) return null;

        return {
          userId: payload.sub,
          sessionId: payload.sid,
          role: payload.role,
        };
      } catch {
        return null;
      }
    }

    // Optional dev-only fallback while migrating mobile clients to Nest JWTs
    if (environment.ENVIRONMENT === 'development') {
      const devUserId = client.handshake.query?.userId as string | undefined;
      if (devUserId) {
        return { userId: devUserId };
      }
    }

    return null;
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.subClient) {
      await this.subClient.quit();
    }
    if (this.pubClient) {
      await this.pubClient.quit();
    }
  }
}
