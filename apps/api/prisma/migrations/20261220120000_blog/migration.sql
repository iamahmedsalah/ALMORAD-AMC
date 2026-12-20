-- CreateEnum
CREATE TYPE "BlogStatus" AS ENUM ('DRAFT', 'REVIEW', 'CHANGES', 'READY', 'PUBLISHED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "BlogPost" (
    "id" UUID NOT NULL,
    "authorId" UUID NOT NULL,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogTranslation" (
    "id" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "locale" VARCHAR(2) NOT NULL,
    "status" "BlogStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "draft" JSONB NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "liveId" UUID,

    CONSTRAINT "BlogTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogRevision" (
    "id" UUID NOT NULL,
    "translationId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "data" JSONB NOT NULL,
    "mediaIds" UUID[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogSlug" (
    "locale" VARCHAR(2) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "translationId" UUID NOT NULL,

    CONSTRAINT "BlogSlug_pkey" PRIMARY KEY ("locale","slug")
);

-- CreateTable
CREATE TABLE "BlogMedia" (
    "id" UUID NOT NULL,
    "translationId" UUID NOT NULL,
    "uploaderId" UUID NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlogPost_authorId_idx" ON "BlogPost"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTranslation_idempotencyKey_key" ON "BlogTranslation"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTranslation_liveId_key" ON "BlogTranslation"("liveId");

-- CreateIndex
CREATE INDEX "BlogTranslation_locale_featured_publishedAt_idx" ON "BlogTranslation"("locale", "featured", "publishedAt");

-- CreateIndex
CREATE INDEX "BlogTranslation_status_updatedAt_idx" ON "BlogTranslation"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTranslation_postId_locale_key" ON "BlogTranslation"("postId", "locale");

-- CreateIndex
CREATE INDEX "BlogRevision_translationId_createdAt_idx" ON "BlogRevision"("translationId", "createdAt");

-- CreateIndex
CREATE INDEX "BlogRevision_mediaIds_idx" ON "BlogRevision" USING GIN ("mediaIds");

-- CreateIndex
CREATE INDEX "BlogSlug_translationId_idx" ON "BlogSlug"("translationId");

-- CreateIndex
CREATE UNIQUE INDEX "BlogMedia_path_key" ON "BlogMedia"("path");

-- CreateIndex
CREATE INDEX "BlogMedia_translationId_idx" ON "BlogMedia"("translationId");

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogTranslation" ADD CONSTRAINT "BlogTranslation_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogTranslation" ADD CONSTRAINT "BlogTranslation_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "BlogRevision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogRevision" ADD CONSTRAINT "BlogRevision_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "BlogTranslation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogSlug" ADD CONSTRAINT "BlogSlug_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "BlogTranslation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogMedia" ADD CONSTRAINT "BlogMedia_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "BlogTranslation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogMedia" ADD CONSTRAINT "BlogMedia_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Only published translations can occupy a locale's featured slot.
ALTER TABLE "BlogTranslation" ADD CONSTRAINT "BlogTranslation_public_state" CHECK (
  "locale" IN ('ar', 'en') AND ("liveId" IS NOT NULL OR NOT "featured") AND
  ("liveId" IS NULL OR ("publishedAt" IS NOT NULL AND "status" <> 'ARCHIVED'))
);
CREATE UNIQUE INDEX "BlogTranslation_pinned_locale" ON "BlogTranslation" ("locale") WHERE "featured";
