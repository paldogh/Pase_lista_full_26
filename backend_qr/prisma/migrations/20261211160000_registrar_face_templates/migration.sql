CREATE TABLE "face_templates" (
    "alumno_id" VARCHAR(128) NOT NULL,
    "embedding_encrypted" BYTEA NOT NULL,
    "model_name" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "face_templates_pkey"
        PRIMARY KEY ("alumno_id")
);