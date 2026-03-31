import { PrismaClient } from '@prisma/client'
import { validateEnv } from './env-validation'

// Validate environment variables on module load (server-side only)
if (typeof window === 'undefined') {
  try {
    validateEnv()
  } catch (error) {
    // Only throw in production, warn in development
    if (process.env.NODE_ENV === 'production') {
      throw error
    } else {
      console.warn('Environment validation warning:', (error as Error).message)
    }
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  // Note: DATABASE_URL should be set in .env file
  // For PostgreSQL: postgresql://user:password@host:5432/database
})

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma 
