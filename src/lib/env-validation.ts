/**
 * Environment variable validation
 * Validates required environment variables at startup
 */

interface EnvConfig {
  NEXTAUTH_URL?: string
  NEXTAUTH_SECRET?: string
  DATABASE_URL?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GOOGLE_TRANSLATE_API_KEY?: string
  NODE_ENV?: string
}

const requiredEnvVars: (keyof EnvConfig)[] = [
  'NEXTAUTH_SECRET',
  'DATABASE_URL',
]

const recommendedEnvVars: (keyof EnvConfig)[] = [
  'NEXTAUTH_URL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_TRANSLATE_API_KEY',
]

/**
 * Validates environment variables
 * @throws Error if required variables are missing
 */
export function validateEnv(): void {
  const missing: string[] = []
  const warnings: string[] = []

  // Check required variables
  for (const varName of requiredEnvVars) {
    if (!process.env[varName]) {
      missing.push(varName)
    }
  }

  // Check recommended variables
  for (const varName of recommendedEnvVars) {
    if (!process.env[varName]) {
      warnings.push(varName)
    }
  }

  // Throw error if required variables are missing
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'Please set these variables in your .env file or environment.'
    )
  }

  // Log warnings for recommended variables
  if (warnings.length > 0 && process.env.NODE_ENV !== 'test') {
    console.warn(
      `Warning: Recommended environment variables not set: ${warnings.join(', ')}\n` +
      'Some features may not work correctly without these variables.'
    )
  }

  // Validate NEXTAUTH_SECRET length in production
  if (process.env.NODE_ENV === 'production' && process.env.NEXTAUTH_SECRET) {
    if (process.env.NEXTAUTH_SECRET.length < 32) {
      throw new Error(
        'NEXTAUTH_SECRET must be at least 32 characters long in production'
      )
    }
  }
}

/**
 * Get environment variable with validation
 */
export function getEnvVar(name: keyof EnvConfig, defaultValue?: string): string {
  const value = process.env[name] || defaultValue
  if (!value && requiredEnvVars.includes(name)) {
    throw new Error(`Required environment variable ${name} is not set`)
  }
  return value || ''
}

