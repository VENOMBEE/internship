declare module "next-auth" {
  interface Session {
    user?: {
      id?: string
      name?: string | null
      email?: string | null
      image?: string | null
      role?: string
      isPremium?: boolean
      premiumUntil?: string | null
    }
  }

  interface User {
    id: string
    name?: string | null
    email?: string | null
    image?: string | null
    role?: string
    isPremium?: boolean
    premiumUntil?: string | null
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string
    isPremium?: boolean
    premiumUntil?: string | null
  }
} 
