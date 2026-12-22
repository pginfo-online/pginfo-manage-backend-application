-- CreateTable
CREATE TABLE "feedback_surveys" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "propertyId" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "isAutomatic" BOOLEAN NOT NULL,
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_surveys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_responses" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "propertyId" UUID,
    "surveyId" TEXT NOT NULL,
    "surveyTitle" TEXT NOT NULL,
    "residentId" TEXT,
    "residentName" TEXT NOT NULL,
    "roomNumber" TEXT,
    "score" DOUBLE PRECISION NOT NULL,
    "scale" INTEGER NOT NULL,
    "sentiment" TEXT NOT NULL,
    "categoryScores" JSONB,
    "comments" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_dispatches" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "surveyId" TEXT NOT NULL,
    "residentId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "accepted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "feedback_dispatches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "feedback_surveys_organizationId_propertyId_createdAt_idx" ON "feedback_surveys"("organizationId", "propertyId", "createdAt");

-- CreateIndex
CREATE INDEX "feedback_responses_organizationId_propertyId_submittedAt_idx" ON "feedback_responses"("organizationId", "propertyId", "submittedAt");

-- CreateIndex
CREATE INDEX "feedback_responses_organizationId_surveyId_idx" ON "feedback_responses"("organizationId", "surveyId");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_dispatches_organizationId_propertyId_surveyId_resi_key" ON "feedback_dispatches"("organizationId", "propertyId", "surveyId", "residentId", "day");

