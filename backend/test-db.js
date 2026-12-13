import { prisma } from './database/client.js'

try {
  console.log(await prisma.sensorReading.count())
  console.log('Database connected successfully!')
} finally {
  await prisma.$disconnect()
}