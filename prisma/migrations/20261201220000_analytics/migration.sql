-- CreateTable
CREATE TABLE "AnalyticsCounter" (
    "id" SERIAL NOT NULL,
    "day" TEXT NOT NULL,
    "hour" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "path" TEXT NOT NULL DEFAULT '',
    "referrerHost" TEXT NOT NULL DEFAULT '',
    "utmSource" TEXT NOT NULL DEFAULT '',
    "utmMedium" TEXT NOT NULL DEFAULT '',
    "utmCampaign" TEXT NOT NULL DEFAULT '',
    "device" TEXT NOT NULL DEFAULT '',
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AnalyticsCounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsVisitor" (
    "day" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,

    CONSTRAINT "AnalyticsVisitor_pkey" PRIMARY KEY ("day","visitorHash")
);

-- CreateTable
CREATE TABLE "AnalyticsSalt" (
    "day" TEXT NOT NULL,
    "salt" TEXT NOT NULL,

    CONSTRAINT "AnalyticsSalt_pkey" PRIMARY KEY ("day")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsCounter_bucket_key" ON "AnalyticsCounter"("day", "hour", "kind", "path", "referrerHost", "utmSource", "utmMedium", "utmCampaign", "device");

-- CreateIndex
CREATE INDEX "AnalyticsCounter_day_idx" ON "AnalyticsCounter"("day");

-- CreateIndex
CREATE INDEX "AnalyticsVisitor_day_idx" ON "AnalyticsVisitor"("day");
