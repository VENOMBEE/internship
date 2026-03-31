'use client';

import { useEffect } from 'react';
import { initClientErrorTracking } from '@/lib/client-error-tracking';

export function ErrorTracking() {
  useEffect(() => {
    initClientErrorTracking();
  }, []);

  return null;
}

