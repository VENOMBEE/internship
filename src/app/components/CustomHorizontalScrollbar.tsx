'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface CustomHorizontalScrollbarProps {
  children: React.ReactNode;
  className?: string;
  scrollbarPadding?: number; // Padding for scrollbar track (left and right)
}

export default function CustomHorizontalScrollbar({ 
  children, 
  className = '',
  scrollbarPadding = 24 // Default 24px (1.5rem) padding on each side
}: CustomHorizontalScrollbarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollbarRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [showScrollbar, setShowScrollbar] = useState(false);
  const [thumbWidth, setThumbWidth] = useState(0);
  const [thumbLeft, setThumbLeft] = useState(0);
  const [trackLeft, setTrackLeft] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [windowWidth, setWindowWidth] = useState(0);
  const dragStartX = useRef(0);
  const dragStartScrollLeft = useRef(0);

  // Calculate responsive padding based on screen size
  const getResponsivePadding = useCallback((width: number) => {
    if (width < 640) {
      // Mobile: smaller padding
      return scrollbarPadding * 0.5; // ~12px if default is 24px
    } else if (width < 1024) {
      // Tablet: medium padding
      return scrollbarPadding * 0.75; // ~18px if default is 24px
    } else {
      // Desktop: full padding
      return scrollbarPadding; // 24px
    }
  }, [scrollbarPadding]);

  // Calculate responsive minimum thumb width
  const getResponsiveMinThumbWidth = useCallback((width: number) => {
    if (width < 640) {
      return 20; // Smaller on mobile
    } else if (width < 1024) {
      return 25; // Medium on tablet
    } else {
      return 30; // Full size on desktop
    }
  }, []);

  const updateScrollbar = useCallback(() => {
    if (!containerRef.current || !contentRef.current || !wrapperRef.current) return;

    const container = containerRef.current;
    const content = contentRef.current;
    const wrapper = wrapperRef.current;
    
    // Get actual bounding boxes for accurate positioning
    const containerRect = container.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    
    const scrollWidth = container.scrollWidth;
    const clientWidth = container.clientWidth;
    const scrollLeft = container.scrollLeft;
    const maxScrollLeft = scrollWidth - clientWidth;

    // Get the first child to determine content start position
    const firstChild = content.firstElementChild as HTMLElement;
    
    if (!firstChild) return;

    // Update window width for responsive calculations
    const currentWindowWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    setWindowWidth(currentWindowWidth);

    // Use actual visible width from bounding box
    const actualVisibleWidth = containerRect.width;
    setContainerWidth(actualVisibleWidth);
    
    // Calculate track position relative to wrapper
    // Track should align with the container's actual visible area
    const trackLeftRelative = containerRect.left - wrapperRect.left;
    
    // Get responsive padding using current window width
    const responsivePadding = getResponsivePadding(currentWindowWidth);
    
    // Calculate track position and width based on actual bounding box
    // Track should be inset from the container edges with left/right padding
    const calculatedTrackLeft = Math.max(0, trackLeftRelative + responsivePadding);
    const calculatedTrackWidth = Math.max(0, actualVisibleWidth - (responsivePadding * 2));

    // Show scrollbar only if content overflows
    const needsScrollbar = scrollWidth > clientWidth;
    setShowScrollbar(needsScrollbar);

    if (needsScrollbar && maxScrollLeft > 0 && calculatedTrackWidth > 0) {
      // Set track position and width
      setTrackLeft(calculatedTrackLeft);
      setTrackWidth(calculatedTrackWidth);

      // Calculate thumb width (proportional to visible area)
      const thumbWidthPercent = (clientWidth / scrollWidth) * 100;
      const minThumbWidth = getResponsiveMinThumbWidth(currentWindowWidth);
      const calculatedThumbWidth = Math.max((calculatedTrackWidth * thumbWidthPercent) / 100, minThumbWidth);
      setThumbWidth(calculatedThumbWidth);

      // Calculate thumb position within the track
      const availableSpace = calculatedTrackWidth - calculatedThumbWidth;
      const thumbLeftPercent = (scrollLeft / maxScrollLeft) * 100;
      const calculatedThumbLeft = (availableSpace * thumbLeftPercent) / 100;
      setThumbLeft(calculatedThumbLeft);
    } else {
      setThumbWidth(0);
      setThumbLeft(0);
      setTrackWidth(0);
      setTrackLeft(0);
    }
  }, []);

  // Initialize window width
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWindowWidth(window.innerWidth);
    }
  }, []);

  // Update scrollbar on mount and resize
  useEffect(() => {
    // Small delay to ensure DOM is ready
    const timeoutId = setTimeout(() => {
      updateScrollbar();
    }, 0);
    
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) {
      clearTimeout(timeoutId);
      return;
    }

    const resizeObserver = new ResizeObserver(() => {
      updateScrollbar();
    });
    resizeObserver.observe(container);
    resizeObserver.observe(content);

    // Watch for content changes
    const mutationObserver = new MutationObserver(() => {
      updateScrollbar();
    });
    mutationObserver.observe(content, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class']
    });

    const handleResize = () => {
      if (typeof window !== 'undefined') {
        setWindowWidth(window.innerWidth);
      }
      updateScrollbar();
    };

    container.addEventListener('scroll', updateScrollbar, { passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      container.removeEventListener('scroll', updateScrollbar);
      window.removeEventListener('resize', handleResize);
    };
  }, [updateScrollbar, getResponsivePadding, getResponsiveMinThumbWidth]);

  // Handle mouse down on thumb
  const handleThumbMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    dragStartX.current = e.clientX;
    if (containerRef.current) {
      dragStartScrollLeft.current = containerRef.current.scrollLeft;
    }
  }, []);

  // Handle mouse move for dragging
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const deltaX = e.clientX - dragStartX.current;
      const container = containerRef.current;
      const scrollWidth = container.scrollWidth;
      const clientWidth = container.clientWidth;
      const maxScrollLeft = scrollWidth - clientWidth;
      const availableSpace = trackWidth - thumbWidth;

      // Calculate scroll delta based on mouse movement
      const scrollRatio = maxScrollLeft / availableSpace;
      const scrollDelta = deltaX * scrollRatio;
      const newScrollLeft = Math.max(0, Math.min(maxScrollLeft, dragStartScrollLeft.current + scrollDelta));

      container.scrollLeft = newScrollLeft;
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, thumbWidth, trackWidth]);

  // Handle track click (jump to position)
  const handleTrackClick = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current || !scrollbarRef.current || isDragging) return;
    if (e.target === thumbRef.current) return;

    const track = scrollbarRef.current;
    const trackRect = track.getBoundingClientRect();
    const clickX = e.clientX - trackRect.left;
    const currentTrackWidth = trackRect.width;
    const clickPercent = clickX / currentTrackWidth;

    const container = containerRef.current;
    const scrollWidth = container.scrollWidth;
    const clientWidth = container.clientWidth;
    const maxScrollLeft = scrollWidth - clientWidth;

    container.scrollTo({
      left: clickPercent * maxScrollLeft,
      behavior: 'smooth'
    });
  }, [isDragging]);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* Scrollable Content */}
      <div
        ref={containerRef}
        className={`overflow-x-auto scrollbar-hide ${className}`}
        style={{
          scrollBehavior: 'smooth',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <div ref={contentRef}>
          {children}
        </div>
      </div>

      {/* Custom Scrollbar */}
      {showScrollbar && thumbWidth > 0 && trackWidth > 0 && containerWidth > 0 && (
        <div
          ref={scrollbarRef}
          className="mt-2 h-1.5 md:h-2 absolute cursor-pointer select-none"
          style={{
            left: `${trackLeft}px`,
            width: `${trackWidth}px`,
            top: '100%',
          }}
          onClick={handleTrackClick}
        >
          {/* Track */}
          <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 rounded-full border border-gray-200/50 shadow-inner" />
          
          {/* Thumb */}
          <div
            ref={thumbRef}
            className={`absolute top-0 h-1.5 md:h-2 bg-gradient-to-r from-blue-600 via-blue-500 to-blue-600 rounded-full shadow-md border border-blue-400/30 transition-all duration-150 hover:shadow-lg hover:from-blue-700 hover:via-blue-600 hover:to-blue-700 ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              left: `${thumbLeft}px`,
              width: `${thumbWidth}px`,
              minWidth: `${windowWidth > 0 ? (windowWidth < 640 ? 20 : windowWidth < 1024 ? 25 : 30) : 30}px`,
            }}
            onMouseDown={handleThumbMouseDown}
          />
        </div>
      )}
    </div>
  );
}

