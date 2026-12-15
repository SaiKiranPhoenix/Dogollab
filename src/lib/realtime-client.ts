"use client";

import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import * as Y from "yjs";
import { getCollaboratorColor } from "@/lib/colors";
import type { SuggestionModeConfig } from "@/lib/tiptap-collaboration-marks";
import type {
  ConnectionStatus,
  DocumentAccessLevel,
  DocumentCapabilities,
  LinkAccess,
  RealtimePeer,
  UserSummary,
} from "@/types/dogollab";

export function encodeBytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface BootstrapPayload {
  stateBase64: string;
  latestSeq: number;
  needsSeed: boolean;
  htmlFallback?: string;
  title: string;
  version: number;
  accessLevel: DocumentAccessLevel;
  capabilities?: DocumentCapabilities;
  linkAccess: LinkAccess;
  activeAwareness: Array<{
    clientId: number;
    userId: string;
    awarenessBase64: string;
  }>;
}

export interface RealtimeProviderCallbacks {
  onStatusChange?: (status: ConnectionStatus) => void;
  onPeersChange?: (peers: RealtimePeer[]) => void;
  onNeedsSeed?: (htmlFallback: string) => void;
  onRemoteTitle?: (title: string, version: number) => void;
  onPermissionsChanged?: (
    accessLevel: DocumentAccessLevel,
    linkAccess?: LinkAccess,
    capabilities?: DocumentCapabilities,
  ) => void;
  onCommentsChanged?: () => void;
  onVersionsChanged?: () => void;
  onDocumentRestored?: (payload: {
    versionNumber: number;
    title: string;
  }) => void;
  onResyncRequired?: () => void;
  getHtmlSnapshot?: () => string | undefined;
}

export class DogollabRealtimeProvider {
  readonly doc: Y.Doc;
  readonly awareness: Awareness;
  readonly documentId: string;
  readonly user: UserSummary;
  readonly userColor: string;

  private canEdit: boolean;
  private callbacks: RealtimeProviderCallbacks;
  private eventSource: EventSource | null = null;
  private destroyed = true;
  private bootstrapped = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private htmlSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private awarenessTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingUpdates: Uint8Array[] = [];
  private flushing = false;
  private htmlGetter: (() => string) | null = null;
  private suggestionConfig: SuggestionModeConfig = {
    enabled: false,
    userId: "",
    userName: "",
  };
  private status: ConnectionStatus = "connecting";

  constructor(options: {
    documentId: string;
    user: UserSummary;
    canEdit: boolean;
    callbacks: RealtimeProviderCallbacks;
  }) {
    this.documentId = options.documentId;
    this.user = options.user;
    this.userColor = getCollaboratorColor(options.user.id);
    this.canEdit = options.canEdit;
    this.callbacks = options.callbacks;

    this.doc = new Y.Doc();
    this.awareness = new Awareness(this.doc);
    this.awareness.setLocalStateField("user", {
      userId: options.user.id,
      name: options.user.name,
      email: options.user.email,
      color: this.userColor,
    });
  }

  start(): void {
    if (!this.destroyed) {
      return;
    }
    this.destroyed = false;
    this.doc.on("update", this.handleLocalDocUpdate);
    this.awareness.on("update", this.handleLocalAwarenessUpdate);
    this.awareness.on("change", this.emitPeers);

    if (typeof window !== "undefined") {
      window.addEventListener("online", this.handleOnline);
      window.addEventListener("offline", this.handleOffline);
      window.addEventListener("pagehide", this.handlePageHide);
    }

    this.connect();
  }

  get clientId(): number {
    return this.doc.clientID;
  }

  setCanEdit(nextCanEdit: boolean): void {
    this.canEdit = nextCanEdit;
  }

  setHtmlGetter(getter: (() => string) | null): void {
    this.htmlGetter = getter;
  }

  setSuggestionConfig(config: SuggestionModeConfig): void {
    this.suggestionConfig = config;
  }

  getSuggestionConfig(): SuggestionModeConfig {
    return this.suggestionConfig;
  }

  setPdfCursor(
    cursor: { pageIndex: number; x: number; y: number } | null,
  ): void {
    this.awareness.setLocalStateField("pdfCursor", cursor);
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) {
      return;
    }
    this.status = next;
    this.callbacks.onStatusChange?.(next);
  }

  private emitPeers = (): void => {
    const states = this.awareness.getStates();
    const peers: RealtimePeer[] = [];
    for (const [clientId, state] of states.entries()) {
      const userState = state?.user as
        | { userId?: string; name?: string; email?: string; color?: string }
        | undefined;
      if (!userState?.userId || !userState?.name) {
        continue;
      }
      const pdfCursorState = state?.pdfCursor as
        | { pageIndex?: number; x?: number; y?: number }
        | null
        | undefined;
      peers.push({
        clientId,
        userId: userState.userId,
        name: userState.name,
        email: userState.email ?? "",
        color: userState.color ?? getCollaboratorColor(userState.userId),
        isSelf: clientId === this.doc.clientID,
        ...(pdfCursorState &&
        typeof pdfCursorState.pageIndex === "number" &&
        typeof pdfCursorState.x === "number" &&
        typeof pdfCursorState.y === "number"
          ? {
              pdfCursor: {
                pageIndex: pdfCursorState.pageIndex,
                x: pdfCursorState.x,
                y: pdfCursorState.y,
              },
            }
          : {}),
      });
    }
    this.callbacks.onPeersChange?.(peers);
  };

  private connect(): void {
    if (this.destroyed || typeof window === "undefined") {
      return;
    }

    if (!navigator.onLine) {
      this.setStatus("offline");
      return;
    }

    this.setStatus(this.pendingUpdates.length > 0 ? "syncing" : "connecting");

    const url = `/api/documents/${this.documentId}/realtime?clientId=${this.doc.clientID}`;
    const es = new EventSource(url);
    this.eventSource = es;

    es.addEventListener("bootstrap", (rawEvent) => {
      if (this.destroyed) {
        return;
      }
      const payload = JSON.parse(
        (rawEvent as MessageEvent<string>).data,
      ) as BootstrapPayload;

      this.reconnectAttempt = 0;
      this.canEdit = payload.capabilities
        ? payload.capabilities.canEdit || payload.capabilities.canSuggest
        : payload.accessLevel === "OWNER" ||
          payload.accessLevel === "ADMIN" ||
          payload.accessLevel === "EDITOR" ||
          payload.accessLevel === "SUGGESTER";
      this.callbacks.onPermissionsChanged?.(
        payload.accessLevel,
        payload.linkAccess,
        payload.capabilities,
      );

      if (payload.accessLevel === "NONE") {
        this.setStatus("revoked");
        this.closeEventSource();
        return;
      }

      if (!payload.needsSeed && payload.stateBase64) {
        Y.applyUpdate(
          this.doc,
          decodeBase64ToBytes(payload.stateBase64),
          "bootstrap",
        );
      } else if (payload.needsSeed && !this.bootstrapped) {
        this.callbacks.onNeedsSeed?.(payload.htmlFallback ?? "<p></p>");
      }

      for (const peerAwareness of payload.activeAwareness) {
        if (peerAwareness.clientId !== this.doc.clientID) {
          applyAwarenessUpdate(
            this.awareness,
            decodeBase64ToBytes(peerAwareness.awarenessBase64),
            "remote",
          );
        }
      }

      this.bootstrapped = true;
      this.broadcastLocalAwareness();

      if (this.pendingUpdates.length > 0) {
        void this.flushUpdates();
      } else {
        this.setStatus("synced");
      }
    });

    es.addEventListener("yjs-update", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        updateBase64: string;
        originClientId: number;
      };
      if (data.originClientId === this.doc.clientID) {
        return;
      }
      Y.applyUpdate(
        this.doc,
        decodeBase64ToBytes(data.updateBase64),
        "remote",
      );
    });

    es.addEventListener("seed-committed", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        stateBase64: string;
        originClientId: number;
      };
      if (data.originClientId === this.doc.clientID) {
        return;
      }
      if (this.doc.getXmlFragment("default").length > 0) {
        this.callbacks.onResyncRequired?.();
        return;
      }
      Y.applyUpdate(
        this.doc,
        decodeBase64ToBytes(data.stateBase64),
        "bootstrap",
      );
    });

    es.addEventListener("title-update", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        title: string;
        version: number;
        originClientId: number;
      };
      if (data.originClientId === this.doc.clientID) {
        return;
      }
      this.callbacks.onRemoteTitle?.(data.title, data.version);
    });

    es.addEventListener("awareness", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        clientId: number;
        awarenessBase64: string;
      };
      if (data.clientId === this.doc.clientID) {
        return;
      }
      applyAwarenessUpdate(
        this.awareness,
        decodeBase64ToBytes(data.awarenessBase64),
        "remote",
      );
    });

    es.addEventListener("presence-leave", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        clientId: number;
      };
      removeAwarenessStates(this.awareness, [data.clientId], "remote");
    });

    es.addEventListener("permissions", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        accessLevel: DocumentAccessLevel;
        capabilities?: DocumentCapabilities;
        linkAccess?: LinkAccess;
      };
      this.canEdit = data.capabilities
        ? data.capabilities.canEdit || data.capabilities.canSuggest
        : data.accessLevel === "OWNER" ||
          data.accessLevel === "ADMIN" ||
          data.accessLevel === "EDITOR" ||
          data.accessLevel === "SUGGESTER";
      this.callbacks.onPermissionsChanged?.(
        data.accessLevel,
        data.linkAccess,
        data.capabilities,
      );
      if (data.accessLevel === "NONE") {
        this.setStatus("revoked");
        this.closeEventSource();
      }
    });

    es.addEventListener("comments-changed", () => {
      this.callbacks.onCommentsChanged?.();
    });

    es.addEventListener("versions-changed", () => {
      this.callbacks.onVersionsChanged?.();
    });

    es.addEventListener("document-restored", (rawEvent) => {
      const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
        versionNumber: number;
        title: string;
      };
      this.callbacks.onDocumentRestored?.(data);
    });

    es.onerror = () => {
      if (this.destroyed || this.status === "revoked") {
        return;
      }
      this.closeEventSource();
      if (!navigator.onLine) {
        this.setStatus("offline");
      } else {
        this.setStatus(this.reconnectAttempt >= 2 ? "error" : "connecting");
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer) {
      return;
    }
    const baseDelay = Math.min(10_000, 600 * 2 ** this.reconnectAttempt);
    const jitter = Math.floor(Math.random() * 400);
    this.reconnectAttempt += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, baseDelay + jitter);
  }

  private closeEventSource(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private handleOnline = (): void => {
    this.reconnectAttempt = 0;
    this.connect();
    void this.flushUpdates();
  };

  private handleOffline = (): void => {
    this.closeEventSource();
    this.setStatus("offline");
  };

  private handlePageHide = (): void => {
    if (this.pendingUpdates.length > 0 && this.canEdit) {
      const merged = Y.mergeUpdates(this.pendingUpdates);
      this.pendingUpdates = [];
      void fetch(`/api/documents/${this.documentId}/realtime`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          action: "update",
          clientId: this.doc.clientID,
          updateBase64: encodeBytesToBase64(merged),
        }),
      });
    }

    void fetch(`/api/documents/${this.documentId}/realtime`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        action: "leave",
        clientId: this.doc.clientID,
      }),
    });
  };

  private handleLocalDocUpdate = (
    update: Uint8Array,
    origin: unknown,
  ): void => {
    if (
      origin === "bootstrap" ||
      origin === "remote" ||
      origin === "seed" ||
      !this.canEdit ||
      this.destroyed
    ) {
      return;
    }

    this.pendingUpdates.push(update);
    this.setStatus(navigator.onLine ? "syncing" : "offline");

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
    }
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flushUpdates();
    }, 80);
  };

  private handleLocalAwarenessUpdate = (
    {
      added,
      updated,
      removed,
    }: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (origin === "remote" || this.destroyed) {
      return;
    }
    const changed = added.concat(updated, removed);
    if (!changed.includes(this.doc.clientID)) {
      return;
    }
    if (this.awarenessTimer) {
      return;
    }
    this.awarenessTimer = setTimeout(() => {
      this.awarenessTimer = null;
      this.broadcastLocalAwareness();
    }, 120);
  };

  private broadcastLocalAwareness(): void {
    if (this.destroyed || !navigator.onLine || this.status === "revoked") {
      return;
    }
    const encoded = encodeAwarenessUpdate(this.awareness, [this.doc.clientID]);
    void fetch(`/api/documents/${this.documentId}/realtime`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "awareness",
        clientId: this.doc.clientID,
        awarenessBase64: encodeBytesToBase64(encoded),
      }),
    }).catch(() => undefined);
  }

  async flushNow(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushUpdates();
  }

  async commitSeed(htmlSnapshot: string): Promise<void> {
    if (!this.canEdit || this.destroyed) {
      return;
    }
    const state = Y.encodeStateAsUpdate(this.doc);
    const response = await fetch(`/api/documents/${this.documentId}/realtime`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "seed",
        clientId: this.doc.clientID,
        updateBase64: encodeBytesToBase64(state),
        htmlSnapshot,
      }),
    });

    if (!response.ok) {
      return;
    }

    const data = (await response.json()) as {
      won: boolean;
      stateBase64: string;
    };
    if (!data.won) {
      this.callbacks.onResyncRequired?.();
    }
  }

  private async flushUpdates(): Promise<void> {
    if (
      this.flushing ||
      this.destroyed ||
      !this.canEdit ||
      this.pendingUpdates.length === 0
    ) {
      return;
    }

    if (!navigator.onLine) {
      this.setStatus("offline");
      return;
    }

    this.flushing = true;
    const batch = this.pendingUpdates.splice(0, this.pendingUpdates.length);
    const merged = batch.length === 1 ? batch[0] : Y.mergeUpdates(batch);

    try {
      const response = await fetch(
        `/api/documents/${this.documentId}/realtime`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            clientId: this.doc.clientID,
            updateBase64: encodeBytesToBase64(merged),
          }),
        },
      );

      if (response.status === 403 || response.status === 401) {
        this.canEdit = false;
        this.setStatus("revoked");
        return;
      }

      if (!response.ok) {
        this.pendingUpdates.unshift(merged);
        this.setStatus("error");
        return;
      }

      if (this.pendingUpdates.length > 0) {
        this.flushing = false;
        void this.flushUpdates();
        return;
      }

      this.setStatus("synced");
      this.scheduleHtmlSnapshot();
    } catch {
      this.pendingUpdates.unshift(merged);
      this.setStatus(navigator.onLine ? "error" : "offline");
    } finally {
      this.flushing = false;
    }
  }

  private scheduleHtmlSnapshot(): void {
    if (this.htmlSyncTimer) {
      return;
    }
    this.htmlSyncTimer = setTimeout(() => {
      this.htmlSyncTimer = null;
      const html = this.htmlGetter?.() ?? this.callbacks.getHtmlSnapshot?.();
      if (!html || !this.canEdit || !navigator.onLine || this.destroyed) {
        return;
      }
      void fetch(`/api/documents/${this.documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: html }),
      }).catch(() => undefined);
    }, 1500);
  }

  retrySync(): void {
    if (this.destroyed) {
      return;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempt = 0;
    this.closeEventSource();
    this.connect();
    void this.flushUpdates();
  }

  async sendTitleUpdate(title: string): Promise<boolean> {
    if (!this.canEdit || this.destroyed) {
      return false;
    }
    try {
      const response = await fetch(
        `/api/documents/${this.documentId}/realtime`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "title",
            clientId: this.doc.clientID,
            title,
          }),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.flushTimer) clearTimeout(this.flushTimer);
    if (this.htmlSyncTimer) clearTimeout(this.htmlSyncTimer);
    if (this.awarenessTimer) clearTimeout(this.awarenessTimer);
    this.reconnectTimer = null;
    this.flushTimer = null;
    this.htmlSyncTimer = null;
    this.awarenessTimer = null;

    this.closeEventSource();

    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.handleOnline);
      window.removeEventListener("offline", this.handleOffline);
      window.removeEventListener("pagehide", this.handlePageHide);
    }

    this.doc.off("update", this.handleLocalDocUpdate);
    this.awareness.off("update", this.handleLocalAwarenessUpdate);
    this.awareness.off("change", this.emitPeers);
  }
}
