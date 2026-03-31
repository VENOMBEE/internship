import NextAuth from "next-auth/next"
import { authOptions } from "@/lib/auth"

const handler = NextAuth(authOptions)

// These exports are needed for API Routes in App Router
const auth = async (req: Request, ...args: any[]) => {
  try {
    return await handler(req, ...args)
  } catch (error) {
    console.error('NextAuth Error:', error)
    return new Response(JSON.stringify({ error: 'Internal authentication error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

export { auth as GET, auth as POST }