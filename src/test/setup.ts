import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

expect.extend(matchers);

afterEach((): void => {
  cleanup();
});

interface MockMediaQueryList extends MediaQueryList {
  matches: boolean;
  media: string;
  onchange: null;
  addListener: () => void;
  removeListener: () => void;
  addEventListener: () => void;
  removeEventListener: () => void;
  dispatchEvent: () => boolean;
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string): MockMediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: (): void => {},
    removeListener: (): void => {},
    addEventListener: (): void => {},
    removeEventListener: (): void => {},
    dispatchEvent: (): boolean => true,
  } as MockMediaQueryList),
});

interface MockIntersectionObserver {
  disconnect: () => void;
  observe: () => void;
  takeRecords: () => IntersectionObserverEntry[];
  unobserve: () => void;
}

global.IntersectionObserver = class IntersectionObserver implements MockIntersectionObserver {
  constructor() {}
  disconnect(): void {}
  observe(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  unobserve(): void {}
} as unknown as typeof IntersectionObserver;

interface MockResizeObserver {
  disconnect: () => void;
  observe: () => void;
  unobserve: () => void;
}

global.ResizeObserver = class ResizeObserver implements MockResizeObserver {
  constructor() {}
  disconnect(): void {}
  observe(): void {}
  unobserve(): void {}
} as unknown as typeof ResizeObserver;
