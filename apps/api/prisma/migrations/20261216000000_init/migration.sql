-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "CvStatus" AS ENUM ('DRAFT', 'DOWNLOADED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'ESEWA', 'KHALTI', 'OTHER');

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "name" "RoleName" NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(32),
    "password_hash" TEXT NOT NULL,
    "role_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "last_login_at" TIMESTAMPTZ(3),
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "family_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "rotated_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "ip" VARCHAR(64),
    "user_agent" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cv_templates" (
    "id" UUID NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "accent_color" CHAR(7) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cv_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cvs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "candidate_name" VARCHAR(161) NOT NULL DEFAULT '',
    "data" JSONB NOT NULL,
    "status" "CvStatus" NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "photo_key" TEXT,
    "first_downloaded_at" TIMESTAMPTZ(3),
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cvs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cv_downloads" (
    "id" UUID NOT NULL,
    "cv_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "cv_revision" INTEGER NOT NULL,
    "candidate_name" VARCHAR(161) NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "ip" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_downloads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cv_charges" (
    "id" UUID NOT NULL,
    "cv_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "download_id" UUID NOT NULL,
    "pricing_setting_id" UUID NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "cv_title" VARCHAR(120) NOT NULL,
    "paid_minor" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_charges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "reference_number" VARCHAR(120),
    "notes" VARCHAR(1000),
    "received_on" DATE NOT NULL,
    "recorded_by_id" UUID NOT NULL,
    "allocated_minor" INTEGER NOT NULL DEFAULT 0,
    "idempotency_key" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "charge_id" UUID NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_settings" (
    "id" UUID NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "note" VARCHAR(300),
    "created_by_id" UUID,
    "effective_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(60) NOT NULL,
    "entity_type" VARCHAR(40),
    "entity_id" VARCHAR(64),
    "summary" VARCHAR(500) NOT NULL,
    "metadata" JSONB,
    "ip" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "users_is_active_idx" ON "users"("is_active");

-- CreateIndex
CREATE INDEX "users_created_at_idx" ON "users"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "cv_templates_key_key" ON "cv_templates"("key");

-- CreateIndex
CREATE INDEX "cvs_user_id_archived_at_updated_at_idx" ON "cvs"("user_id", "archived_at", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "cvs_template_id_idx" ON "cvs"("template_id");

-- CreateIndex
CREATE INDEX "cvs_status_idx" ON "cvs"("status");

-- CreateIndex
CREATE INDEX "cv_downloads_cv_id_created_at_idx" ON "cv_downloads"("cv_id", "created_at");

-- CreateIndex
CREATE INDEX "cv_downloads_user_id_created_at_idx" ON "cv_downloads"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "cv_downloads_template_id_idx" ON "cv_downloads"("template_id");

-- CreateIndex
CREATE UNIQUE INDEX "cv_charges_cv_id_key" ON "cv_charges"("cv_id");

-- CreateIndex
CREATE UNIQUE INDEX "cv_charges_download_id_key" ON "cv_charges"("download_id");

-- CreateIndex
CREATE INDEX "cv_charges_user_id_created_at_idx" ON "cv_charges"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "cv_charges_created_at_idx" ON "cv_charges"("created_at");

-- CreateIndex
CREATE INDEX "cv_charges_pricing_setting_id_idx" ON "cv_charges"("pricing_setting_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_idempotency_key_key" ON "payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "payments_user_id_received_on_idx" ON "payments"("user_id", "received_on");

-- CreateIndex
CREATE INDEX "payments_received_on_idx" ON "payments"("received_on");

-- CreateIndex
CREATE INDEX "payments_recorded_by_id_idx" ON "payments"("recorded_by_id");

-- CreateIndex
CREATE INDEX "payment_allocations_charge_id_idx" ON "payment_allocations"("charge_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_allocations_payment_id_charge_id_key" ON "payment_allocations"("payment_id", "charge_id");

-- CreateIndex
CREATE INDEX "pricing_settings_effective_from_idx" ON "pricing_settings"("effective_from" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cvs" ADD CONSTRAINT "cvs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cvs" ADD CONSTRAINT "cvs_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "cv_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_downloads" ADD CONSTRAINT "cv_downloads_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_downloads" ADD CONSTRAINT "cv_downloads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_downloads" ADD CONSTRAINT "cv_downloads_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "cv_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_charges" ADD CONSTRAINT "cv_charges_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_charges" ADD CONSTRAINT "cv_charges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_charges" ADD CONSTRAINT "cv_charges_download_id_fkey" FOREIGN KEY ("download_id") REFERENCES "cv_downloads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_charges" ADD CONSTRAINT "cv_charges_pricing_setting_id_fkey" FOREIGN KEY ("pricing_setting_id") REFERENCES "pricing_settings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_charge_id_fkey" FOREIGN KEY ("charge_id") REFERENCES "cv_charges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_settings" ADD CONSTRAINT "pricing_settings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Integrity rules Prisma cannot express. These hold even if application code,
-- a script or a person at a SQL prompt gets it wrong.
-- ---------------------------------------------------------------------------

ALTER TABLE "pricing_settings"
    ADD CONSTRAINT "pricing_settings_amount_check" CHECK ("amount_minor" >= 0);

ALTER TABLE "cv_charges"
    ADD CONSTRAINT "cv_charges_amount_check" CHECK ("amount_minor" >= 0),
    ADD CONSTRAINT "cv_charges_paid_check" CHECK ("paid_minor" BETWEEN 0 AND "amount_minor");

ALTER TABLE "payments"
    ADD CONSTRAINT "payments_amount_check" CHECK ("amount_minor" > 0),
    ADD CONSTRAINT "payments_allocated_check" CHECK ("allocated_minor" BETWEEN 0 AND "amount_minor");

ALTER TABLE "payment_allocations"
    ADD CONSTRAINT "payment_allocations_amount_check" CHECK ("amount_minor" > 0);

CREATE FUNCTION "forbid_history_change"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% on % is not allowed: this history is permanent', TG_OP, TG_TABLE_NAME;
END;
$$;

-- Financial and audit history can never be deleted.
CREATE TRIGGER "cv_charges_no_delete" BEFORE DELETE ON "cv_charges"
    FOR EACH ROW EXECUTE FUNCTION "forbid_history_change"();
CREATE TRIGGER "payments_no_delete" BEFORE DELETE ON "payments"
    FOR EACH ROW EXECUTE FUNCTION "forbid_history_change"();
CREATE TRIGGER "cv_downloads_no_delete" BEFORE DELETE ON "cv_downloads"
    FOR EACH ROW EXECUTE FUNCTION "forbid_history_change"();
CREATE TRIGGER "payment_allocations_no_change" BEFORE UPDATE OR DELETE ON "payment_allocations"
    FOR EACH ROW EXECUTE FUNCTION "forbid_history_change"();
CREATE TRIGGER "audit_logs_no_change" BEFORE UPDATE OR DELETE ON "audit_logs"
    FOR EACH ROW EXECUTE FUNCTION "forbid_history_change"();

-- What was billed and what was received can never be edited; only the running
-- paid/allocated totals move.
CREATE TRIGGER "cv_charges_immutable" BEFORE UPDATE ON "cv_charges"
    FOR EACH ROW WHEN (
        (OLD."id", OLD."cv_id", OLD."user_id", OLD."download_id", OLD."pricing_setting_id",
         OLD."amount_minor", OLD."currency", OLD."cv_title", OLD."created_at")
        IS DISTINCT FROM
        (NEW."id", NEW."cv_id", NEW."user_id", NEW."download_id", NEW."pricing_setting_id",
         NEW."amount_minor", NEW."currency", NEW."cv_title", NEW."created_at")
    ) EXECUTE FUNCTION "forbid_history_change"();
CREATE TRIGGER "payments_immutable" BEFORE UPDATE ON "payments"
    FOR EACH ROW WHEN (
        (OLD."id", OLD."user_id", OLD."amount_minor", OLD."currency", OLD."method",
         OLD."reference_number", OLD."notes", OLD."received_on", OLD."recorded_by_id",
         OLD."idempotency_key", OLD."created_at")
        IS DISTINCT FROM
        (NEW."id", NEW."user_id", NEW."amount_minor", NEW."currency", NEW."method",
         NEW."reference_number", NEW."notes", NEW."received_on", NEW."recorded_by_id",
         NEW."idempotency_key", NEW."created_at")
    ) EXECUTE FUNCTION "forbid_history_change"();
