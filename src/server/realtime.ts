// src/server/realtime.ts
import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { authenticateBearerToken, AuthenticatedUser } from "./auth.ts";

interface ClientMeta {
  ws: WebSocket;
  user: AuthenticatedUser;
  examId?: number;
  sessionId?: number;
}

const clients = new Set<ClientMeta>();

export function setupRealtimeServer(httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    let meta: ClientMeta | null = null;
    try {
      const url = new URL(req.url || "/ws", "http://localhost");
      const token = url.searchParams.get("token") || "";
      const examIdParam = url.searchParams.get("examId");
      const sessionIdParam = url.searchParams.get("sessionId");

      const user = token ? await authenticateBearerToken(token) : null;
      if (!user) {
        ws.close(4001, "Unauthorized");
        return;
      }

      meta = {
        ws,
        user,
        examId: examIdParam ? Number(examIdParam) : undefined,
        sessionId: sessionIdParam ? Number(sessionIdParam) : undefined,
      };
      clients.add(meta);

      ws.send(
        JSON.stringify({
          type: "ws:connected",
          payload: { userId: user.id, role: user.role, examId: meta.examId },
        })
      );

      ws.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg?.type === "room:subscribe" && meta) {
            if (msg.examId) meta.examId = Number(msg.examId);
            if (msg.sessionId) meta.sessionId = Number(msg.sessionId);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.on("close", () => {
        if (meta) clients.delete(meta);
      });
    } catch {
      ws.close();
    }
  });

  return wss;
}

export function broadcastExamEvent(
  examId: number,
  eventType: string,
  payload: unknown,
  targetSessionId?: number
) {
  const serialized = JSON.stringify({
    type: eventType,
    examId,
    sessionId: targetSessionId,
    payload,
    timestamp: new Date().toISOString(),
  });

  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;

    // Proctors, Teachers, Admins subscribed to this exam receive all events
    if (
      client.user.role !== "SISWA" &&
      (client.examId === examId || client.examId === undefined)
    ) {
      client.ws.send(serialized);
      continue;
    }

    // Targeted commands to a specific student session (warnings, extra time, terminate)
    if (
      targetSessionId &&
      client.user.role === "SISWA" &&
      client.sessionId === targetSessionId
    ) {
      client.ws.send(serialized);
    }
  }
}
