CREATE TABLE "ChatbotSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ChatbotSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ChatbotSettings_singleton" CHECK ("id" = 1)
);

INSERT INTO "ChatbotSettings" ("id") VALUES (1);
