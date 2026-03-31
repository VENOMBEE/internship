'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

export default function AutoLogoutTest() {
  const { data: session } = useSession();
  const [lastActivity, setLastActivity] = useState<string>('');
  const [timeUntilWarning, setTimeUntilWarning] = useState<number>(0);
  const [timeUntilLogout, setTimeUntilLogout] = useState<number>(0);

  useEffect(() => {
    if (!session) return;

    const updateTimes = () => {
      const stored = localStorage.getItem('lastActivity');
      if (stored) {
        const lastActivityTime = parseInt(stored);
        const now = Date.now();
        const timeSinceActivity = now - lastActivityTime;
        
        setLastActivity(new Date(lastActivityTime).toLocaleString());
        
        // Calculate time until warning (6 days)
        const warningTime = 6 * 24 * 60 * 60 * 1000; // 6 days
        const timeUntilWarning = Math.max(0, warningTime - timeSinceActivity);
        setTimeUntilWarning(timeUntilWarning);
        
        // Calculate time until logout (7 days)
        const logoutTime = 7 * 24 * 60 * 60 * 1000; // 7 days
        const timeUntilLogout = Math.max(0, logoutTime - timeSinceActivity);
        setTimeUntilLogout(timeUntilLogout);
      }
    };

    updateTimes();
    const interval = setInterval(updateTimes, 1000);

    return () => clearInterval(interval);
  }, [session]);

  const formatTime = (ms: number) => {
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((ms % (1000 * 60)) / 1000);

    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m ${seconds}s`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  if (!session) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-white border border-gray-200 rounded-lg shadow-lg p-4 max-w-sm z-40">
      <h3 className="font-semibold text-gray-900 mb-2">Auto-Logout Status</h3>
      <div className="space-y-2 text-sm">
        <div>
          <span className="text-gray-600">Last Activity:</span>
          <div className="font-mono text-xs">{lastActivity}</div>
        </div>
        <div>
          <span className="text-gray-600">Warning in:</span>
          <div className={`font-mono ${timeUntilWarning < 24 * 60 * 60 * 1000 ? 'text-yellow-600' : 'text-gray-900'}`}>
            {formatTime(timeUntilWarning)}
          </div>
        </div>
        <div>
          <span className="text-gray-600">Logout in:</span>
          <div className={`font-mono ${timeUntilLogout < 24 * 60 * 60 * 1000 ? 'text-red-600' : 'text-gray-900'}`}>
            {formatTime(timeUntilLogout)}
          </div>
        </div>
      </div>
      <div className="mt-3 text-xs text-gray-500">
        This is a test component. Remove in production.
      </div>
    </div>
  );
}
