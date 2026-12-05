import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useIsMobile } from '@/hooks/use-mobile';

describe('useIsMobile hook', (): void => {
  let originalInnerWidth: number;
  let matchMediaMock: ((query: string) => MediaQueryList) | undefined;

  beforeEach((): void => {
    originalInnerWidth = window.innerWidth;

    // Create a mock MediaQueryList
    matchMediaMock = vi.fn((query: string): MediaQueryList => {
      const listeners: Array<(this: MediaQueryList, ev: MediaQueryListEvent) => void> = [];

      return {
        matches: window.innerWidth < 768,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn((event: string, listener: (this: MediaQueryList, ev: MediaQueryListEvent) => void): void => {
          if (event === 'change') {
            listeners.push(listener);
          }
        }),
        removeEventListener: vi.fn((event: string, listener: (this: MediaQueryList, ev: MediaQueryListEvent) => void): void => {
          const index: number = listeners.indexOf(listener);
          if (index > -1) {
            listeners.splice(index, 1);
          }
        }),
        dispatchEvent: vi.fn((): boolean => true),
      } as MediaQueryList;
    });

    window.matchMedia = matchMediaMock as (query: string) => MediaQueryList;
  });

  afterEach((): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
  });

  it('should return false for desktop viewport', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(false);
  });

  it('should return true for mobile viewport', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(true);
  });

  it('should return false at exact breakpoint (768px)', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 768,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(false);
  });

  it('should return true just below breakpoint (767px)', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 767,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(true);
  });

  it('should handle very large viewport', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 2560,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(false);
  });

  it('should handle very small viewport', (): void => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 320,
    });

    const { result } = renderHook((): boolean => useIsMobile());
    expect(result.current).toBe(true);
  });
});
