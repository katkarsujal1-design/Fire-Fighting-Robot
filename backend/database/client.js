import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.ts'

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 5000
}, { schema: process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).searchParams.get('schema') || undefined : undefined })

export const prisma = new PrismaClient({ adapter })
