'use client';

import { useEffect } from 'react';

export default function SetTitle({ title }: { title: string }) {
  useEffect(() => {
    if (title && typeof document !== 'undefined') {
      document.title = title;
      // Also try to update it multiple times to ensure it sticks
      const timeout1 = setTimeout(() => {
        document.title = title;
      }, 100);
      const timeout2 = setTimeout(() => {
        document.title = title;
      }, 500);
      
      return () => {
        clearTimeout(timeout1);
        clearTimeout(timeout2);
      };
    }
  }, [title]);

  // Also set it immediately on mount
  if (typeof document !== 'undefined' && title) {
    document.title = title;
  }

  return null;
}

