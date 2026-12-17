/// <reference types="@testing-library/jest-dom/vitest" />
import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest';

// Not the package's own /vitest entry: it can extend another copy of `expect` than the tests use.
expect.extend(matchers);

// jsdom has no layout engine, so it lacks these. Radix and the router call them.
if (typeof window !== 'undefined') {
  const { server } = await import('./support/api');
  const { resetSessionForTests } = await import('@/features/auth/session');
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    resetSessionForTests();
  });
  afterAll(() => server.close());

  window.scrollTo = () => {};
  window.confirm = vi.fn(() => true);
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia = (query) =>
    ({
      matches: query.includes('min-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
}
