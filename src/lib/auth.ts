import CredentialsProvider from "next-auth/providers/credentials"
import GoogleProvider from "next-auth/providers/google"
import bcrypt from "bcryptjs"
import { OAuth2Client } from "google-auth-library"
import { prisma } from "./prisma"
import { recordLoginAttempt, isAccountLocked } from "./account-lockout"
// import * as admin from 'firebase-admin';
let admin: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  admin = require('firebase-admin');
} catch (error) {
  console.warn('firebase-admin module not found. Secure token verification will be disabled.');
}

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

// Firebase project ID for token verification
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

export const authOptions = {
  // Note: PrismaAdapter can be used with PostgreSQL for better session management
  // adapter: PrismaAdapter(prisma),
  debug: false, // Disable debug to prevent console spam
  useSecureCookies: process.env.NODE_ENV === 'production',
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        googleToken: { label: "Google Token", type: "text" },
        firebaseToken: { label: "Firebase Token", type: "text" }
      },
      async authorize(credentials) {
        // Handle Firebase ID token (from Firebase Google Sign-In)
        if (credentials?.firebaseToken) {
          try {
            // Initialize Firebase Admin if not already initialized
            // We need this to verify the ID token signature securely
            if (admin && !admin.apps.length) {
              try {
                // Check if we have service account credentials
                if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
                  admin.initializeApp({
                    credential: admin.credential.cert({
                      projectId: process.env.FIREBASE_PROJECT_ID,
                      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
                    }),
                  });
                } else {
                  // Fallback for development without service account (INSECURE)
                  // Only if we strictly don't have credentials
                  console.warn('⚠️ FIREBASE_PRIVATE_KEY not found. Using insecure token parsing. Add service account to .env for production security.');
                }
              } catch (initError) {
                console.error('Firebase Admin init error:', initError);
              }
            }

            let email = '';
            let name = '';
            let picture = '';

            // Try secure verification first
            if (admin && admin.apps.length) {
              try {
                const decodedToken = await admin.auth().verifyIdToken(credentials.firebaseToken);
                email = decodedToken.email || '';
                name = decodedToken.name || '';
                picture = decodedToken.picture || '';
              } catch (verifyError) {
                console.error('Token verification failed:', verifyError);
                throw new Error('Invalid Firebase token signature');
              }
            } else {
              // SECURITY FIX: Removed insecure fallback that parsed JWT without signature verification
              // Firebase Admin SDK must be properly configured for authentication to work
              console.error('Firebase Admin SDK not initialized. Please configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables.');
              throw new Error('Authentication service unavailable. Please try again later.');
            }

            if (!email) throw new Error('Invalid Firebase token: missing email');

            // Find or create user
            let user = await prisma.user.findUnique({
              where: { email },
              select: {
                id: true,
                email: true,
                name: true,
                image: true,
                role: true,
                isPremium: true,
                premiumUntil: true,
              }
            });

            if (!user) {
              user = await prisma.user.create({
                data: {
                  email,
                  name: name || null,
                  image: picture || null,
                  role: 'user',
                },
                select: {
                  id: true,
                  email: true,
                  name: true,
                  image: true,
                  role: true,
                  isPremium: true,
                  premiumUntil: true,
                }
              });

              // Create signup alert
              try {
                await prisma.alert.create({
                  data: {
                    type: 'signup',
                    title: 'New User Signup',
                    message: `${user.name || 'A new user'} (${user.email}) has signed up via Firebase Google Auth.`,
                    userId: user.id,
                    isRead: false
                  }
                });
              } catch (alertError) {
                console.error('Error creating signup alert:', alertError);
              }
            } else {
              // Update user info if changed
              if (name !== user.name || picture !== user.image) {
                user = await prisma.user.update({
                  where: { email },
                  data: {
                    name: name || user.name,
                    image: picture || user.image,
                  },
                  select: {
                    id: true,
                    email: true,
                    name: true,
                    image: true,
                    role: true,
                    isPremium: true,
                    premiumUntil: true,
                  }
                });
              }
            }

            return {
              id: user.id,
              email: user.email,
              name: user.name,
              image: user.image,
              role: user.role,
              isPremium: user.isPremium || user.role === 'owner' || user.role === 'admin' || user.role === 'intern',
              premiumUntil: user.premiumUntil,
            };
          } catch (error) {
            console.error('Firebase token verification error:', error);
            throw new Error('Invalid Firebase token');
          }
        }

        // Handle Google Identity Services token (legacy support)
        if (credentials?.googleToken) {
          try {
            const ticket = await googleClient.verifyIdToken({
              idToken: credentials.googleToken,
              audience: process.env.GOOGLE_CLIENT_ID,
            });

            const payload = ticket.getPayload();
            if (!payload?.email) {
              throw new Error('Invalid Google token');
            }

            // Find or create user
            let user = await prisma.user.findUnique({
              where: { email: payload.email },
              select: {
                id: true,
                email: true,
                name: true,
                image: true,
                role: true,
                isPremium: true,
                premiumUntil: true,
              }
            });

            if (!user) {
              user = await prisma.user.create({
                data: {
                  email: payload.email,
                  name: payload.name || null,
                  image: payload.picture || null,
                  role: 'user',
                },
                select: {
                  id: true,
                  email: true,
                  name: true,
                  image: true,
                  role: true,
                  isPremium: true,
                  premiumUntil: true,
                }
              });

              // Create signup alert
              try {
                await prisma.alert.create({
                  data: {
                    type: 'signup',
                    title: 'New User Signup',
                    message: `${user.name || 'A new user'} (${user.email}) has signed up via Google.`,
                    userId: user.id,
                    isRead: false
                  }
                });
              } catch (alertError) {
                console.error('Error creating signup alert:', alertError);
              }
            } else {
              // Update user info if changed
              if (payload.name !== user.name || payload.picture !== user.image) {
                user = await prisma.user.update({
                  where: { email: payload.email },
                  data: {
                    name: payload.name || user.name,
                    image: payload.picture || user.image,
                  },
                  select: {
                    id: true,
                    email: true,
                    name: true,
                    image: true,
                    role: true,
                    isPremium: true,
                    premiumUntil: true,
                  }
                });
              }
            }

            return {
              id: user.id,
              email: user.email,
              name: user.name,
              image: user.image,
              role: user.role,
              isPremium: user.isPremium || user.role === 'owner' || user.role === 'admin' || user.role === 'intern',
              premiumUntil: user.premiumUntil,
            };
          } catch (error) {
            console.error('Google token verification error:', error);
            throw new Error('Invalid Google token');
          }
        }

        // Handle regular email/password credentials
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Invalid credentials')
        }

        const email = credentials.email.toLowerCase().trim();

        // Check if account is locked before attempting login
        const lockStatus = await isAccountLocked(email);
        if (lockStatus.isLocked) {
          throw new Error(`ACCOUNT_LOCKED:${lockStatus.remainingMinutes}`);
        }

        const user = await prisma.user.findUnique({
          where: {
            email: email
          },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            password: true,
            role: true,
            isPremium: true,
            premiumUntil: true
          }
        })

        if (!user) {
          // Record failed attempt even for non-existent users (prevents user enumeration timing attacks)
          await recordLoginAttempt(email, null, false);
          throw new Error('Invalid credentials')
        }

        // Check if user exists but has no password (Google-only user)
        if (!user.password) {
          throw new Error('GOOGLE_ONLY_ACCOUNT')
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        )

        if (!isPasswordValid) {
          // Record failed login attempt
          const attemptResult = await recordLoginAttempt(email, null, false);
          if (attemptResult.isLocked) {
            throw new Error(`ACCOUNT_LOCKED:15`);
          }
          throw new Error('Invalid credentials')
        }

        // Record successful login
        await recordLoginAttempt(email, null, true);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          isPremium: user.isPremium || user.role === 'owner' || user.role === 'admin' || user.role === 'intern',
          premiumUntil: user.premiumUntil,
        }
      }
    })
  ],
  session: {
    strategy: "jwt" as const,
    maxAge: 30 * 24 * 60 * 60, // 30 days (increased to allow for inactivity-based logout)
    updateAge: 24 * 60 * 60, // 24 hours (update daily)
  },
  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async signIn({ user, account }: { user: any; account: any }) {
      if (account?.provider === "google") {
        try {
          const existingUser = await prisma.user.findUnique({
            where: { email: user.email! },
            select: { id: true, role: true }
          })

          if (!existingUser) {
            return true
          } else if (!existingUser.role) {
            await prisma.user.update({
              where: { email: user.email! },
              data: { role: 'user' }
            })
          }
        } catch (error) {
          console.error('Error handling Google sign-in:', error)
          return false
        }
      }
      return true
    },
    async jwt({ token, user, trigger }: { token: any; user: any; trigger?: any }) {
      if (user) {
        token.role = user.role
        token.isPremium = user.isPremium
        token.premiumUntil = user.premiumUntil
      }

      // Only refresh user data on explicit update trigger, not on every request
      if (trigger === "update") {
        try {
          const freshUser = await prisma.user.findUnique({
            where: { id: token.sub },
            select: { role: true, isPremium: true, premiumUntil: true }
          })

          if (freshUser) {
            token.role = freshUser.role
            token.isPremium = freshUser.isPremium || freshUser.role === 'owner' || freshUser.role === 'admin' || freshUser.role === 'intern'
            token.premiumUntil = freshUser.premiumUntil
          }
        } catch (error) {
          console.error('Error refreshing user data:', error)
        }
      }

      return token
    },
    async session({ session, token }: { session: any; token: any }) {
      if (token && session.user) {
        session.user.id = token.sub!
        session.user.role = token.role as string
        session.user.isPremium = token.isPremium as boolean
        session.user.premiumUntil = token.premiumUntil as string | null
      }
      return session
    }
  },
  pages: {
    signIn: "/auth/signin",
  },
  secret: process.env.NEXTAUTH_SECRET,
}
