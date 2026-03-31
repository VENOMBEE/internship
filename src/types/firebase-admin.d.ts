declare module 'firebase-admin' {
    export function auth(): {
        verifyIdToken(token: string): Promise<{ uid: string; email?: string;[key: string]: any }>;
    };
    export const credential: {
        cert(params: any): any;
    };
    export function initializeApp(params?: any): any;
    export const apps: any[];
}
