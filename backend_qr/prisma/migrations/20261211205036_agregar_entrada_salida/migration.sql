/*
  Warnings:

  - A unique constraint covering the columns `[alumnoId,fechaLocal,tipoRegistro]` on the table `Asistencia` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `fechaLocal` to the `Asistencia` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TipoRegistro" AS ENUM ('ENTRADA', 'SALIDA');

-- AlterTable
ALTER TABLE "Asistencia" ADD COLUMN     "fechaLocal" DATE NOT NULL,
ADD COLUMN     "tipoRegistro" "TipoRegistro" NOT NULL DEFAULT 'ENTRADA';

-- CreateIndex
CREATE INDEX "Asistencia_fechaLocal_tipoRegistro_idx" ON "Asistencia"("fechaLocal", "tipoRegistro");

-- CreateIndex
CREATE UNIQUE INDEX "Asistencia_alumnoId_fechaLocal_tipoRegistro_key" ON "Asistencia"("alumnoId", "fechaLocal", "tipoRegistro");
