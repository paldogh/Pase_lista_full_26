import * as SQLite from "expo-sqlite";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Base de datos local de Pase de Lista.
 * Alcance inicial: SOLO QR. No almacena datos faciales.
 * Las asistencias PENDIENTES también forman la cola de sincronización.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync("pase_lista.db");
  }

  const db = await databasePromise;

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS alumnos_locales (
      id TEXT PRIMARY KEY NOT NULL,
      matricula TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      apellidoPaterno TEXT,
      apellidoMaterno TEXT,
      grupoId TEXT,
      grupoNombre TEXT,
      activo INTEGER NOT NULL DEFAULT 1,
      actualizadoEn TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_alumnos_locales_matricula
      ON alumnos_locales(matricula);

    CREATE TABLE IF NOT EXISTS asistencias_locales (
      id TEXT PRIMARY KEY NOT NULL,
      alumnoId TEXT NOT NULL,
      matricula TEXT NOT NULL,
      docenteId TEXT NOT NULL,
      sesionQrId TEXT,
      tipoRegistro TEXT NOT NULL
        CHECK (tipoRegistro IN ('ENTRADA', 'SALIDA')),
      fechaHora TEXT NOT NULL,
      fechaLocal TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'PRESENTE',
      estadoSync TEXT NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estadoSync IN ('PENDIENTE', 'SINCRONIZADO', 'ERROR')),
      serverId TEXT,
      intentosSync INTEGER NOT NULL DEFAULT 0,
      errorSync TEXT,
      creadoEn TEXT NOT NULL,
      sincronizadoEn TEXT,
      UNIQUE(matricula, fechaLocal, tipoRegistro)
    );

    CREATE INDEX IF NOT EXISTS idx_asistencias_locales_sync
      ON asistencias_locales(estadoSync, creadoEn);

    CREATE INDEX IF NOT EXISTS idx_asistencias_locales_fecha
      ON asistencias_locales(fechaLocal, matricula);

    CREATE TABLE IF NOT EXISTS configuracion_local (
      clave TEXT PRIMARY KEY NOT NULL,
      valor TEXT,
      actualizadoEn TEXT NOT NULL
    );
  `);

  return db;
}

/** No llamar después de cada registro; solo para mantenimiento o pruebas. */
export async function closeDatabase(): Promise<void> {
  if (!databasePromise) return;
  const db = await databasePromise;
  await db.closeAsync();
  databasePromise = null;
}
