import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { errorResponse, zodErrorResponse } from "@/lib/http";
import {
  canReadDocument,
  resolveDocumentCapabilities,
} from "@/lib/permissions";
import { enforceRateLimit, realtimeSyncRateLimiter } from "@/lib/rate-limit";
import {
  realtimeBroker,
  type RealtimeServerEvent,
} from "@/lib/realtime-broker";
import { realtimePostSchema } from "@/lib/validation";
import { getDocumentPermissionsOrThrow } from "@/services/document.service";
import {
  appendDocumentCrdtUpdate,
  fetchIncrementalUpdatesSince,
  getRealtimeBootstrap,
  seedDocumentCrdtIfEmpty,
  updateDocumentTitleRealtime,
} from "@/services/realtime.service";

export const dynamic = "force-dynamic";

function formatSseEvent(event: string, data: unknown): Uint8Array {
  const text = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(text);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const rawClientId = request.nextUrl.searchParams.get("clientId");
    const clientId =
      rawClientId && /^\d+$/.test(rawClientId)
        ? Number.parseInt(rawClientId, 10)
        : null;

    const bootstrap = await getRealtimeBootstrap(id, user.id);

    let lastSeenSeq = bootstrap.latestSeq;
    let closed = false;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (eventName: string, payload: unknown) => {
          if (closed) {
            return;
          }
          try {
            controller.enqueue(formatSseEvent(eventName, payload));
          } catch {
            closed = true;
          }
        };

        send("bootstrap", bootstrap);

        const unsubscribe = realtimeBroker.subscribe(
          id,
          (event: RealtimeServerEvent) => {
            if (event.type === "yjs-update" || event.type === "seed-committed") {
              if (event.seq > lastSeenSeq) {
                lastSeenSeq = event.seq;
              }
              send(event.type, event);
              return;
            }

            if (event.type === "permissions-changed") {
              void getDocumentPermissionsOrThrow(id)
                .then((docPerms) => {
                  const capabilities = resolveDocumentCapabilities(
                    docPerms,
                    user.id,
                  );
                  send("permissions", {
                    accessLevel: capabilities.accessLevel,
                    capabilities,
                    linkAccess: docPerms.shareLink?.access ?? "RESTRICTED",
                  });
                  if (!capabilities.canRead) {
                    cleanup();
                  }
                })
                .catch(() => {
                  send("permissions", { accessLevel: "NONE" });
                  cleanup();
                });
              return;
            }

            send(event.type, event);
          },
        );

        // Multi-instance / serverless catch-up poll for updates persisted on peer pods
        const catchupTimer = setInterval(() => {
          if (closed) {
            return;
          }
          void fetchIncrementalUpdatesSince(id, user.id, lastSeenSeq)
            .then((rows) => {
              for (const row of rows) {
                if (row.seq > lastSeenSeq) {
                  lastSeenSeq = row.seq;
                  send("yjs-update", {
                    type: "yjs-update",
                    seq: row.seq,
                    updateBase64: row.updateBase64,
                    actorId: row.actorId,
                    originClientId: -1,
                  });
                }
              }
            })
            .catch(() => {
              send("permissions", { accessLevel: "NONE" });
              cleanup();
            });
        }, 2500);

        const keepaliveTimer = setInterval(() => {
          if (closed) {
            return;
          }
          try {
            controller.enqueue(new TextEncoder().encode(": keepalive\n\n"));
          } catch {
            cleanup();
          }
        }, 15_000);

        const cleanup = () => {
          if (closed) {
            return;
          }
          closed = true;
          unsubscribe();
          clearInterval(catchupTimer);
          clearInterval(keepaliveTimer);
          if (clientId !== null) {
            realtimeBroker.removeAwareness(id, clientId);
          }
          try {
            controller.close();
          } catch {
            // Already closed
          }
        };

        request.signal.addEventListener("abort", cleanup, { once: true });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error, "Failed to open realtime stream");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await enforceRateLimit(realtimeSyncRateLimiter, `sync:${user.id}`);

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = realtimePostSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error);
    }

    const payload = parsed.data;

    switch (payload.action) {
      case "seed": {
        const result = await seedDocumentCrdtIfEmpty(
          id,
          user.id,
          payload.clientId,
          payload.updateBase64,
          payload.htmlSnapshot,
        );
        return NextResponse.json(result);
      }

      case "update": {
        const result = await appendDocumentCrdtUpdate(
          id,
          user.id,
          payload.clientId,
          payload.updateBase64,
          payload.htmlSnapshot,
        );
        return NextResponse.json(result);
      }

      case "title": {
        const result = await updateDocumentTitleRealtime(
          id,
          user.id,
          payload.clientId,
          payload.title,
        );
        return NextResponse.json(result);
      }

      case "awareness": {
        const perms = await getDocumentPermissionsOrThrow(id);
        if (!canReadDocument(perms, user.id)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        realtimeBroker.setAwareness(
          id,
          payload.clientId,
          user.id,
          payload.awarenessBase64,
        );
        return NextResponse.json({ ok: true });
      }

      case "leave": {
        realtimeBroker.removeAwareness(id, payload.clientId);
        return NextResponse.json({ ok: true });
      }
    }
  } catch (error) {
    return errorResponse(error, "Failed to sync document changes");
  }
}
