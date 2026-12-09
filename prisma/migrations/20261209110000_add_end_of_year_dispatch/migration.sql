-- CreateTable
CREATE TABLE IF NOT EXISTS "EndOfYearCampaign" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'default',
    "title" TEXT NOT NULL DEFAULT 'Comunicado de Fim de Ano',
    "templateMessage" TEXT NOT NULL,
    "aiContext" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "batchSize" INTEGER NOT NULL DEFAULT 40,
    "intervalHours" INTEGER NOT NULL DEFAULT 5,
    "dailyLimit" INTEGER NOT NULL DEFAULT 200,
    "startHour" INTEGER NOT NULL DEFAULT 8,
    "endHour" INTEGER NOT NULL DEFAULT 20,
    "allowWeekends" BOOLEAN NOT NULL DEFAULT false,
    "useAiVariation" BOOLEAN NOT NULL DEFAULT true,
    "lastBatchRunAt" TIMESTAMP(3),
    "nextBatchRunAt" TIMESTAMP(3),
    "sentTodayCount" INTEGER NOT NULL DEFAULT 0,
    "sentTodayDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EndOfYearCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "EndOfYearContact" (
    "id" TEXT NOT NULL,
    "campaignKey" TEXT NOT NULL DEFAULT 'default',
    "patientName" TEXT NOT NULL,
    "rawPhone" TEXT,
    "phone" TEXT,
    "hasPhone" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "sentMessage" TEXT,
    "sentAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EndOfYearContact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "EndOfYearCampaign_key_key" ON "EndOfYearCampaign"("key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EndOfYearContact_campaignKey_status_hasPhone_idx" ON "EndOfYearContact"("campaignKey", "status", "hasPhone");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EndOfYearContact_phone_idx" ON "EndOfYearContact"("phone");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EndOfYearContact_patientName_idx" ON "EndOfYearContact"("patientName");
