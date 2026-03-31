'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useSession, signOut } from 'next-auth/react';

interface UseInactivityLogoutOptions {
  inactivityTimeout?: number; // in milliseconds
  onLogout?: () => void;
}

export function useInactivityLogout({
  inactivityTimeout = 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  onLogout
}: UseInactivityLogoutOptions = {}) {
  const { data: session, status } = useSession();
  const lastActivityRef = useRef<number>(Date.now());
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Handle logout
  const handleLogout = useCallback(async () => {
    try {
      if (onLogout) {
        onLogout();
      }
      await signOut({ callbackUrl: '/' });
    } catch (error) {
      console.error('Error during auto-logout:', error);
    }
  }, [onLogout]);

  // Reset activity timer
  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    try {
      document.cookie = `lastActivity=${lastActivityRef.current}; path=/; sameSite=Lax`;
    } catch { }

    // Clear existing timeouts
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set logout timeout (7 days from now)
    timeoutRef.current = setTimeout(() => {
      handleLogout();
    }, inactivityTimeout);
  }, [inactivityTimeout, handleLogout]);

  // Activity event handlers
  const handleActivity = useCallback(() => {
    if (status === 'authenticated') {
      resetActivity();
    }
  }, [status, resetActivity]);

  // Set up activity listeners
  useEffect(() => {
    if (status !== 'authenticated') {
      return;
    }

    // List of events that indicate user activity
    const activityEvents = [
      'mousedown',
      'mousemove',
      'keypress',
      'scroll',
      'touchstart',
      'click',
      'keydown'
    ];

    // Add event listeners
    activityEvents.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });

    // Initialize the timer
    resetActivity();

    // Cleanup function
    return () => {
      activityEvents.forEach(event => {
        document.removeEventListener(event, handleActivity, true);
      });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [status, handleActivity, resetActivity]);

  // Check for existing session and set up timer on mount
  useEffect(() => {
    if (status === 'authenticated' && session) {
      // Check if there's a stored last activity time
      const storedLastActivity = localStorage.getItem('lastActivity');

      // Only check inactivity if we have a previous session's lastActivity
      // AND the session is not brand new (give 10 seconds grace period for new logins)
      if (storedLastActivity) {
        const lastActivityTime = parseInt(storedLastActivity);
        const timeSinceLastActivity = Date.now() - lastActivityTime;

        // If the stored time is in the future or unreasonably old, it's corrupted - reset it
        if (lastActivityTime > Date.now() || timeSinceLastActivity > 365 * 24 * 60 * 60 * 1000) {
          // Invalid timestamp, reset to now
          localStorage.setItem('lastActivity', Date.now().toString());
          return;
        }

        // If more than 7 days have passed since last activity, logout
        // But give a grace period for fresh logins by checking if the session was just established
        if (timeSinceLastActivity >= inactivityTimeout) {
          // If it's been more than 7 days, reset instead of logout
          // This prevents the bug where old localStorage causes immediate logout on new login
          localStorage.setItem('lastActivity', Date.now().toString());
          try {
            document.cookie = `lastActivity=${Date.now()}; path=/; sameSite=Lax`;
          } catch { }
          return;
        }
      }

      // Update stored activity time (this counts as current activity)
      localStorage.setItem('lastActivity', Date.now().toString());
      try {
        document.cookie = `lastActivity=${Date.now()}; path=/; sameSite=Lax`;
      } catch { }
    }
  }, [status, session, inactivityTimeout, handleLogout]);

  // Update stored activity time periodically
  useEffect(() => {
    if (status !== 'authenticated') {
      return;
    }

    const interval = setInterval(() => {
      localStorage.setItem('lastActivity', Date.now().toString());
      try {
        document.cookie = `lastActivity=${Date.now()}; path=/; sameSite=Lax`;
      } catch { }
      // Ping server heartbeat to set HttpOnly sv_lastActivity
      fetch('/api/user/heartbeat', { method: 'POST' }).catch(() => { });
    }, 5 * 60 * 1000); // Update every 5 minutes

    return () => clearInterval(interval);
  }, [status]);

  return {
    resetActivity,
    handleLogout
  };
}
