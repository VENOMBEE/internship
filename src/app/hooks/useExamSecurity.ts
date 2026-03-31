'use client';

import { useEffect } from 'react';

/**
 * Hook to disable right-click, dev tools shortcuts, and copy/paste
 * for exam security purposes
 */
export function useExamSecurity() {
  useEffect(() => {
    // Disable right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // Disable keyboard shortcuts for dev tools and other actions
    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable F12 (dev tools)
      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+Shift+I / Cmd+Shift+I (dev tools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+Shift+J / Cmd+Shift+J (console)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'J') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+Shift+C / Cmd+Shift+C (inspect element)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+U / Cmd+U (view source)
      if ((e.ctrlKey || e.metaKey) && e.key === 'U') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+S / Cmd+S (save page)
      if ((e.ctrlKey || e.metaKey) && e.key === 'S') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+P / Cmd+P (print)
      if ((e.ctrlKey || e.metaKey) && e.key === 'P') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+Shift+P / Cmd+Shift+P (command palette in dev tools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+Shift+K / Cmd+Shift+K (console in Firefox)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'K') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable copy (Ctrl+C / Cmd+C)
      if ((e.ctrlKey || e.metaKey) && e.key === 'c' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable paste (Ctrl+V / Cmd+V)
      if ((e.ctrlKey || e.metaKey) && e.key === 'v' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable cut (Ctrl+X / Cmd+X)
      if ((e.ctrlKey || e.metaKey) && e.key === 'x' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Ctrl+A / Cmd+A (select all)
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    // Disable copy via context menu and other methods
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // Disable paste via context menu and other methods
    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // Disable cut via context menu and other methods
    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // Disable text selection (optional - can be commented out if needed)
    const handleSelectStart = (e: Event) => {
      // Allow selection in input fields and textareas for answering questions
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return true;
      }
      e.preventDefault();
      return false;
    };

    // Add event listeners
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('cut', handleCut);
    document.addEventListener('selectstart', handleSelectStart);

    // Also disable right-click on images
    const images = document.querySelectorAll('img');
    images.forEach(img => {
      img.addEventListener('contextmenu', handleContextMenu);
    });

    // Cleanup
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('selectstart', handleSelectStart);
      images.forEach(img => {
        img.removeEventListener('contextmenu', handleContextMenu);
      });
    };
  }, []);
}



