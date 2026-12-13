BEGIN;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'VIEWER');

-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('NONE', 'LEFT', 'FRONT', 'RIGHT');

-- CreateEnum
CREATE TYPE "Mode" AS ENUM ('STANDBY', 'AUTOMATIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "Movement" AS ENUM ('STOP', 'FORWARD', 'LEFT', 'RIGHT', 'REVERSE');

-- CreateEnum
CREATE TYPE "CommandType" AS ENUM ('MOVEMENT', 'PUMP', 'SERVO', 'MODE', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "CommandStatus" AS ENUM ('PENDING', 'ACKNOWLEDGED', 'REJECTED', 'EXPIRED', 'FAILED');

-- CreateEnum
CREATE TYPE "IncidentStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('INFO', 'WARNING', 'ERROR');

-- AlterTable
ALTER TABLE "sensor_readings" ADD COLUMN     "direction" "Direction" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "readingId" TEXT,
ADD COLUMN     "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "robotId" TEXT;

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "robot_status" (
    "robotId" TEXT NOT NULL,
    "connected" BOOLEAN NOT NULL DEFAULT false,
    "mode" "Mode" NOT NULL DEFAULT 'STANDBY',
    "movement" "Movement" NOT NULL DEFAULT 'STOP',
    "pumpOn" BOOLEAN NOT NULL DEFAULT false,
    "servoAngle" INTEGER NOT NULL DEFAULT 90,
    "emergency" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMPTZ(3),
    "telemetryAt" TIMESTAMPTZ(3),

    CONSTRAINT "robot_status_pkey" PRIMARY KEY ("robotId")
);

-- CreateTable
CREATE TABLE "control_commands" (
    "id" TEXT NOT NULL,
    "robotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "CommandType" NOT NULL,
    "value" JSONB NOT NULL,
    "status" "CommandStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "acknowledgedAt" TIMESTAMPTZ(3),
    "failureReason" TEXT,

    CONSTRAINT "control_commands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fire_incidents" (
    "id" TEXT NOT NULL,
    "robotId" TEXT NOT NULL,
    "direction" "Direction" NOT NULL,
    "detectedAt" TIMESTAMPTZ(3) NOT NULL,
    "pumpOn" BOOLEAN NOT NULL DEFAULT false,
    "status" "IncidentStatus" NOT NULL DEFAULT 'OPEN',
    "endedAt" TIMESTAMPTZ(3),
    "details" TEXT,

    CONSTRAINT "fire_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_logs" (
    "id" TEXT NOT NULL,
    "robotId" TEXT,
    "eventType" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "message" TEXT NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_logs_pkey" PRIMARY KEY ("id")
);

-- Preserve existing readings with stable identifiers and unknown direction.
INSERT INTO "robot_status" ("robotId") VALUES ('001'), ('sim-001');
UPDATE "sensor_readings"
SET "robotId" = '001',
    "readingId" = 'legacy-' || "id",
    "receivedAt" = "recordedAt" AT TIME ZONE 'UTC';
ALTER TABLE "sensor_readings" ALTER COLUMN "robotId" SET NOT NULL,
    ALTER COLUMN "readingId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "control_commands_robotId_createdAt_idx" ON "control_commands"("robotId", "createdAt");

-- CreateIndex
CREATE INDEX "control_commands_status_expiresAt_idx" ON "control_commands"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "control_commands_userId_idx" ON "control_commands"("userId");

-- CreateIndex
CREATE INDEX "fire_incidents_robotId_detectedAt_idx" ON "fire_incidents"("robotId", "detectedAt");

-- CreateIndex
CREATE INDEX "fire_incidents_robotId_status_idx" ON "fire_incidents"("robotId", "status");

-- CreateIndex
CREATE INDEX "system_logs_robotId_timestamp_idx" ON "system_logs"("robotId", "timestamp");

-- CreateIndex
CREATE INDEX "sensor_readings_robotId_recordedAt_idx" ON "sensor_readings"("robotId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "sensor_readings_robotId_readingId_key" ON "sensor_readings"("robotId", "readingId");

-- AddForeignKey
ALTER TABLE "sensor_readings" ADD CONSTRAINT "sensor_readings_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "robot_status"("robotId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "control_commands" ADD CONSTRAINT "control_commands_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "robot_status"("robotId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "control_commands" ADD CONSTRAINT "control_commands_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fire_incidents" ADD CONSTRAINT "fire_incidents_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "robot_status"("robotId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_logs" ADD CONSTRAINT "system_logs_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "robot_status"("robotId") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
