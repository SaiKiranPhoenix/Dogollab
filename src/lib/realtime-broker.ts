import type { LinkAccess } from "./permissions";

export type RealtimeServerEvent =
  | {
      type: "yjs-update";
      seq: number;
      updateBase64: string;
      actorId: string;
      originClientId: number;
    }
  | {
      type: "seed-committed";
      seq: number;
      stateBase64: string;
      originClientId: number;
    }
  | {
      type: "title-update";
      title: string;
      version: number;
      actorId: string;
      originClientId: number;
    }
  | {
      type: "awareness";
      clientId: number;
      userId: string;
      awarenessBase64: string;
    }
  | {
      type: "presence-leave";
      clientId: number;
    }
  | {
      type: "permissions-changed";
      linkAccess?: LinkAccess;
      revokedUserId?: string;
    }
  | {
      type: "comments-changed";
      commentId?: string;
    }
  | {
      type: "versions-changed";
    }
  | {
      type: "document-restored";
      versionNumber: number;
      title: string;
      actorId: string;
    };

interface AwarenessEntry {
  clientId: number;
  userId: string;
  awarenessBase64: string;
  updatedAt: number;
}

interface RoomState {
  subscribers: Map<number, (event: RealtimeServerEvent) => void>;
  awareness: Map<number, AwarenessEntry>;
}

const AWARENESS_TTL_MS = 25_000;

class RealtimeRoomBroker {
  private readonly rooms = new Map<string, RoomState>();
  private nextSubscriberId = 1;

  private getOrCreateRoom(documentId: string): RoomState {
    let room = this.rooms.get(documentId);
    if (!room) {
      room = {
        subscribers: new Map(),
        awareness: new Map(),
      };
      this.rooms.set(documentId, room);
    }
    return room;
  }

  private pruneExpiredAwareness(room: RoomState, now = Date.now()): void {
    for (const [clientId, entry] of room.awareness.entries()) {
      if (now - entry.updatedAt > AWARENESS_TTL_MS) {
        room.awareness.delete(clientId);
      }
    }
  }

  private cleanupRoomIfEmpty(documentId: string): void {
    const room = this.rooms.get(documentId);
    if (!room) {
      return;
    }
    this.pruneExpiredAwareness(room);
    if (room.subscribers.size === 0 && room.awareness.size === 0) {
      this.rooms.delete(documentId);
    }
  }

  subscribe(
    documentId: string,
    listener: (event: RealtimeServerEvent) => void,
  ): () => void {
    const room = this.getOrCreateRoom(documentId);
    const subscriberId = this.nextSubscriberId++;
    room.subscribers.set(subscriberId, listener);

    return () => {
      const currentRoom = this.rooms.get(documentId);
      if (!currentRoom) {
        return;
      }
      currentRoom.subscribers.delete(subscriberId);
      this.cleanupRoomIfEmpty(documentId);
    };
  }

  broadcast(documentId: string, event: RealtimeServerEvent): void {
    const room = this.rooms.get(documentId);
    if (!room) {
      return;
    }

    for (const [subscriberId, listener] of room.subscribers.entries()) {
      try {
        listener(event);
      } catch {
        room.subscribers.delete(subscriberId);
      }
    }
    this.cleanupRoomIfEmpty(documentId);
  }

  setAwareness(
    documentId: string,
    clientId: number,
    userId: string,
    awarenessBase64: string,
  ): void {
    const room = this.getOrCreateRoom(documentId);
    this.pruneExpiredAwareness(room);
    room.awareness.set(clientId, {
      clientId,
      userId,
      awarenessBase64,
      updatedAt: Date.now(),
    });
    this.broadcast(documentId, {
      type: "awareness",
      clientId,
      userId,
      awarenessBase64,
    });
  }

  removeAwareness(documentId: string, clientId: number): void {
    const room = this.rooms.get(documentId);
    if (!room) {
      return;
    }
    room.awareness.delete(clientId);
    this.broadcast(documentId, {
      type: "presence-leave",
      clientId,
    });
    this.cleanupRoomIfEmpty(documentId);
  }

  getActiveAwareness(documentId: string): Array<{
    clientId: number;
    userId: string;
    awarenessBase64: string;
  }> {
    const room = this.rooms.get(documentId);
    if (!room) {
      return [];
    }
    this.pruneExpiredAwareness(room);
    return Array.from(room.awareness.values()).map(
      ({ clientId, userId, awarenessBase64 }) => ({
        clientId,
        userId,
        awarenessBase64,
      }),
    );
  }
}

const globalForBroker = globalThis as unknown as {
  dogollabRealtimeBroker?: RealtimeRoomBroker;
};

/**
 * Singleton room broker for low-latency SSE fan-out & ephemeral awareness.
 * Note: For multi-pod horizontal scaling, pair this broker with Redis Pub/Sub
 * or Postgres LISTEN/NOTIFY; durable CRDT sequence catch-up is already backed by Postgres.
 */
export const realtimeBroker =
  globalForBroker.dogollabRealtimeBroker ?? new RealtimeRoomBroker();

if (process.env.NODE_ENV !== "production") {
  globalForBroker.dogollabRealtimeBroker = realtimeBroker;
}
