import * as SQLite from "expo-sqlite";
import NetInfo from "@react-native-community/netinfo";

const API_URL = "https://pase-lista-full-26.onrender.com/api/asistencias/sincronizar-qr";
const DOCENTE_ID = "maestro-001";
const SESION_QR_ID = "qr-001";

export type PendingQrEvent = {
  eventId: string;
  matricula: string;
  docenteId: string;
  sesionQRId: string;
  capturedAt: string;
};

export type QueueStats = {
  pending: number;
  synced: number;
  rejected: number;
  syncing: boolean;
  online: boolean;
};

let dbPromise: ReturnType<typeof SQLite.openDatabaseAsync> | null = null;
let syncInProgress = false;

async function db() {
  if (!dbPromise) dbPromise = SQLite.openDatabaseAsync("pase_lista_offline.db");
  const database = await dbPromise;
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS qr_pending (
      eventId TEXT PRIMARY KEY NOT NULL,
      matricula TEXT NOT NULL,
      docenteId TEXT NOT NULL,
      sesionQRId TEXT NOT NULL,
      capturedAt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      serverMessage TEXT,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      syncedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_qr_pending_status_time
      ON qr_pending(status, capturedAt);
  `);
  return database;
}

function createEventId() {
  return `qr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function enqueueQrAttendance(matricula: string, capturedAt = new Date().toISOString()) {
  const database = await db();
  const event: PendingQrEvent = {
    eventId: createEventId(),
    matricula: matricula.trim(),
    docenteId: DOCENTE_ID,
    sesionQRId: SESION_QR_ID,
    capturedAt,
  };
  await database.runAsync(
    `INSERT INTO qr_pending (eventId, matricula, docenteId, sesionQRId, capturedAt, status)
     VALUES (?, ?, ?, ?, ?, 'PENDING')`,
    event.eventId, event.matricula, event.docenteId, event.sesionQRId, event.capturedAt
  );
  return event;
}

export async function getQrQueueStats(): Promise<QueueStats> {
  const database = await db();
  const rows = await database.getAllAsync<{status: string; total: number}>(
    `SELECT status, COUNT(*) AS total FROM qr_pending GROUP BY status`
  );
  const counts = { PENDING: 0, SYNCED: 0, REJECTED: 0 };
  rows.forEach(row => {
    if (row.status in counts) counts[row.status as keyof typeof counts] = Number(row.total);
  });
  const net = await NetInfo.fetch();
  return {
    pending: counts.PENDING,
    synced: counts.SYNCED,
    rejected: counts.REJECTED,
    syncing: syncInProgress,
    online: Boolean(net.isConnected && net.isInternetReachable !== false),
  };
}

export async function syncQrQueue() {
  if (syncInProgress) return { sent: 0, synced: 0, rejected: 0 };
  const net = await NetInfo.fetch();
  if (!net.isConnected || net.isInternetReachable === false) {
    return { sent: 0, synced: 0, rejected: 0 };
  }

  syncInProgress = true;
  try {
    const database = await db();
    const events = await database.getAllAsync<PendingQrEvent>(
      `SELECT eventId, matricula, docenteId, sesionQRId, capturedAt
       FROM qr_pending WHERE status = 'PENDING'
       ORDER BY capturedAt ASC LIMIT 100`
    );
    if (!events.length) return { sent: 0, synced: 0, rejected: 0 };

    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }),
    });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    const payload = await response.json();
    if (!payload || payload.success !== true || !Array.isArray(payload.results)) {
      throw new Error("Respuesta inválida al sincronizar");
    }

    let synced = 0;
    let rejected = 0;
    for (const result of payload.results as Array<{
      eventId: string; status: "SYNCED" | "DUPLICATE" | "REJECTED";
      message?: string;
    }>) {
      if (!result.eventId) continue;
      if (result.status === "SYNCED" || result.status === "DUPLICATE") {
        await database.runAsync(
          `UPDATE qr_pending SET status = 'SYNCED', serverMessage = ?, syncedAt = ?
           WHERE eventId = ?`,
          result.message || "Sincronizado", new Date().toISOString(), result.eventId
        );
        synced++;
      } else if (result.status === "REJECTED") {
        await database.runAsync(
          `UPDATE qr_pending SET status = 'REJECTED', serverMessage = ? WHERE eventId = ?`,
          result.message || "El servidor rechazó el evento", result.eventId
        );
        rejected++;
      }
      // PENDING se conserva para reintentar, por ejemplo si aún no cumple 20 minutos.
    }
    return { sent: events.length, synced, rejected };
  } finally {
    syncInProgress = false;
  }
}

export async function retryRejectedQrEvents() {
  const database = await db();
  await database.runAsync(
    `UPDATE qr_pending SET status = 'PENDING', serverMessage = NULL WHERE status = 'REJECTED'`
  );
}

export async function subscribeQrSync(onChange: (stats: QueueStats) => void) {
  const refresh = async () => {
    try { onChange(await getQrQueueStats()); } catch {}
  };
  await refresh();
  const unsubscribe = NetInfo.addEventListener(async state => {
    if (state.isConnected && state.isInternetReachable !== false) {
      try { await syncQrQueue(); } catch {}
    }
    await refresh();
  });
  return unsubscribe;
}
