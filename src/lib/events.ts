export type DomainEventName =
  | "document.created"
  | "document.updated"
  | "document.deleted"
  | "document.imported"
  | "document.shared";

export interface DomainEventInput {
  event: DomainEventName;
  actorId: string;
  documentId: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface DomainEventPayload extends DomainEventInput {
  timestamp: string;
}

/**
 * Emits a structured domain event.
 * At scale, this seam forwards directly to a message queue (e.g. QStash/Kafka),
 * a WebSocket collaboration broker, or an append-only audit log table.
 */
export function emitDomainEvent(input: DomainEventInput): DomainEventPayload {
  const payload: DomainEventPayload = {
    timestamp: new Date().toISOString(),
    event: input.event,
    actorId: input.actorId,
    documentId: input.documentId,
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };

  console.info(JSON.stringify(payload));
  return payload;
}
