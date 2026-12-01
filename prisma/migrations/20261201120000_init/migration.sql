-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Mp" (
    "henkiloNro" INTEGER NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "callingName" TEXT NOT NULL,
    "partyCode" TEXT NOT NULL,
    "partyName" TEXT NOT NULL,
    "constituency" TEXT,
    "seatNumber" INTEGER,
    "isMinister" BOOLEAN NOT NULL DEFAULT false,
    "sourceUrl" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mp_pkey" PRIMARY KEY ("henkiloNro")
);

-- CreateTable
CREATE TABLE "Vote" (
    "aanestysId" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "sessionYear" INTEGER NOT NULL,
    "sessionNumber" INTEGER NOT NULL,
    "voteNumber" INTEGER NOT NULL,
    "votedOn" TEXT NOT NULL,
    "votedAtRaw" TEXT NOT NULL,
    "sessionPvmRaw" TEXT NOT NULL,
    "titleFi" TEXT NOT NULL,
    "titleSv" TEXT NOT NULL,
    "itemTitle" TEXT NOT NULL,
    "matterId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "jaaCount" INTEGER NOT NULL,
    "eiCount" INTEGER NOT NULL,
    "abstainCount" INTEGER NOT NULL,
    "absentCount" INTEGER NOT NULL,
    "votePageUrl" TEXT NOT NULL,
    "minutesUrl" TEXT NOT NULL,
    "matterUrl" TEXT NOT NULL,
    "apiUrl" TEXT NOT NULL,
    "ballotsApiUrl" TEXT NOT NULL,

    CONSTRAINT "Vote_pkey" PRIMARY KEY ("aanestysId")
);

-- CreateTable
CREATE TABLE "VoteCard" (
    "id" SERIAL NOT NULL,
    "aanestysId" INTEGER NOT NULL,
    "theme" TEXT NOT NULL,
    "questionFi" TEXT NOT NULL,
    "backgroundFi" TEXT NOT NULL,
    "jaaMeansFi" TEXT NOT NULL,
    "eiMeansFi" TEXT NOT NULL,
    "keywordsFi" TEXT[],
    "reviewed" BOOLEAN NOT NULL,
    "reviewedOn" TEXT NOT NULL,

    CONSTRAINT "VoteCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ballot" (
    "id" SERIAL NOT NULL,
    "aanestysId" INTEGER NOT NULL,
    "henkiloNro" INTEGER NOT NULL,
    "choice" TEXT NOT NULL,
    "partyCode" TEXT NOT NULL,
    "rawChoice" TEXT NOT NULL,

    CONSTRAINT "Ballot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestRun" (
    "id" SERIAL NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "mpCount" INTEGER NOT NULL DEFAULT 0,
    "voteCount" INTEGER NOT NULL DEFAULT 0,
    "ballotCount" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,

    CONSTRAINT "IngestRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vote_slug_key" ON "Vote"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "VoteCard_aanestysId_key" ON "VoteCard"("aanestysId");

-- CreateIndex
CREATE UNIQUE INDEX "Ballot_aanestysId_henkiloNro_key" ON "Ballot"("aanestysId", "henkiloNro");

-- AddForeignKey
ALTER TABLE "VoteCard" ADD CONSTRAINT "VoteCard_aanestysId_fkey" FOREIGN KEY ("aanestysId") REFERENCES "Vote"("aanestysId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ballot" ADD CONSTRAINT "Ballot_aanestysId_fkey" FOREIGN KEY ("aanestysId") REFERENCES "Vote"("aanestysId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ballot" ADD CONSTRAINT "Ballot_henkiloNro_fkey" FOREIGN KEY ("henkiloNro") REFERENCES "Mp"("henkiloNro") ON DELETE CASCADE ON UPDATE CASCADE;

