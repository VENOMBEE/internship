'use client';

import { useInactivityLogout } from '@/hooks/useInactivityLogout';

interface InactivityManagerProps {
  children: React.ReactNode;
}

export default function InactivityManager({ children }: InactivityManagerProps) {
  useInactivityLogout({
    inactivityTimeout: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return <>{children}</>;
}
