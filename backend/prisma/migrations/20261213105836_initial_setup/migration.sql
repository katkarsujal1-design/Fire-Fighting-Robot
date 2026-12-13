-- CreateTable
CREATE TABLE "sensor_readings" (
    "id" SERIAL NOT NULL,
    "leftSensor" INTEGER NOT NULL,
    "frontSensor" INTEGER NOT NULL,
    "rightSensor" INTEGER NOT NULL,
    "fireDetected" BOOLEAN NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sensor_readings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sensor_readings_recordedAt_idx" ON "sensor_readings"("recordedAt");
