-- Idempotencia de eventos QR capturados sin conexión.
ALTER TABLE "Asistencia"
ADD COLUMN "eventoOfflineId" TEXT;

CREATE UNIQUE INDEX "Asistencia_eventoOfflineId_key"
ON "Asistencia"("eventoOfflineId");
