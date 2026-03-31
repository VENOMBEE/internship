'use client';

import { useEffect } from 'react';

export default function SetTitle({ title }: { title: string }) {
  useEffect(() => {
    if (title && typeof document !== 'undefined') {
      console.log('SetTitle component: Setting title to:', title);
      document.title = title;
      console.log('SetTitle component: Current document.title is:', document.title);
      
      // Also try to update it multiple times to ensure it sticks
      const timeout1 = setTimeout(() => {
        document.title = title;
        console.log('SetTitle: Title updated again (100ms):', document.title);
      }, 100);
      const timeout2 = setTimeout(() => {
        document.title = title;
        console.log('SetTitle: Title updated again (500ms):', document.title);
      }, 500);
      const timeout3 = setTimeout(() => {
        document.title = title;
        console.log('SetTitle: Title updated again (1000ms):', document.title);
      }, 1000);
      
      return () => {
        clearTimeout(timeout1);
        clearTimeout(timeout2);
        clearTimeout(timeout3);
      };
    }
  }, [title]);

  return null;
}

