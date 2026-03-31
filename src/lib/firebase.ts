// Firebase Client SDK Configuration
// Used for client-side Google authentication with Firebase

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
    getAuth,
    signInWithPopup,
    GoogleAuthProvider,
    signOut as firebaseSignOut,
    onAuthStateChanged,
    type User as FirebaseUser
} from 'firebase/auth';

// Firebase configuration from environment variables
const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase (prevent multiple initializations in development)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Google Auth Provider with custom settings
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
    prompt: 'select_account', // Always show account picker
});

/**
 * Sign in with Google using Firebase popup
 * Returns the Firebase ID token for server-side verification
 */
export async function signInWithGoogle(): Promise<{
    idToken: string;
    user: FirebaseUser;
} | null> {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const idToken = await result.user.getIdToken();
        return {
            idToken,
            user: result.user,
        };
    } catch (error: any) {
        // Handle specific Firebase errors
        if (error.code === 'auth/popup-closed-by-user') {
            console.log('User closed the popup');
            return null;
        }
        if (error.code === 'auth/cancelled-popup-request') {
            console.log('Popup request was cancelled');
            return null;
        }
        console.error('Firebase Google Sign-In error:', error);
        throw error;
    }
}

/**
 * Sign out from Firebase
 */
export async function signOutFromFirebase(): Promise<void> {
    try {
        await firebaseSignOut(auth);
    } catch (error) {
        console.error('Firebase sign out error:', error);
        throw error;
    }
}

/**
 * Get current Firebase user's ID token
 * Useful for making authenticated API calls
 */
export async function getCurrentUserIdToken(): Promise<string | null> {
    const user = auth.currentUser;
    if (!user) return null;
    return user.getIdToken();
}

/**
 * Subscribe to auth state changes
 */
export function onAuthStateChange(callback: (user: FirebaseUser | null) => void) {
    return onAuthStateChanged(auth, callback);
}

// Export Firebase instances and types
export { auth, googleProvider };
export type { FirebaseUser };
